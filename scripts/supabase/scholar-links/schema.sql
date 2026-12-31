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

-- Every country's own wording, numbering and lock.
create or replace function scholar_links.setup(code text) returns jsonb language sql immutable set search_path='' as $$
  select ('{
   "KIR":{"name":"Kiribati","lock":20261242,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["KIR-CHG-",6],"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified"},"ids":{"scholar":["KIR-S",4],"degree":["KIR-D",4],"publication":["KIR-P",6],"authorship":["KIR-AUTH-BIB-",5],"position":["KIR-POS-",5],"award":["KIR-AWD",4],"funding":["KIR-FUND",4],"non_completed_degree":["KIR-NCD",4],"news":["KIR-NEWS",4]},"past":"Past"},
   "TUV":{"name":"Tuvalu","lock":20261241,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["TUV-CHG",4],"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified Indigenous scholar"},"ids":{"scholar":["TUV-S",4],"degree":["TUV-D",4],"publication":["TUV-P",6],"authorship":["TUV-AUTH-BIB-",5],"position":["TUV-POS-",5],"award":["TUV-AWD",4],"funding":["TUV-FUND",4],"non_completed_degree":["TUV-NCD",4],"news":["TUV-NEWS",4]},"past":"Past"},
   "WSM":{"name":"Samoa","lock":20261234,"phd":"PhD","high":"PhD","pro":"PhD","male":"Tāne","female":"Fafine","alive":"Alive","chg":["WSM-CHG",4],"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Indigenous Samoan","inclusion_status":"Included","samoan_status":"Verified"},"ids":{"scholar":["WSM-S",4],"degree":["WSM-DEG",4],"publication":["WSM-PUB",4],"authorship":["WSM-AUTH",4],"position":["WSM-POS",4],"award":["WSM-AWD",4],"funding":["WSM-FND",4],"non_completed_degree":["WSM-NCD",4],"news":["WSM-NEWS",4]},"past":"Past"},
   "SLB":{"name":"Solomon Islands","lock":20261232,"phd":"PhD","high":"PhD","pro":"PhD","male":"Male","female":"Female","alive":"Alive","chg":null,"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Core","inclusion_status":"Included","solomon_islander_status":"Indigenous Solomon Islander"},"ids":{"scholar":["SOL-S",4],"degree":["SOL-D",4],"publication":["SOL-P",6],"authorship":["SOL-AUTH",4],"position":["SOL-POS",4],"award":["SOL-AW",4],"funding":["SOL-F",4],"non_completed_degree":["SOL-NCD",4],"news":["SOL-NEWS",4]},"past":"Past"},
   "COK":{"name":"Cook Islands","lock":20261223,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["COK-CHG",4],"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified"},"ids":{"scholar":["COK-S",4],"degree":["COK-D",4],"publication":["COK-P",6],"authorship":["COK-AUTH-BIB-",5],"position":["COK-POS-",5],"award":["COK-AW-",4],"funding":["COK-FUND-",4],"non_completed_degree":["COK-NCD-",4],"news":["COK-NEWS",4]},"past":"Former"},
   "FSM":{"name":"Federated States of Micronesia","lock":20261236,"phd":"PhD / Doctorate","high":"PhD","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["",0],"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Core","country":"Federated States of Micronesia"},"ids":{"scholar":["FSM-S",4],"degree":["FSM-D",4],"publication":["FSM-P",6],"authorship":["FSM-AUTH-",6],"position":["FSM-POS-",5],"award":["FSM-AWD-",4],"funding":["FSM-FUND-",5],"non_completed_degree":["FSM-NCD-",4],"news":["FSM-NEWS",4]},"past":"Past"},
   "MHL":{"name":"Marshall Islands","lock":20261243,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["",0],"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified"},"ids":{"scholar":["MHL-S",4],"degree":["MHL-D",4],"publication":["MHL-P",6],"authorship":["MHL-AUTH",4],"position":["MHL-POS-",5],"award":["MHL-AWD",4],"funding":["MHL-FUND",4],"non_completed_degree":["MHL-NCD",4],"news":["MHL-NEWS",4]},"past":"Past"},
   "PLW":{"name":"Palau","lock":20261244,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":["",0],"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified"},"ids":{"scholar":["PLW-S",4],"degree":["PLW-D",4],"publication":["PLW-P",6],"authorship":["PLW-AUTH-",5],"position":["PLW-POS-",5],"award":["PLW-AWD-",4],"funding":["PLW-FUND-",4],"non_completed_degree":["PLW-NCD-",4],"news":["PLW-NEWS",4]},"past":"Former"},
   "VUT":{"name":"Vanuatu","lock":20261233,"phd":"PhD / Doctorate","high":"PhD / Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":null,"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Verified"},"ids":{"scholar":["VAN-S",4],"degree":["VAN-D",4],"publication":["VAN-P",6],"authorship":["VAN-AUTH-",5],"position":["VAN-POS-",5],"award":["VAN-AWD-",4],"funding":["VAN-FUND-",4],"non_completed_degree":["VAN-NCD",4],"news":["VAN-NEWS",4]},"past":"Former"},
   "TON":{"name":"Tonga","lock":20261231,"phd":"PhD/Doctorate","high":"PhD","pro":"Professional Doctorate","male":"Tangata","female":"Fefine","alive":"Alive / current record","chg":null,"new":{"review_status":"Keep — Tongan","identity_verification_status":"Verified","roster_tier":"Core confirmed"},"ids":{"scholar":["TNG-S",4],"degree":["TNG-D",4],"publication":["TNG-PUB",4],"authorship":["TNG-AUT",4],"position":["TNG-POS",4],"award":["TNG-AWD",4],"funding":["TNG-FUN",4],"non_completed_degree":["TNG-NCD",4],"news":["TNG-NEWS",4]},"past":"Past","tag":"tagged_tongan"},
   "HAW":{"name":"Hawaiʻi","lock":20261235,"phd":"PhD/Doctorate","high":"PhD/Doctorate","pro":"PhD/Doctorate","male":"Kāne","female":"Wahine","alive":"Alive","chg":null,"new":{"review_status":"Confirmed Native Hawaiian","identity_verification_status":"Verified — owner-confirmed identity"},"ids":{"scholar":["HAW-S",4],"degree":["HAW-DEG",4],"publication":["HAW-PUB",4],"authorship":["HAW-AUTH",4],"position":["HAW-POS",4],"award":["HAW-AWD",4],"funding":["HAW-FUND",4],"non_completed_degree":["HAW-NCD",4],"news":["HAW-N",4]},"past":"Historical","tag":"tagged_native_hawaiian","country":"United States"},
   "ASM":{"name":"American Samoa","lock":20261237,"phd":"PhD/Doctorate","high":"PhD","pro":"PhD/Doctorate","male":"Tāne","female":"Fafine","alive":"Alive","chg":null,"new":{"review_status":"Keep — verified American Samoan ancestry","identity_verification_status":"Verified","roster_tier":"Verified"},"ids":{"scholar":["ASM-S",4],"degree":["ASM-D",4],"publication":["ASM-P",4],"authorship":["ASM-AU",4],"position":["ASM-POS",4],"award":["ASM-AW",4],"funding":["ASM-F",4],"non_completed_degree":["ASM-NC",4],"news":["ASM-NEWS",4]},"past":"Former","tag":"tagged_american_samoan_scholar"},
   "PNG":{"name":"Papua New Guinea","lock":20261238,"phd":"PhD/Doctorate","high":"PhD/Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Alive","chg":null,"new":{"review_status":"Verified","identity_verification_status":"Verified","roster_tier":"Core","paternal_region":"Unclassified"},"ids":{"scholar":["PNG-S",4],"degree":["PNG-D",4],"authorship":["PNG-AUTH",5],"position":["PNG-POS",4],"award":["PNG-AWD",4],"funding":["PNG-FUND",4],"non_completed_degree":["PNG-NCD",4],"news":["PNG-NEWS",4]},"past":"Historical","tag":"tagged_papua_new_guinean"},
   "NZL":{"name":"New Zealand","lock":20261239,"phd":"PhD/Doctorate","high":"PhD/Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Alive","chg":null,"new":{"identity_verification_status":"Source reviewed","paternal_iwi_region":"Unclassified"},"ids":{"scholar":["NZ-S-",4],"degree":["NZ-D-",4],"publication":["NZ-P-",4],"authorship":["NZ-AUTH-",4],"position":["NZ-POS",4],"award":["NZ-AWD",4],"funding":["NZ-FUND",4],"non_completed_degree":["NZ-NCD",4],"news":["NZ-NEWS",4]},"past":"Former","tag":"tagged_maori"},
   "NRO":{"name":"Naoero","lock":20261240,"phd":"PhD/Doctorate","high":"PhD/Doctorate","pro":"Professional Doctorate","male":"Male","female":"Female","alive":"Living","chg":null,"new":{"review_status":"Verified","identity_verification_status":"Verified"},"ids":{"scholar":["NRO-S",4],"degree":["NRO-D",4],"authorship":["NRO-AUTH",4],"position":["NRO-P",4],"award":["NRO-AWD",4],"funding":["NRO-F",4],"non_completed_degree":["NRO-NCD",4],"news":["NRO-NEWS",4]},"past":"Historical","tag":"tagged_naoero_13"},
   "FJI":{"name":"Fiji","lock":20261230,"phd":"PhD/Doctorate","high":"PhD","pro":"PhD/Doctorate","male":"Male","female":"Female","alive":"Alive","chg":null,"new":{"review_status":"Keep — home country confirmed by the owner","identity_verification_status":"Owner-confirmed","roster_tier":"New research / user-confirmed identity"},"ids":{"scholar":["ITK-S",4],"degree":["DEG-",4],"authorship":["AUTH-",5],"position":["POS-",4],"award":["AWD-",4],"funding":["FUND-",4],"non_completed_degree":["NCD-",4],"news":["ITK-NEWS",4]},"past":"Historical","tag":"tagged_itaukei"}
  }'::jsonb)->code $$;

