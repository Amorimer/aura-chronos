-- "Continuar recebendo?" at most once per 24h, counted from the user's last tap or message.
-- It goes out 23h30 after that (WhatsApp closes the free window at 24h), at any hour: the time
-- follows the hour the user was last active. Sends are allowed until 23h57 instead of 23h.
create or replace function private.wa_for(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p.whatsapp_phone is not null and p.whatsapp_notify then
    jsonb_build_object('phone', p.whatsapp_phone, 'window', coalesce(p.whatsapp_last_inbound_at > now() - interval '23 hours 57 minutes', false))
  end
  from public.profiles p where p.id = p_user
$$;

do $mig$
declare d text := pg_get_functiondef('private.dispatch'::regproc); n text;
begin
  n := replace(d, 'between now() - interval ''23 hours'' and now() - interval ''12 hours''',
                  'between now() - interval ''23 hours 55 minutes'' and now() - interval ''23 hours 30 minutes''');
  if n = d then raise exception 'keepalive interval not found'; end if;
  d := n;
  n := regexp_replace(d, '\n\s*and extract\(hour from now\(\) at time zone pr\.timezone\) between 8 and 21', '');
  if n = d then raise exception 'keepalive hours not found'; end if;
  d := n;
  n := replace(d, 'Toque no botão abaixo e eu sigo te lembrando dos seus compromissos.',
                  'Toque no botão abaixo e eu sigo te avisando por mais 24 horas.');
  if n = d then raise exception 'keepalive text not found'; end if;
  execute n;
end $mig$;
