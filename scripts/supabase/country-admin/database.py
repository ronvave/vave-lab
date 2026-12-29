"""Write one country's database part: worksheets rebuilt from its tables, saves written back.

  python database.py COUNTRY COLUMN_MAP.json HEADERS.json TYPES.json OUT.sql

COLUMN_MAP is <country>_archive.column_map, HEADERS is {worksheet: [rows above the data]},
TYPES is [[schema.table, column, type], ...]. Column names only; no records are read."""
import json, sys
from collections import defaultdict

c, cm, heads, types, out = sys.argv[1], *(json.load(open(f)) for f in sys.argv[2:5]), sys.argv[5]
A = f'{c}_app'
TYPE = {(t, a): ty for t, a, ty in types}
PREFIX = dict(tonga='TNG-(?:S|PT)', solomon='SOL-(?:S|P|PT)', vanuatu='VAN-(?:S|PT?)', samoa='WSM-(?:S|PT?)', hawaii='HAW-S', fsm='FSM-(?:S|PT?)', asm='ASM-(?:S|PT?)', png='PNG-(?:S|PT?)', nz='NZ-(?:S|PT?)-?', naoero='NRO-(?:S|PT?)', tuvalu='TUV-(?:S|PT?)', kiribati='KIR-(?:S|PT?)', marshall='MHL-(?:S|PT?)', palau='PLW-(?:S|PT?)')[c]
KEY = dict(naoero='nro', tuvalu='tuv', kiribati='kir', marshall='mhl', palau='plw').get(c, c)  # the key used in file names and settings
SUMMARY = {'total publications': 'linked_publication_count', 'linked publications': 'linked_publication_count', 'total first-author publications': 'first_author_publication_count',
           'first-author publications': 'first_author_publication_count', 'total awards': 'awards_count', 'home-country degree episodes': 'home_country_degree_episodes', 'gold medals / prizes count': 'gold_medals_prizes_count'}
EXTRA = {'Scholars': [('Preferred Given Names', 'preferred_given_names', 'text'), ('Preferred Family Name', 'preferred_family_name', 'text'), ('Retired', 'retired', 'boolean'), ('Medical Doctor', 'medical_doctor', 'boolean')],
         'Graduate Degrees': [('Study Mode', 'study_mode', 'text')],
         'News': [('Event Details', 'event_details', 'text'), ('Event Status', 'event_status', 'text'), ('Recording URL', 'recording_url', 'text'), ('Flyer URL', 'flyer_url', 'text')]}
if c == 'naoero': EXTRA['Scholars'] += [('Paternal Constituency', 'paternal_constituency', 'text'), ('Maternal Constituency', 'maternal_constituency', 'text')]
snake = lambda h: '_'.join(''.join(x if x.isascii() and x.isalnum() else ' ' for x in h.lower()).split())
q = lambda s: "'" + str(s).replace("'", "''") + "'"
qi = lambda s: '"' + s.replace('"', '""') + '"'

tabs = defaultdict(dict)
for x in cm: tabs[x['tab']][x['column_position']] = x
add, new_map = [], []
for t, cols in EXTRA.items():
    have = {x['header'] for x in tabs[t].values()}; tb = next(iter(tabs[t].values()))['table_name']
    for h, a, ty in cols:
        if h in have: continue
        p = max(max(tabs[t]), len(heads[t][-1])) + 1
        if (tb, a) not in TYPE: add.append(f'ALTER TABLE {tb} ADD COLUMN {qi(a)} {ty};'); TYPE[tb, a] = ty
        tabs[t][p] = dict(tab=t, column_position=p, header=h, table_name=tb, column_name=a, handling='stored as ' + ty)
        new_map.append(f'({q(t)},{p},{q(h)},{q(tb)},{q(a)},{q("stored as " + ty)})')
