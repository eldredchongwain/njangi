-- 020: group plans (subscriptions), paid per group by its president or treasurer. Built ahead and SWITCHED OFF
--      (payments_enabled = false): until the admin turns it on, nothing changes for anyone.
--      When on: each group gets a free trial, then a paid plan (or free access granted by the admin, or free if it is small).
--      A group whose plan has run out keeps every record and can finish the cycle in progress: payments, handovers,
--      loans and savings never stop. Only starting a new draw or a new cycle waits until the plan is renewed.
--      Money moves only through Flutterwave's own checkout page; NjangiKwat never holds the group's contributions.

alter table public.nj_app_settings drop constraint if exists nj_app_settings_key_check;
alter table public.nj_app_settings add constraint nj_app_settings_key_check check (key in
  ('wa_signin', 'wa_countries', 'ads_enabled', 'video_uploads', 'payments_enabled', 'trial_days', 'grace_days', 'free_members'));
insert into public.nj_app_settings(key, value) values
  ('payments_enabled', 'false'::jsonb), ('trial_days', '60'::jsonb), ('grace_days', '14'::jsonb), ('free_members', '0'::jsonb)
on conflict (key) do nothing;

do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_admin_set(text, jsonb)'::regprocedure) into src;
  if position('payments_enabled' in src) = 0 then
    src := replace(src, $r$  if p_key in ('wa_signin', 'ads_enabled', 'video_uploads') then$r$,
                        $r$  if p_key in ('wa_signin', 'ads_enabled', 'video_uploads', 'payments_enabled') then$r$);
    src := replace(src, $r$  else
    perform nj_require(false, 'bad_setting');$r$, $r$  elsif p_key in ('trial_days', 'grace_days', 'free_members') then
    perform nj_require(jsonb_typeof(p_value) = 'number' and (p_value #>> '{}')::numeric between 0 and 366
      and (p_value #>> '{}')::numeric = round((p_value #>> '{}')::numeric), 'bad_setting');
  else
    perform nj_require(false, 'bad_setting');$r$);
    execute src;
  end if;
end $$;

create or replace function public.nj_setting_int(p_key text, p_default integer) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::int from nj_app_settings where key = p_key and jsonb_typeof(value) = 'number'), p_default)
$$;
create or replace function public.nj_payments_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from nj_app_settings where key = 'payments_enabled'), false)
$$;

