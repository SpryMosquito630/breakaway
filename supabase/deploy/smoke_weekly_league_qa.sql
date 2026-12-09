-- Hosted SQL-role smoke, using an existing hidden confirmed QA account only.
-- No users/emails/credentials are created. Does not prove Supabase Auth/HTTP integration.
-- getWeeklyLeague is a read action but internally updates request_limits; hence this
-- transaction cannot be SET TRANSACTION READ ONLY. ALL incidental writes roll back.
begin;
do $qa$ declare chosen uuid; begin
 select u.id into chosen from auth.users u join app_breakaway_social.profiles p on p.user_id=u.id
 where u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
  and not p.listed and p.handle ~ '^qa_follow_[ab]_' and p.name in ('QA Follow A','QA Follow B')
 order by u.id limit 1;
 if chosen is null then raise exception 'No existing eligible hidden QA account found; no smoke performed.';end if;
 perform set_config('request.jwt.claim.sub',chosen::text,true);
end $qa$;
set local role authenticated;
with response as (select public.breakaway_social_call('getWeeklyLeague','{}') value)
select jsonb_build_object(
 'status',value->>'status','tier',value->'tier','capacity',value->'capacity',
 'participantCount',value->'participantCount','visibleRowCount',jsonb_array_length(value->'items'),
 'personalRank',value->'personalRank','historyCount',jsonb_array_length(value->'history'),
 'podiumCount',value->'podiumCount','promotionCount',value->'promotionCount','demotionCount',value->'demotionCount'
) as qa_league_smoke from response;
rollback;
