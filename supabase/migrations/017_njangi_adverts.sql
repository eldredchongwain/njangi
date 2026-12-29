-- 017: adverts. Only app admins add them; they show on an Adverts page, as one card on Home and as one card in groups.
--      One admin switch (ads_enabled, off by default) turns them on or off for everyone. Only counts are kept: no per-person tracking.

create table if not exists public.nj_ads (
  id uuid primary key default gen_random_uuid(),
  sponsor text not null check (length(sponsor) between 1 and 60),
  title text not null check (length(title) between 1 and 80),
  body text not null default '' check (length(body) <= 280),
  link_url text check (link_url is null or (link_url ~ '^https://[^\s]+$' and length(link_url) <= 500)),
  link_label text check (link_label is null or length(link_label) <= 30),
  image_path text check (image_path is null or image_path ~ '^[A-Za-z0-9/_.-]{1,200}$'),
  places text[] not null default array['page'] check (places <@ array['home','page','group'] and cardinality(places) >= 1),
  active boolean not null default true,
  starts_on date,
  ends_on date check (ends_on is null or starts_on is null or ends_on >= starts_on),
  sort integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.nj_ads enable row level security;
revoke all on public.nj_ads from anon, authenticated;

create table if not exists public.nj_ad_stats (
  ad_id uuid not null references public.nj_ads on delete cascade,
  day date not null default current_date,
  place text not null check (place in ('home','page','group')),
  views integer not null default 0,
  clicks integer not null default 0,
  primary key (ad_id, day, place)
);
alter table public.nj_ad_stats enable row level security;
revoke all on public.nj_ad_stats from anon, authenticated;

alter table public.nj_app_settings drop constraint if exists nj_app_settings_key_check;
alter table public.nj_app_settings add constraint nj_app_settings_key_check check (key in ('wa_signin', 'wa_countries', 'ads_enabled'));
insert into public.nj_app_settings(key, value) values ('ads_enabled', 'false'::jsonb) on conflict (key) do nothing;

-- the switch is part of the public settings, so the app knows whether to look for adverts
create or replace function public.nj_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'wa_signin', coalesce((select value from nj_app_settings where key = 'wa_signin'), 'false'::jsonb),
    'wa_countries', coalesce((select value from nj_app_settings where key = 'wa_countries'), '"all"'::jsonb),
    'ads_enabled', coalesce((select value from nj_app_settings where key = 'ads_enabled'), 'false'::jsonb))
$$;

do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_admin_set(text, jsonb)'::regprocedure) into src;
  if position('ads_enabled' in src) = 0 then
    src := replace(src, $r$  if p_key = 'wa_signin' then$r$, $r$  if p_key in ('wa_signin', 'ads_enabled') then$r$);
    execute src;
  end if;
end $$;

create or replace function public.nj_ads_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from nj_app_settings where key = 'ads_enabled'), false)
$$;

-- adverts a signed-in person sees in one place
create or replace function public.nj_ads_list(p_place text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'sponsor', a.sponsor, 'title', a.title, 'body', a.body,
           'link_url', a.link_url, 'link_label', a.link_label, 'image_path', a.image_path) order by a.sort, a.created_at desc), '[]'::jsonb)
    from nj_ads a
   where auth.uid() is not null and nj_ads_on() and a.active and p_place = any(a.places)
     and (a.starts_on is null or a.starts_on <= (now() at time zone 'Africa/Douala')::date)
     and (a.ends_on is null or a.ends_on >= (now() at time zone 'Africa/Douala')::date)
$$;

-- counts only: one view per advert per screen visit, one click per tap
create or replace function public.nj_ad_event(p_ad uuid, p_place text, p_click boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_place not in ('home','page','group') or not nj_ads_on()
     or not exists (select 1 from nj_ads where id = p_ad and active) then return; end if;
  insert into nj_ad_stats(ad_id, day, place, views, clicks) values (p_ad, current_date, p_place, case when p_click then 0 else 1 end, case when p_click then 1 else 0 end)
  on conflict (ad_id, day, place) do update set views = nj_ad_stats.views + excluded.views, clicks = nj_ad_stats.clicks + excluded.clicks;
end $$;

-- admin: every advert with its totals
create or replace function public.nj_admin_ads() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  return jsonb_build_object('enabled', nj_ads_on(), 'ads', coalesce((select jsonb_agg(to_jsonb(a) || jsonb_build_object(
      'views', coalesce((select sum(views) from nj_ad_stats s where s.ad_id = a.id), 0),
      'clicks', coalesce((select sum(clicks) from nj_ad_stats s where s.ad_id = a.id), 0),
      'views_7d', coalesce((select sum(views) from nj_ad_stats s where s.ad_id = a.id and s.day > current_date - 7), 0))
      order by a.active desc, a.sort, a.created_at desc) from nj_ads a), '[]'::jsonb));
end $$;

create or replace function public.nj_admin_ad_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare aid uuid := nullif(p->>'id', '')::uuid; pl text[];
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  select coalesce(array_agg(x), array['page']) into pl from jsonb_array_elements_text(coalesce(p->'places', '["page"]'::jsonb)) x;
  if aid is null then
    insert into nj_ads(sponsor, title, body, link_url, link_label, image_path, places, active, starts_on, ends_on, sort)
    values (trim(p->>'sponsor'), trim(p->>'title'), coalesce(trim(p->>'body'), ''), nullif(trim(p->>'link_url'), ''), nullif(trim(p->>'link_label'), ''),
            nullif(p->>'image_path', ''), pl, coalesce((p->>'active')::boolean, true), nullif(p->>'starts_on', '')::date, nullif(p->>'ends_on', '')::date,
            coalesce((p->>'sort')::int, 0))
    returning id into aid;
  else
    update nj_ads set sponsor = trim(p->>'sponsor'), title = trim(p->>'title'), body = coalesce(trim(p->>'body'), ''),
      link_url = nullif(trim(p->>'link_url'), ''), link_label = nullif(trim(p->>'link_label'), ''),
      image_path = case when p ? 'image_path' then nullif(p->>'image_path', '') else image_path end,
      places = pl, active = coalesce((p->>'active')::boolean, active), starts_on = nullif(p->>'starts_on', '')::date,
      ends_on = nullif(p->>'ends_on', '')::date, sort = coalesce((p->>'sort')::int, sort), updated_at = now()
    where id = aid;
    perform nj_require(found, 'not_found');
  end if;
  return aid;
end $$;

create or replace function public.nj_admin_ad_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  delete from nj_ads where id = p_id;
end $$;

-- pictures: a public folder (adverts are public by nature); only app admins can add, change or remove files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nj-ads', 'nj-ads', true, 1048576, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists "nj ads admin insert" on storage.objects;
drop policy if exists "nj ads admin update" on storage.objects;
drop policy if exists "nj ads admin delete" on storage.objects;
create policy "nj ads admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'nj-ads' and public.nj_is_app_admin());
create policy "nj ads admin update" on storage.objects for update to authenticated using (bucket_id = 'nj-ads' and public.nj_is_app_admin());
create policy "nj ads admin delete" on storage.objects for delete to authenticated using (bucket_id = 'nj-ads' and public.nj_is_app_admin());

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text), public.nj_public_settings() to anon;
grant execute on function public.nj_ads_list(text), public.nj_ad_event(uuid, text, boolean), public.nj_admin_ads(),
  public.nj_admin_ad_save(jsonb), public.nj_admin_ad_delete(uuid) to authenticated;
revoke execute on function public.nj_ads_on() from authenticated;
