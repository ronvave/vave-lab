-- Cook Islands on Supabase: worksheets rebuilt from the tables, saves written back to the tables.
BEGIN;
CREATE SCHEMA cook_app;
CREATE TABLE cook_app.setting (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE cook_app.admin_key (only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one), salt text NOT NULL, hash text NOT NULL, confirmed_at timestamptz NOT NULL DEFAULT now());
COMMENT ON TABLE cook_app.admin_key IS 'Salted hash of the Admin secret. The secret itself is never stored.';
CREATE TABLE cook_app.reviewer (email text PRIMARY KEY CHECK (email=lower(email)), google_sub text NOT NULL UNIQUE, role text NOT NULL CHECK (role IN ('owner','admin')), active boolean NOT NULL DEFAULT true, added_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE cook_app.file (file_id text PRIMARY KEY, name text NOT NULL, mime text NOT NULL, size integer NOT NULL, content bytea NOT NULL, public boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
INSERT INTO cook_app.setting(key,value) VALUES ('SIGNING_KEY', md5(gen_random_uuid()::text)||md5(gen_random_uuid()::text)),('WRITE_ENABLED','true'),('COOK_PUBLIC_SUBMISSIONS_ENABLED','true');

-- columns the Admin and event form use that the Sheet had not needed yet
ALTER TABLE cook.scholar ADD COLUMN preferred_given_names text;
ALTER TABLE cook.news ADD COLUMN event_details text, ADD COLUMN event_status text, ADD COLUMN recording_url text, ADD COLUMN flyer_url text;
INSERT INTO cook_archive.column_map(tab,column_position,header,table_name,column_name,handling) VALUES
('Scholars',63,'Preferred Given Names','cook.scholar','preferred_given_names','stored as text'),
('News',20,'Event Details','cook.news','event_details','stored as text'),('News',21,'Event Status','cook.news','event_status','stored as text'),
('News',22,'Recording URL','cook.news','recording_url','stored as text'),('News',23,'Flyer URL','cook.news','flyer_url','stored as text');
ALTER TABLE cook.scholar ALTER scholar_share_token SET DEFAULT substr(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),1,40);
CREATE UNIQUE INDEX ON cook.scholar (scholar_share_token);
-- these were typed in Hawaii time but loaded as UTC
UPDATE cook_intake.news_submission SET submitted_at=submitted_at+interval '10 hours', reviewed_at=reviewed_at+interval '10 hours';

-- history shows the person signed in, not just the database login
CREATE OR REPLACE FUNCTION cook_archive.record_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE o jsonb; n jsonb; BEGIN
  IF TG_OP<>'INSERT' THEN o:=to_jsonb(OLD); END IF; IF TG_OP<>'DELETE' THEN n:=to_jsonb(NEW); END IF;
  IF o IS DISTINCT FROM n THEN INSERT INTO cook_archive.change_history(changed_by,table_name,record_id,operation,old_row,new_row)
    VALUES (coalesce(nullif(current_setting('cook_app.actor',true),''),session_user), TG_TABLE_SCHEMA||'.'||TG_TABLE_NAME, coalesce(n,o)->>TG_ARGV[0], TG_OP, o, n); END IF; RETURN NULL; END $$;

-- new records get the next row number, so they appear after the existing ones
CREATE FUNCTION cook_app.next_row() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.sheet_row IS NULL THEN
    EXECUTE format('SELECT greatest(coalesce(max(sheet_row),0),4)+1 FROM %I.%I', TG_TABLE_SCHEMA, TG_TABLE_NAME) INTO NEW.sheet_row;
  END IF; RETURN NEW; END $$;
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT DISTINCT split_part(table_name,'.',1) s, split_part(table_name,'.',2) t FROM cook_archive.column_map WHERE table_name IS NOT NULL LOOP
    EXECUTE format('CREATE TRIGGER next_row BEFORE INSERT ON %I.%I FOR EACH ROW EXECUTE FUNCTION cook_app.next_row()', r.s, r.t); END LOOP; END $$;
CREATE FUNCTION cook_app.news_links() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  DELETE FROM cook.news_scholar WHERE news_id=NEW.news_id;
  INSERT INTO cook.news_scholar SELECT NEW.news_id, x[1], n FROM regexp_matches(coalesce(NEW.scholar_id,''),'COK-S\d+','g') WITH ORDINALITY m(x,n)
    WHERE x[1] IN (SELECT scholar_id FROM cook.scholar) ON CONFLICT DO NOTHING;
  RETURN NULL; END $$;
CREATE TRIGGER news_links AFTER INSERT OR UPDATE OF scholar_id ON cook.news FOR EACH ROW EXECUTE FUNCTION cook_app.news_links();

-- {"head":[row1..row4], "rows":{"5":[...]}, "calc":[positions that are calculated]}
CREATE FUNCTION cook_app.worksheet(t text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog SET timezone='Pacific/Honolulu' SET datestyle='ISO, YMD' AS $$
DECLARE tb text; sel text; w int; hd jsonb; out jsonb; calc jsonb; wh text:='true'; j text:=''; BEGIN
  SELECT max(table_name), max(column_position), coalesce(jsonb_agg(column_position) FILTER (WHERE column_name IS NULL),'[]') INTO tb,w,calc FROM cook_archive.column_map WHERE tab=t;
  IF tb IS NULL THEN RAISE EXCEPTION 'unknown worksheet %', t; END IF;
  IF tb='cook.scholar' THEN wh:=format('x.roster=%L', CASE WHEN t LIKE 'Part-%' THEN 'part' ELSE 'core' END); j:=' JOIN cook.scholar_summary z ON z.scholar_id=x.scholar_id';
  ELSIF tb='cook.institution' THEN j:=' LEFT JOIN cook.institution_summary z ON z.sheet_row=x.sheet_row';
  ELSIF EXISTS (SELECT 1 FROM cook_archive.column_map WHERE tab=t AND column_name IS NULL) THEN j:=' LEFT JOIN cook.scholar z ON z.scholar_id=x.scholar_id'; END IF;
  SELECT string_agg(CASE WHEN m.tab IS NULL THEN '''''' WHEN m.column_name IS NULL THEN format('coalesce(z.%I::text,'''')', lower(btrim(regexp_replace(m.header,'[^A-Za-z0-9]+','_','g'),'_'))) ELSE
     CASE a.atttypid WHEN 'boolean'::regtype THEN format('CASE x.%I WHEN true THEN %L WHEN false THEN %L ELSE '''' END', m.column_name, CASE WHEN m.handling LIKE '%/TRUE%' THEN 'TRUE' ELSE 'Yes' END, CASE WHEN m.handling LIKE '%/TRUE%' THEN 'FALSE' ELSE 'No' END)
       WHEN 'timestamptz'::regtype THEN format('coalesce(to_char(x.%I,''YYYY-MM-DD HH24:MI:SS''),'''')', m.column_name)
       ELSE format('coalesce(x.%I::text,'''')', m.column_name) END END, ',' ORDER BY p)
   INTO sel FROM generate_series(1,w) p LEFT JOIN cook_archive.column_map m ON m.tab=t AND m.column_position=p LEFT JOIN pg_attribute a ON a.attrelid=tb::regclass AND a.attname=m.column_name;
  SELECT jsonb_build_array(coalesce((SELECT displayed FROM cook_archive.sheet_row WHERE tab=t AND sheet_row=1),'[]'),coalesce((SELECT displayed FROM cook_archive.sheet_row WHERE tab=t AND sheet_row=2),'[]'),coalesce((SELECT displayed FROM cook_archive.sheet_row WHERE tab=t AND sheet_row=3),'[]'),
     (SELECT jsonb_agg(CASE WHEN m.header LIKE 'Unlabelled column %' THEN '' ELSE coalesce(m.header,'') END ORDER BY p) FROM generate_series(1,w) p LEFT JOIN cook_archive.column_map m ON m.tab=t AND m.column_position=p)) INTO hd;
  EXECUTE format('SELECT coalesce(jsonb_object_agg(x.sheet_row, to_jsonb(ARRAY[%s]::text[])),''{}'') FROM %s x%s WHERE %s', sel, tb, j, wh) INTO out;
  RETURN jsonb_build_object('head',hd,'rows',out,'calc',calc); END $$;

CREATE FUNCTION cook_app.workbook(tabs text[]) RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$ SELECT jsonb_object_agg(t, cook_app.worksheet(t)) FROM unnest(tabs) t $$;

-- save cells of one row: {"6":"Female"}. Creates the record when the row is new.
CREATE FUNCTION cook_app.save_row(t text, r int, cells jsonb) RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog SET timezone='Pacific/Honolulu' SET datestyle='ISO, YMD' AS $$
DECLARE tb text; wh text:=''; cols text; vals text; sets text; found_row boolean; bad text; BEGIN
  SELECT max(table_name) INTO tb FROM cook_archive.column_map WHERE tab=t;
  IF tb IS NULL OR r<5 THEN RAISE EXCEPTION 'cannot save to % row %', t, r; END IF;
  IF tb='cook.scholar' THEN wh:=format(' AND roster=%L', CASE WHEN t LIKE 'Part-%' THEN 'part' ELSE 'core' END); END IF;
  SELECT string_agg(k,', ') INTO bad FROM jsonb_object_keys(cells) k WHERE cells->>k<>'' AND NOT EXISTS (SELECT 1 FROM cook_archive.column_map WHERE tab=t AND column_position=k::int);
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'no such column in %: %', t, bad; END IF;
  EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE sheet_row=$1%s)', tb, wh) INTO found_row USING r;
  SELECT string_agg(quote_ident(m.column_name),',' ORDER BY m.column_position), string_agg(format('nullif(%L,'''')::%s', e.value, format_type(a.atttypid,a.atttypmod)),',' ORDER BY m.column_position),
         string_agg(format('%I=nullif(%L,'''')::%s', m.column_name, e.value, format_type(a.atttypid,a.atttypmod)),',' ORDER BY m.column_position)
    INTO cols,vals,sets FROM jsonb_each_text(cells) e JOIN cook_archive.column_map m ON m.tab=t AND m.column_position=e.key::int JOIN pg_attribute a ON a.attrelid=tb::regclass AND a.attname=m.column_name;
  IF cols IS NULL THEN RETURN; END IF;
  IF found_row THEN EXECUTE format('UPDATE %s SET %s WHERE sheet_row=$1%s', tb, sets, wh) USING r;
  ELSE EXECUTE format('INSERT INTO %s (%s,sheet_row%s) VALUES (%s,$1%s)', tb, cols, CASE WHEN tb='cook.scholar' THEN ',roster' ELSE '' END, vals, CASE WHEN tb='cook.scholar' THEN CASE WHEN t LIKE 'Part-%' THEN ',''part''' ELSE ',''core''' END ELSE '' END) USING r; END IF; END $$;

-- what the dashboard refresh and the Regional dashboard read
CREATE FUNCTION cook_app.export() RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('name','Pacific Scholars Database (Supabase)',
   'modifiedTime', (SELECT to_char(coalesce(max(changed_at) FILTER (WHERE table_name LIKE 'cook.%'),(SELECT max(sheet_modified) FROM cook_archive.source_file)) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') FROM cook_archive.change_history),
   'counts', jsonb_build_object('scholars',(SELECT count(*) FROM cook.scholar WHERE roster='core'),'publications',(SELECT count(*) FROM cook.publication),'degrees',(SELECT count(*) FROM cook.degree),'authorship',(SELECT count(*) FROM cook.authorship)),
   'tabs', cook_app.workbook((SELECT array_agg(DISTINCT tab) FROM cook_archive.column_map WHERE table_name LIKE 'cook.%' AND tab<>'Source Register'))) $$;

-- limited role the web function switches to
CREATE ROLE cook_service NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE;
GRANT cook_service TO postgres;
GRANT USAGE ON SCHEMA cook,cook_intake,cook_audit,cook_archive,cook_app TO cook_service;
GRANT SELECT ON ALL TABLES IN SCHEMA cook,cook_intake,cook_audit,cook_app TO cook_service;
GRANT SELECT ON cook_archive.column_map, cook_archive.sheet_row, cook_archive.source_file TO cook_service;
GRANT SELECT (changed_at,table_name) ON cook_archive.change_history TO cook_service;
GRANT INSERT,UPDATE ON cook.scholar,cook.degree,cook.position,cook.publication,cook.authorship,cook.research_geography,cook.news,cook_intake.news_submission,cook_intake.scholar_profile_submission,cook_intake.publication_geography_submission,cook_intake.submission_blocklist,cook_app.setting,cook_app.file,cook_app.reviewer TO cook_service;
GRANT INSERT ON cook_audit.change_log, cook_app.admin_key TO cook_service;
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT schemaname s, tablename t FROM pg_tables WHERE schemaname='cook_app' LOOP EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', r.s, r.t); END LOOP;
  FOR r IN SELECT schemaname s, tablename t FROM pg_tables WHERE schemaname IN ('cook','cook_intake','cook_audit','cook_app') LOOP EXECUTE format('CREATE POLICY cook_service_all ON %I.%I TO cook_service USING (true) WITH CHECK (true)', r.s, r.t); END LOOP;
  CREATE POLICY cook_service_read ON cook_archive.column_map FOR SELECT TO cook_service USING (true);
  CREATE POLICY cook_service_read ON cook_archive.sheet_row FOR SELECT TO cook_service USING (sheet_row<=4);
  CREATE POLICY cook_service_read ON cook_archive.source_file FOR SELECT TO cook_service USING (true);
  CREATE POLICY cook_service_read ON cook_archive.change_history FOR SELECT TO cook_service USING (true);
END $$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA cook_app FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA cook_app TO cook_service;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA cook TO cook_service;
COMMIT;
