-- Pacific connections, Delete scholar, Recently deleted and Move for the country Admins.
-- One list per person, shared by every country. Only the scholar-links function (Owner sign-in) can run these.
create schema if not exists scholar_links;
revoke all on schema scholar_links from public;

create table if not exists scholar_links.person (
  person_id uuid primary key default gen_random_uuid(), name text not null,
  updated_at timestamptz not null default now(), updated_by text);
create table if not exists scholar_links.record (        -- which country records are this person
  country text not null, scholar_id text not null, person_id uuid not null references scholar_links.person on delete cascade,
  primary key (country, scholar_id));
create table if not exists scholar_links.connection (    -- rank 1 is home
  person_id uuid not null references scholar_links.person on delete cascade, rank int not null check (rank between 1 and 15),
  place text not null, kind text not null, source_url text, note text,
  primary key (person_id, rank), unique (person_id, place));
create table if not exists scholar_links.removed (       -- full copy of everything taken out
  removed_id uuid primary key default gen_random_uuid(), country text not null, scholar_id text not null, name text not null,
  what text not null check (what in ('Deleted','Moved')), moved_to text, reason text, counts jsonb not null, snapshot jsonb not null,
  removed_at timestamptz not null default now(), removed_by text not null, restored_at timestamptz, restored_by text);
alter table scholar_links.person enable row level security;
alter table scholar_links.record enable row level security;
alter table scholar_links.connection enable row level security;
alter table scholar_links.removed enable row level security;
grant usage on schema scholar_links to fiji_backup_reader;
grant select on all tables in schema scholar_links to fiji_backup_reader;

create or replace function scholar_links.fold(t text) returns text language sql immutable set search_path='' as $$
  select regexp_replace(btrim(regexp_replace(regexp_replace(lower(regexp_replace(normalize(coalesce(t,''),NFD), '[\u0300-\u036f\u2018\u2019\u02bb\u02bc''`]', '', 'g')), '&', ' and ', 'g'), '[^[:alnum:]]+', ' ', 'g')), '^the ', '') $$;

create or replace function scholar_links.word_of(code text) returns text language sql immutable set search_path='' as $$
  select ('{"FJI":"fiji","TON":"tonga","COK":"cook","WSM":"samoa","ASM":"asm","SLB":"solomon","VUT":"vanuatu","PNG":"png","FSM":"fsm","HAW":"hawaii","NZL":"nz","KIR":"kiribati","MHL":"marshall","NRO":"naoero","PLW":"palau","TUV":"tuvalu"}'::jsonb)->>code $$;

-- Countries where Delete and Move work so far, with each country's own wording.
create or replace function scholar_links.setup(code text) returns jsonb language sql immutable set search_path='' as $$
  select ('{
   "KIR":{"name":"Kiribati","lock":20261242,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["KIR-CHG-",6],
     "new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified"},
     "ids":{"scholar":["KIR-S",4],"degree":["KIR-D",4],"publication":["KIR-P",6],"authorship":["KIR-AUTH-BIB-",5],"position":["KIR-POS-",5],"award":["KIR-AWD",4],"funding":["KIR-FUND",4],"non_completed_degree":["KIR-NCD",4],"news":["KIR-NEWS",4]}},
   "TUV":{"name":"Tuvalu","lock":20261241,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["TUV-CHG",4],
     "new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified Indigenous scholar"},
     "ids":{"scholar":["TUV-S",4],"degree":["TUV-D",4],"publication":["TUV-P",6],"authorship":["TUV-AUTH-BIB-",5],"position":["TUV-POS-",5],"award":["TUV-AWD",4],"funding":["TUV-FUND",4],"non_completed_degree":["TUV-NCD",4],"news":["TUV-NEWS",4]}},
   "WSM":{"name":"Samoa","lock":20261234,"phd":"PhD","high":"PhD","pro":"PhD","male":"Tāne","female":"Fafine","alive":"Alive","chg":["WSM-CHG",4],
     "new":{"review_status":"Verified","roster_tier":"Indigenous Samoan","inclusion_status":"Included","samoan_status":"Verified","identity_verification_status":"Verified"},
     "ids":{"scholar":["WSM-S",4],"degree":["WSM-DEG",4],"publication":["WSM-PUB",4],"authorship":["WSM-AUTH",4],"position":["WSM-POS",4],"award":["WSM-AWD",4],"funding":["WSM-FND",4],"non_completed_degree":["WSM-NCD",4],"news":["WSM-NEWS",4]}}
  }'::jsonb)->code $$;

create or replace function scholar_links.pk(tbl text) returns text language sql stable set search_path='' as $$
  select a.attname::text from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=i.indkey[0] where i.indrelid=tbl::regclass and i.indisprimary $$;

-- The highest number a country has used, counting records now in Recently deleted, so an ID is never given to someone else.
create or replace function scholar_links.last_number(word text, tbl text, stem text) returns bigint language plpgsql stable security definer set search_path='' as $$
declare n bigint; key text := scholar_links.pk(word||'.'||tbl);
begin
  execute format('select greatest(coalesce(max(case when starts_with(%1$I,$1) and substr(%1$I,length($1)+1) ~ ''^[0-9]{1,8}$'' then substr(%1$I,length($1)+1)::bigint end),0),
    (select coalesce(max(substr(x->>$2,length($1)+1)::bigint),0) from scholar_links.removed r, jsonb_array_elements(coalesce(r.snapshot->''rows''->$3,''[]'')) x where r.country=$4 and starts_with(x->>$2,$1) and substr(x->>$2,length($1)+1) ~ ''^[0-9]{1,8}$'')) from %2$I.%3$I', key, word, tbl)
    into n using stem, key, tbl, (select c from unnest(array['FJI','TON','COK','WSM','ASM','SLB','VUT','PNG','FSM','HAW','NZL','KIR','MHL','NRO','PLW','TUV']) c where scholar_links.word_of(c)=word);
  return n;
end $$;

create or replace function scholar_links.next_id(code text, tbl text) returns text language plpgsql set search_path='' as $$
declare i jsonb := scholar_links.setup(code)->'ids'->tbl; n text;
begin n := (scholar_links.last_number(scholar_links.word_of(code), tbl, i->>0)+1)::text; return (i->>0)||lpad(n, greatest((i->>1)::int,length(n)), '0'); end $$;

create or replace function scholar_links.put(word text, tbl text, r jsonb) returns void language plpgsql set search_path='' as $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ',') into cols from information_schema.columns
    where table_schema=word and table_name=tbl and is_generated='NEVER' and r ? column_name::text and r->column_name::text <> 'null'::jsonb;
  execute format('insert into %1$I.%2$I (%3$s) select %3$s from jsonb_populate_record(null::%1$I.%2$I,$1)', word, tbl, cols) using r;
