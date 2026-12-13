#!/usr/bin/env python3
"""Render review-only guarded deployment from the declared consent schema."""
import hashlib
from pathlib import Path
import re
import sys
ROOT=Path(__file__).resolve().parents[2]
s=(ROOT/'supabase/schemas/coach_consent.sql').read_text()
functions=[]
for match in re.finditer(r'create function ([\w.]+)\((.*?)\) returns .*?security (definer|invoker).*?as \$\$(.*?)\$\$;',s,re.S):
    name,args,security,body=match.groups()
    signature=name+'('+','.join(arg.strip().split()[-1] for arg in args.split(',') if arg.strip())+')'
    functions.append((signature,hashlib.md5(body.encode()).hexdigest(),security=='definer'))
assert len(functions)==5
checks=[]
for sig,digest,definer in functions:
    checks.append(f"(to_regprocedure('{sig}') is not null and exists(select 1 from pg_proc where oid=to_regprocedure('{sig}') and md5(prosrc)='{digest}' and prosecdef={'true' if definer else 'false'} and proconfig=array['search_path=\"\"']))")
reviewed=' and '.join(checks)
guard="""-- Guarded additive installation or exact reviewed retry only. No hosted execution performed.
begin;
do $guard$
begin
 if exists(select 1 from pg_namespace where nspname='app_coach_consent') then
  if not (REVIEWED) then raise exception 'Unreviewed existing Coach consent functions; inspect before upgrade.';end if;
  if (select count(*) from pg_class where relnamespace='app_coach_consent'::regnamespace and relkind='r')<>2
   or not exists(select 1 from pg_class where oid=to_regclass('app_coach_consent.ages') and relrowsecurity)
   or not exists(select 1 from pg_class where oid=to_regclass('app_coach_consent.grants') and relrowsecurity) then
   raise exception 'Unreviewed existing Coach consent tables; inspect before upgrade.';
  end if;
 else
  if to_regprocedure('public.coach_consent_status()') is not null or to_regprocedure('public.coach_register_age(text)') is not null
   or to_regprocedure('public.coach_declare_guardian_consent(text,boolean,boolean)') is not null or to_regprocedure('public.coach_revoke_guardian_consent(uuid)') is not null then
   raise exception 'Unreviewed conflicting public Coach consent RPC.';
  end if;
 end if;
end $guard$;
""".replace('REVIEWED',reviewed)
deploy=guard+s.replace('create schema app_coach_consent;', 'create schema if not exists app_coach_consent;').replace('create table ', 'create table if not exists ').replace('create index ', 'create index if not exists ').replace('create function ', 'create or replace function ')+'\ncommit;\n'
verify="""-- Read-only schema and privilege inventory. Never reads account/consent records.
select jsonb_build_object(
 'schemaInstalled',exists(select 1 from pg_namespace where nspname='app_coach_consent'),
 'functionsReviewed',(REVIEWED),
 'rlsTables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_coach_consent' and c.relkind='r' and c.relrowsecurity),
 'clientTableGrants',(select count(*) from information_schema.role_table_grants where table_schema='app_coach_consent' and grantee in ('PUBLIC','anon','authenticated')),
 'authenticatedRpcCount',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('coach_consent_status','coach_register_age','coach_declare_guardian_consent','coach_revoke_guardian_consent') and has_function_privilege('authenticated',p.oid,'execute')),
 'anonymousRpcCount',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('coach_consent_status','coach_register_age','coach_declare_guardian_consent','coach_revoke_guardian_consent') and has_function_privilege('anon',p.oid,'execute'))
);
""".replace('REVIEWED',reviewed)
for file, content in [('coach_consent.sql',deploy),('preflight_coach_consent.sql',verify),('verify_coach_consent.sql',verify)]:
    path=ROOT/'supabase/deploy'/file
    if '--check' in sys.argv:
        assert path.read_text()==content, str(path)+' drifted; rerun render-coach-consent.py'
    else:path.write_text(content)
