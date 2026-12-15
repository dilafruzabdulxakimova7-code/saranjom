-- Login codes by email through a Google Apps Script web app (scripts/google-apps-script/Code.gs).
-- Does nothing until the dashboard points Authentication > Hooks > Send Email at this function,
-- so local development keeps using the local test mailbox. Setup: docs/EMAIL_APPS_SCRIPT.md.
-- The web app address and the shared secret live in Vault, never in git.
-- Rollback: switch the hook off in the dashboard, then drop function public.send_auth_email(jsonb);
create extension if not exists pg_net;

create function public.send_auth_email(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  kind text := event #>> '{email_data,email_action_type}';
  email text := event #>> '{user,email}';
  new_email text := nullif(event #>> '{user,new_email}', '');
  code text := nullif(event #>> '{email_data,token}', '');
  code_new text := nullif(event #>> '{email_data,token_new}', '');
  script_url text;
  script_secret text;
  letters jsonb;
  letter jsonb;
begin
  -- Notices such as "your password was changed" carry no code and are not sent.
  if code is null and code_new is null then
    return '{}'::jsonb;
  end if;

  select decrypted_secret into script_url from vault.decrypted_secrets where name = 'email_script_url';
  select decrypted_secret into script_secret from vault.decrypted_secrets where name = 'email_script_secret';
  if script_url is null or script_secret is null then
    return jsonb_build_object('error', jsonb_build_object('http_code', 500, 'message', 'Email sending is not configured'));
  end if;

  if kind = 'email_change' and code is not null and code_new is not null then
    letters := jsonb_build_array(jsonb_build_object('to', email, 'code', code), jsonb_build_object('to', new_email, 'code', code_new));
  elsif kind = 'email_change' then
    letters := jsonb_build_array(jsonb_build_object('to', coalesce(new_email, email), 'code', coalesce(code, code_new)));
  else
    letters := jsonb_build_array(jsonb_build_object('to', email, 'code', code));
  end if;

  -- Queued and sent after commit; the answer can be read in net._http_response.
  for letter in select * from jsonb_array_elements(letters) loop
    perform net.http_post(
      url := script_url,
      body := letter || jsonb_build_object('secret', script_secret, 'kind', kind),
      timeout_milliseconds := 10000
    );
  end loop;
  return '{}'::jsonb;
end
$$;

-- Only the auth server may call it; otherwise anyone could send mail through the REST endpoint.
revoke execute on function public.send_auth_email(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.send_auth_email(jsonb) to supabase_auth_admin;