end $$;

create or replace function scholar_links.log(code text, sid text, field text, detail text, why text, actor text) returns void language plpgsql set search_path='' as $$
declare w text := scholar_links.word_of(code); c jsonb := scholar_links.setup(code)->'chg'; n text; r jsonb; at timestamptz := now();
begin
  execute format('select (coalesce(max(substr(change_id,length($1)+1)::int),0)+1)::text from %I.change_log where starts_with(change_id,$1) and substr(change_id,length($1)+1) ~ ''^[0-9]{1,8}$''', w||'_audit') into n using c->>0;
  n := (c->>0)||lpad(n, greatest((c->>1)::int,length(n)), '0');
  r := case when code='WSM' then jsonb_build_object('change_id',n,'timestamp_utc',to_char(at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'editor',actor,'sheet','Scholars','row_key_stable_id',sid,'field',field,'new_value',detail,'reason',why)
    else jsonb_build_object('change_id',n,'changed_at_utc',to_char(at at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC','changed_by',actor,'entity_type','Scholar','entity_id',sid,'field_action',field,'new_value',detail,'source_reason',why,'deployment_version','scholar-links','sheet','Scholars') end;
  perform scholar_links.put(w||'_audit','change_log',r);
end $$;

create or replace function scholar_links.begin_work(codes text[], actor text) returns void language plpgsql set search_path='' as $$
declare k bigint; c text;
begin
  for k in select (scholar_links.setup(x)->>'lock')::bigint from unnest(codes) x order by 1 loop perform pg_advisory_xact_lock(k); end loop;
  foreach c in array codes loop perform set_config(scholar_links.word_of(c)||'_app.actor', actor, true); end loop;
end $$;

-- Takes one scholar out of one country and keeps a full copy. Returns the counts.
create or replace function scholar_links.take_out(code text, sid text, what text, moved_to text, why text, actor text) returns jsonb language plpgsql set search_path='' as $$
declare w text := scholar_links.word_of(code); me jsonb; nm text; t text; key text; rs jsonb; keep jsonb := '{}'; relink jsonb := '[]'; before jsonb := '[]'; pubs text[]; gone text[]; other text; f record; n record; ids text[]; names text[]; pos int; shown text; counts jsonb; who uuid; links jsonb;
begin
  execute format('select to_jsonb(s) from %I.scholar s where scholar_id=$1 for update', w) into me using sid;
  if me is null then raise exception 'This scholar is no longer in this database.' using errcode='P0001'; end if;
  nm := me->>'scholar_name';
  execute format('select coalesce(array_agg(distinct p),''{}'') from (select publication_id p from %1$I.authorship where scholar_id=$1 union select thesis_publication_id from %1$I.degree where scholar_id=$1 union select thesis_publication_id from %1$I.non_completed_degree where scholar_id=$1 union select publication_id from %1$I.research_geography where scholar_id=$1) x where p is not null', w) into pubs using sid;
  -- Links from forms and evidence lists are cleared, not deleted.
  for f in select c.conrelid::regclass::text rel, a.attname::text col, ns.nspname s, cl.relname::text tn from pg_constraint c join pg_class cl on cl.oid=c.conrelid join pg_namespace ns on ns.oid=cl.relnamespace
      join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] where c.contype='f' and c.confrelid=(w||'.scholar')::regclass loop
    if f.s in (w||'_intake', w||'_audit') then
      key := scholar_links.pk(f.rel);
      execute format('select coalesce(jsonb_agg(jsonb_build_object(''t'',%L,''k'',%I,''c'',%L)),''[]'') from %s where %I=$1', f.rel, key, f.col, f.rel, f.col) into rs using sid;
      relink := relink || rs; execute format('update %s set %2$I=null where %2$I=$1', f.rel, f.col) using sid;
    elsif f.s=w||'_app' then
      execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from %s x where %I=$1', f.rel, f.col) into rs using sid;
      keep := keep || jsonb_build_object('part_row', rs); execute format('delete from %s where %I=$1', f.rel, f.col) using sid;
    end if;
  end loop;
  -- News: a story only about this scholar goes; a shared story stays for the others.
  for n in execute format('select to_jsonb(x) r from %I.news x where scholar_id ~ $1', w) using '(^|[^A-Za-z0-9])'||sid||'([^0-9]|$)' loop
    ids := array(select m[1] from regexp_matches(n.r->>'scholar_id','[A-Z]+-[A-Z]+[0-9]+','g') m); pos := array_position(ids, sid);
    execute format('delete from %I.news_scholar where news_id=$1 and scholar_id=$2', w) using n.r->>'news_id', sid;
    if array_length(ids,1)=1 then
      keep := jsonb_set(keep, '{news}', coalesce(keep->'news','[]')||n.r); execute format('delete from %I.news where news_id=$1', w) using n.r->>'news_id';
    else
      before := before || jsonb_build_object('t','news','id',n.r->>'news_id','row',n.r);
      shown := n.r->>'scholar_display_name'; names := regexp_split_to_array(coalesce(shown,''), ',\s+and\s+|,\s+|\s+and\s+|\s+&\s+');
      if array_length(names,1)=array_length(ids,1) then names := names[:pos-1]||names[pos+1:]; shown := case when array_length(names,1)=1 then names[1] else array_to_string(names[:array_length(names,1)-1],', ')||' and '||names[array_length(names,1)] end; end if;
      execute format('update %I.news set scholar_id=$2, scholar_display_name=$3 where news_id=$1', w) using n.r->>'news_id', array_to_string(array_remove(ids,sid),'; '), shown;
    end if;
  end loop;
  foreach t in array array['award','funding','non_completed_degree','degree','milestone','position','authorship'] loop
    if to_regclass(w||'.'||t) is null then continue; end if;
    execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from %I.%I x where scholar_id=$1', w, t) into rs using sid;
    if rs<>'[]' then keep := keep || jsonb_build_object(t, rs); execute format('delete from %I.%I where scholar_id=$1', w, t) using sid; end if;
  end loop;
  -- Publications nobody else in this database is linked to go too.
  other := case when to_regclass(w||'.researcher_authorship') is null then '' else format(' and not exists(select 1 from %I.researcher_authorship a where a.publication_id=p.publication_id)', w) end;
  execute format('select coalesce(array_agg(publication_id),''{}'') from %1$I.publication p where publication_id=any($1) and not exists(select 1 from %1$I.authorship a where a.publication_id=p.publication_id) and not exists(select 1 from %1$I.degree d where d.thesis_publication_id=p.publication_id)
     and not exists(select 1 from %1$I.non_completed_degree d where d.thesis_publication_id=p.publication_id) and not exists(select 1 from %1$I.award d where d.related_publication_id=p.publication_id)', w)||other into gone using pubs;
  execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from %I.research_geography x where publication_id=any($1) or (scholar_id=$2 and publication_id is null)', w) into rs using gone, sid;
  if rs<>'[]' then keep := keep||jsonb_build_object('research_geography',rs); execute format('delete from %I.research_geography where publication_id=any($1) or (scholar_id=$2 and publication_id is null)', w) using gone, sid; end if;
  -- Study places of a shared publication are handed to the next linked author.
  for n in execute format('select to_jsonb(x) r from %I.research_geography x where scholar_id=$1', w) using sid loop
    before := before || jsonb_build_object('t','research_geography','id',n.r->>'geography_record_id','row',n.r);
    execute format('update %1$I.research_geography g set scholar_id=(select a.scholar_id from %1$I.authorship a where a.publication_id=g.publication_id and a.scholar_id is not null order by a.author_position nulls last, a.authorship_id limit 1) where geography_record_id=$1', w) using n.r->>'geography_record_id';
  end loop;
  execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from %I.publication x where publication_id=any($1)', w) into rs using gone;
  if rs<>'[]' then keep := keep||jsonb_build_object('publication',rs); execute format('delete from %I.publication where publication_id=any($1)', w) using gone; end if;
  if exists(select 1 from information_schema.columns where table_schema=w and table_name='publication' and column_name='verified_indigenous_lead') then
    for n in execute format('select to_jsonb(x) r from %1$I.publication x where publication_id=any($1) and verified_indigenous_lead and not exists(select 1 from %1$I.authorship a where a.publication_id=x.publication_id and a.is_first_author)', w) using pubs loop
      before := before || jsonb_build_object('t','publication','id',n.r->>'publication_id','row',n.r); execute format('update %I.publication set verified_indigenous_lead=false where publication_id=$1', w) using n.r->>'publication_id';
    end loop;
  end if;
  execute format('delete from %I.scholar where scholar_id=$1', w) using sid;
  delete from community.person where country=code and scholar_id=sid;
  keep := keep||jsonb_build_object('scholar',jsonb_build_array(me));
  -- A person with no record left anywhere loses the connections list too; the copy keeps it.
  select person_id into who from scholar_links.record where country=code and scholar_id=sid;
  if who is not null then
    links := jsonb_build_object('person',who,'list',(select coalesce(jsonb_agg(to_jsonb(c)-'person_id' order by rank),'[]') from scholar_links.connection c where person_id=who));
    delete from scholar_links.record where country=code and scholar_id=sid;
    if not exists(select 1 from scholar_links.record where person_id=who) then delete from scholar_links.person where person_id=who; end if;
  end if;
  counts := jsonb_build_object('degrees',jsonb_array_length(coalesce(keep->'degree','[]')),'positions',jsonb_array_length(coalesce(keep->'position','[]')),'links',jsonb_array_length(coalesce(keep->'authorship','[]')),
    'publications',cardinality(gone),'shared',greatest(cardinality(pubs)-cardinality(gone),0),'awards',jsonb_array_length(coalesce(keep->'award','[]')),'news',jsonb_array_length(coalesce(keep->'news','[]')),
    'sharedNews',(select count(*) from jsonb_array_elements(before) x where x->>'t'='news'));
  insert into scholar_links.removed(country,scholar_id,name,what,moved_to,reason,counts,snapshot,removed_by) values (code,sid,nm,what,moved_to,why,counts,jsonb_build_object('rows',keep,'before',before,'relink',relink,'links',links),actor);
  perform scholar_links.log(code,sid,what,nm||case when moved_to is null then '' else ' to '||moved_to end,why,actor);
  return counts;
end $$;

create or replace function scholar_links.bring_back(rid uuid, code text, actor text) returns jsonb language plpgsql set search_path='' as $$
declare r scholar_links.removed; w text := scholar_links.word_of(code); t text; x jsonb; clash boolean; key text; pid uuid; ids text;
begin
  select * into r from scholar_links.removed where removed_id=rid and country=code for update;
  if not found or r.restored_at is not null then raise exception 'This scholar is not in the Recently deleted list any more.' using errcode='P0001'; end if;
  foreach t in array array['scholar','publication','degree','non_completed_degree','position','milestone','award','funding','authorship','research_geography','news'] loop
    if to_regclass(w||'.'||t) is null then continue; end if; key := scholar_links.pk(w||'.'||t);
    for x in select jsonb_array_elements(coalesce(r.snapshot->'rows'->t,'[]')) loop
      execute format('select exists(select 1 from %I.%I where %I=$1)', w, t, key) into clash using x->>key;
      if clash then raise exception 'The record number % is in use again, so this scholar cannot be brought back automatically.', x->>key using errcode='P0001'; end if;
      perform scholar_links.put(w,t,x);
    end loop;
  end loop;
  for x in select jsonb_array_elements(coalesce(r.snapshot->'rows'->'part_row','[]')) loop perform scholar_links.put(w||'_app','part_row',x); end loop;
  for x in select jsonb_array_elements(r.snapshot->'before') loop
    if x->>'t'='news' then execute format('update %I.news set scholar_id=case when coalesce(scholar_id,'''')='''' then $2 else scholar_id||''; ''||$2 end, scholar_display_name=case when scholar_display_name is distinct from $3 then $3 else scholar_display_name end where news_id=$1 and coalesce(scholar_id,'''') !~ $4', w)
        using x->>'id', r.scholar_id, x->'row'->>'scholar_display_name', '(^|[^A-Za-z0-9])'||r.scholar_id||'([^0-9]|$)';
      execute format('update %I.news set scholar_id=$2 where news_id=$1 and (select array_agg(m[1] order by m[1]) from regexp_matches(scholar_id,''[A-Z]+-[A-Z]+[0-9]+'',''g'') m)=(select array_agg(m[1] order by m[1]) from regexp_matches($2,''[A-Z]+-[A-Z]+[0-9]+'',''g'') m)', w) using x->>'id', x->'row'->>'scholar_id';
    elsif x->>'t'='research_geography' then execute format('update %I.research_geography set scholar_id=$2 where geography_record_id=$1', w) using x->>'id', r.scholar_id;
    elsif x->>'t'='publication' then execute format('update %I.publication set verified_indigenous_lead=true where publication_id=$1', w) using x->>'id'; end if;
  end loop;
  for x in select jsonb_array_elements(r.snapshot->'relink') loop
    execute format('update %s set %2$I=$2 where %3$I=$1 and %2$I is null', (x->>'t')::regclass, x->>'c', scholar_links.pk(x->>'t')) using x->>'k', r.scholar_id;
  end loop;
  if jsonb_typeof(r.snapshot->'links')='object' then
    pid := (r.snapshot->'links'->>'person')::uuid;
    if not exists(select 1 from scholar_links.person where person_id=pid) then
      insert into scholar_links.person(person_id,name,updated_by) values (pid,r.name,actor);
      insert into scholar_links.connection select pid,(y->>'rank')::int,y->>'place',y->>'kind',y->>'source_url',y->>'note' from jsonb_array_elements(r.snapshot->'links'->'list') y;
    end if;
    insert into scholar_links.record values (code,r.scholar_id,pid) on conflict do nothing;
  end if;
  update scholar_links.removed set restored_at=now(), restored_by=actor where removed_id=rid;
  perform scholar_links.log(code,r.scholar_id,'Brought back',r.name,'Brought back from Recently deleted',actor);
  return jsonb_build_object('status','ok','saved',true,'name',r.name,'scholarId',r.scholar_id);
end $$;

-- Rewrites one row for another country: new wording, no old record numbers, nothing guessed.
create or replace function scholar_links.adapt(r jsonb, tbl text, a text, b text, actor text) returns jsonb language plpgsql set search_path='' as $$
declare o jsonb := jsonb_strip_nulls(r); s jsonb := scholar_links.setup(b); f jsonb := scholar_links.setup(a); w text := scholar_links.word_of(b); d text := (now() at time zone 'Pacific/Honolulu')::date::text; inst text; url text; v text;
begin
  execute format('select url from %I.source where source_id=$1', scholar_links.word_of(a)) into url using coalesce(r->>'evidence_source_id', r->>'identity_source_id', r->>'source_id');
  url := coalesce(r->>'evidence_url_1', r->>'source_url', url);
  o := o - array['sheet_row','scholar_share_token','evidence_source_id','evidence_source_id_17','evidence_source_id_21','evidence_source_id_23','evidence_source_id_29','evidence_source_id_32','identity_source_id','source_id','institution_id','current_institution_id','host_institution_id','thesis_publication_id','related_degree_id','related_publication_id','degree_id','funding_id','publication_id','scholar_id','merged_into','about_country','country_focus','updated_at','updated_by','created_at','created_by','added_by','added_on'];
  o := o || jsonb_build_object('country_project',s->>'name','created_at',d,'created_by',actor);
  if tbl in ('degree','non_completed_degree') then
    v := o->>'degree_stage'; if v ~* 'professional' then o := o||jsonb_build_object('degree_stage',s->>'pro'); elsif v ~* 'phd|doctor' then o := o||jsonb_build_object('degree_stage',s->>'phd'); end if;
    if o ? 'finish_completion_year' then o := o||jsonb_build_object('completion_year',o->'finish_completion_year'); end if;
    if o ? 'thesis_repository_url' then o := o||jsonb_build_object('thesis_url_handle',o->'thesis_repository_url'); end if;
    if b='WSM' and tbl='degree' then o := o||jsonb_build_object('notes',nullif(concat_ws(' ',o->>'notes',o->>'evidence',case when url<>'' then 'Evidence: '||url end),'')); elsif url<>'' then o := o||jsonb_build_object('evidence_url_1',url); end if;
    if o ? 'broad_discipline' then
      execute format('select coalesce((select min(broad_discipline) from %1$I.degree where scholar_links.fold(broad_discipline)=scholar_links.fold($1)),(select mode() within group (order by broad_discipline) from %1$I.degree where scholar_links.fold(field_discipline)=scholar_links.fold($2)))', w) into v using o->>'broad_discipline', o->>'field_discipline';
      o := (o-'broad_discipline')||case when v is null then '{}' else jsonb_build_object('broad_discipline',v) end;
    end if;
  elsif tbl='position' then
    if b='WSM' then o := o||jsonb_strip_nulls(jsonb_build_object('current_flag',case r->>'role_status' when 'Current' then true when 'Past' then false end,'record_notes',nullif(concat_ws(' ',o->>'record_notes',o->>'evidence_notes',case when url<>'' then 'Source: '||url end),'')));
    elsif a='WSM' then o := o||jsonb_strip_nulls(jsonb_build_object('role_status',case r->>'current_flag' when 'true' then 'Current' when 'false' then 'Past' else 'Unresolved' end,'source_url',url)); end if;
  elsif tbl='publication' then
    v := coalesce(r->>'authors_full_ordered_list',r->>'authors_as_published_string'); o := o||jsonb_build_object('authors_full_ordered_list',v,'authors_as_published_string',v,'v2_inclusion_flag','Included','verified_indigenous_scholar_linked',true);
  elsif tbl in ('award','funding') and url<>'' then
    o := o||jsonb_build_object('source_url',url,'evidence_url_1',url,'citation_url',coalesce(r->>'citation_url',url));
  end if;
  inst := coalesce(o->>'institution',o->>'university',o->>'university_host');
  if inst is not null and tbl in ('degree','position') then execute format('select min(institution_id) from %I.institution where scholar_links.fold(institution)=scholar_links.fold($1)', w) into v using inst; if v is not null then o := o||jsonb_build_object('institution_id',v); end if; end if;
  return jsonb_strip_nulls(o);
end $$;

-- Copies one scholar's details into another country, adding only what is not there yet.
create or replace function scholar_links.copy_over(a text, sid text, b text, target text, photo text, actor text) returns jsonb language plpgsql set search_path='' as $$
declare wa text := scholar_links.word_of(a); wb text := scholar_links.word_of(b); s jsonb := scholar_links.setup(b); me jsonb; o jsonb; hit jsonb; r jsonb; t text; id text; found text; pubmap jsonb := '{}'; degmap jsonb := '{}'; made text; d text := (now() at time zone 'Pacific/Honolulu')::date::text; v text; col text; up jsonb := '{}';
  added jsonb := '{"degrees":[],"positions":[],"publications":[],"awards":[],"funding":[],"news":[]}'; had jsonb := '{"degrees":0,"positions":0,"publications":0,"awards":0,"funding":0,"news":0}'; blank jsonb := '[]'; label text; same boolean; used text[] := '{}'; quals text[];
begin
  execute format('select to_jsonb(x) from %I.scholar x where scholar_id=$1', wa) into me using sid;
  if me is null then raise exception 'One of the records has changed. Please start again.' using errcode='P0001'; end if;
  o := scholar_links.adapt(me,'scholar',a,b,actor);
  select jsonb_object_agg(key,value) into o from jsonb_each(o) where key !~ '(^|_)(maternal|paternal|matai|lineage_clan|aiga|parent_line|part_identity)|island|province|village' and key not in ('scholar_id','roster_tier','inclusion_status','samoan_status','roster','also_on_part_list','customary_affiliation','self_identified_home_community','broad_discipline');
  v := me->>'gender'; o := o-'gender'; if v in ('Male','Tāne') then o := o||jsonb_build_object('gender',s->>'male'); elsif v in ('Female','Fafine') then o := o||jsonb_build_object('gender',s->>'female'); end if;
  v := me->>'alive_deceased'; o := o-'alive_deceased'; if v in ('Living','Alive') then o := o||jsonb_build_object('alive_deceased',s->>'alive'); elsif v='Deceased' then o := o||jsonb_build_object('alive_deceased',v); end if;
  v := me->>'highest_degree_recorded'; if v ~* 'professional' then o := o||jsonb_build_object('highest_degree_recorded',s->>'pro'); elsif v ~* 'phd|doctor' then o := o||jsonb_build_object('highest_degree_recorded',s->>'high'); end if;
  if photo is not null and coalesce(me->>'photo_url','')='' then o := o||jsonb_build_object('photo_url',photo); end if;
  if target is null then
    made := scholar_links.next_id(b,'scholar');
    o := o||(s->'new')||jsonb_build_object('scholar_id',made,'roster','core','also_on_part_list',false,'public_display_approved',true,'identity_last_checked',d,
      'source_basis',concat_ws(' ',me->>'source_basis','Moved from the '||(scholar_links.setup(a)->>'name')||' database ('||sid||').'),
      'identity_evidence',concat_ws(' ',me->>'identity_evidence','Home set to '||(s->>'name')||' by the database owner ('||d||').'));
    perform scholar_links.put(wb,'scholar',o); target := made;
  else
    execute format('select to_jsonb(x) from %I.scholar x where scholar_id=$1', wb) into hit using target;
    foreach col in array array['title_salutation','gender','orcid_researcher_id','google_scholar_url','current_profile_url','primary_discipline_field','photo_url','alive_deceased','birth_upbringing_geography','year_of_birth','year_of_death','highest_degree_recorded','preferred_family_name','preferred_given_names'] loop
      if coalesce(hit->>col,'') in ('','Unclassified','Unknown / verify') and coalesce(o->>col,'')<>'' then up := up||jsonb_build_object(col,o->col); end if; end loop;
    if coalesce(hit->>'current_institution','')='' and coalesce(hit->>'current_title_role','')='' then foreach col in array array['current_title_role','current_institution','current_department_unit','institution_country','current_leadership_category','current_leadership_level'] loop if o ? col then up := up||jsonb_build_object(col,o->col); end if; end loop; end if;
    if me->>'medical_doctor'='true' and coalesce(hit->>'medical_doctor','')<>'true' then up := up||'{"medical_doctor":true}'; end if;
    select string_agg(btrim(x),'; ' order by n) into v from (select x,min(n) n from regexp_split_to_table(coalesce(me->>'name_variants_aliases','')||case when scholar_links.fold(me->>'scholar_name')<>scholar_links.fold(hit->>'scholar_name') then '; '||(me->>'scholar_name') else '' end,'\s*;\s*') with ordinality q(x,n) where btrim(x)<>'' and position(scholar_links.fold(x) in scholar_links.fold(concat_ws(' ; ',hit->>'name_variants_aliases',hit->>'scholar_name')))=0 group by x) y;
    if v is not null then up := up||jsonb_build_object('name_variants_aliases',concat_ws('; ',nullif(hit->>'name_variants_aliases',''),v)); end if;
    if up<>'{}' then
      up := up||jsonb_build_object('updated_at',d,'updated_by',actor);
      execute format('update %1$I.scholar t set %2$s from jsonb_populate_record(null::%1$I.scholar,$1) x where t.scholar_id=$2', wb, (select string_agg(format('%1$I=x.%1$I',k),',') from jsonb_object_keys(up) k)) using up, target;
    end if;
  end if;
  -- publications and author links
  for r in execute format('select to_jsonb(p)||jsonb_build_object(''_a'',to_jsonb(a)) from %1$I.authorship a join %1$I.publication p using(publication_id) where a.scholar_id=$1 order by p.year desc nulls last, p.publication_id', wa) using sid loop
    execute format('select publication_id from %I.publication where not publication_id=any($4) and ((coalesce($1,'''')<>'''' and lower(doi)=lower($1)) or (scholar_links.fold(title)=scholar_links.fold($2) and length($2)>12 and (year is null or $3 is null or abs(year-$3)<=1) and (coalesce(doi,'''')='''' or coalesce($1,'''')=''''))) order by (lower(doi)=lower($1)) desc nulls last, publication_id limit 1', wb) into found using r->>'doi', r->>'title', (r->>'year')::int, used;
    if found is null then
      found := scholar_links.next_id(b,'publication');
      perform scholar_links.put(wb,'publication',scholar_links.adapt(r-'_a','publication',a,b,actor)||jsonb_build_object('publication_id',found,'verified_indigenous_lead',coalesce((r->'_a'->>'is_first_author')::boolean,false)));
    elsif b<>'WSM' then
      execute format('update %I.publication set verified_indigenous_scholar_linked=true, verified_indigenous_lead=coalesce(verified_indigenous_lead,false) or $2 where publication_id=$1 and (verified_indigenous_scholar_linked is distinct from true or ($2 and verified_indigenous_lead is distinct from true))', wb) using found, coalesce((r->'_a'->>'is_first_author')::boolean,false);
    end if;
    used := used||found; pubmap := pubmap||jsonb_build_object(r->>'publication_id',found);
    execute format('select exists(select 1 from %I.authorship where publication_id=$1 and scholar_id=$2)', wb) into same using found, target;
    if same then had := jsonb_set(had,'{publications}',to_jsonb((had->>'publications')::int+1));
    else
      perform scholar_links.put(wb,'authorship',scholar_links.adapt(r->'_a','authorship',a,b,actor)||jsonb_build_object('authorship_id',scholar_links.next_id(b,'authorship'),'publication_id',found,'scholar_id',target));
      added := jsonb_set(added,'{publications}',(added->'publications')||to_jsonb(concat_ws(', ',r->>'title',r->>'year')));
    end if;
  end loop;
  -- degrees
  execute format('select coalesce(array_agg(scholar_links.fold(degree_qualification)),''{}'') from %I.degree where scholar_id=$1', wa) into quals using sid;
  foreach t in array array['degree','non_completed_degree'] loop
    for r in execute format('select to_jsonb(x) from %I.%I x where scholar_id=$1 order by to_jsonb(x)->>''finish_completion_year'' nulls last', wa, t) using sid loop
      o := scholar_links.adapt(r,t,a,b,actor); label := concat_ws(', ',coalesce(r->>'degree_qualification',r->>'degree_qualification_pursued',r->>'degree_stage'),coalesce(r->>'university',r->>'institution'),r->>'finish_completion_year');
      if t='degree' then
        execute format('select degree_id from %I.degree where scholar_id=$1 and degree_stage=$2 and not degree_id=any($6) and (scholar_links.fold(university)=scholar_links.fold($3) or university is null or $3 is null)
          and (scholar_links.fold(degree_qualification)=scholar_links.fold($4) or ((finish_completion_year=$5 or $2 ~* ''phd'') and not coalesce(scholar_links.fold(degree_qualification)=any($7),false))) order by (scholar_links.fold(degree_qualification)=scholar_links.fold($4)) desc nulls last, (finish_completion_year=$5) desc nulls last limit 1', wb)
          into found using target,o->>'degree_stage',o->>'university',o->>'degree_qualification',(o->>'finish_completion_year')::int,used,quals;
      else execute format('select non_completed_degree_id from %I.non_completed_degree where scholar_id=$1 and scholar_links.fold(degree_qualification_pursued)=scholar_links.fold($2) limit 1', wb) into found using target,o->>'degree_qualification_pursued'; end if;
      if found is not null then had := jsonb_set(had,'{degrees}',to_jsonb((had->>'degrees')::int+1));
      else
        found := scholar_links.next_id(b,t); if r ? 'thesis_publication_id' and pubmap ? coalesce(r->>'thesis_publication_id','') then o := o||jsonb_build_object('thesis_publication_id',pubmap->(r->>'thesis_publication_id')); end if;
        perform scholar_links.put(wb,t,o||jsonb_build_object(scholar_links.pk(wb||'.'||t),found,'scholar_id',target)); added := jsonb_set(added,'{degrees}',(added->'degrees')||to_jsonb(label));
        if r->>'broad_discipline' is not null and not o ? 'broad_discipline' then blank := blank||to_jsonb('Broad field for '||label); end if;
      end if;
      used := used||found; if t='degree' then degmap := degmap||jsonb_build_object(r->>'degree_id',found); end if;
    end loop;
  end loop;
  -- positions
  for r in execute format('select to_jsonb(x) from %I.position x where scholar_id=$1 order by position_id', wa) using sid loop
    execute format('select position_id from %I.position where scholar_id=$1 and not position_id=any($5) and scholar_links.fold(academic_professional_title_verbatim)=scholar_links.fold($2) and scholar_links.fold(institution)=scholar_links.fold($3) and (start_year is null or $4 is null or start_year::text=$4) order by position_id limit 1', wb) into found using target,r->>'academic_professional_title_verbatim',r->>'institution',r->>'start_year',used;
    if found is not null then used := used||found; had := jsonb_set(had,'{positions}',to_jsonb((had->>'positions')::int+1));
    else found := scholar_links.next_id(b,'position'); used := used||found; perform scholar_links.put(wb,'position',scholar_links.adapt(r,'position',a,b,actor)||jsonb_build_object('position_id',found,'scholar_id',target)); added := jsonb_set(added,'{positions}',(added->'positions')||to_jsonb(concat_ws(', ',r->>'academic_professional_title_verbatim',r->>'institution',r->>'start_year'))); end if;
  end loop;
  -- awards and funding
  for r in execute format('select to_jsonb(x) from %I.award x where scholar_id=$1', wa) using sid loop
    execute format('select exists(select 1 from %I.award where scholar_id=$1 and scholar_links.fold(award_recognition)=scholar_links.fold($2) and award_year::text is not distinct from $3)', wb) into same using target,r->>'award_recognition',r->>'award_year';
    if same then had := jsonb_set(had,'{awards}',to_jsonb((had->>'awards')::int+1));
    else perform scholar_links.put(wb,'award',jsonb_strip_nulls(scholar_links.adapt(r,'award',a,b,actor)||jsonb_build_object('award_id',scholar_links.next_id(b,'award'),'scholar_id',target,'related_degree_id',degmap->(coalesce(r->>'related_degree_id','')),'related_publication_id',pubmap->(coalesce(r->>'related_publication_id',''))))); added := jsonb_set(added,'{awards}',(added->'awards')||to_jsonb(concat_ws(', ',r->>'award_recognition',r->>'award_year'))); end if;
  end loop;
  for r in execute format('select to_jsonb(x) from %I.funding x where scholar_id=$1', wa) using sid loop
    execute format('select exists(select 1 from %I.funding where scholar_id=$1 and scholar_links.fold(program)=scholar_links.fold($2) and start_year::text is not distinct from $3)', wb) into same using target,r->>'program',r->>'start_year';
    if same then had := jsonb_set(had,'{funding}',to_jsonb((had->>'funding')::int+1));
    else perform scholar_links.put(wb,'funding',jsonb_strip_nulls(scholar_links.adapt(r,'funding',a,b,actor)||jsonb_build_object('funding_id',scholar_links.next_id(b,'funding'),'scholar_id',target,'degree_id',degmap->(coalesce(r->>'degree_id',''))))); added := jsonb_set(added,'{funding}',(added->'funding')||to_jsonb(coalesce(r->>'program','Funding'))); end if;
  end loop;
  -- news
  for r in execute format('select to_jsonb(n) from %1$I.news n join %1$I.news_scholar l using(news_id) where l.scholar_id=$1', wa) using sid loop
    execute format('select to_jsonb(n) from %I.news n where regexp_replace(article_url,''^https?://(www\.)?|/+$'','''',''g'')=regexp_replace($1,''^https?://(www\.)?|/+$'','''',''g'') limit 1', wb) into hit using r->>'article_url';
    if hit is null then
      perform scholar_links.put(wb,'news',(jsonb_strip_nulls(r)-array['sheet_row','added_by','added_on'])||jsonb_build_object('news_id',scholar_links.next_id(b,'news'),'scholar_id',target,'scholar_display_name',case when r->>'scholar_id' ~ ';' then me->>'scholar_name' else coalesce(r->>'scholar_display_name',me->>'scholar_name') end,'added_by',split_part(actor,' (',1),'added_on',d));
    elsif coalesce(hit->>'scholar_id','') !~ (target||'([^0-9]|$)') then
      execute format('update %I.news set scholar_id=concat_ws(''; '',nullif(scholar_id,''''),$2), scholar_display_name=concat_ws('' and '',nullif(scholar_display_name,''''),$3) where news_id=$1', wb) using hit->>'news_id', target, me->>'scholar_name';
    else had := jsonb_set(had,'{news}',to_jsonb((had->>'news')::int+1)); continue; end if;
    added := jsonb_set(added,'{news}',(added->'news')||to_jsonb(r->>'headline'));
  end loop;
  return jsonb_build_object('from',a,'fromId',sid,'target',target,'made',made is not null,'added',added,'had',had,'blank',blank,'filled',(select coalesce(jsonb_agg(k),'[]') from jsonb_object_keys(up) k where k not in ('updated_at','updated_by')),
    'homePlaces',exists(select 1 from jsonb_each_text(me) where value<>'' and key ~ '^(maternal|paternal)_|_(maternal|paternal)$'));
end $$;

create or replace function scholar_links.card(code text, sid text) returns jsonb language plpgsql stable set search_path='' as $$
declare o jsonb; begin
  execute format('select jsonb_build_object(''country'',$2,''id'',scholar_id,''name'',case when position('','' in scholar_name)>0 and given_names<>'''' and family_name<>'''' then given_names||'' ''||family_name else scholar_name end,''inst'',coalesce(current_institution,'''')) from %I.scholar where scholar_id=$1', scholar_links.word_of(code)) into o using sid, code; return o; end $$;

-- The one entry point. The caller has already checked the Owner's sign-in.
create or replace function scholar_links.api(code text, q jsonb, actor text) returns jsonb language plpgsql security definer set search_path='' as $$
declare act text := q->>'action'; sid text := upper(coalesce(q->>'scholarId','')); w text := scholar_links.word_of(code); me jsonb; pid uuid; res jsonb; c text; cc text[]; i int; x jsonb; places jsonb; found jsonb := '[]'; fam text; giv text; ws text; dry boolean := coalesce(q->>'confirm','')<>'yes'; tok text; home text; target text; src record; steps jsonb := '[]'; stay jsonb := '[]'; k text; photo text; last jsonb; pp uuid;
  all_codes text[] := array['FJI','TON','COK','WSM','ASM','SLB','VUT','PNG','FSM','HAW','NZL','KIR','MHL','NRO','PLW','TUV'];
begin
  if scholar_links.setup(code) is null then return jsonb_build_object('status','bad_request','reason','This country is not switched on yet.'); end if;
  if act='removed' then
    return jsonb_build_object('status','ok','list',(select coalesce(jsonb_agg(jsonb_build_object('key',removed_id,'id',scholar_id,'name',name,'what',what,'movedTo',moved_to,'reason',reason,'counts',counts,'at',removed_at) order by removed_at desc),'[]') from scholar_links.removed where country=code and restored_at is null));
  elsif act='restore' then
    begin perform scholar_links.begin_work(array[code],actor); return scholar_links.bring_back((q->>'key')::uuid,code,actor); exception when sqlstate 'P0001' then return jsonb_build_object('status','bad_request','reason',sqlerrm); end;
  end if;
  me := scholar_links.card(code,sid); if me is null then return jsonb_build_object('status','bad_request','reason','This scholar is not in the database. Refresh the page.'); end if;
  select person_id into pid from scholar_links.record where country=code and scholar_id=sid;

  if act='read' then
    execute format('select scholar_links.fold(family_name), split_part(scholar_links.fold(given_names),'' '',1), (select string_agg(z,'' '' order by z) from unnest(string_to_array(scholar_links.fold(scholar_name),'' '')) z) from %I.scholar where scholar_id=$1', w) into fam,giv,ws using sid;
    foreach c in array all_codes loop
      execute format('select coalesce(jsonb_agg(scholar_links.card(%L,s.scholar_id)),''[]'') from %I.scholar s where s.scholar_id<>$1 and not exists(select 1 from scholar_links.record r where r.country=%1$L and r.scholar_id=s.scholar_id and r.person_id=$5)
        and (($2<>'''' and $3<>'''' and scholar_links.fold(s.family_name)=$2 and split_part(scholar_links.fold(s.given_names),'' '',1)=$3) or (select string_agg(z,'' '' order by z) from unnest(string_to_array(scholar_links.fold(s.scholar_name),'' '')) z)=$4)', c, scholar_links.word_of(c)) into x using sid,fam,giv,ws,pid;
      found := found||x;
    end loop;
    return jsonb_build_object('status','ok','me',me,'maybe',found,'ready',jsonb_build_array('KIR','TUV','WSM'),
      'places',(select coalesce(jsonb_agg(jsonb_build_object('place',place,'kind',kind,'source',coalesce(source_url,'')) order by rank),'[]') from scholar_links.connection where person_id=pid),
      'records',(select coalesce(jsonb_agg(scholar_links.card(country,scholar_id) order by country),'[]') from scholar_links.record where person_id=pid and not (country=code and scholar_id=sid)));

  elsif act='save' then
    places := coalesce(q->'places','[]'); i := 0;
    if jsonb_typeof(places)<>'array' or jsonb_array_length(places)>15 then return jsonb_build_object('status','bad_request','reason','Too many countries.'); end if;
    for x in select jsonb_array_elements(places) loop
      if coalesce(x->>'place','') not in ('FJI','TON','COK','WSM','ASM','SLB','VUT','PNG','FSM','HAW','NZL','KIR','MHL','NRO','PLW','TUV','NIU','TKL','GUM','MNP','PYF','NCL','WLF','RAP','PCN','TLS') then return jsonb_build_object('status','bad_request','reason','Choose a country in every row.'); end if;
      if coalesce(x->>'kind','') not in ('Heritage','Born or raised there','Worked or studied there','Other') then return jsonb_build_object('status','bad_request','reason','Choose the connection in every row.'); end if;
      if coalesce(x->>'source','')<>'' and (x->>'source' !~ '^https?://[^\s@]+\.[^\s@]+$' or length(x->>'source')>700) then return jsonb_build_object('status','bad_request','reason','A source link is not a full web address starting with https://'); end if;
    end loop;
    if (select count(distinct y->>'place') from jsonb_array_elements(places) y)<>jsonb_array_length(places) then return jsonb_build_object('status','bad_request','reason','A country is in the list twice.'); end if;
    if jsonb_array_length(places)=1 then return jsonb_build_object('status','bad_request','reason','Add at least two countries, or untick the box.'); end if;
    perform pg_advisory_xact_lock(20261260);
    if pid is null then insert into scholar_links.person(name,updated_by) values (me->>'name',actor) returning person_id into pid; insert into scholar_links.record values (code,sid,pid); end if;
    for x in select jsonb_array_elements(coalesce(q->'same','[]')) loop
      if scholar_links.word_of(x->>'country') is null or scholar_links.card(x->>'country',x->>'id') is null then return jsonb_build_object('status','bad_request','reason','One of the other records was not found. Refresh the page.'); end if;
      select person_id into pp from scholar_links.record where country=x->>'country' and scholar_id=x->>'id';
      if pp is not null and pp<>pid then update scholar_links.record set person_id=pid where person_id=pp; delete from scholar_links.person where person_id=pp; else insert into scholar_links.record values (x->>'country',x->>'id',pid) on conflict do nothing; end if;
    end loop;
    for x in select jsonb_array_elements(coalesce(q->'different','[]')) loop if not (x->>'country'=code and x->>'id'=sid) then delete from scholar_links.record where country=x->>'country' and scholar_id=x->>'id' and person_id=pid; end if; end loop;
    delete from scholar_links.connection where person_id=pid;
    insert into scholar_links.connection select pid,n,y->>'place',y->>'kind',nullif(y->>'source',''),null from jsonb_array_elements(places) with ordinality z(y,n);
    update scholar_links.person set updated_at=now(), updated_by=actor, name=me->>'name' where person_id=pid;
    if jsonb_array_length(places)=0 then delete from scholar_links.person where person_id=pid; end if;
    perform scholar_links.log(code,sid,'Pacific connections',coalesce((select string_agg((n)::text||'. '||(y->>'place')||' ('||(y->>'kind')||')',', ' order by n) from jsonb_array_elements(places) with ordinality z(y,n)),'cleared'),'Set in Admin',actor);
    return jsonb_build_object('status','ok','saved',true);

  elsif act='delete' then
    if not dry and scholar_links.fold(q->>'typed')<>scholar_links.fold(me->>'name') then return jsonb_build_object('status','bad_request','reason','The name typed does not match.'); end if;
    if coalesce(q->>'reason','') not in ('Belongs in another country''s database','Added by mistake','Duplicate record','Not eligible for the database','Asked to be removed','Other') then if not dry then return jsonb_build_object('status','bad_request','reason','Choose a reason.'); end if; end if;
    begin
      perform scholar_links.begin_work(array[code],actor);
      res := scholar_links.take_out(code,sid,'Deleted',null,coalesce(q->>'reason',''),actor); tok := md5(res::text);
      if dry then raise exception '%', jsonb_build_object('status','ok','me',me,'counts',res,'token',tok) using errcode='ZZ001'; end if;
      if tok is distinct from q->>'token' then raise exception 'This record changed after you opened the window. Close it and try again.' using errcode='P0001'; end if;
    exception when sqlstate 'ZZ001' then return sqlerrm::jsonb; when sqlstate 'P0001' then return jsonb_build_object('status','bad_request','reason',sqlerrm); end;
    return jsonb_build_object('status','ok','saved',true,'counts',res,'changed',jsonb_build_array(code));

  elsif act='move' then
    select place into home from scholar_links.connection where person_id=pid and rank=1;
    if home is null then return jsonb_build_object('status','bad_request','reason','Save the ranked countries first.'); end if;
    if scholar_links.setup(home) is null then return jsonb_build_object('status','bad_request','reason','Moving into that country is not switched on yet.'); end if;
    photo := q->>'photo'; if photo !~ '^img/scholars/[A-Za-z0-9._-]+$' then photo := null; else photo := 'https://ronvave.github.io/vave-lab/'||photo; end if;
    if (select count(*) from scholar_links.record where person_id=pid and country=home)>1 then return jsonb_build_object('status','bad_request','reason','This person has two records in the home country. Delete the extra one first.'); end if;
    select scholar_id into target from scholar_links.record where person_id=pid and country=home;
    cc := array(select distinct country from scholar_links.record where person_id=pid and scholar_links.setup(country) is not null union select home);
    begin
      perform scholar_links.begin_work(cc,actor);
      for src in select country,scholar_id from scholar_links.record where person_id=pid and country<>home and scholar_links.setup(country) is not null order by (country<>code), country loop
        last := scholar_links.copy_over(src.country,src.scholar_id,home,target,case when src.country=code then photo end,actor);
        if target is null then target := last->>'target'; insert into scholar_links.record values (home,target,pid); end if;
        last := last||jsonb_build_object('removed',scholar_links.take_out(src.country,src.scholar_id,'Moved',scholar_links.setup(home)->>'name','Home is '||(scholar_links.setup(home)->>'name'),actor)); steps := steps||last;
      end loop;
      if steps='[]' then raise exception 'There is nothing to move. This person is only in the home country.' using errcode='P0001'; end if;
      perform scholar_links.log(home,target,'Moved in',me->>'name','Combined from '||(select string_agg(y->>'from'||' '||(y->>'fromId'),', ') from jsonb_array_elements(steps) y),actor);
      select coalesce(jsonb_agg(scholar_links.card(country,scholar_id)),'[]') into stay from scholar_links.record where person_id=pid and country<>home;
      tok := md5(steps::text);
      if dry then raise exception '%', jsonb_build_object('status','ok','me',me,'home',home,'steps',steps,'stay',stay,'token',tok) using errcode='ZZ001'; end if;
      if tok is distinct from q->>'token' then raise exception 'A record changed after the preview. Please preview again.' using errcode='P0001'; end if;
    exception when sqlstate 'ZZ001' then return sqlerrm::jsonb; when sqlstate 'P0001' then return jsonb_build_object('status','bad_request','reason',sqlerrm); end;
    return jsonb_build_object('status','ok','saved',true,'home',home,'target',target,'steps',steps,'stay',stay,'changed',to_jsonb(cc));
  end if;
  return jsonb_build_object('status','bad_request','reason','Unknown request.');
end $$;

revoke all on all functions in schema scholar_links from public, anon, authenticated, service_role;
do $$ declare r text; begin for r in select rolname from pg_roles where rolname ~ '^(tonga|cook|samoa|asm|solomon|vanuatu|png|fsm|hawaii|nz|kiribati|marshall|naoero|palau|tuvalu)_service$' loop
  execute format('grant usage on schema scholar_links to %I', r); execute format('grant execute on function scholar_links.last_number(text,text,text) to %I', r); end loop; end $$;