COL, TAB = [], []
for t, cols in tabs.items():
    tb = next(iter(cols.values()))['table_name']; H = len(heads[t]); show = heads[t][-1]
    kind = 'scholar' if tb == f'{c}.scholar' else 'institution' if tb == f'{c}.institution' else ''
    roster = ('part' if t.startswith('Part-') else 'core') if kind == 'scholar' else ''
    calc = any(not x['column_name'] for x in cols.values())
    TAB.append(f"({q(t)},{H},{q(tb)},{q(roster)},{q(json.dumps(heads[t][:-1], ensure_ascii=False))}::jsonb)")
    for p, x in cols.items():
        h, a = x['header'], x['column_name']
        if h.startswith('Unlabelled column') : h = ''
        now = show[p - 1].strip() if p <= len(show) else None
        if now is not None and now != h.strip():
            print(c, t, p, 'heading differs:', repr(h), repr(now)); h = now
        if a:
            ty = TYPE[tb, a]
            if ty == 'boolean': y, n = ('TRUE', 'FALSE') if '/TRUE' in (x['handling'] or '') else ('Yes', 'No'); e = f"CASE x.{qi(a)} WHEN true THEN '{y}' WHEN false THEN '{n}' ELSE '' END"
            elif ty.startswith('timestamp'): e = f"coalesce(to_char(x.{qi(a)},'YYYY-MM-DD HH24:MI:SS'),'')"
            elif ty == 'numeric': e = f"coalesce(trim_scale(x.{qi(a)})::text,'')"
            else: e = f"coalesce(x.{qi(a)}::text,'')"
        else: e = f"coalesce(z.{qi(SUMMARY.get(h.lower(), snake(h)))}::text,'')"
        COL.append(f"({q(t)},{p},{q(h)},{q(a) if a else 'NULL'},{q(e)})")
T = {t: next(iter(v.values()))['table_name'] for t, v in tabs.items()}
write = [T[t] for t in ('Scholars', 'Graduate Degrees', 'Positions', 'Publications', 'Authorship', 'Research Geography', 'News', 'Awards & Honours', 'Scholarships & Funding') if t in T]
write += sorted({v for v in T.values() if v.startswith(c + '_intake.') or v.endswith('publication_geography_submissio')})
part_tab = next((t for t in tabs if t.startswith('Part-')), None)
also = (f'{c}.scholar', 'also_on_part_list') in TYPE
tables = sorted(set(T.values()))
audit = T.get('Change Log')
secret = f"substr(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),1,40)"

