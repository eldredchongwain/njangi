-- 021: how a group's members pay their contributions. Built ahead and SWITCHED OFF (contrib_payments = false).
--      'direct'   (default, today's way): members pay each other by MoMo, Orange Money or cash and record it in the app.
--      'platform' ("pay through NjangiKwat"): members pay inside the app. It can only be chosen once the admin
--                 has switched it on AND the group has its own payout account (a Flutterwave subaccount), so each
--                 contribution settles straight into the group's account and NjangiKwat never holds the money.
--      The payout accounts are not set up yet (they wait for Flutterwave to confirm Cameroon subaccounts to mobile money),
--      so for now no group can choose 'platform', even with the switch on.

alter table public.nj_app_settings drop constraint if exists nj_app_settings_key_check;
alter table public.nj_app_settings add constraint nj_app_settings_key_check check (key in
  ('wa_signin', 'wa_countries', 'ads_enabled', 'video_uploads', 'payments_enabled', 'trial_days', 'grace_days', 'free_members',
   'contrib_payments'));
insert into public.nj_app_settings(key, value) values ('contrib_payments', 'false'::jsonb) on conflict (key) do nothing;

do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_admin_set(text, jsonb)'::regprocedure) into src;
  if position('contrib_payments' in src) = 0 then
    src := replace(src, $r$'video_uploads', 'payments_enabled') then$r$, $r$'video_uploads', 'payments_enabled', 'contrib_payments') then$r$);
    if position('contrib_payments' in src) = 0 then raise exception 'nj_admin_set patch failed'; end if;
    execute src;
  end if;
end $$;

create or replace function public.nj_contrib_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from nj_app_settings where key = 'contrib_payments'), false)
$$;

alter table public.nj_groups add column if not exists pay_mode text not null default 'direct'
  check (pay_mode in ('direct', 'platform'));

-- the group's own payout account with the payment provider; filled in later, never by the group's members directly
create table if not exists public.nj_group_payouts (
  group_id uuid primary key references public.nj_groups on delete cascade,
  provider text not null default 'flutterwave' check (provider in ('flutterwave')),
  subaccount_id text check (subaccount_id is null or length(subaccount_id) <= 80),
  label text check (label is null or length(label) <= 60),     -- what members see, e.g. "MoMo ···· 4417 (treasurer)"
  ready boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.nj_group_payouts enable row level security;
revoke all on public.nj_group_payouts from anon, authenticated;

create or replace function public.nj_payout_ready(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select ready and subaccount_id is not null from nj_group_payouts where group_id = g), false)
$$;

-- how this group pays, as a member sees it; 'effective' is 'platform' only while everything needed is in place
create or replace function public.nj_group_pay(g uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare gr nj_groups; on_ boolean := nj_contrib_on(); rdy boolean := nj_payout_ready(g);
begin
  perform nj_require(nj_is_member(g), 'not_member');
  select * into gr from nj_groups where id = g;
  return jsonb_build_object('on', on_, 'mode', gr.pay_mode,
    'effective', case when on_ and rdy and gr.pay_mode = 'platform' then 'platform' else 'direct' end,
    'payout_ready', rdy, 'payout_label', (select p.label from nj_group_payouts p where p.group_id = g and p.ready),
    'can_set', exists (select 1 from nj_members m where m.group_id = g and m.user_id = auth.uid()
                        and m.status = 'active' and m.role in ('president', 'treasurer')));
end $$;

-- the president or treasurer chooses; going back to paying each other is always allowed
create or replace function public.nj_set_pay_mode(g uuid, p_mode text) returns void
language plpgsql security definer set search_path = public as $$
declare old text;
begin
  perform nj_require(exists (select 1 from nj_members m where m.group_id = g and m.user_id = auth.uid()
                             and m.status = 'active' and m.role in ('president', 'treasurer')), 'not_officer');
  perform nj_require(p_mode in ('direct', 'platform'), 'bad_value');
  if p_mode = 'platform' then
    perform nj_require(nj_contrib_on(), 'contrib_off');
    perform nj_require(nj_payout_ready(g), 'payout_not_ready');
  end if;
  select pay_mode into old from nj_groups where id = g for update;
  if old = p_mode then return; end if;
  update nj_groups set pay_mode = p_mode where id = g;
  perform nj_log(g, 'pay_mode_changed', jsonb_build_object('from', old, 'to', p_mode));
end $$;

-- admin
create or replace function public.nj_admin_contrib() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  return jsonb_build_object('enabled', nj_contrib_on(),
    'platform', (select count(*) from nj_groups where pay_mode = 'platform'),
    'ready', (select count(*) from nj_group_payouts where ready and subaccount_id is not null),
    'groups', (select count(*) from nj_groups));
end $$;

create or replace function public.nj_admin_contrib_set(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  perform nj_admin_set('contrib_payments', to_jsonb(coalesce(p_on, false)));
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text), public.nj_public_settings() to anon;
grant execute on function public.nj_group_pay(uuid), public.nj_set_pay_mode(uuid, text),
  public.nj_admin_contrib(), public.nj_admin_contrib_set(boolean) to authenticated;
revoke execute on function public.nj_contrib_on(), public.nj_payout_ready(uuid) from authenticated;
