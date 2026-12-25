-- 014: app admin panel — app-wide switches the owner can turn on and off without a code change
-- ───────────────────────────────────────────────────────────────────────────────────────────

create table if not exists public.nj_app_admins (
  user_id uuid primary key references auth.users on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.nj_app_admins enable row level security;
revoke all on public.nj_app_admins from anon, authenticated;

-- The owner's account (chongwain.eldred5@gmail.com).
insert into public.nj_app_admins(user_id)
select id from auth.users where lower(email) = 'chongwain.eldred5@gmail.com'
on conflict do nothing;

create table if not exists public.nj_app_settings (
  key text primary key check (key in ('wa_signin', 'wa_countries')),
  value jsonb not null,
  updated_by uuid references auth.users,
  updated_at timestamptz not null default now()
);
alter table public.nj_app_settings enable row level security;
revoke all on public.nj_app_settings from anon, authenticated;

-- wa_signin: show "Send code by WhatsApp" to everyone. wa_countries: "all", or a list of country codes.
insert into public.nj_app_settings(key, value) values
  ('wa_signin', 'false'::jsonb),
  ('wa_countries', '"all"'::jsonb)
on conflict (key) do nothing;

create or replace function public.nj_is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nj_app_admins where user_id = auth.uid())
$$;

-- What the sign-in page needs before anyone is signed in. Nothing secret.
create or replace function public.nj_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'wa_signin', coalesce((select value from nj_app_settings where key = 'wa_signin'), 'false'::jsonb),
    'wa_countries', coalesce((select value from nj_app_settings where key = 'wa_countries'), '"all"'::jsonb))
$$;

create or replace function public.nj_admin_overview() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  return nj_public_settings() || jsonb_build_object(
    'codes_24h', (select count(*) from nj_otp_log where created_at > now() - interval '24 hours'),
    'codes_1h', (select count(*) from nj_otp_log where created_at > now() - interval '1 hour'),
    'users', (select count(*) from nj_profiles),
    'groups', (select count(*) from nj_groups),
    'groups_running', (select count(*) from nj_groups where status = 'active'),
    'updated', (select jsonb_object_agg(key, jsonb_build_object('at', updated_at, 'by', (select full_name from nj_profiles where id = updated_by))) from nj_app_settings));
end $$;

create or replace function public.nj_admin_set(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  if p_key = 'wa_signin' then
    perform nj_require(jsonb_typeof(p_value) = 'boolean', 'bad_setting');
  elsif p_key = 'wa_countries' then
    perform nj_require(p_value = '"all"'::jsonb or (jsonb_typeof(p_value) = 'array' and jsonb_array_length(p_value) between 1 and 60
      and not exists (select 1 from jsonb_array_elements(p_value) c where jsonb_typeof(c) <> 'string' or c #>> '{}' !~ '^[1-9][0-9]{0,3}$')), 'bad_setting');
  else
    perform nj_require(false, 'bad_setting');
  end if;
  insert into nj_app_settings(key, value, updated_by, updated_at) values (p_key, p_value, auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end $$;

-- Called only by the nj-send-otp function (service role).
create or replace function public.nj_wa_country_allowed(p_phone text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when v = '"all"'::jsonb then true
              else exists (select 1 from jsonb_array_elements_text(v) c where regexp_replace(coalesce(p_phone,''), '\D', '', 'g') like c || '%') end
    from (select coalesce((select value from nj_app_settings where key = 'wa_countries'), '"all"'::jsonb) v) s
$$;

revoke execute on function public.nj_is_app_admin(), public.nj_public_settings(), public.nj_admin_overview(),
  public.nj_admin_set(text, jsonb), public.nj_wa_country_allowed(text) from public, anon, authenticated;
grant execute on function public.nj_public_settings() to anon, authenticated;
grant execute on function public.nj_is_app_admin(), public.nj_admin_overview(), public.nj_admin_set(text, jsonb) to authenticated;
grant execute on function public.nj_wa_country_allowed(text) to service_role;
