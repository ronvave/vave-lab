-- Delete a position in any of the 16 country Admins, and bring it back.
-- A full copy of every deleted position is kept. Only the country-positions function (Owner sign-in) and the Fiji Admin login can run this.
create schema if not exists position_desk;
revoke all on schema position_desk from public;
create table if not exists position_desk.removed (
  removed_id uuid primary key default gen_random_uuid(), country text not null, scholar_id text not null, position_id text not null,
  snapshot jsonb not null, removed_at timestamptz not null default now(), removed_by text not null, restored_at timestamptz, restored_by text);
create index if not exists removed_scholar on position_desk.removed (country, scholar_id) where restored_at is null;
alter table position_desk.removed enable row level security;
grant usage on schema position_desk to fiji_backup_reader;
grant select on position_desk.removed to fiji_backup_reader;

create or replace function position_desk.label(r jsonb) returns text language sql immutable set search_path='' as $$
  select concat_ws(', ', coalesce(nullif(btrim(r->>'academic_professional_title_verbatim'),''), nullif(btrim(r->>'leadership_title_verbatim'),''), 'Untitled role'), nullif(btrim(r->>'institution'),'')) $$;

-- One line in the country's own Change Log, in that country's columns. Fiji's own log is written by its table trigger.
create or replace function position_desk.log(w text, r jsonb, act text, actor text) returns void language plpgsql set search_path='' as $$
declare n text; stem text; now_ timestamptz := now(); was boolean := act='Position deleted'; x jsonb; sid text := r->>'scholar_id'; pid text := r->>'position_id'; full_ text := position_desk.label(r);
begin
  if w='fiji' then return; end if;
  if w in ('asm','hawaii','nz','naoero','png','tonga') then
    x := jsonb_build_object('version','admin-'||to_char(now_ at time zone 'UTC','YYYYMMDD-HH24MISS'),'date',to_char(now_ at time zone 'Pacific/Honolulu','YYYY-MM-DD'),'change',act||': '||full_,'scope_impact',sid||' · Positions '||pid,'source',actor);
  elsif w='solomon' then
    x := jsonb_build_object('timestamp',to_char(now_ at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'editor',actor,'sheet','Positions','record_id',pid,'field',act,'reason','Admin edit','source',sid);
  else
    if w='vanuatu' then n := 'VAN-CHG-'||gen_random_uuid();
    else
      execute format('select regexp_replace(change_id,''[0-9]+$'','''') from %I.change_log where change_id ~ ''[0-9]+$'' order by sheet_row desc nulls last limit 1', w||'_audit') into stem;
      execute format('select lpad((max(substr(change_id,length($1)+1)::bigint)+1)::text, greatest(max(length(change_id)-length($1)),length((max(substr(change_id,length($1)+1)::bigint)+1)::text)),''0'') from %I.change_log where starts_with(change_id,$1) and substr(change_id,length($1)+1) ~ ''^[0-9]{1,8}$''', w||'_audit') into n using stem;
      n := stem||n;
    end if;
    x := case when w='samoa' then jsonb_build_object('change_id',n,'timestamp_utc',to_char(now_ at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'editor',actor,'sheet','Positions','row_key_stable_id',pid,'field',act,'reason','Admin edit, '||sid)
      else jsonb_build_object('change_id',n,'changed_at_utc',to_char(now_ at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC','changed_by',actor,'entity_type','Position','entity_id',pid,'field_action',act,'source_reason','Admin edit, '||sid,'deployment_version','country-positions','sheet','Positions') end;
  end if;
  if not x ? 'change' then x := x||jsonb_build_object(case when was then 'old_value' else 'new_value' end, full_); end if;
  perform scholar_links.put(w||'_audit','change_log',x);
end $$;

create or replace function position_desk.api(w text, q jsonb, actor text) returns jsonb language plpgsql security definer set search_path='' as $$
declare act text := q->>'action'; sid text := upper(btrim(coalesce(q->>'scholarId',''))); r jsonb; n int; k uuid; d record; taken boolean; pid text; stem text; num text; lock_ bigint;
begin
  if session_user='fiji_admin_editor' and w<>'fiji' then raise exception 'not allowed' using errcode='42501'; end if;
  lock_ := (('{"fiji":20261230,"cook":20261223,"tonga":20261231,"solomon":20261232,"vanuatu":20261233,"samoa":20261234,"hawaii":20261235,"fsm":20261236,"asm":20261237,"png":20261238,"nz":20261239,"naoero":20261240,"tuvalu":20261241,"kiribati":20261242,"marshall":20261243,"palau":20261244}'::jsonb)->>w)::bigint;
  if lock_ is null or sid='' then return jsonb_build_object('status','bad_request'); end if;
  if act='removed' then
    return jsonb_build_object('status','ok','list',(select coalesce(jsonb_agg(jsonb_build_object('key',removed_id,'title',coalesce(nullif(btrim(snapshot->>'academic_professional_title_verbatim'),''),snapshot->>'leadership_title_verbatim',''),'inst',coalesce(snapshot->>'institution',''),'start',coalesce(snapshot->>'start_year',''),'end',coalesce(snapshot->>'end_year',''),'at',removed_at) order by removed_at desc),'[]')
      from position_desk.removed where country=w and scholar_id=sid and restored_at is null));
  end if;
  perform pg_advisory_xact_lock(lock_);
  perform set_config(w||'_app.actor', actor, true);
  if act='delete' then
    -- Fiji names a position by its ID; the others by its row, checked against the ID when the page has it.
    execute format('select count(*), (jsonb_agg(to_jsonb(p)))->0 from %I.position p where upper(p.scholar_id)=$1 and case when $2=''fiji'' then p.position_id=$3 else p.sheet_row::text=$3 and ($4='''' or p.position_id=$4) end', w)
      into n, r using sid, w, coalesce(q->>'row',''), coalesce(q->>'positionId','');
    if n<>1 then return jsonb_build_object('status','not_found','reason','This position was not found. Close the scholar and open it again.'); end if;
    if q ? 'title' and coalesce(q->>'title','')<>coalesce(btrim(coalesce(r->>'academic_professional_title_verbatim','')),'') then return jsonb_build_object('status','changed','reason','This position changed after you opened the scholar. Close it and open it again.'); end if;
    insert into position_desk.removed(country,scholar_id,position_id,snapshot,removed_by) values (w,r->>'scholar_id',r->>'position_id',r,actor) returning removed_id into k;
    execute format('delete from %I.position where position_id=$1', w) using r->>'position_id';
    perform position_desk.log(w,r,'Position deleted',actor);
    return jsonb_build_object('status','ok','saved',true,'key',k,'label',position_desk.label(r));
  elsif act='restore' then
    select * into d from position_desk.removed where removed_id=(q->>'key')::uuid and country=w and upper(scholar_id)=sid and restored_at is null for update;
    if not found then return jsonb_build_object('status','not_found','reason','This position was already brought back.'); end if;
    r := d.snapshot; pid := r->>'position_id';
    execute format('select exists(select 1 from %I.scholar where scholar_id=$1)', w) into taken using r->>'scholar_id';
    if not taken then return jsonb_build_object('status','not_found','reason','This scholar is no longer in this database.'); end if;
    if r->>'sheet_row' is not null then
      execute format('select exists(select 1 from %I.position where sheet_row=$1)', w) into taken using (r->>'sheet_row')::int;
      if taken then r := r-'sheet_row'; end if;
    end if;
    execute format('select exists(select 1 from %I.position where position_id=$1)', w) into taken using pid;
    if taken then -- its number was given to a newer position
      stem := regexp_replace(pid,'[0-9]+$',''); num := substr(pid,length(stem)+1);
      execute format('select (max(substr(position_id,length($1)+1)::bigint)+1)::text from %I.position where starts_with(position_id,$1) and substr(position_id,length($1)+1) ~ ''^[0-9]{1,8}$''', w) into num using stem;
      pid := stem||lpad(num,greatest(length(num),length(r->>'position_id')-length(stem)),'0'); r := r||jsonb_build_object('position_id',pid);
    end if;
    perform scholar_links.put(w,'position',r);
    execute format('select to_jsonb(p) from %I.position p where position_id=$1', w) into r using pid;
    update position_desk.removed set restored_at=now(), restored_by=actor where removed_id=d.removed_id;
    perform position_desk.log(w,r,'Position brought back',actor);
    return jsonb_build_object('status','ok','saved',true,'positionId',pid,'row',case when w='fiji' then pid else r->>'sheet_row' end,'label',position_desk.label(r));
  end if;
  return jsonb_build_object('status','bad_request');
end $$;
revoke all on all functions in schema position_desk from public, anon, authenticated, service_role;
grant usage on schema position_desk to fiji_admin_editor;
grant execute on function position_desk.api(text,jsonb,text) to fiji_admin_editor;
