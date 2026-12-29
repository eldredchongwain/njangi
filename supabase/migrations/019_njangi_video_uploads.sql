-- 019: light video uploads for adverts, behind their own admin switch (video_uploads), OFF by default.
--      Off: no new video file can be uploaded at all (the storage rule itself refuses it). Videos already uploaded keep playing.
--      Short MP4 files only, up to 5 MB each. Pictures stay at 1 MB. Videos never play by themselves.

alter table public.nj_app_settings drop constraint if exists nj_app_settings_key_check;
alter table public.nj_app_settings add constraint nj_app_settings_key_check check (key in ('wa_signin', 'wa_countries', 'ads_enabled', 'video_uploads'));
insert into public.nj_app_settings(key, value) values ('video_uploads', 'false'::jsonb) on conflict (key) do nothing;

do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_admin_set(text, jsonb)'::regprocedure) into src;
  if position('video_uploads' in src) = 0 then
    src := replace(src, $r$  if p_key in ('wa_signin', 'ads_enabled') then$r$, $r$  if p_key in ('wa_signin', 'ads_enabled', 'video_uploads') then$r$);
    execute src;
  end if;
end $$;

create or replace function public.nj_video_uploads_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from nj_app_settings where key = 'video_uploads'), false)
$$;

alter table public.nj_ads add column if not exists video_path text;
alter table public.nj_ads drop constraint if exists nj_ads_video_path_check;
alter table public.nj_ads add constraint nj_ads_video_path_check check (video_path is null or video_path ~ '^ads/[A-Za-z0-9_.-]{1,100}\.mp4$');
alter table public.nj_ads drop constraint if exists nj_ads_one_video;
alter table public.nj_ads add constraint nj_ads_one_video check (video_url is null or video_path is null);

-- the picture folder also takes MP4, up to 5 MB; the app keeps pictures to 1 MB
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4'] where id = 'nj-ads';
drop policy if exists "nj ads admin insert" on storage.objects;
create policy "nj ads admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'nj-ads' and public.nj_is_app_admin() and (lower(name) not like '%.mp4' or public.nj_video_uploads_on()));
drop policy if exists "nj ads admin update" on storage.objects;
create policy "nj ads admin update" on storage.objects for update to authenticated
  using (bucket_id = 'nj-ads' and public.nj_is_app_admin()) with check (bucket_id = 'nj-ads' and public.nj_is_app_admin() and (lower(name) not like '%.mp4' or public.nj_video_uploads_on()));

create or replace function public.nj_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'wa_signin', coalesce((select value from nj_app_settings where key = 'wa_signin'), 'false'::jsonb),
    'wa_countries', coalesce((select value from nj_app_settings where key = 'wa_countries'), '"all"'::jsonb),
    'ads_enabled', coalesce((select value from nj_app_settings where key = 'ads_enabled'), 'false'::jsonb))
$$;

create or replace function public.nj_ads_list(p_place text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'sponsor', a.sponsor, 'title', a.title, 'body', a.body,
           'link_url', a.link_url, 'link_label', a.link_label, 'image_path', a.image_path,
           'video_url', a.video_url, 'video_path', a.video_path) order by a.sort, a.created_at desc), '[]'::jsonb)
    from nj_ads a
   where auth.uid() is not null and nj_ads_on() and a.active and p_place = any(a.places)
     and (a.starts_on is null or a.starts_on <= (now() at time zone 'Africa/Douala')::date)
     and (a.ends_on is null or a.ends_on >= (now() at time zone 'Africa/Douala')::date)
$$;

create or replace function public.nj_ad_play(p_ad uuid, p_place text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_place not in ('home','page','group') or not nj_ads_on()
     or not exists (select 1 from nj_ads where id = p_ad and active and (video_url is not null or video_path is not null)) then return; end if;
  insert into nj_ad_stats(ad_id, day, place, plays) values (p_ad, current_date, p_place, 1)
  on conflict (ad_id, day, place) do update set plays = nj_ad_stats.plays + 1;
end $$;

create or replace function public.nj_admin_ads() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  return jsonb_build_object('enabled', nj_ads_on(), 'video_uploads', nj_video_uploads_on(),
    'video_mb', coalesce((select round(sum((metadata->>'size')::bigint) / 1048576.0, 1) from storage.objects where bucket_id = 'nj-ads' and lower(name) like '%.mp4'), 0),
    'ads', coalesce((select jsonb_agg(to_jsonb(a) || jsonb_build_object(
      'views', coalesce((select sum(views) from nj_ad_stats s where s.ad_id = a.id), 0),
      'clicks', coalesce((select sum(clicks) from nj_ad_stats s where s.ad_id = a.id), 0),
      'plays', coalesce((select sum(plays) from nj_ad_stats s where s.ad_id = a.id), 0),
      'views_7d', coalesce((select sum(views) from nj_ad_stats s where s.ad_id = a.id and s.day > current_date - 7), 0))
      order by a.active desc, a.sort, a.created_at desc) from nj_ads a), '[]'::jsonb));
end $$;

do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_admin_ad_save(jsonb)'::regprocedure) into src;
  if position('video_path' in src) = 0 then
    src := replace(src, $r$    update nj_ads set video_url = nullif(trim(p->>'video_url'), '') where id = aid;$r$,
      $r$    perform nj_require(nullif(p->>'video_path', '') is null or nj_video_uploads_on(), 'video_off');
    update nj_ads set video_url = nullif(trim(p->>'video_url'), ''), video_path = nullif(p->>'video_path', '') where id = aid;$r$);
    src := replace(src, $r$    update nj_ads set video_url = case when p ? 'video_url' then nullif(trim(p->>'video_url'), '') else video_url end where id = aid;$r$,
      $r$    perform nj_require(nullif(p->>'video_path', '') is null or nj_video_uploads_on() or p->>'video_path' = (select video_path from nj_ads where id = aid), 'video_off');
    update nj_ads set video_url = case when p ? 'video_url' then nullif(trim(p->>'video_url'), '') else video_url end,
      video_path = case when p ? 'video_path' then nullif(p->>'video_path', '') else video_path end where id = aid;$r$);
    execute src;
  end if;
end $$;

revoke execute on function public.nj_video_uploads_on() from public, anon;
grant execute on function public.nj_video_uploads_on() to authenticated; -- the storage rule runs as the signed-in person