# formulas the worksheets used to keep up to date
keep = ''
def has(tb, *a): return all((f'{c}.{tb}', x) in TYPE for x in a)
F = {x['column_name'] for x in cm if x['column_name'] and 'formula' in (x['handling'] or '')}
if c in ('tonga', 'hawaii', 'png', 'nz', 'naoero'):
    home, homecol, phd = dict(tonga=('Tonga', 'tonga_degree_episodes', 'PhD'), hawaii=(None, 'hawaii_degree_episodes', 'PhD/Doctorate'), png=('Papua New Guinea', 'png_degree_episodes', 'PhD/Doctorate'), nz=('New Zealand', 'new_zealand_degree_episodes', 'PhD/Doctorate'), naoero=('Naoero', 'naoero_degree_episodes', 'PhD/Doctorate'))[c]
    ab = dict(tonga='international_from_tonga', png='international_from_png', nz='international_from_new_zealand', hawaii='international_study', naoero='international_from_naoero')[c]
    lines = [f"  IF NEW.start_year IS NOT NULL AND NEW.finish_completion_year>=NEW.start_year THEN NEW.duration_years:=NEW.finish_completion_year-NEW.start_year; END IF;"] if has('degree', 'duration_years', 'start_year') else []
    if has('degree', 'year_status') and c != 'hawaii': lines.insert(0, "  IF NEW.finish_completion_year IS NULL AND NEW.completion_status LIKE 'Completed%' AND NEW.year_status ~ '^\\d{4}' THEN NEW.finish_completion_year:=substr(NEW.year_status,1,4)::int; END IF;")
    if has('degree', ab): lines.append(f"  NEW.{ab}:=" + (f"NEW.country<>{q(home or 'United States')};" if TYPE[f'{c}.degree', ab] == 'boolean' else f"CASE WHEN NEW.country IS NULL THEN NULL WHEN NEW.country={q(home or 'United States')} THEN 'No' ELSE 'Yes' END;"))
    same = lambda col, src: f"  IF NEW.{col} IS NULL AND NEW.{src} IS NOT NULL THEN SELECT d.{col} INTO NEW.{col} FROM {c}.degree d WHERE d.{src}=NEW.{src} AND d.{col} IS NOT NULL LIMIT 1; END IF;"
    for col, src in (('university', 'university_as_recorded'), ('broad_discipline', 'field_discipline'), ('short_discipline', 'field_discipline'), ('region', 'country'), ('outside_hawaii', 'university')):
        if col in F and has('degree', col, src): lines.append(same(col, src))
    if 'university' in F and has('degree', 'university_as_recorded'): lines.append('  NEW.university:=coalesce(NEW.university,NEW.university_as_recorded);')
    clear = ''.join(f"  IF TG_OP='UPDATE' AND NEW.{src} IS DISTINCT FROM OLD.{src} AND NEW.{col} IS NOT DISTINCT FROM OLD.{col} THEN NEW.{col}:=NULL; END IF;\n" for col, src in (('university', 'university_as_recorded'), ('broad_discipline', 'field_discipline'), ('short_discipline', 'field_discipline'), ('region', 'country'), ('outside_hawaii', 'university')) if col in F and has('degree', col, src))
    homecount = f"count(*) FILTER (WHERE country={q(home)})" if home else ("count(*) FILTER (WHERE outside_hawaii IS FALSE)" if TYPE[f'{c}.degree', 'outside_hawaii'] == 'boolean' else "count(*) FILTER (WHERE outside_hawaii='No')")
    out_col = ", outside_hawaii_degree_episodes=(SELECT " + homecount.replace('IS FALSE', 'IS TRUE').replace("='No'", "='Yes'") + f" FROM {c}.degree WHERE scholar_id=s)" if c == 'hawaii' else ''
    keep = f'''
-- cells that were worksheet formulas: kept right when a degree is added or changed
CREATE FUNCTION {A}.degree_formulas() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$ BEGIN
{clear}{chr(10).join(lines)}
  RETURN NEW; END $$;
CREATE TRIGGER formulas BEFORE INSERT OR UPDATE OF {','.join(x for x in ('country','completion_status','start_year','finish_completion_year','field_discipline','university_as_recorded','university','year_status') if has('degree', x))} ON {c}.degree FOR EACH ROW EXECUTE FUNCTION {A}.degree_formulas();
CREATE FUNCTION {A}.degree_totals() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE s text:=coalesce(to_jsonb(NEW)->>'scholar_id',to_jsonb(OLD)->>'scholar_id'); hi text; pr text; BEGIN
  SELECT CASE WHEN bool_or(degree_stage='PhD/Doctorate' AND completion_status LIKE 'Completed%') THEN {q(phd)} WHEN bool_or(degree_stage='Master''s' AND completion_status LIKE 'Completed%') THEN 'Master''s' WHEN bool_or(degree_stage='Professional Doctorate' AND completion_status LIKE 'Completed%') THEN 'Professional Doctorate' END,
    CASE WHEN bool_or(degree_stage='PhD/Doctorate' AND completion_status ILIKE '%in progress%') THEN 'PhD in progress' WHEN bool_or(degree_stage='Master''s' AND completion_status ILIKE '%in progress%') THEN 'Master''s in progress' END INTO hi,pr FROM {c}.degree WHERE scholar_id=s;
  UPDATE {c}.scholar SET highest_degree_recorded=coalesce(hi,highest_degree_recorded), {'' if c == 'tonga' else 'pg_status_recorded=pr, '}{homecol}=(SELECT {homecount} FROM {c}.degree WHERE scholar_id=s){out_col} WHERE scholar_id=s;
  RETURN NULL; END $$;
CREATE TRIGGER totals AFTER INSERT OR DELETE OR UPDATE OF degree_stage,completion_status,country ON {c}.degree FOR EACH ROW EXECUTE FUNCTION {A}.degree_totals();
'''
if c == 'hawaii':
    isl = [('Hawaiʻi', 'hawaii'), ('Maui', 'maui'), ('Oʻahu', 'oahu'), ('Kauaʻi', 'kauai'), ('Molokaʻi', 'molokai'), ('Lānaʻi', 'lanai'), ('Niʻihau', 'niihau'), ('Kahoʻolawe', 'kahoolawe'), ('Hawaiʻi—location unspecified', 'hawaiilocation_unspecified'), ('Uncertain', 'uncertain')]
    g = [x for x in cm if x['tab'] == 'Research Geography']
    print('hawaii geography columns', [(x['column_position'], x['header'], x['column_name']) for x in g if x['column_position'] in (2, 6, 12)])
    pl, st = (next(x['column_name'] for x in g if x['column_position'] == n) for n in (6, 12))
    keep += f'''
-- island tags on publications follow the verified Research Geography rows
CREATE FUNCTION {A}.island_tags() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE p text:=coalesce(to_jsonb(NEW)->>'publication_id',to_jsonb(OLD)->>'publication_id'); v text[]; BEGIN
  SELECT coalesce(array_agg({pl}),'{{}}') INTO v FROM hawaii.research_geography WHERE publication_id=p AND {st}='Verified';
  UPDATE hawaii.publication SET {', '.join(f"{a}=({q(n)}=ANY(v))" for n, a in isl)} WHERE publication_id=p; RETURN NULL; END $$;
CREATE TRIGGER island_tags AFTER INSERT OR UPDATE OR DELETE ON hawaii.research_geography FOR EACH ROW EXECUTE FUNCTION {A}.island_tags();
'''
# worksheets kept as they were (what may be published), and two live lists Tonga's mobility map needs
EXTRA = {'hawaii': '["Public Export Config"]', 'vanuatu': '["Public Export Config"]', 'tonga': '["Lookups","M>PhD mobility"]', 'solomon': '["M>PhD Mobility"]'}.get(c, '[]')
LIVE = "||jsonb_build_object('pathway',(SELECT jsonb_agg(to_jsonb(m) ORDER BY scholar_id) FROM tonga.masters_to_phd_mobility m),'coordinates',(SELECT jsonb_agg(jsonb_build_array(university,country,longitude,latitude,coordinate_source) ORDER BY sheet_row) FROM tonga.university_coordinate)) " if c == 'tonga' else ' '
sql = f"""-- {c}: worksheets rebuilt from the tables, saves written back to the tables. Made by database.py.
BEGIN;
SET LOCAL statement_timeout='110s';
CREATE SCHEMA {A};
CREATE TABLE {A}.setting (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE {A}.admin_key (only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one), salt text NOT NULL, hash text NOT NULL, confirmed_at timestamptz NOT NULL DEFAULT now());
COMMENT ON TABLE {A}.admin_key IS 'Salted hash of the Admin secret. The secret itself is never stored.';
CREATE TABLE {A}.reviewer (email text PRIMARY KEY CHECK (email=lower(email)), google_sub text NOT NULL UNIQUE, role text NOT NULL CHECK (role IN ('owner','admin')), active boolean NOT NULL DEFAULT true, added_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE {A}.file (file_id text PRIMARY KEY, name text NOT NULL, mime text NOT NULL, size integer NOT NULL, content bytea NOT NULL, public boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
INSERT INTO {A}.setting(key,value) VALUES ('SIGNING_KEY', md5(gen_random_uuid()::text)||md5(gen_random_uuid()::text)),('WRITE_ENABLED','true'),('{KEY.upper()}_PUBLIC_SUBMISSIONS_ENABLED','true');
{chr(10).join(add)}
{'INSERT INTO ' + c + '_archive.column_map(tab,column_position,header,table_name,column_name,handling) VALUES' + chr(10) + (','+chr(10)).join(new_map) + ';' if new_map else ''}
CREATE TABLE {A}.sheet_tab (tab text PRIMARY KEY, header_row int NOT NULL, table_name text NOT NULL, roster text NOT NULL, title jsonb NOT NULL);
INSERT INTO {A}.sheet_tab VALUES
{(','+chr(10)).join(TAB)};
CREATE TABLE {A}.sheet_column (tab text REFERENCES {A}.sheet_tab, position int, header text NOT NULL, column_name text, shown text NOT NULL, PRIMARY KEY (tab,position));
COMMENT ON COLUMN {A}.sheet_column.column_name IS 'Empty when the column is calculated.';
INSERT INTO {A}.sheet_column VALUES
{(','+chr(10)).join(COL)};
CREATE TABLE {A}.part_row (scholar_id text PRIMARY KEY REFERENCES {c}.scholar ON DELETE CASCADE, sheet_row int NOT NULL UNIQUE);
COMMENT ON TABLE {A}.part_row IS 'People who are on both the main and the Part worksheet: their row on the Part worksheet.';
{f"INSERT INTO {A}.part_row SELECT s.scholar_id, min(r.sheet_row) FROM {c}.scholar s JOIN {c}_archive.sheet_row r ON r.tab={q(part_tab)} AND r.displayed->>0=s.scholar_id WHERE s.also_on_part_list AND s.roster='core' GROUP BY 1;" if also and part_tab else ''}

ALTER TABLE {c}.scholar ALTER scholar_share_token SET DEFAULT {secret};
UPDATE {c}.scholar SET scholar_share_token={secret} WHERE coalesce(scholar_share_token,'')='';
CREATE UNIQUE INDEX ON {c}.scholar (scholar_share_token);
CREATE OR REPLACE FUNCTION {c}_archive.record_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE o jsonb; n jsonb; BEGIN
  IF TG_OP<>'INSERT' THEN o:=to_jsonb(OLD); END IF; IF TG_OP<>'DELETE' THEN n:=to_jsonb(NEW); END IF;
  IF o IS DISTINCT FROM n THEN INSERT INTO {c}_archive.change_history(changed_by,table_name,record_id,operation,old_row,new_row)
    VALUES (coalesce(nullif(current_setting('{A}.actor',true),''),session_user), TG_TABLE_SCHEMA||'.'||TG_TABLE_NAME, coalesce(n,o)->>TG_ARGV[0], TG_OP, o, n); END IF; RETURN NULL; END $$;

CREATE FUNCTION {A}.next_row() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.sheet_row IS NULL THEN EXECUTE format('SELECT greatest(coalesce(max(sheet_row),0),%s)+1 FROM %I.%I', TG_ARGV[0], TG_TABLE_SCHEMA, TG_TABLE_NAME) INTO NEW.sheet_row; END IF; RETURN NEW; END $$;
DO $$ DECLARE r record; n int; BEGIN
  FOR r IN SELECT table_name t, max(header_row) h, bool_or(roster<>'') s FROM {A}.sheet_tab GROUP BY 1 LOOP
    EXECUTE format('WITH n AS (SELECT ctid c, (SELECT coalesce(max(sheet_row),%s) FROM %s)+row_number() OVER () k FROM %s WHERE sheet_row IS NULL) UPDATE %s u SET sheet_row=n.k FROM n WHERE u.ctid=n.c', r.h, r.t, r.t, r.t);
    EXECUTE format('SELECT count(*) FROM (SELECT 1 FROM %s GROUP BY sheet_row%s HAVING count(*)>1 OR min(sheet_row)<=%s) q', r.t, CASE WHEN r.s THEN ',roster' ELSE '' END, r.h) INTO n;
    IF n>0 THEN RAISE EXCEPTION '% row numbers clash in %', n, r.t; END IF;
    EXECUTE format('CREATE TRIGGER next_row BEFORE INSERT ON %s FOR EACH ROW EXECUTE FUNCTION {A}.next_row(%s)', r.t, r.h); END LOOP; END $$;
CREATE FUNCTION {A}.news_links() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  DELETE FROM {c}.news_scholar WHERE news_id=NEW.news_id;
  INSERT INTO {c}.news_scholar SELECT NEW.news_id, x[1], n FROM regexp_matches(coalesce(NEW.scholar_id,''),'{PREFIX}\\d+','g') WITH ORDINALITY m(x,n)
    WHERE x[1] IN (SELECT scholar_id FROM {c}.scholar) ON CONFLICT DO NOTHING;
  RETURN NULL; END $$;
CREATE TRIGGER news_links AFTER INSERT OR UPDATE OF scholar_id ON {c}.news FOR EACH ROW EXECUTE FUNCTION {A}.news_links();
{keep}
-- {{"head":[rows above the data], "rows":{{"5":[...]}}, "calc":[calculated positions]}}. Worksheets without a table come from the archive.
CREATE FUNCTION {A}.worksheet(t text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog SET timezone='Pacific/Honolulu' SET datestyle='ISO, YMD' AS $$
DECLARE s record; sel text; hd jsonb; res jsonb; calc jsonb; wh text:='true'; j text:=''; n text:='x.sheet_row'; h int; BEGIN
  SELECT * INTO s FROM {A}.sheet_tab WHERE tab=t;
  IF NOT FOUND THEN
    h:=CASE WHEN {'false' if c != 'solomon' else 'true'} THEN 1 ELSE 4 END;
    SELECT (SELECT jsonb_agg(coalesce(r.displayed,'[]') ORDER BY i) FROM generate_series(1,h) i LEFT JOIN {c}_archive.sheet_row r ON r.tab=t AND r.sheet_row=i), coalesce((SELECT jsonb_object_agg(sheet_row,displayed) FROM {c}_archive.sheet_row WHERE tab=t AND sheet_row>h),'{{}}') INTO hd,res;
    IF NOT EXISTS (SELECT 1 FROM {c}_archive.sheet_row WHERE tab=t) THEN RAISE EXCEPTION 'unknown worksheet %', t; END IF;
    RETURN jsonb_build_object('head',hd,'rows',res,'calc','[]'::jsonb,'fixed',true); END IF;
  SELECT coalesce(jsonb_agg(position) FILTER (WHERE column_name IS NULL),'[]') INTO calc FROM {A}.sheet_column WHERE tab=t;
  IF s.roster<>'' THEN j:=' JOIN {c}.scholar_summary z ON z.scholar_id=x.scholar_id';
    IF s.roster='part' THEN n:='coalesce(pr.sheet_row,x.sheet_row)'; j:=j||' LEFT JOIN {A}.part_row pr ON pr.scholar_id=x.scholar_id'; wh:='(x.roster=''part'' OR pr.scholar_id IS NOT NULL)'; ELSE wh:='x.roster=''core'''; END IF;
  ELSIF s.table_name='{c}.institution' THEN j:=' LEFT JOIN {c}.institution_summary z ON z.sheet_row=x.sheet_row';
  ELSIF calc<>'[]' THEN j:=' LEFT JOIN {c}.scholar z ON z.scholar_id=x.scholar_id'; END IF;
  SELECT string_agg(coalesce(k.shown,''''''),',' ORDER BY p), s.title||jsonb_build_array(jsonb_agg(coalesce(k.header,'') ORDER BY p)) INTO sel,hd FROM generate_series(1,(SELECT max(position) FROM {A}.sheet_column WHERE tab=t)) p LEFT JOIN {A}.sheet_column k ON k.tab=t AND k.position=p;
  EXECUTE format('SELECT coalesce(jsonb_object_agg(%s, to_jsonb(ARRAY[%s]::text[])),''{{}}'') FROM %s x%s WHERE %s', n, sel, s.table_name, j, wh) INTO res;
  RETURN jsonb_build_object('head',hd,'rows',res,'calc',calc); END $$;
CREATE FUNCTION {A}.workbook(tabs text[]) RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$ SELECT jsonb_object_agg(t, {A}.worksheet(t)) FROM unnest(tabs) t $$;

-- save cells of one row: {{"6":"Female"}}. Creates the record when the row is new.
CREATE FUNCTION {A}.save_row(t text, r int, cells jsonb) RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog SET timezone='Pacific/Honolulu' SET datestyle='ISO, YMD' AS $$
DECLARE s record; wh text; cols text; vals text; sets text; found_row boolean; bad text; BEGIN
  SELECT * INTO s FROM {A}.sheet_tab WHERE tab=t;
  IF NOT FOUND OR r<=s.header_row THEN RAISE EXCEPTION 'cannot save to % row %', t, r; END IF;
  wh:=CASE s.roster WHEN '' THEN 'sheet_row=$1' WHEN 'core' THEN 'sheet_row=$1 AND roster=''core''' ELSE '((sheet_row=$1 AND roster=''part'') OR scholar_id=(SELECT scholar_id FROM {A}.part_row WHERE sheet_row=$1))' END;
  SELECT string_agg(k,', ') INTO bad FROM jsonb_object_keys(cells) k WHERE cells->>k<>'' AND NOT EXISTS (SELECT 1 FROM {A}.sheet_column WHERE tab=t AND position=k::int);
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'no such column in %: %', t, bad; END IF;
  EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %s)', s.table_name, wh) INTO found_row USING r;
  SELECT string_agg(quote_ident(m.column_name),',' ORDER BY m.position), string_agg(format('nullif(%L,'''')::%s', e.value, format_type(a.atttypid,a.atttypmod)),',' ORDER BY m.position),
         string_agg(format('%I=nullif(%L,'''')::%s', m.column_name, e.value, format_type(a.atttypid,a.atttypmod)),',' ORDER BY m.position)
    INTO cols,vals,sets FROM jsonb_each_text(cells) e JOIN {A}.sheet_column m ON m.tab=t AND m.position=e.key::int JOIN pg_attribute a ON a.attrelid=s.table_name::regclass AND a.attname=m.column_name;
  IF cols IS NULL THEN RETURN; END IF;
  IF found_row THEN EXECUTE format('UPDATE %s SET %s WHERE %s', s.table_name, sets, wh) USING r;
  ELSE EXECUTE format('INSERT INTO %s (%s,sheet_row%s) VALUES (%s,$1%s)', s.table_name, cols, CASE WHEN s.roster<>'' THEN ',roster' ELSE '' END, vals, CASE WHEN s.roster<>'' THEN ','||quote_literal(s.roster) ELSE '' END) USING r; END IF; END $$;

-- what the dashboard refresh and the Regional dashboard read
CREATE FUNCTION {A}.export_info() RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('name','Pacific Scholars Database (Supabase)',
   'modifiedTime', (SELECT to_char(coalesce(max(changed_at) FILTER (WHERE table_name LIKE '{c}.%'),(SELECT max(sheet_modified) FROM {c}_archive.source_file)) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') FROM {c}_archive.change_history),
   'counts', jsonb_build_object('scholars',(SELECT count(*) FROM {c}.scholar WHERE roster='core'),'publications',(SELECT count(*) FROM {c}.publication),'degrees',(SELECT count(*) FROM {c}.degree),'authorship',(SELECT count(*) FROM {c}.authorship)),
   'tabs', (SELECT jsonb_agg(tab ORDER BY tab) FROM {A}.sheet_tab WHERE table_name LIKE '{c}.%' AND tab !~* '(submission|submissio|follow-up|reconciliation|audit|dictionary)$')||'{EXTRA}'::jsonb) $$;
CREATE FUNCTION {A}.export() RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$ SELECT i||jsonb_build_object('tabs',{A}.workbook(ARRAY(SELECT jsonb_array_elements_text(i->'tabs')))) {LIVE}FROM {A}.export_info() i $$;

CREATE ROLE {c}_service NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE;
GRANT {c}_service TO postgres;
GRANT USAGE ON SCHEMA {c},{c}_intake,{c}_audit,{c}_archive,{A} TO {c}_service;
GRANT SELECT ON ALL TABLES IN SCHEMA {c},{c}_intake,{c}_audit,{A} TO {c}_service;
GRANT SELECT ON {c}_archive.sheet_row, {c}_archive.source_file TO {c}_service;
GRANT SELECT (changed_at,table_name) ON {c}_archive.change_history TO {c}_service;
GRANT INSERT,UPDATE ON {','.join(dict.fromkeys(write))},{A}.setting,{A}.file,{A}.reviewer TO {c}_service;
GRANT INSERT ON {audit}, {A}.admin_key TO {c}_service;
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT tablename t FROM pg_tables WHERE schemaname='{A}' LOOP EXECUTE format('ALTER TABLE {A}.%I ENABLE ROW LEVEL SECURITY', r.t); END LOOP;
  FOR r IN SELECT schemaname s, tablename t FROM pg_tables WHERE schemaname IN ('{c}','{c}_intake','{c}_audit','{A}') LOOP EXECUTE format('CREATE POLICY {c}_service_all ON %I.%I TO {c}_service USING (true) WITH CHECK (true)', r.s, r.t); END LOOP;
  CREATE POLICY {c}_service_read ON {c}_archive.sheet_row FOR SELECT TO {c}_service USING (tab IN ('Lookups','Public Export Config','M>PhD mobility','M>PhD Mobility','Study Pathways'));
  CREATE POLICY {c}_service_read ON {c}_archive.source_file FOR SELECT TO {c}_service USING (true);
  CREATE POLICY {c}_service_read ON {c}_archive.change_history FOR SELECT TO {c}_service USING (true);
END $$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA {A} FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA {A} TO {c}_service;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA {c} TO {c}_service;
-- lets the weekly backup login read the records; the two tables that hold sign-in keys are left out
GRANT USAGE ON SCHEMA {c},{A},{c}_intake,{c}_archive,{c}_audit TO fiji_backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA {c},{A},{c}_intake,{c}_archive,{c}_audit TO fiji_backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA {c},{A},{c}_intake,{c}_archive,{c}_audit TO fiji_backup_reader;
REVOKE ALL ON {A}.admin_key,{A}.setting FROM fiji_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA {c},{c}_intake,{c}_archive,{c}_audit GRANT SELECT ON TABLES TO fiji_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA {c},{A},{c}_intake,{c}_archive,{c}_audit GRANT SELECT ON SEQUENCES TO fiji_backup_reader;
COMMIT;
"""
open(out, 'w').write(sql)
print(c, 'worksheets', len(T), 'added', [x.split('COLUMN')[1] for x in add], 'new headings', len(new_map), 'writes', dict.fromkeys(write).keys(), 'keep' if keep else '')
