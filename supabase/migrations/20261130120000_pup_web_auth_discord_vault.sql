-- Pup web auth Discord notifications read their webhook from Supabase Vault.
-- The AUTH_WEBHOOK Vault secret stays the single source of truth. This
-- SECURITY DEFINER function is the only reader: it posts the already-built
-- Discord payload with pg_net and never returns the webhook URL.
-- Only the service role may call it, matching the other pup web RPCs.

create or replace function public.pup_web_notify_auth_discord(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_req bigint;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or octet_length(p_payload::text) > 8000 then
    return jsonb_build_object('queued', false, 'reason', 'INVALID_PAYLOAD');
  end if;

  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'AUTH_WEBHOOK'
  limit 1;

  if v_url is null
     or v_url !~ '^https://discord[.]com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then
    return jsonb_build_object('queued', false, 'reason', 'AUTH_WEBHOOK_NOT_SET');
  end if;

  select net.http_post(
    url := v_url,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := p_payload,
    timeout_milliseconds := 3500
  ) into v_req;

  return jsonb_build_object('queued', true, 'request_id', v_req);
exception when others then
  -- Notifications are best effort; never break an auth response.
  return jsonb_build_object('queued', false, 'reason', 'NOTIFY_FAILED');
end;
$$;

revoke all on function public.pup_web_notify_auth_discord(jsonb)
  from public, anon, authenticated;
grant execute on function public.pup_web_notify_auth_discord(jsonb)
  to service_role;
