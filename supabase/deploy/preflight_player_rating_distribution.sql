-- Read-only function/permission metadata. No owner records, identities or summaries.
select jsonb_build_object(
 'distributionReviewed',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.publish_progress(uuid,jsonb)') and md5(prosrc) in ('e52755197ad4e82b1ea1ad402b223b1d','2ceec0c20251dc6b17257fb4d5d56da3') and not prosecdef and proconfig=array['search_path=""']::text[]),
 'distributionInstalled',exists(select 1 from pg_proc where oid=to_regprocedure('app_breakaway_social.publish_progress(uuid,jsonb)') and md5(prosrc)='2ceec0c20251dc6b17257fb4d5d56da3' and not prosecdef and proconfig=array['search_path=""']::text[]),
 'publicationStorageRls',exists(select 1 from pg_class where oid=to_regclass('app_breakaway_social.progress_publications') and relrowsecurity),
 'clientTablePrivileges',coalesce(has_table_privilege('anon',to_regclass('app_breakaway_social.progress_publications'),'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',to_regclass('app_breakaway_social.progress_publications'),'SELECT,INSERT,UPDATE,DELETE'),false),
 'clientHelperPrivileges',coalesce(has_function_privilege('anon',to_regprocedure('app_breakaway_social.publish_progress(uuid,jsonb)'),'EXECUTE') or has_function_privilege('authenticated',to_regprocedure('app_breakaway_social.publish_progress(uuid,jsonb)'),'EXECUTE'),false)
) as player_rating_distribution_metadata;
