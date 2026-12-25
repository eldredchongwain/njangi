-- 013: account safety — limits on WhatsApp sign-in codes, the devices a member is signed in on, new-phone alerts
-- ──────────────────────────────────────────────────────────────────────────────────────────────────────────

-- Sign-in codes sent by WhatsApp: one row per code, keyed by a hash of the phone number (no numbers stored).
create table if not exists public.nj_otp_log (
  id bigint generated always as identity primary key,
  phone_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists nj_otp_log_phone on public.nj_otp_log(phone_hash, created_at);
alter table public.nj_otp_log enable row level security;
revoke all on public.nj_otp_log from anon, authenticated;

-- Called only by the nj-send-otp function (service role). Allows a code unless:
-- 3 codes to this number in the last 10 minutes, 8 in the last 24 hours, or 300 to all numbers in the last hour.
create or replace function public.nj_otp_allow(p_phone text) returns boolean
language plpgsql security definer set search_path = public as $$
declare h text := encode(sha256(convert_to('nj:' || regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 'UTF8')), 'hex');
begin
  delete from nj_otp_log where created_at < now() - interval '2 days';
  if (select count(*) from nj_otp_log where phone_hash = h and created_at > now() - interval '10 minutes') >= 3
     or (select count(*) from nj_otp_log where phone_hash = h and created_at > now() - interval '24 hours') >= 8
     or (select count(*) from nj_otp_log where created_at > now() - interval '1 hour') >= 300 then
    return false;
  end if;
  insert into nj_otp_log(phone_hash) values (h);
  return true;
end $$;

-- Devices (phone or computer browsers) a member has signed in on.
create table if not exists public.nj_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  device_id text not null check (char_length(device_id) between 8 and 64),
  label text check (char_length(label) <= 80),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  alerted_at timestamptz,
  unique (user_id, device_id)
);
alter table public.nj_devices enable row level security;
revoke all on public.nj_devices from anon;
revoke insert, update, delete, truncate on public.nj_devices from authenticated;
grant select on public.nj_devices to authenticated;
drop policy if exists nj_devices_own on public.nj_devices;
create policy nj_devices_own on public.nj_devices for select to authenticated using (user_id = auth.uid());

-- Record this device. Returns is_new = true when it was never seen before and the member already had another device.
create or replace function public.nj_register_device(p_device text, p_label text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); existed boolean; others int;
begin
  perform nj_require(uid is not null, 'not_signed_in');
  perform nj_require(char_length(coalesce(p_device,'')) between 8 and 64, 'bad_device');
  select exists (select 1 from nj_devices where user_id = uid and device_id = p_device) into existed;
  select count(*) into others from nj_devices where user_id = uid and device_id <> p_device;
  insert into nj_devices(user_id, device_id, label) values (uid, p_device, left(coalesce(p_label,''), 80))
  on conflict (user_id, device_id) do update set last_seen = now(), label = coalesce(nullif(excluded.label,''), nj_devices.label);
  return jsonb_build_object('is_new', not existed and others > 0, 'others', others);
end $$;

-- After "sign out of all other devices": forget the other devices, so signing in again there counts as a new phone.
create or replace function public.nj_forget_other_devices(p_keep text) returns void
language sql security definer set search_path = public as $$
  delete from nj_devices where user_id = auth.uid() and device_id <> coalesce(p_keep, '')
$$;

-- Called only by the nj-device-alert function (service role): claims the alert for a device seen in the last 10 minutes,
-- once, and returns its label and the member's other push subscriptions.
create or replace function public.nj_device_alert_claim(p_user uuid, p_device text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d nj_devices;
begin
  update nj_devices set alerted_at = now()
   where user_id = p_user and device_id = p_device and alerted_at is null and first_seen > now() - interval '10 minutes'
  returning * into d;
  if d.id is null then return null; end if;
  return jsonb_build_object('label', d.label, 'at', d.first_seen,
    'lang', (select lang from nj_profiles where id = p_user),
    'push', (select coalesce(p.notify_push, true) from nj_profiles p where p.id = p_user),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]') from nj_push_subs where user_id = p_user));
end $$;

revoke execute on function public.nj_otp_allow(text), public.nj_device_alert_claim(uuid, text) from public, anon, authenticated;
revoke execute on function public.nj_register_device(text, text), public.nj_forget_other_devices(text) from public, anon;
grant execute on function public.nj_register_device(text, text), public.nj_forget_other_devices(text) to authenticated;
grant execute on function public.nj_otp_allow(text), public.nj_device_alert_claim(uuid, text) to service_role;
