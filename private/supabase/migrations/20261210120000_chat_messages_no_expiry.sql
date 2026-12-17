-- Community chat messages no longer expire.
-- Previously pup_social_cleanup() rewrote the body of every published,
-- rejected, or removed message older than 30 days to '[content expired]',
-- destroying the original text in place. That update is removed: published
-- messages stay readable until moderation removes them.
-- Unchanged: messages still pending staff review after 24 hours expire
-- before publication, reports age out after 90 days, and moderation action
-- records age out after 180 days. The hourly pg_cron job
-- 'puppy-social-hourly-cleanup' keeps calling this function as-is; no cron
-- change is needed. Bodies already overwritten with '[content expired]'
-- cannot be restored by this migration (the original text was not copied
-- anywhere); those rows are left untouched pending a separate decision.
create or replace function public.pup_social_cleanup()
 returns jsonb language plpgsql security definer set search_path='' as $fn$
declare v_pending int;v_reports int;v_actions int;begin
 update puppy_social.messages set state='expired',body='[expired before review]',
  screening_codes=array[]::text[] where state='pending'
  and created_at<now()-interval '24 hours';
 get diagnostics v_pending=row_count;
 delete from puppy_social.reports where created_at<now()-interval '90 days';
 get diagnostics v_reports=row_count;
 delete from puppy_social.moderation_actions where created_at<now()-interval '180 days';
 get diagnostics v_actions=row_count;
 return pg_catalog.jsonb_build_object('pending_expired',v_pending,
  'reports_expired',v_reports,'audits_expired',v_actions);
end $fn$;
revoke all on function public.pup_social_cleanup() from public,anon,authenticated;
grant execute on function public.pup_social_cleanup() to service_role;
