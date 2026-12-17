-- Declarative, opt-in. Install only after source/security review. No definer RPC.
-- An exact live session, created in the last ten minutes, is required to initiate
-- deletion. A refreshed access token alone is not recent authentication.
create or replace function public.account_deletion_session(p_user_id uuid, p_session_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$
 select jsonb_build_object('active', count(*) = 1,
   'hasStorage', exists(select 1 from storage.objects where owner_id = p_user_id::text),
   'recent', coalesce(bool_and(s.created_at > now() - interval '10 minutes'), false))
 from auth.sessions s where s.id = p_session_id and s.user_id = p_user_id;
$$;
revoke all on function public.account_deletion_session(uuid, uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_session(uuid, uuid) to service_role;
grant select(id, user_id, created_at) on auth.sessions to service_role;
grant select(owner_id) on storage.objects to service_role;
-- Existing deployed constraints must be reviewed before replacing their action.
-- Refuse an unexpected table/column target instead of silently clobbering it.
do $$
declare c record;
begin
 for c in select * from (values
  ('app_breakaway_social.league_results'::regclass, 'league_results_member_id_fkey', 'app_breakaway_social.league_members'::regclass, 'member_id'),
  ('app_breakaway_social.league_members'::regclass, 'league_members_user_id_fkey', 'auth.users'::regclass, 'user_id')
 ) expected(relation, constraint_name, target, column_name)
 loop
  if not exists(select 1 from pg_constraint fk join pg_attribute a on a.attrelid=fk.conrelid and a.attnum=any(fk.conkey)
    where fk.conrelid=c.relation and fk.conname=c.constraint_name and fk.contype='f'
    and fk.confrelid=c.target and a.attname=c.column_name and array_length(fk.conkey,1)=1) then
   raise exception 'Unexpected deletion foreign key: %', c.constraint_name;
  end if;
 end loop;
end $$;
-- Remove personal league history too, rather than retaining user_id=null rows.
alter table app_breakaway_social.league_results drop constraint league_results_member_id_fkey;
alter table app_breakaway_social.league_results add constraint league_results_member_id_fkey foreign key(member_id) references app_breakaway_social.league_members(id) on delete cascade;
alter table app_breakaway_social.league_members drop constraint league_members_user_id_fkey;
alter table app_breakaway_social.league_members add constraint league_members_user_id_fkey foreign key(user_id) references auth.users(id) on delete cascade;