create or replace function scholar_links.has(word text, tbl text, col text) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from information_schema.columns where table_schema=word and table_name=tbl and column_name=col) $$;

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

-- Fiji, PNG and Naoero name a publication by its first author, title and year.
create or replace function scholar_links.pub_id(code text, r jsonb) returns text language plpgsql set search_path='' as $$
declare w text := scholar_links.word_of(code); a text; f text; t text; b text; n int := 1; k text; hit boolean;
begin
  if scholar_links.setup(code)->'ids' ? 'publication' then return scholar_links.next_id(code,'publication'); end if;
  a := split_part(coalesce(r->>'bibliographic_lead_author',r->>'authors_full_ordered_list',r->>'authors_as_published_string',''),';',1);
  f := case when position(',' in a)>0 then split_part(a,',',1) else regexp_replace(btrim(a),'^.*\s','') end;
  f := regexp_replace(scholar_links.fold(f),'[^a-z0-9]','','g');
  select regexp_replace(x,'[^a-z0-9]','','g') into t from regexp_split_to_table(scholar_links.fold(r->>'title'),' ') with ordinality z(x,o) where length(x)>2 and x not in ('the','and','for','from','with','its','their','into','toward','towards') order by o limit 1;
  b := left(concat_ws('_',coalesce(nullif(f,''),'unknown'),coalesce(nullif(t,''),'untitled'),coalesce(r->>'year','nd')),110);
  loop k := case when n=1 then b else b||'_'||n end; execute format('select exists(select 1 from %I.publication where publication_id=$1) or exists(select 1 from scholar_links.removed q, jsonb_array_elements(coalesce(q.snapshot->''rows''->''publication'',''[]'')) x where q.country=$2 and q.restored_at is null and x->>''publication_id''=$1)',w) into hit using k,code; exit when not hit; n := n+1; end loop;
  return k;
end $$;

create or replace function scholar_links.put(word text, tbl text, r jsonb) returns void language plpgsql set search_path='' as $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ',') into cols from information_schema.columns
    where table_schema=word and table_name=tbl and is_generated='NEVER' and r ? column_name::text and r->column_name::text <> 'null'::jsonb;
  execute format('insert into %1$I.%2$I (%3$s) overriding system value select %3$s from jsonb_populate_record(null::%1$I.%2$I,$1)', word, tbl, cols) using r;
end $$;

