-- Guarded additive installation or exact reviewed retry only. No hosted execution performed.
begin;
do $guard$
begin
 if exists(select 1 from pg_namespace where nspname='app_coach_consent') then
  if not ((to_regprocedure('app_coach_consent.dispatch(text,jsonb)') is not null and exists(select 1 from pg_proc where oid=to_regprocedure('app_coach_consent.dispatch(text,jsonb)') and md5(prosrc)='bea311c36caf51bb385cbca1b34b0ae2' and prosecdef=true and proconfig=array['search_path=""'])) and (to_regprocedure('public.coach_consent_status()') is not null and exists(select 1 from pg_proc where oid=to_regprocedure('public.coach_consent_status()') and md5(prosrc)='21ae6f6806ec21d7f3082934de07b8ff' and prosecdef=false and proconfig=array['search_path=""'])) and (to_regprocedure('public.coach_register_age(text)') is not null and exists(select 1 from pg_proc where oid=to_regprocedure('public.coach_register_age(text)') and md5(prosrc)='a642f9d49ea0cab48ae101f02f3fe3cf' and prosecdef=false and proconfig=array['search_path=""'])) and (to_regprocedure('public.coach_declare_guardian_consent(text,boolean,boolean)') is not null and exists(select 1 from pg_proc where oid=to_regprocedure('public.coach_declare_guardian_consent(text,boolean,boolean)') and md5(prosrc)='e47a34873a57a6fca7963ba988b29ab4' and prosecdef=false and proconfig=array['search_path=""'])) and (to_regprocedure('public.coach_revoke_guardian_consent(uuid)') is not null and exists(select 1 from pg_proc where oid=to_regprocedure('public.coach_revoke_guardian_consent(uuid)') and md5(prosrc)='f3eedf48e36abaf881ba18964980b6e9' and prosecdef=false and proconfig=array['search_path=""']))) then raise exception 'Unreviewed existing Coach consent functions; inspect before upgrade.';end if;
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
-- PREPARED ONLY. Account-bound DECLARED guardian consent for online Coach.
-- A hand-the-phone declaration is NOT independent parent/age/relationship verification
-- and is not a claim of legal compliance. No DOB, parent email, or legal name retained.
create schema if not exists app_coach_consent;
revoke all on schema app_coach_consent from public,anon,authenticated;
grant usage on schema app_coach_consent to authenticated;
create table if not exists app_coach_consent.ages (
 user_id uuid primary key references auth.users on delete cascade,
 age_band text not null check(age_band in ('under13','13to17','adult')),
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists app_coach_consent.grants (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 policy_version text not null,
 actor text not null check(actor='declared_parent_guardian'),
 include_saved_training boolean not null,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default (now()+interval '90 days'),
 revoked_at timestamptz
);
create index if not exists coach_grants_user_created on app_coach_consent.grants(user_id,created_at desc);
alter table app_coach_consent.ages enable row level security;
alter table app_coach_consent.grants enable row level security;
-- No direct table access: bounded RPCs are the complete account-owned interface.
revoke all on all tables in schema app_coach_consent from public,anon,authenticated;

create or replace function app_coach_consent.dispatch(op text,body jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid(); band text; consent app_coach_consent.grants%rowtype;
 policy constant text:='openai-coach-saved-training-2026-12-v2';
begin
 if actor_id is null or not exists(select 1 from auth.users u where u.id=actor_id and u.email_confirmed_at is not null and u.is_anonymous is false) then
  raise exception 'A confirmed signed-in account is required.' using errcode='42501';
 end if;
 -- Serialize age registration, declaration and revocation for the authenticated user.
 perform u.id from auth.users u where u.id=actor_id for update;
 select age_band into band from app_coach_consent.ages where user_id=actor_id;
 if op='register' then
  if body->>'ageBand' is null or body->>'ageBand' not in ('under13','13to17','adult') then raise exception 'Invalid declared age band.';end if;
  if band is not null and band<>body->>'ageBand' then raise exception 'The account age declaration cannot be changed here.' using errcode='42501';end if;
  insert into app_coach_consent.ages(user_id,age_band) values(actor_id,body->>'ageBand') on conflict(user_id) do nothing;
  band:=body->>'ageBand';
 elsif op='declare' then
  if band is distinct from '13to17' then raise exception 'Only teen accounts can record guardian consent.' using errcode='42501';end if;
  if body->>'policyVersion' is distinct from policy or body->'guardianAttestation' is distinct from 'true'::jsonb
   or jsonb_typeof(body->'includeSavedTraining') is distinct from 'boolean' then
   raise exception 'Explicit guardian declaration, current disclosure and sharing scope are required.' using errcode='42501';
  end if;
  if (select count(*) from app_coach_consent.grants where user_id=actor_id and created_at>now()-interval '24 hours')>=10 then raise exception 'Consent update limit reached. Try tomorrow.' using errcode='54000';end if;
  update app_coach_consent.grants set revoked_at=now() where user_id=actor_id and revoked_at is null;
  insert into app_coach_consent.grants(user_id,policy_version,actor,include_saved_training)
   values(actor_id,policy,'declared_parent_guardian',(body->>'includeSavedTraining')::boolean);
 elsif op='revoke' then
  update app_coach_consent.grants set revoked_at=coalesce(revoked_at,now()) where id=(body->>'grantId')::uuid and user_id=actor_id;
  if not found then raise exception 'This consent is unavailable.' using errcode='42501';end if;
 elsif op<>'status' then
  raise exception 'Unknown consent operation.' using errcode='42501';
 end if;
 select * into consent from app_coach_consent.grants where user_id=actor_id and policy_version=policy order by created_at desc,id desc limit 1;
 return jsonb_build_object('ageBand',coalesce(band,'unknown'),'policyVersion',policy,
  'basicAllowed',coalesce(band='adult' or (band='13to17' and consent.revoked_at is null and consent.expires_at>now()),false),
  'savedTrainingAllowed',coalesce(band='adult' or (band='13to17' and consent.revoked_at is null and consent.expires_at>now() and consent.include_saved_training),false),
  'guardianStatus',case when consent.id is null then 'none' when consent.revoked_at is not null or consent.expires_at<=now() then 'revoked' else 'approved' end,
  'grantId',consent.id,
  'guardianActor',case when consent.id is not null then consent.actor else null end);
end $$;
revoke all on function app_coach_consent.dispatch(text,jsonb) from public,anon,authenticated;
grant execute on function app_coach_consent.dispatch(text,jsonb) to authenticated;

create or replace function public.coach_consent_status() returns jsonb language sql security invoker set search_path='' as $$select app_coach_consent.dispatch('status','{}'::jsonb)$$;
create or replace function public.coach_register_age(p_age_band text) returns jsonb language sql security invoker set search_path='' as $$select app_coach_consent.dispatch('register',jsonb_build_object('ageBand',p_age_band))$$;
create or replace function public.coach_declare_guardian_consent(p_policy_version text,p_include_saved_training boolean,p_guardian_attestation boolean) returns jsonb language sql security invoker set search_path='' as $$select app_coach_consent.dispatch('declare',jsonb_build_object('policyVersion',p_policy_version,'includeSavedTraining',p_include_saved_training,'guardianAttestation',p_guardian_attestation))$$;
create or replace function public.coach_revoke_guardian_consent(p_grant_id uuid) returns jsonb language sql security invoker set search_path='' as $$select app_coach_consent.dispatch('revoke',jsonb_build_object('grantId',p_grant_id))$$;
revoke all on function public.coach_consent_status(),public.coach_register_age(text),public.coach_declare_guardian_consent(text,boolean,boolean),public.coach_revoke_guardian_consent(uuid) from public,anon,authenticated;
grant execute on function public.coach_consent_status(),public.coach_register_age(text),public.coach_declare_guardian_consent(text,boolean,boolean),public.coach_revoke_guardian_consent(uuid) to authenticated;

commit;
