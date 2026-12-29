-- 018: video adverts, as YouTube links only: the video plays from YouTube, so it uses none of NjangiKwat's storage.
--      Videos never play by themselves: members tap to play, which also saves their mobile data. Plays are counted, never who played.

alter table public.nj_ads add column if not exists video_url text;
alter table public.nj_ads drop constraint if exists nj_ads_video_url_check;
alter table public.nj_ads add constraint nj_ads_video_url_check check (video_url is null or video_url ~ '^https://(www\.|m\.)?(youtube\.com/(watch\?v=|shorts/|embed/)|youtu\.be/)[A-Za-z0-9_-]{11}([?&#][^\s]*)?$');
alter table public.nj_ad_stats add column if not exists plays integer not null default 0;


create or replace function public.nj_ads_list(p_place text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'sponsor', a.sponsor, 'title', a.title, 'body', a.body,
           'link_url', a.link_url, 'link_label', a.link_label, 'image_path', a.image_path,
           'video_url', a.video_url) order by a.sort, a.created_at desc), '[]'::jsonb)
    from nj_ads a
   where auth.uid() is not null and nj_ads_on() and a.active and p_place = any(a.places)
     and (a.starts_on is null or a.starts_on <= (now() at time zone 'Africa/Douala')::date)
     and (a.ends_on is null or a.ends_on >= (now() at time zone 'Africa/Douala')::date)
$$;

create or replace function public.nj_ad_play(p_ad uuid, p_place text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_place not in ('home','page','group') or not nj_ads_on()
     or not exists (select 1 from nj_ads where id = p_ad and active and video_url is not null) then return; end if;
  insert into nj_ad_stats(ad_id, day, place, plays) values (p_ad, current_date, p_place, 1)
  on conflict (ad_id, day, place) do update set plays = nj_ad_stats.plays + 1;
end $$;

create or replace function public.nj_admin_ads() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  return jsonb_build_object('enabled', nj_ads_on(), 'ads', coalesce((select jsonb_agg(to_jsonb(a) || jsonb_build_object(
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
  if position('video_url' in src) = 0 then
    src := replace(src, $r$    returning id into aid;$r$, $r$    returning id into aid;
    update nj_ads set video_url = nullif(trim(p->>'video_url'), '') where id = aid;$r$);
    src := replace(src, $r$    perform nj_require(found, 'not_found');$r$, $r$    perform nj_require(found, 'not_found');
    update nj_ads set video_url = case when p ? 'video_url' then nullif(trim(p->>'video_url'), '') else video_url end where id = aid;$r$);
    execute src;
  end if;
end $$;

revoke execute on function public.nj_ad_play(uuid, text) from public, anon;
grant execute on function public.nj_ad_play(uuid, text) to authenticated;