-- one price per currency (the group's own currency); a yearly price is optional
create table if not exists public.nj_plan_prices (
  currency text primary key check (currency ~ '^[A-Z]{3}$'),
  monthly integer not null check (monthly > 0),
  yearly integer check (yearly is null or yearly > 0),
  updated_at timestamptz not null default now()
);
alter table public.nj_plan_prices enable row level security;
revoke all on public.nj_plan_prices from anon, authenticated;

create table if not exists public.nj_group_subs (
  group_id uuid primary key references public.nj_groups on delete cascade,
  free boolean not null default false,          -- free access granted by the admin
  trial_ends date,                              -- set when payments are switched on (or at creation once they are on)
  paid_until date,
  note text check (note is null or length(note) <= 200),
  updated_at timestamptz not null default now()
);
alter table public.nj_group_subs enable row level security;
revoke all on public.nj_group_subs from anon, authenticated;

create table if not exists public.nj_sub_payments (
  id uuid primary key default gen_random_uuid(),   -- also Flutterwave's tx_ref
  group_id uuid not null references public.nj_groups on delete cascade,
  months integer not null check (months in (1, 3, 6, 12)),
  amount integer not null check (amount > 0),
  currency text not null,
  method text not null check (method in ('momo', 'card')),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  provider_ref text,
  error text,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.nj_sub_payments enable row level security;
revoke all on public.nj_sub_payments from anon, authenticated;
create index if not exists nj_sub_payments_group on public.nj_sub_payments(group_id, created_at desc);

-- every group gets a row; its trial starts the day payments are on (now, or when the admin switches them on)
create or replace function public.nj_group_sub_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into nj_group_subs(group_id, trial_ends)
  values (new.id, case when nj_payments_on() then current_date + nj_setting_int('trial_days', 60) end)
  on conflict (group_id) do nothing;
  return new;
end $$;
drop trigger if exists nj_groups_sub_row on public.nj_groups;
create trigger nj_groups_sub_row after insert on public.nj_groups for each row execute function public.nj_group_sub_row();
insert into public.nj_group_subs(group_id) select id from public.nj_groups on conflict (group_id) do nothing;

-- the plan as one group sees it
create or replace function public.nj_plan_state(g uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s nj_group_subs; gr nj_groups; n int; until date; st text; grace int := nj_setting_int('grace_days', 14); pr nj_plan_prices;
begin
  select * into gr from nj_groups where id = g;
  if gr.id is null then return null; end if;
  if not nj_payments_on() then return jsonb_build_object('status', 'off'); end if;
  select * into s from nj_group_subs where group_id = g;
  select count(*) into n from nj_members where group_id = g and status = 'active';
  if coalesce(s.free, false) then st := 'free';
  elsif nj_setting_int('free_members', 0) > 0 and n <= nj_setting_int('free_members', 0) then st := 'small';
  elsif s.paid_until >= current_date then st := 'active'; until := s.paid_until;
  elsif s.trial_ends is null or s.trial_ends >= current_date then st := 'trial'; until := coalesce(s.trial_ends, current_date + nj_setting_int('trial_days', 60));
  else
    until := greatest(s.trial_ends, coalesce(s.paid_until, s.trial_ends));
    st := case when until + grace >= current_date then 'grace' else 'expired' end;
  end if;
  select * into pr from nj_plan_prices where currency = gr.currency;
  return jsonb_build_object('status', st, 'until', until, 'grace_until', case when st in ('grace', 'expired') then until + grace end,
    'currency', gr.currency, 'monthly', pr.monthly, 'yearly', pr.yearly, 'members', n,
    'can_pay', pr.monthly is not null and exists (select 1 from nj_members m where m.group_id = g and m.user_id = auth.uid()
                 and m.status = 'active' and m.role in ('president', 'treasurer')),
    'free_members', nj_setting_int('free_members', 0));
end $$;

create or replace function public.nj_group_plan(g uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform nj_require(nj_is_member(g), 'not_member');
  return nj_plan_state(g);
end $$;

create or replace function public.nj_plan_ok(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(nj_plan_state(g)->>'status', 'off') <> 'expired'
$$;

-- only a new draw or a new cycle waits for the plan; money already moving is never stopped
do $$
declare f text; src text;
begin
  foreach f in array array['nj_draw', 'nj_new_cycle'] loop
    select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = f limit 1;
    if src is not null and position('plan_expired' in src) = 0 then
      src := regexp_replace(src, E'\\nbegin\\n', E'\nbegin\n  perform nj_require(nj_plan_ok(g), ''plan_expired'');\n');
      execute src;
    end if;
  end loop;
end $$;

-- a president or treasurer starts paying: a pending record whose id Flutterwave carries as tx_ref
create or replace function public.nj_sub_checkout(g uuid, p_months integer, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st jsonb := nj_plan_state(g); amt int; pid uuid; gr nj_groups;
begin
  perform nj_require(nj_payments_on(), 'payments_off');
  perform nj_require(coalesce((st->>'can_pay')::boolean, false), 'not_officer');
  perform nj_require(p_months in (1, 3, 6, 12) and p_method in ('momo', 'card'), 'bad_value');
  select * into gr from nj_groups where id = g;
  perform nj_require(p_method = 'card' or gr.currency = 'XAF', 'momo_xaf_only');
  perform nj_require(not exists (select 1 from nj_sub_payments where group_id = g and status = 'pending' and created_at > now() - interval '2 minutes'), 'too_fast');
  amt := case when p_months = 12 and (st->>'yearly') is not null then (st->>'yearly')::int else (st->>'monthly')::int * p_months end;
  insert into nj_sub_payments(group_id, months, amount, currency, method) values (g, p_months, amt, gr.currency, p_method) returning id into pid;
  return jsonb_build_object('id', pid, 'amount', amt, 'currency', gr.currency, 'group', gr.name, 'months', p_months,
    'email', (select email from auth.users where id = auth.uid()));
end $$;

-- called only by the nj-sub-pay server function, after Flutterwave itself says the money arrived
create or replace function public.nj_sub_settle(p_id uuid, p_ref text, p_amount numeric, p_currency text) returns text
language plpgsql security definer set search_path = public as $$
declare p nj_sub_payments; s nj_group_subs; base date;
begin
  select * into p from nj_sub_payments where id = p_id for update;
  if p.id is null then return 'unknown'; end if;
  if p.status <> 'pending' then return p.status; end if;
  if p_amount < p.amount or upper(p_currency) <> p.currency then
    update nj_sub_payments set status = 'failed', error = 'amount_or_currency' where id = p_id; return 'failed';
  end if;
  select * into s from nj_group_subs where group_id = p.group_id for update;
  base := greatest(current_date, coalesce(s.paid_until, current_date), coalesce(s.trial_ends, current_date));
  update nj_group_subs set paid_until = (base + make_interval(months => p.months))::date, updated_at = now() where group_id = p.group_id;
  update nj_sub_payments set status = 'paid', provider_ref = p_ref, paid_at = now() where id = p_id;
  perform nj_log(p.group_id, 'plan_paid', jsonb_build_object('months', p.months, 'amount', p.amount, 'currency', p.currency,
    'until', (base + make_interval(months => p.months))::date));
  return 'paid';
end $$;

create or replace function public.nj_sub_fail(p_id uuid, p_error text) returns void
language sql security definer set search_path = public as $$
  update nj_sub_payments set status = 'failed', error = left(p_error, 200) where id = p_id and status = 'pending'
$$;

-- the person who started a payment can see how it is going
create or replace function public.nj_sub_payment(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'group_id', group_id, 'status', status, 'months', months, 'amount', amount, 'currency', currency)
    from nj_sub_payments where id = p_id and (created_by = auth.uid() or nj_is_app_admin())
$$;

-- admin
create or replace function public.nj_admin_pay() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  return jsonb_build_object(
    'enabled', nj_payments_on(), 'trial_days', nj_setting_int('trial_days', 60), 'grace_days', nj_setting_int('grace_days', 14),
    'free_members', nj_setting_int('free_members', 0),
    'prices', coalesce((select jsonb_agg(to_jsonb(p) order by p.currency) from nj_plan_prices p), '[]'::jsonb),
    'revenue', coalesce((select jsonb_agg(jsonb_build_object('currency', currency, 'total', total, 'count', n)) from
       (select currency, sum(amount) total, count(*) n from nj_sub_payments where status = 'paid' group by currency) r), '[]'::jsonb),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'currency', g.currency,
        'members', (select count(*) from nj_members m where m.group_id = g.id and m.status = 'active'),
        'free', s.free, 'trial_ends', s.trial_ends, 'paid_until', s.paid_until, 'note', s.note,
        'state', nj_plan_state(g.id)->>'status',
        'last_paid', (select max(paid_at) from nj_sub_payments x where x.group_id = g.id and x.status = 'paid'))
       order by g.created_at desc) from nj_groups g left join nj_group_subs s on s.group_id = g.id), '[]'::jsonb));
end $$;

create or replace function public.nj_admin_pay_set(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  foreach k in array array['trial_days', 'grace_days', 'free_members'] loop
    if p ? k then perform nj_admin_set(k, p->k); end if;
  end loop;
  if p ? 'enabled' then
    perform nj_admin_set('payments_enabled', p->'enabled');
    if (p->>'enabled')::boolean then
      -- trials start the day payments are first switched on, never before
      insert into nj_group_subs(group_id) select id from nj_groups on conflict (group_id) do nothing;
      update nj_group_subs set trial_ends = current_date + nj_setting_int('trial_days', 60), updated_at = now() where trial_ends is null;
    end if;
  end if;
end $$;

create or replace function public.nj_admin_price_set(p_currency text, p_monthly integer, p_yearly integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  if p_monthly is null then delete from nj_plan_prices where currency = upper(p_currency); return; end if;
  insert into nj_plan_prices(currency, monthly, yearly, updated_at) values (upper(p_currency), p_monthly, p_yearly, now())
  on conflict (currency) do update set monthly = excluded.monthly, yearly = excluded.yearly, updated_at = now();
end $$;

create or replace function public.nj_admin_group_plan(g uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');
  insert into nj_group_subs(group_id) values (g) on conflict (group_id) do nothing;
  update nj_group_subs set
    free = coalesce((p->>'free')::boolean, free),
    trial_ends = case when p ? 'trial_ends' then nullif(p->>'trial_ends', '')::date else trial_ends end,
    paid_until = case when p ? 'paid_until' then nullif(p->>'paid_until', '')::date else paid_until end,
    note = case when p ? 'note' then nullif(left(p->>'note', 200), '') else note end, updated_at = now()
  where group_id = g;
  perform nj_log(g, 'plan_changed_by_admin', jsonb_build_object('free', (select free from nj_group_subs where group_id = g)));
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
grant execute on function public.nj_group_plan(uuid), public.nj_sub_checkout(uuid, integer, text), public.nj_sub_payment(uuid),
  public.nj_admin_pay(), public.nj_admin_pay_set(jsonb), public.nj_admin_price_set(text, integer, integer),
  public.nj_admin_group_plan(uuid, jsonb) to authenticated;
revoke execute on function public.nj_sub_settle(uuid, text, numeric, text), public.nj_sub_fail(uuid, text),
  public.nj_plan_state(uuid), public.nj_plan_ok(uuid), public.nj_setting_int(text, integer), public.nj_payments_on(),
  public.nj_group_sub_row() from authenticated;