-- Fits values to the receiving table: a year range keeps its first year, Yes/No becomes true/false, anything that cannot fit is left out.
create or replace function scholar_links.fit(word text, tbl text, r jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare o jsonb := r; c record; v text;
begin
  for c in select column_name::text k, data_type ty from information_schema.columns where table_schema=word and table_name=tbl and r ? column_name::text loop
    v := r->>c.k;
    if v is null then continue;
    elsif c.ty in ('integer','bigint','smallint','numeric') and v !~ '^-?\d+(\.\d+)?$' then v := substring(v from '(?:18|19|20)\d\d'); o := o-c.k; if v is not null and c.k ~ 'year' then o := o||jsonb_build_object(c.k,v::int); end if;
    elsif c.ty='boolean' and v not in ('true','false') then o := o-c.k; if lower(v) in ('yes','y') then o := o||jsonb_build_object(c.k,true); elsif lower(v) in ('no','n') then o := o||jsonb_build_object(c.k,false); end if;
    elsif c.ty ~ '^(date|timestamp)' and v !~ '^\d{4}-\d\d-\d\d' then o := o-c.k;
    elsif c.ty='jsonb' and jsonb_typeof(r->c.k)='string' then o := o-c.k; if v ~ '^\s*[\[{]' then o := o||jsonb_build_object(c.k,v::jsonb); end if; end if;
  end loop;
  return o;
end $$;

-- Puts a stored row back exactly as it was, after any automatic rules have run.
create or replace function scholar_links.reset(word text, tbl text, x jsonb) returns void language plpgsql set search_path='' as $$
declare k text := scholar_links.pk(word||'.'||tbl); cols text; cond text;
begin
  select string_agg(format('%1$I=x.%1$I',column_name),','), string_agg(format('t.%1$I is distinct from x.%1$I',column_name),' or ') into cols,cond from information_schema.columns where table_schema=word and table_name=tbl and is_generated='NEVER' and x ? column_name::text and column_name<>k;
  execute format('update %1$I.%2$I t set %3$s from jsonb_populate_record(null::%1$I.%2$I,$1) x where t.%4$I=x.%4$I and (%5$s)', word, tbl, cols, k, cond) using x;
end $$;

-- Fiji keeps the scholars named in a story in a second list; the other countries do this by themselves.
create or replace function scholar_links.news_people(word text, nid text) returns void language plpgsql set search_path='' as $$
begin
  if word<>'fiji' then return; end if;
  delete from fiji.news_scholar where news_id=nid;
  insert into fiji.news_scholar(news_id,scholar_id,position) select nid,m[1],o from fiji.news n, regexp_matches(coalesce(n.scholar_id,''),'ITK-[A-Z]+[0-9]+','g') with ordinality z(m,o) where n.news_id=nid and exists(select 1 from fiji.scholar s where s.scholar_id=m[1]) on conflict do nothing;
end $$;

create or replace function scholar_links.log(code text, sid text, field text, detail text, why text, actor text) returns void language plpgsql set search_path='' as $$
declare w text := scholar_links.word_of(code); n text; stem text; pad int; r jsonb; at timestamptz := now();
begin
  if w='fiji' then
    insert into fiji_admin.change_log(changed_by,worksheet,record_id,scholar_id,operation,field,new_value) values (split_part(actor,' (',1),'Scholars',sid,sid,'UPDATE',field,concat_ws('. ',detail,why)); return;
  elsif w in ('asm','hawaii','nz','naoero','png','tonga') then
    r := jsonb_build_object('version','admin-'||to_char(at at time zone 'UTC','YYYYMMDD-HH24MISS'),'date',to_char(at at time zone 'Pacific/Honolulu','YYYY-MM-DD'),'change',field||': '||coalesce(detail,''),'scope_impact',sid||' · '||coalesce(why,''),'source',actor);
  elsif w='solomon' then
    r := jsonb_build_object('timestamp',to_char(at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'editor',actor,'sheet','Scholars','record_id',sid,'field',field,'new_value',detail,'reason',why,'source','scholar-links');
  else
    if w='vanuatu' then n := 'VAN-CHG-'||gen_random_uuid();
    else
      stem := nullif(scholar_links.setup(code)->'chg'->>0,'');
      if stem is null then execute format('select regexp_replace(change_id,''[0-9]+$'','''') from %I.change_log where change_id ~ ''[0-9]+$'' order by sheet_row desc nulls last limit 1', w||'_audit') into stem; end if;
      stem := coalesce(stem,split_part(sid,'-',1)||'-CHG-');
      execute format('select (coalesce(max(substr(change_id,length($1)+1)::int),0)+1)::text, coalesce(max(length(change_id)-length($1)),4) from %I.change_log where starts_with(change_id,$1) and substr(change_id,length($1)+1) ~ ''^[0-9]{1,8}$''', w||'_audit') into n,pad using stem;
      n := stem||lpad(n, greatest(pad,length(n)), '0');
    end if;
    r := case when w='samoa' then jsonb_build_object('change_id',n,'timestamp_utc',to_char(at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'editor',actor,'sheet','Scholars','row_key_stable_id',sid,'field',field,'new_value',detail,'reason',why)
      else jsonb_build_object('change_id',n,'changed_at_utc',to_char(at at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC','changed_by',actor,'entity_type','Scholar','entity_id',sid,'field_action',field,'new_value',detail,'source_reason',why,'deployment_version','scholar-links','sheet','Scholars') end;
  end if;
  perform scholar_links.put(w||'_audit','change_log',r);
end $$;

create or replace function scholar_links.begin_work(codes text[], actor text) returns void language plpgsql set search_path='' as $$
declare k bigint; c text;
begin
  for k in select (scholar_links.setup(x)->>'lock')::bigint from unnest(codes) x order by 1 loop perform pg_advisory_xact_lock(k); end loop;
  foreach c in array codes loop perform set_config(scholar_links.word_of(c)||'_app.actor', actor, true); end loop;
end $$;

-- Keeps the "linked author" columns on a publication in step after one scholar is linked or taken off. True when something changed.
create or replace function scholar_links.author_links(code text, pid text, sid text) returns boolean language plpgsql set search_path='' as $$
declare w text := scholar_links.word_of(code); tag text := scholar_links.setup(code)->>'tag'; p jsonb; up jsonb := '{}'; n int; me record; others text; cnt text; ty text; i int;
begin
  execute format('select to_jsonb(x) from %I.publication x where publication_id=$1', w) into p using pid; if p is null then return false; end if;
  execute format('select count(distinct scholar_id) from %I.authorship where publication_id=$1 and scholar_id is not null', w) into n using pid;
  execute format('select bool_or(scholar_id=$2) on_it, coalesce(bool_or(scholar_id=$2 and is_first_author),false) first, coalesce(bool_or(is_first_author and scholar_id is not null),false) anyfirst from %I.authorship where publication_id=$1', w) into me using pid,sid;
  if p ? 'verified_indigenous_lead' then
    if me.on_it then up := jsonb_build_object('verified_indigenous_scholar_linked',true)||case when me.first then '{"verified_indigenous_lead":true}'::jsonb else '{}' end;
    elsif (p->>'verified_indigenous_lead')::boolean and not me.anyfirst then up := '{"verified_indigenous_lead":false}'; end if;
  end if;
  if p ? 'auth_lead_scholar_id' then
    others := (select string_agg(x,'; ' order by o) from regexp_split_to_table(coalesce(p->>'co_auth_scholar_ids',''),'\s*[;,]\s*') with ordinality z(x,o) where x<>'' and x<>sid);
    if me.on_it and not me.first then others := concat_ws('; ',others,sid); end if;
    if position(sid in coalesce(p->>'co_auth_scholar_ids',''))>0 or (me.on_it and not me.first) then up := up||jsonb_build_object('co_auth_scholar_ids',others); end if;
    if me.first and coalesce(p->>'auth_lead_scholar_id','')='' then up := up||jsonb_build_object('auth_lead_scholar_id',sid); elsif not coalesce(me.on_it,false) and p->>'auth_lead_scholar_id'=sid then up := up||'{"auth_lead_scholar_id":null}'; end if;
    select k into cnt from jsonb_object_keys(p) k where k ~ '^linked_.*_scholar_count$'; if cnt is not null and (p->>cnt is not null or n>0) then up := up||jsonb_build_object(cnt,n); end if;
  end if;
  if tag is not null and n>0 and coalesce(me.on_it,false) then select data_type into ty from information_schema.columns where table_schema=w and table_name='publication' and column_name=tag; up := up||jsonb_build_object(tag,case when ty='boolean' then 'true'::jsonb else '"Yes"' end); end if;
  select coalesce(jsonb_object_agg(key,value),'{}') into up from jsonb_each(up) where p->>key is distinct from value#>>'{}';
  if up='{}' then return false; end if;
  perform scholar_links.reset(w,'publication',up||jsonb_build_object('publication_id',pid)); return true;
end $$;

-- Takes one scholar out of one country and keeps a full copy. Returns the counts.
create or replace function scholar_links.take_out(code text, sid text, what text, moved_to text, why text, actor text) returns jsonb language plpgsql set search_path='' as $$
declare w text := scholar_links.word_of(code); me jsonb; nm text; t text; key text; rs jsonb; keep jsonb := '{}'; extra jsonb := '[]'; must_have boolean; was jsonb; cols jsonb; k text; relink jsonb := '[]'; before jsonb := '[]'; pubs text[]; gone text[]; other text; f record; n record; ids text[]; names text[]; pos int; shown text; counts jsonb; who uuid; links jsonb; xr jsonb;
begin
  execute format('select to_jsonb(s) from %I.scholar s where scholar_id=$1 for update', w) into me using sid;
  if me is null then raise exception 'This scholar is no longer in this database.' using errcode='P0001'; end if;
  nm := me->>'scholar_name';
  execute format('select coalesce(array_agg(distinct p),''{}'') from (select publication_id p from %1$I.authorship where scholar_id=$1 union select thesis_publication_id from %1$I.degree where scholar_id=$1 union select thesis_publication_id from %1$I.non_completed_degree where scholar_id=$1 union select publication_id from %1$I.research_geography where scholar_id=$1) x where p is not null', w) into pubs using sid;
  -- Links from forms and evidence lists are cleared, not deleted.
  for f in select c.conrelid::regclass::text rel, a.attname::text col, ns.nspname s, cl.relname::text tn from pg_constraint c join pg_class cl on cl.oid=c.conrelid join pg_namespace ns on ns.oid=cl.relnamespace
      join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] where c.contype='f' and c.confrelid=(w||'.scholar')::regclass loop
    if f.s=w||'_app' then
      execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from %s x where %I=$1', f.rel, f.col) into rs using sid;
      keep := keep || jsonb_build_object('part_row', rs); execute format('delete from %s where %I=$1', f.rel, f.col) using sid; continue;
    elsif f.s=w and f.tn in ('award','funding','non_completed_degree','degree','milestone','position','authorship','news_scholar','research_geography') then continue; end if;
    select a.attnotnull into must_have from pg_attribute a where a.attrelid=f.rel::regclass and a.attname=f.col;
    if must_have then -- a form or page that only makes sense with this scholar: kept in the copy
      for xr in execute format('select to_jsonb(x) from %s x where %I=$1', f.rel, f.col) using sid loop extra := extra||jsonb_build_object('s',f.s,'t',f.tn,'row',xr); end loop;
      execute format('delete from %s where %I=$1', f.rel, f.col) using sid;
    else
      key := scholar_links.pk(f.rel);
      execute format('select coalesce(jsonb_agg(jsonb_build_object(''t'',%L,''k'',%I,''c'',%L)),''[]'') from %s where %I=$1', f.rel, key, f.col, f.rel, f.col) into rs using sid;
      relink := relink || rs; execute format('update %s set %2$I=null where %2$I=$1', f.rel, f.col) using sid;
    end if;
  end loop;
  -- News: a story only about this scholar goes; a shared story stays for the others.
  for n in execute format('select to_jsonb(x) r from %I.news x where scholar_id ~ $1', w) using '(^|[^A-Za-z0-9])'||sid||'([^0-9]|$)' loop
    ids := array(select m[1] from regexp_matches(n.r->>'scholar_id','[A-Z]+-[A-Z]+-?[0-9]+','g') m); pos := array_position(ids, sid);
    execute format('delete from %I.news_scholar where news_id=$1 and scholar_id=$2', w) using n.r->>'news_id', sid;
    if array_length(ids,1)=1 then
      keep := jsonb_set(keep, '{news}', coalesce(keep->'news','[]')||n.r);
      if w='fiji' then relink := relink||(select coalesce(jsonb_agg(jsonb_build_object('t','fiji_admin.news_submission','k',submission_id,'c','news_id','v',n.r->>'news_id')),'[]') from fiji_admin.news_submission where news_id=n.r->>'news_id'); update fiji_admin.news_submission set news_id=null where news_id=n.r->>'news_id'; end if;
      execute format('delete from %I.news where news_id=$1', w) using n.r->>'news_id';
    else
      before := before || jsonb_build_object('t','news','id',n.r->>'news_id','row',n.r);
      shown := n.r->>'scholar_display_name'; names := regexp_split_to_array(coalesce(shown,''), ',\s+and\s+|,\s+|\s+and\s+|\s+&\s+');
      if array_length(names,1)=array_length(ids,1) then names := names[:pos-1]||names[pos+1:]; shown := case when array_length(names,1)=1 then names[1] else array_to_string(names[:array_length(names,1)-1],', ')||' and '||names[array_length(names,1)] end; end if;
      execute format('update %I.news set scholar_id=$2, scholar_display_name=$3 where news_id=$1', w) using n.r->>'news_id', array_to_string(array_remove(ids,sid),'; '), shown;
      perform scholar_links.news_people(w,n.r->>'news_id');
    end if;
  end loop;
  execute format('select coalesce(jsonb_object_agg(publication_id,to_jsonb(x)),''{}'') from %I.publication x where publication_id=any($1)', w) into was using pubs;
  if w='fiji' then select coalesce(jsonb_object_agg(publication_id,l),'{}') into cols from (select publication_id,jsonb_agg(to_jsonb(p)) l from fiji.publication_province p where publication_id=any(pubs) group by 1) q; end if;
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
    execute format('update %1$I.research_geography g set scholar_id=(select a.scholar_id from %1$I.authorship a where a.publication_id=g.publication_id and a.scholar_id is not null order by a.author_position nulls last, a.authorship_id limit 1) where geography_record_id::text=$1', w) using n.r->>'geography_record_id';
  end loop;
  select coalesce(jsonb_agg(was->g),'[]') into rs from unnest(gone) g;
  if w='fiji' then keep := keep||jsonb_build_object('publication_province',(select coalesce(jsonb_agg(y),'[]') from unnest(gone) g, jsonb_array_elements(cols->g) y)); end if;
  if rs<>'[]' then keep := keep||jsonb_build_object('publication',rs); execute format('delete from %I.publication where publication_id=any($1)', w) using gone; end if;
  -- A shared publication stays, but no longer names this scholar as a linked author.
  if w<>'fiji' and w not in ('samoa','solomon') then
    for n in execute format('select to_jsonb(x) r from %1$I.publication x where publication_id=any($1)', w) using pubs loop
      select jsonb_object_agg(c.k,n.r->c.k) into cols from jsonb_object_keys(n.r) c(k) where c.k in ('verified_indigenous_lead','verified_indigenous_scholar_linked','auth_lead_scholar_id','co_auth_scholar_ids') or c.k ~ '^linked_.*_scholar_count$' or c.k=scholar_links.setup(code)->>'tag';
      if scholar_links.author_links(code,n.r->>'publication_id',sid) then before := before||jsonb_build_object('t','publication','id',n.r->>'publication_id','cols',cols); end if;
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
  insert into scholar_links.removed(country,scholar_id,name,what,moved_to,reason,counts,snapshot,removed_by) values (code,sid,nm,what,moved_to,why,counts,jsonb_build_object('rows',keep,'before',before,'relink',relink,'links',links,'extra',extra),actor);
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
      execute format('select exists(select 1 from %I.%I where %I::text=$1)', w, t, key) into clash using x->>key;
      if clash then raise exception 'The record number % is in use again, so this scholar cannot be brought back automatically.', x->>key using errcode='P0001'; end if;
      perform scholar_links.put(w,t,x);
      if t='news' then perform scholar_links.news_people(w,x->>'news_id'); end if;
    end loop;
  end loop;
  if w='fiji' then insert into fiji.publication_province select y.* from jsonb_array_elements(coalesce(r.snapshot->'rows'->'publication_province','[]')) z, jsonb_populate_record(null::fiji.publication_province,z) y on conflict do nothing; end if;
  for x in select jsonb_array_elements(coalesce(r.snapshot->'extra','[]')) loop
    key := scholar_links.pk((x->>'s')||'.'||(x->>'t')); execute format('delete from %I.%I where %I::text=$1', x->>'s', x->>'t', key) using x->'row'->>key; perform scholar_links.put(x->>'s',x->>'t',x->'row');
  end loop;
  -- Automatic rules may have filled or recounted something: put the kept values back.
  foreach t in array array['publication','degree','scholar'] loop for x in select jsonb_array_elements(coalesce(r.snapshot->'rows'->t,'[]')) loop perform scholar_links.reset(w,t,x); end loop; end loop;
  for x in select jsonb_array_elements(coalesce(r.snapshot->'rows'->'part_row','[]')) loop perform scholar_links.put(w||'_app','part_row',x); end loop;
  for x in select jsonb_array_elements(r.snapshot->'before') loop
    if x->>'t'='news' then execute format('update %I.news set scholar_id=case when coalesce(scholar_id,'''')='''' then $2 else scholar_id||''; ''||$2 end, scholar_display_name=case when scholar_display_name is distinct from $3 then $3 else scholar_display_name end where news_id=$1 and coalesce(scholar_id,'''') !~ $4', w)
        using x->>'id', r.scholar_id, x->'row'->>'scholar_display_name', '(^|[^A-Za-z0-9])'||r.scholar_id||'([^0-9]|$)';
      perform scholar_links.news_people(w,x->>'id');
      execute format('update %I.news set scholar_id=$2 where news_id=$1 and (select array_agg(m[1] order by m[1]) from regexp_matches(scholar_id,''[A-Z]+-[A-Z]+-?[0-9]+'',''g'') m)=(select array_agg(m[1] order by m[1]) from regexp_matches($2,''[A-Z]+-[A-Z]+-?[0-9]+'',''g'') m)', w) using x->>'id', x->'row'->>'scholar_id';
      perform scholar_links.news_people(w,x->>'id');
    elsif x->>'t'='research_geography' then execute format('update %I.research_geography set scholar_id=$2 where geography_record_id::text=$1', w) using x->>'id', r.scholar_id;
    elsif x ? 'cols' then perform scholar_links.reset(w,'publication',(x->'cols')||jsonb_build_object('publication_id',x->>'id'));
    elsif x->>'t'='publication' then execute format('update %I.publication set verified_indigenous_lead=true where publication_id=$1', w) using x->>'id'; end if;
  end loop;
  for x in select jsonb_array_elements(r.snapshot->'relink') loop
    execute format('update %s set %2$I=$2 where %3$I::text=$1 and %2$I is null', (x->>'t')::regclass, x->>'c', scholar_links.pk(x->>'t')) using x->>'k', coalesce(x->>'v',r.scholar_id);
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

-- The receiving country's own word for a kind of publication.
create or replace function scholar_links.pub_type(word text, t text) returns text language plpgsql stable set search_path='' as $$
declare v text; k text; f text := scholar_links.fold(t);
begin
  if t is null then return null; end if;
  k := case when f ~ '(doctoral|phd).*(dissertation|thesis)' then 'PhD Thesis' when f ~ 'master.*thesis' then 'Master''s Thesis' when f ~ 'chapter' then 'Book Chapter' when f ~ 'journal' and f ~ 'article' then 'Journal Article' when f ~ '^conference' then 'Conference Paper' when f ~ 'report' then 'Report' end;
  foreach f in array array[f,coalesce(scholar_links.fold(k),f)] loop
    execute format('select mode() within group (order by publication_type) from %I.publication where scholar_links.fold(publication_type)=$1', word) into v using f; if v is not null then return v; end if;
  end loop;
  return coalesce(k,t);
end $$;

-- Rewrites one row for another country: new wording, no old record numbers, nothing guessed.
create or replace function scholar_links.adapt(r jsonb, tbl text, a text, b text, actor text) returns jsonb language plpgsql set search_path='' as $$
declare o jsonb := jsonb_strip_nulls(r); s jsonb := scholar_links.setup(b); f jsonb := scholar_links.setup(a); w text := scholar_links.word_of(b); d text := (now() at time zone 'Pacific/Honolulu')::date::text; inst text; url text; v text; c text; away boolean;
begin
  execute format('select url from %I.source where source_id=$1', scholar_links.word_of(a)) into url using coalesce(r->>'evidence_source_id', r->>'identity_source_id', r->>'source_id');
  url := coalesce(r->>'evidence_url_1', r->>'source_url', url);
  o := o - array['sheet_row','scholar_share_token','evidence_source_id','evidence_source_id_17','evidence_source_id_21','evidence_source_id_23','evidence_source_id_29','evidence_source_id_32','identity_source_id','source_id','institution_id','current_institution_id','host_institution_id','thesis_publication_id','related_degree_id','related_publication_id','degree_id','funding_id','publication_id','scholar_id','merged_into','about_country','country_focus','updated_at','updated_by','created_at','created_by','added_by','added_on','contact_email_private','scholar_share_url'];
  select coalesce(jsonb_object_agg(key,value),'{}') into o from jsonb_each(o) where key !~ '^(unlabelled_column|reserved_|linked_|tagged_|deduplication_key|dedup_key|bibtex_author)' and key not in ('auth_lead_scholar_id','co_auth_scholar_ids','unsure','uncertain','geography_unsure');
  o := o || jsonb_build_object('country_project',s->>'name','created_at',d,'created_by',actor);
  if tbl in ('degree','non_completed_degree') then
    v := o->>'degree_stage'; if v ~* 'professional' then o := o||jsonb_build_object('degree_stage',s->>'pro'); elsif v ~* 'phd|doctor' then o := o||jsonb_build_object('degree_stage',s->>'phd'); end if;
    if o ? 'finish_completion_year' then o := o||jsonb_build_object('completion_year',o->'finish_completion_year'); end if;
    if o ? 'thesis_repository_url' then o := o||jsonb_build_object('thesis_url_handle',o->'thesis_repository_url'); end if;
    if coalesce(o->>'finish_completion_year','')='' and coalesce(r->>'completion_year',r->>'graduation_year','') ~ '^\d{4}' then o := o||jsonb_build_object('finish_completion_year',left(coalesce(r->>'completion_year',r->>'graduation_year'),4)::int); end if;
    if o ? 'finish_completion_year' then o := o||jsonb_build_object('graduation_year',o->'finish_completion_year'); end if;
    if coalesce(o->>'year_status','')='' then o := o||jsonb_build_object('year_status',case when o->>'completion_status' ~* 'in progress' then 'Current' else coalesce(o->>'finish_completion_year','Year unresolved') end); end if;
    if coalesce(o->>'university_as_recorded','')='' then o := o||jsonb_build_object('university_as_recorded',o->'university'); end if;
    if o ? 'non_completion_status' then o := o||jsonb_build_object('status',o->'non_completion_status'); elsif o ? 'status' then o := o||jsonb_build_object('non_completion_status',o->'status'); end if;
    away := o->>'country' <> coalesce(s->>'country',s->>'name');
    o := (select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(o) where key !~ '^(international|outside_hawaii)');
    if away is not null then
      foreach c in array array['international','international_study','international_from_tonga','international_from_american_samoa','international_from_png','international_from_new_zealand','international_from_naoero'] loop o := o||jsonb_build_object(c,away); end loop;
      o := o||jsonb_build_object('outside_hawaii',not (o->>'country'='United States' and scholar_links.fold(o->>'region')='hawaii'));
    end if;
    if not scholar_links.has(w,tbl,'evidence_url_1') and tbl='degree' then o := o||jsonb_build_object('notes',nullif(concat_ws(' ',o->>'notes',o->>'evidence',case when url<>'' then 'Evidence: '||url end),'')); elsif url<>'' then o := o||jsonb_build_object('evidence_url_1',url); end if;
    if o ? 'broad_discipline' then
      execute format('select coalesce((select min(broad_discipline) from %1$I.degree where scholar_links.fold(broad_discipline)=scholar_links.fold($1)),(select mode() within group (order by broad_discipline) from %1$I.degree where scholar_links.fold(field_discipline)=scholar_links.fold($2)))', w) into v using o->>'broad_discipline', o->>'field_discipline';
      o := (o-'broad_discipline')||case when v is null then '{}' else jsonb_build_object('broad_discipline',v) end;
    end if;
  elsif tbl='position' then
    v := coalesce(r->>'role_status',case r->>'current_flag' when 'true' then 'Current' when 'false' then 'Past' else 'Unresolved' end); if v ~* '^current' then v := 'Current'; elsif v ~* '^(past|former|histor)' then v := s->>'past'; end if;
    if not scholar_links.has(w,tbl,'role_status') then o := o||jsonb_strip_nulls(jsonb_build_object('current_flag',case v when 'Current' then true when s->>'past' then false end,'record_notes',nullif(concat_ws(' ',o->>'record_notes',o->>'evidence_notes',case when url<>'' then 'Source: '||url end),'')));
    else o := o||jsonb_strip_nulls(jsonb_build_object('role_status',v,'source_url',url)); end if;
  elsif tbl='publication' then
    v := coalesce(r->>'authors_full_ordered_list',r->>'authors_as_published_string'); o := o||jsonb_build_object('authors_full_ordered_list',v,'authors_as_published_string',v,'v2_inclusion_flag','Included','verified_indigenous_scholar_linked',true);
    o := o||jsonb_build_object('publication_type',scholar_links.pub_type(w,o->>'publication_type'));
  elsif tbl in ('award','funding') and url<>'' then
    o := o||jsonb_build_object('source_url',url,'evidence_url_1',url,'citation_url',coalesce(r->>'citation_url',url));
  end if;
  inst := coalesce(o->>'institution',o->>'university',o->>'university_host');
  if inst is not null and tbl in ('degree','position') then execute format('select min(institution_id) from %I.institution where scholar_links.fold(institution)=scholar_links.fold($1)', w) into v using inst; if v is not null then o := o||jsonb_build_object('institution_id',v); end if; end if;
  -- American Samoa marks nothing as approved and shows it all, so its false means nothing elsewhere.
  if r->>'public_display_approved' is null or a='ASM' then o := o||'{"public_display_approved":true}'; end if;
  return scholar_links.fit(w,tbl,jsonb_strip_nulls(o));
end $$;

-- Copies one scholar's details into another country, adding only what is not there yet.
create or replace function scholar_links.copy_over(a text, sid text, b text, target text, photo text, actor text) returns jsonb language plpgsql set search_path='' as $$
declare wa text := scholar_links.word_of(a); wb text := scholar_links.word_of(b); s jsonb := scholar_links.setup(b); me jsonb; o jsonb; hit jsonb; r jsonb; t text; id text; found text; pubmap jsonb := '{}'; degmap jsonb := '{}'; made text; d text := (now() at time zone 'Pacific/Honolulu')::date::text; v text; col text; up jsonb := '{}';
  added jsonb := '{"degrees":[],"positions":[],"publications":[],"awards":[],"funding":[],"news":[]}'; had jsonb := '{"degrees":0,"positions":0,"publications":0,"awards":0,"funding":0,"news":0}'; blank jsonb := '[]'; label text; same boolean; used text[] := '{}'; quals text[]; raised boolean := false;
begin
  execute format('select to_jsonb(x) from %I.scholar x where scholar_id=$1', wa) into me using sid;
  if me is null then raise exception 'One of the records has changed. Please start again.' using errcode='P0001'; end if;
  o := scholar_links.adapt(me,'scholar',a,b,actor);
  select jsonb_object_agg(key,value) into o from jsonb_each(o) where key !~ '(^|_)(maternal|paternal|matai|lineage_clan|aiga|parent_line|part_identity)|island|province|village|district|county|region|moku|ahupuaa|iwi|marae|rohe|clan|lineage|provenance|community_|ancest|customary|vanua|cultural|affiliation|samoan|locality|_location|location_|estate_|kainga|haa_|state_territory|electoral|itumalo|_degree_episodes$|_source_id$' and key not in ('scholar_id','roster_tier','inclusion_status','samoan_status','roster','also_on_part_list','customary_affiliation','self_identified_home_community','broad_discipline');
  v := me->>'gender'; o := o-'gender'; if v in ('Male','Tāne','Tangata','Kāne') then o := o||jsonb_build_object('gender',s->>'male'); elsif v in ('Female','Fafine','Fefine','Wahine') then o := o||jsonb_build_object('gender',s->>'female'); end if;
  v := me->>'alive_deceased'; o := o-'alive_deceased'; if v ~ '^(Living|Alive)' then o := o||jsonb_build_object('alive_deceased',s->>'alive'); elsif v='Deceased' then o := o||jsonb_build_object('alive_deceased',v); end if;
  v := me->>'highest_degree_recorded'; if v ~* 'professional' then o := o||jsonb_build_object('highest_degree_recorded',s->>'pro'); elsif v ~* 'phd|doctor' then o := o||jsonb_build_object('highest_degree_recorded',s->>'high'); end if;
  o := o-array['review_status','identity_verification_status'];
  if photo is not null and coalesce(me->>'photo_url','')='' then o := o||jsonb_build_object('photo_url',photo); end if;
  if wa='fiji' and photo is null then select nullif(p.photo,'') into photo from fiji_admin.web_profile p where p.scholar_id=sid and p.photo ~ '^img/scholars/[A-Za-z0-9._-]+$'; if photo is not null then photo := 'https://ronvave.github.io/vave-lab/'||photo; o := o||jsonb_build_object('photo_url',photo); end if; end if;
  if coalesce(me->>'family_name','')<>'' and coalesce(me->>'given_names','')<>'' then
    if wb='fiji' then o := o||jsonb_build_object('scholar_name',(me->>'family_name')||', '||(me->>'given_names')); elsif me->>'scholar_name' like '%,%' then o := o||jsonb_build_object('scholar_name',(me->>'given_names')||' '||(me->>'family_name')); end if;
  end if;
  if target is null then
    made := scholar_links.next_id(b,'scholar');
    o := o||(s->'new')||jsonb_build_object('scholar_id',made,'roster','core','also_on_part_list',false,'public_display_approved',true,'identity_last_checked',d,
      'source_basis',concat_ws(' ',me->>'source_basis','Moved from the '||(scholar_links.setup(a)->>'name')||' database ('||sid||').'),
      'identity_evidence',concat_ws(' ',me->>'identity_evidence','Home set to '||(s->>'name')||' by the database owner ('||d||').'));
    o := scholar_links.fit(wb,'scholar',o); perform scholar_links.put(wb,'scholar',o); target := made;
  else
    execute format('select to_jsonb(x) from %I.scholar x where scholar_id=$1', wb) into hit using target;
    foreach col in array array['title_salutation','gender','orcid_researcher_id','google_scholar_url','current_profile_url','primary_discipline_field','photo_url','alive_deceased','birth_upbringing_geography','year_of_birth','year_of_death','highest_degree_recorded','preferred_family_name','preferred_given_names'] loop
      if coalesce(hit->>col,'') in ('','Unclassified','Unknown / verify') and coalesce(o->>col,'')<>'' then up := up||jsonb_build_object(col,o->col); end if; end loop;
    if coalesce(hit->>'current_institution','')='' and coalesce(hit->>'current_title_role','')='' then foreach col in array array['current_title_role','current_institution','current_department_unit','institution_country','current_leadership_category','current_leadership_level'] loop if o ? col then up := up||jsonb_build_object(col,o->col); end if; end loop; end if;
    if me->>'medical_doctor'='true' and coalesce(hit->>'medical_doctor','')<>'true' then up := up||'{"medical_doctor":true}'; end if;
    select string_agg(btrim(x),'; ' order by n) into v from (select x,min(n) n from regexp_split_to_table(coalesce(me->>'name_variants_aliases','')||case when scholar_links.fold(me->>'scholar_name')<>scholar_links.fold(hit->>'scholar_name') then '; '||(me->>'scholar_name') else '' end,'\s*;\s*') with ordinality q(x,n) where btrim(x)<>'' and position(scholar_links.fold(x) in scholar_links.fold(concat_ws(' ; ',hit->>'name_variants_aliases',hit->>'scholar_name')))=0 group by x) y;
    if v is not null then up := up||jsonb_build_object('name_variants_aliases',concat_ws('; ',nullif(hit->>'name_variants_aliases',''),v)); end if;
    -- Someone on the home country's part-heritage list becomes a full, counted scholar there.
    if coalesce(hit->>'roster','core')<>'core' then
      raised := true;
      up := up||(select coalesce(jsonb_object_agg(k,x),'{}') from jsonb_each(s->'new') z(k,x) where hit ? k)||jsonb_build_object('roster','core','public_display_approved',true,'identity_last_checked',d,
        'identity_evidence',concat_ws(' ',hit->>'identity_evidence','Home set to '||(s->>'name')||' by the database owner ('||d||').'));
      if hit ? 'sheet_row' then execute format('select max(sheet_row)+1 from %I.scholar',wb) into v; up := up||jsonb_build_object('sheet_row',v::int); end if;
      if exists(select 1 from information_schema.columns where table_schema=wb and table_name='publication' and column_name='verified_indigenous_lead') then
        execute format('update %1$I.publication p set verified_indigenous_lead=true from %1$I.authorship a where a.publication_id=p.publication_id and a.scholar_id=$1 and a.is_first_author and p.verified_indigenous_lead is distinct from true',wb) using target; end if;
    end if;
    if up<>'{}' then
      up := up||jsonb_build_object('updated_at',d,'updated_by',actor);
      execute format('update %1$I.scholar t set %2$s from jsonb_populate_record(null::%1$I.scholar,$1) x where t.scholar_id=$2', wb, (select string_agg(format('%1$I=x.%1$I',k),',') from jsonb_object_keys(up) k)) using up, target;
    end if;
  end if;
  -- Fiji keeps card photos in its own list, for pictures stored on this site.
  if wb='fiji' and coalesce(photo,me->>'photo_url','') ~ '^https://ronvave\.github\.io/vave-lab/img/scholars/[A-Za-z0-9._-]+' then
    update fiji_admin.web_profile wp set photo=substring(coalesce(copy_over.photo,me->>'photo_url') from 'img/scholars/[A-Za-z0-9._-]+') where scholar_id=target and coalesce(wp.photo_data,'')='' and wp.photo is null;
  end if;
  -- publications and author links
  for r in execute format('select to_jsonb(p)||jsonb_build_object(''_a'',to_jsonb(a)) from %1$I.authorship a join %1$I.publication p using(publication_id) where a.scholar_id=$1 order by p.year desc nulls last, p.publication_id', wa) using sid loop
    execute format('select publication_id from %I.publication where not publication_id=any($4) and ((coalesce($1,'''')<>'''' and lower(doi)=lower($1)) or (scholar_links.fold(title)=scholar_links.fold($2) and length($2)>12 and (year is null or $3 is null or abs(year-$3)<=1) and (coalesce(doi,'''')='''' or coalesce($1,'''')=''''))) order by (lower(doi)=lower($1)) desc nulls last, publication_id limit 1', wb) into found using r->>'doi', r->>'title', (r->>'year')::int, used;
    if found is null then
      found := scholar_links.pub_id(b,r);
      perform scholar_links.put(wb,'publication',scholar_links.adapt(r-'_a','publication',a,b,actor)||jsonb_build_object('publication_id',found,'verified_indigenous_lead',coalesce((r->'_a'->>'is_first_author')::boolean,false)));
    end if;
    used := used||found; pubmap := pubmap||jsonb_build_object(r->>'publication_id',found);
    execute format('select exists(select 1 from %I.authorship where publication_id=$1 and scholar_id=$2)', wb) into same using found, target;
    if same then had := jsonb_set(had,'{publications}',to_jsonb((had->>'publications')::int+1));
    else
      perform scholar_links.put(wb,'authorship',scholar_links.adapt(r->'_a','authorship',a,b,actor)||jsonb_build_object('authorship_id',scholar_links.next_id(b,'authorship'),'publication_id',found,'scholar_id',target));
      added := jsonb_set(added,'{publications}',(added->'publications')||to_jsonb(concat_ws(', ',r->>'title',r->>'year')));
    end if;
    perform scholar_links.author_links(b,found,target);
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
    execute format('select exists(select 1 from %I.funding where scholar_id=$1 and scholar_links.fold(program)=scholar_links.fold($2) and start_year::text is not distinct from $3)', wb) into same using target,r->>'program',r->>'start_year'; same := same and coalesce(r->>'program','')<>'';
    if same then had := jsonb_set(had,'{funding}',to_jsonb((had->>'funding')::int+1));
    else perform scholar_links.put(wb,'funding',jsonb_strip_nulls(scholar_links.adapt(r,'funding',a,b,actor)||jsonb_build_object('funding_id',scholar_links.next_id(b,'funding'),'scholar_id',target,'degree_id',degmap->(coalesce(r->>'degree_id',''))))); added := jsonb_set(added,'{funding}',(added->'funding')||to_jsonb(coalesce(r->>'program',r->>'scholarship_fellowship_funding','Funding'))); end if;
  end loop;
  -- news
  for r in execute format('select to_jsonb(n) from %1$I.news n join %1$I.news_scholar l using(news_id) where l.scholar_id=$1', wa) using sid loop
    execute format('select to_jsonb(n) from %I.news n where regexp_replace(article_url,''^https?://(www\.)?|/+$'','''',''g'')=regexp_replace($1,''^https?://(www\.)?|/+$'','''',''g'') limit 1', wb) into hit using r->>'article_url';
    if hit is null then
      id := scholar_links.next_id(b,'news');
      perform scholar_links.put(wb,'news',scholar_links.fit(wb,'news',(jsonb_strip_nulls(r)-array['sheet_row','added_by','added_on'])||jsonb_build_object('news_id',id,'scholar_id',target,'scholar_display_name',case when r->>'scholar_id' ~ ';' then me->>'scholar_name' else coalesce(r->>'scholar_display_name',me->>'scholar_name') end,'added_by',split_part(actor,' (',1),'added_on',d))); perform scholar_links.news_people(wb,id);
    elsif coalesce(hit->>'scholar_id','') !~ (target||'([^0-9]|$)') then
      execute format('update %I.news set scholar_id=concat_ws(''; '',nullif(scholar_id,''''),$2), scholar_display_name=concat_ws('' and '',nullif(scholar_display_name,''''),$3) where news_id=$1', wb) using hit->>'news_id', target, me->>'scholar_name'; perform scholar_links.news_people(wb,hit->>'news_id');
    else had := jsonb_set(had,'{news}',to_jsonb((had->>'news')::int+1)); continue; end if;
    added := jsonb_set(added,'{news}',(added->'news')||to_jsonb(r->>'headline'));
  end loop;
  return jsonb_build_object('from',a,'fromId',sid,'target',target,'made',made is not null,'added',added,'had',had,'blank',blank,'filled',(select coalesce(jsonb_agg(k),'[]') from jsonb_object_keys(up) k where k not in ('updated_at','updated_by')),
    'raised',raised,'homePlaces',exists(select 1 from jsonb_each_text(me) where value<>'' and key ~ '^(maternal|paternal)_|_(maternal|paternal)$'));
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
  -- A scholar added after the form submission was marked Added gets the form's countries when the record is first opened.
  if act='read' then perform scholar_links.from_form(f.id) from community.submission f where f.country=code and f.status='Added' and f.fields ? 'pacific_more' and not exists(select 1 from scholar_links.from_form z where z.submission_id=f.id)
    and (f.scholar_id=sid or (f.scholar_id is null and me->>'name' is not null and scholar_links.fold(f.given_names||' '||f.surname)=scholar_links.fold(me->>'name'))); end if;
  select person_id into pid from scholar_links.record where country=code and scholar_id=sid;

  if act='read' then
    execute format('select scholar_links.fold(family_name), split_part(scholar_links.fold(given_names),'' '',1), (select string_agg(z,'' '' order by z) from unnest(string_to_array(scholar_links.fold(scholar_name),'' '')) z) from %I.scholar where scholar_id=$1', w) into fam,giv,ws using sid;
    foreach c in array all_codes loop
      execute format('select coalesce(jsonb_agg(scholar_links.card(%L,s.scholar_id)),''[]'') from %I.scholar s where s.scholar_id<>$1 and not exists(select 1 from scholar_links.record r where r.country=%1$L and r.scholar_id=s.scholar_id and r.person_id=$5)
        and (($2<>'''' and $3<>'''' and scholar_links.fold(s.family_name)=$2 and split_part(scholar_links.fold(s.given_names),'' '',1)=$3) or (select string_agg(z,'' '' order by z) from unnest(string_to_array(scholar_links.fold(s.scholar_name),'' '')) z)=$4)', c, scholar_links.word_of(c)) into x using sid,fam,giv,ws,pid;
      found := found||x;
    end loop;
    return jsonb_build_object('status','ok','me',me,'maybe',found,'ready',to_jsonb(all_codes),
      'places',(select coalesce(jsonb_agg(jsonb_build_object('place',place,'kind',kind,'source',coalesce(source_url,'')) order by rank),'[]') from scholar_links.connection where person_id=pid),
      'records',(select coalesce(jsonb_agg(scholar_links.card(country,scholar_id) order by country),'[]') from scholar_links.record where person_id=pid and not (country=code and scholar_id=sid)));

  elsif act='save' then
    places := coalesce(q->'places','[]'); i := 0;
    if jsonb_typeof(places)<>'array' or jsonb_array_length(places)>15 then return jsonb_build_object('status','bad_request','reason','Too many countries.'); end if;
    for x in select jsonb_array_elements(places) loop
      if coalesce(x->>'place','') not in ('FJI','TON','COK','WSM','ASM','SLB','VUT','PNG','FSM','HAW','NZL','KIR','MHL','NRO','PLW','TUV','NIU','TKL','GUM','MNP','PYF','NCL','WLF','RAP','PCN','TLS','WPA') then return jsonb_build_object('status','bad_request','reason','Choose a country in every row.'); end if;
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
-- The Cook Islands refresh expects the drop when someone is moved or deleted on purpose.
grant execute on function scholar_links.recently_removed(text) to cook_service;
do $$ declare d text := pg_get_functiondef('cook_app.export'::regproc); begin
 if position('recently_removed' in d)=0 then
  if position('''counts'', jsonb_build_object(' in d)=0 then raise exception 'cook export changed'; end if;
  execute replace(d,'''counts'', jsonb_build_object(','''removed'', scholar_links.recently_removed(''COK''), ''counts'', jsonb_build_object('); end if; end $$;

-- Countries ranked on the Find postgraduates form, copied once to Pacific connections when the submission is marked Added.
create table if not exists scholar_links.from_form(submission_id uuid primary key, country text not null, scholar_id text not null, applied_at timestamptz not null default now());
alter table scholar_links.from_form enable row level security;
revoke all on scholar_links.from_form from public, anon, authenticated;
CREATE OR REPLACE FUNCTION scholar_links.from_form(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare s community.submission; w text; sid text; n int; pid uuid; top int; added int;
begin
  select * into s from community.submission where id = p_id;
  if not found or s.status <> 'Added' or not (s.fields ? 'pacific' and s.fields ? 'pacific_more') then return 'none'; end if;
  perform pg_advisory_xact_lock(20261260);
  select scholar_id into sid from scholar_links.from_form where submission_id = p_id;
  if found then return 'saved:' || sid; end if;
  w := scholar_links.word_of(s.country); if w is null then return 'none'; end if;
  if s.scholar_id is not null then execute format('select count(*), max(scholar_id) from %I.scholar where scholar_id = $1', w) into n, sid using s.scholar_id;
  else execute format('select count(*), max(scholar_id) from %I.scholar where scholar_links.fold(family_name) = scholar_links.fold($1) and scholar_links.fold(given_names) = scholar_links.fold($2)', w) into n, sid using s.surname, s.given_names; end if;
  if n <> 1 then return 'no_match'; end if;
  select person_id into pid from scholar_links.record where country = s.country and scholar_id = sid;
  if pid is null then
    insert into scholar_links.person(name, updated_by) values (scholar_links.card(s.country, sid)->>'name', 'Find postgraduates form') returning person_id into pid;
    insert into scholar_links.record values (s.country, sid, pid);
  end if;
  select coalesce(max(rank), 0) into top from scholar_links.connection where person_id = pid;
  insert into scholar_links.connection(person_id, rank, place, kind, source_url, note)
    select pid, top + row_number() over (order by o), c, 'Heritage', null, 'Find postgraduates form'
    from (select scholar_links.place_code(x) c, min(o) o from unnest(array[s.fields->>'pacific'] || string_to_array(s.fields->>'pacific_more', '; ')) with ordinality t(x, o) group by 1) z
    where c is not null and not exists (select 1 from scholar_links.connection k where k.person_id = pid and k.place = c) order by o limit greatest(15 - top, 0);
  get diagnostics added = row_count;
  if added > 0 then update scholar_links.person set updated_at = now(), updated_by = 'Find postgraduates form' where person_id = pid; perform scholar_links.log(s.country, sid, 'Pacific connections', 'filled in', 'From the Find postgraduates form', 'Find postgraduates form'); end if;
  insert into scholar_links.from_form(submission_id, country, scholar_id) values (p_id, s.country, sid);
  return 'saved:' || sid;
end $function$
;

CREATE OR REPLACE FUNCTION scholar_links.place_code(n text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select ('{"Fiji":"FJI","American Samoa":"ASM","Cook Islands":"COK","Federated States of Micronesia":"FSM","Hawaiʻi":"HAW","Kiribati":"KIR","Marshall Islands":"MHL","Naoero (Nauru)":"NRO","New Zealand (Māori)":"NZL","Palau":"PLW","Papua New Guinea":"PNG","Samoa":"WSM","Solomon Islands":"SLB","Tonga":"TON","Tuvalu":"TUV","Vanuatu":"VUT","French Polynesia":"PYF","Guam":"GUM","New Caledonia":"NCL","Niue":"NIU","Northern Mariana Islands":"MNP","Pitcairn Islands":"PCN","Rapa Nui (Easter Island)":"RAP","Tokelau":"TKL","Wallis and Futuna":"WLF","West Papua":"WPA"}'::jsonb)->>n $function$
;

CREATE OR REPLACE FUNCTION community.form_links(p_id uuid)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select scholar_links.from_form(p_id) $function$
;
revoke all on function scholar_links.from_form(uuid), scholar_links.place_code(text), community.form_links(uuid) from public, anon, authenticated;
grant execute on function community.form_links(uuid) to fiji_admin_editor;

-- FSM ethnicity: kept on the scholar record, shown only in the Admin. These two columns are deliberately NOT listed in
-- fsm_app.sheet_column, so the worksheets, the dashboard refresh and Regional never receive them.
-- null = never filled in (an added form submission may fill it); '' = cleared in the Admin, so a form never fills it again.
alter table fsm.scholar add column if not exists community_affiliation_1_ethnicity text, add column if not exists community_affiliation_2_ethnicity text;
comment on column fsm.scholar.community_affiliation_1_ethnicity is 'Admin only. Never add to fsm_app.sheet_column: that would send it to the dashboard.';
comment on column fsm.scholar.community_affiliation_2_ethnicity is 'Admin only. Never add to fsm_app.sheet_column: that would send it to the dashboard.';

create or replace function scholar_links.ethnicity(code text, q jsonb, actor text) returns jsonb language plpgsql set search_path='' as $$
declare sid text := upper(coalesce(q->>'scholarId','')); a text; b text; na text; nb text; f record; bad jsonb := jsonb_build_object('status','bad_request','reason','This scholar is not in the database. Refresh the page.');
begin
  if code<>'FSM' then return jsonb_build_object('status','bad_request','reason','Ethnicity is only kept for the FSM.'); end if;
  if q->>'action'='save_ethnicity' then
    na := btrim(coalesce(q->>'first','')); nb := btrim(coalesce(q->>'second',''));
    if length(na)>80 or length(nb)>80 or (na||nb) ~ '[<>@[:cntrl:]]' then return jsonb_build_object('status','bad_request','reason','Give a short ethnicity name, without symbols.'); end if;
  end if;
  perform scholar_links.begin_work(array['FSM'],actor);
  select community_affiliation_1_ethnicity, community_affiliation_2_ethnicity into a,b from fsm.scholar where scholar_id=sid for update;
  if not found then return bad; end if;
  if q->>'action'='save_ethnicity' then
    if coalesce(a,'') is distinct from coalesce(q->>'was1','') or coalesce(b,'') is distinct from coalesce(q->>'was2','') then return jsonb_build_object('status','bad_request','reason','The ethnicity was changed elsewhere. Close this scholar, open it again, then make your change.'); end if;
    if na is distinct from coalesce(a,'') then update fsm.scholar set community_affiliation_1_ethnicity=na where scholar_id=sid; perform scholar_links.log(code,sid,'Community affiliation 1 ethnicity',coalesce(nullif(na,''),'cleared'),'Set in Admin',actor); end if;
    if nb is distinct from coalesce(b,'') then update fsm.scholar set community_affiliation_2_ethnicity=nb where scholar_id=sid; perform scholar_links.log(code,sid,'Community affiliation 2 ethnicity',coalesce(nullif(nb,''),'cleared'),'Set in Admin',actor); end if;
    return jsonb_build_object('status','ok','saved',true,'first',na,'second',nb);
  end if;
  -- Fill blanks from the newest form submission marked Added. A value already in the Admin always stays.
  if a is null or b is null then
    select nullif(btrim(s.fields->>'p3'),'') p, nullif(btrim(s.fields->>'m3'),'') m into f from community.submission s
      where s.country='FSM' and s.status='Added' and (s.fields ? 'p3' or s.fields ? 'm3') and (s.scholar_id=sid or (s.scholar_id is null
        and exists(select 1 from fsm.scholar x where x.scholar_id=sid and scholar_links.fold(x.family_name)=scholar_links.fold(s.surname) and scholar_links.fold(x.given_names)=scholar_links.fold(s.given_names))
        and (select count(*) from fsm.scholar x where scholar_links.fold(x.family_name)=scholar_links.fold(s.surname) and scholar_links.fold(x.given_names)=scholar_links.fold(s.given_names))=1))
      order by s.created_at desc limit 1;
    if found and ((a is null and f.p is not null) or (b is null and f.m is not null)) then
      perform set_config('fsm_app.actor','Find postgraduates form',true);
      update fsm.scholar set community_affiliation_1_ethnicity=coalesce(a,f.p), community_affiliation_2_ethnicity=coalesce(b,f.m) where scholar_id=sid returning community_affiliation_1_ethnicity, community_affiliation_2_ethnicity into a,b;
      perform scholar_links.log(code,sid,'Ethnicity','filled in','From the Find postgraduates form','Find postgraduates form');
    end if;
  end if;
  return jsonb_build_object('status','ok','first',coalesce(a,''),'second',coalesce(b,''));
end $$;
revoke all on function scholar_links.ethnicity(text,jsonb,text) from public;
