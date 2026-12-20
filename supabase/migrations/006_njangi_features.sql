-- Njangi features: hands (multiple shares), one currency per group, social/emergency fund,
-- group votes, planned meetings with hosts and "who brings what", paid/unpaid absence fines,
-- language and notification preferences, push subscriptions and reminder bookkeeping.

-- ───────────── columns ─────────────
alter table public.nj_groups add column if not exists currency text not null default 'XAF';
alter table public.nj_groups drop constraint if exists nj_groups_currency_check;
alter table public.nj_groups add constraint nj_groups_currency_check check (currency in ('XAF','CAD','EUR','USD','GBP'));
alter table public.nj_groups drop constraint if exists nj_groups_amount_check;
alter table public.nj_groups add constraint nj_groups_amount_check check (amount between 1 and 100000000);
alter table public.nj_groups add column if not exists social_amount integer not null default 0 check (social_amount >= 0);

alter table public.nj_members add column if not exists hands integer not null default 1 check (hands between 1 and 5);

alter table public.nj_profiles add column if not exists lang text not null default 'en' check (lang in ('en','fr','pcm'));
alter table public.nj_profiles add column if not exists notify_email boolean not null default true;
alter table public.nj_profiles add column if not exists notify_push boolean not null default true;

alter table public.nj_meetings add column if not exists status text not null default 'held' check (status in ('planned','held'));
alter table public.nj_meetings add column if not exists host_id uuid references public.nj_members;
alter table public.nj_meetings add column if not exists location text check (char_length(location) <= 120);
alter table public.nj_meetings add column if not exists agenda text check (char_length(agenda) <= 2000);
alter table public.nj_meetings add column if not exists items jsonb not null default '[]';
alter table public.nj_attendance add column if not exists fine_paid boolean not null default false;

-- ───────────── new tables ─────────────
create table if not exists public.nj_social (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  kind text not null check (kind in ('in','out')),
  member_id uuid not null references public.nj_members,
  amount integer not null check (amount > 0),
  reason text check (char_length(reason) <= 300),
  method text check (method in ('momo','om','cash','bank','other')),
  reference text check (char_length(reference) <= 60),
  status text not null default 'pending' check (status in ('pending','approved','settled','rejected','void')),
  member_ack_at timestamptz,
  officer_ack_by uuid references auth.users, officer_ack_at timestamptz,
  decided_by uuid references auth.users, decided_at timestamptz,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);
create index if not exists nj_social_group on public.nj_social(group_id);

create table if not exists public.nj_votes (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  question text not null check (char_length(question) between 3 and 300),
  details text check (char_length(details) <= 2000),
  closes_at timestamptz not null,
  status text not null default 'open' check (status in ('open','passed','failed')),
  created_by uuid references auth.users,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create table if not exists public.nj_ballots (
  vote_id uuid not null references public.nj_votes on delete cascade,
  member_id uuid not null references public.nj_members,
  choice boolean not null,
  created_at timestamptz not null default now(),
  primary key (vote_id, member_id)
);

create table if not exists public.nj_push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.nj_reminders_sent (
  user_id uuid not null,
  ref_id uuid not null,
  kind text not null,
  sent_on date not null default current_date,
  primary key (user_id, ref_id, kind, sent_on)
);

-- ───────────── profile ─────────────
drop function if exists public.nj_save_profile(text, text, boolean);
create or replace function public.nj_save_profile(p_name text, p_phone text, p_share boolean default false,
                                                  p_email boolean default true, p_push boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(auth.uid() is not null, 'not_signed_in');
  insert into nj_profiles(id, full_name, phone, share_reliability, notify_email, notify_push)
  values (auth.uid(), trim(p_name), nullif(trim(p_phone),''), coalesce(p_share,false), coalesce(p_email,true), coalesce(p_push,true))
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone,
    share_reliability = excluded.share_reliability, notify_email = excluded.notify_email, notify_push = excluded.notify_push;
  update nj_members set display_name = trim(p_name) where user_id = auth.uid();
end $$;

create or replace function public.nj_set_lang(p_lang text) returns void
language sql security definer set search_path = public as $$
  update nj_profiles set lang = p_lang where id = auth.uid() and p_lang in ('en','fr','pcm')
$$;

create or replace function public.nj_push_subscribe(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(auth.uid() is not null, 'not_signed_in');
  perform nj_require(p_endpoint like 'https://%' and length(p_endpoint) < 1000, 'bad_status');
  insert into nj_push_subs(user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function public.nj_push_unsubscribe(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from nj_push_subs where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- ───────────── groups: currency, social amount ─────────────
create or replace function public.nj_create_group(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; prof nj_profiles;
begin
  select * into prof from nj_profiles where id = auth.uid();
  perform nj_require(prof.id is not null, 'no_profile');
  insert into nj_groups(name, kind, amount, freq, start_date, late_fine, absence_fine, deposit,
                        require_guarantor, loans_enabled, loan_rate, rules, currency, social_amount, created_by)
  values (trim(p->>'name'), coalesce(p->>'kind','rotation'), (p->>'amount')::int, p->>'freq',
          (p->>'start_date')::date, coalesce((p->>'late_fine')::int,0), coalesce((p->>'absence_fine')::int,0),
          coalesce((p->>'deposit')::int,0), coalesce((p->>'require_guarantor')::boolean,false),
          coalesce((p->>'loans_enabled')::boolean,false), coalesce((p->>'loan_rate')::numeric,0),
          coalesce(p->>'rules',''), coalesce(p->>'currency','XAF'), coalesce((p->>'social_amount')::int,0), auth.uid())
  returning id into g;
  insert into nj_members(group_id, user_id, display_name, phone, role, status, rules_version, rules_accepted_at)
  values (g, auth.uid(), prof.full_name, prof.phone, 'president', 'active', 1, now());
  perform nj_log(g, 'group_created', p - 'rules');
  return g;
end $$;

create or replace function public.nj_update_group(g uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; rules_changed boolean;
begin
  perform nj_require(nj_is_officer(g), 'not_officer');
  select * into gr from nj_groups where id = g;
  rules_changed := p ? 'rules' and (p->>'rules') is distinct from gr.rules;
  if gr.status = 'forming' then
    update nj_groups set
      name = coalesce(trim(p->>'name'), name),
      kind = coalesce(p->>'kind', kind),
      amount = coalesce((p->>'amount')::int, amount),
      freq = coalesce(p->>'freq', freq),
      start_date = coalesce((p->>'start_date')::date, start_date),
      deposit = coalesce((p->>'deposit')::int, deposit),
      currency = coalesce(p->>'currency', currency),
      require_guarantor = coalesce((p->>'require_guarantor')::boolean, require_guarantor)
    where id = g;
  else
    perform nj_require(not (p ? 'amount' and (p->>'amount')::int <> gr.amount)
                   and not (p ? 'freq' and p->>'freq' <> gr.freq)
                   and not (p ? 'start_date' and (p->>'start_date')::date <> gr.start_date)
                   and not (p ? 'currency' and p->>'currency' <> gr.currency)
                   and not (p ? 'kind' and p->>'kind' <> gr.kind), 'locked_after_draw');
    update nj_groups set name = coalesce(trim(p->>'name'), name) where id = g;
  end if;
  update nj_groups set
    late_fine = coalesce((p->>'late_fine')::int, late_fine),
    absence_fine = coalesce((p->>'absence_fine')::int, absence_fine),
    social_amount = coalesce((p->>'social_amount')::int, social_amount),
    loans_enabled = coalesce((p->>'loans_enabled')::boolean, loans_enabled),
    loan_rate = coalesce((p->>'loan_rate')::numeric, loan_rate),
    rules = coalesce(p->>'rules', rules),
    rules_version = rules_version + case when rules_changed then 1 else 0 end
  where id = g;
  if rules_changed then
    update nj_members m set rules_version = gg.rules_version, rules_accepted_at = now()
    from nj_groups gg where gg.id = g and m.group_id = g and m.user_id = auth.uid();
  end if;
  perform nj_log(g, case when rules_changed then 'rules_changed' else 'group_updated' end, p);
end $$;

-- ───────────── hands ─────────────
create or replace function public.nj_set_hands(p_member uuid, p_hands integer) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members;
begin
  select * into m from nj_members where id = p_member;
  perform nj_require(nj_is_officer(m.group_id), 'not_officer');
  perform nj_require((select status from nj_groups where id = m.group_id) = 'forming', 'not_forming');
  perform nj_require(p_hands between 1 and 5, 'bad_hands');
  update nj_members set hands = p_hands where id = p_member;
  perform nj_log(m.group_id, 'hands_changed', jsonb_build_object('member', p_member, 'name', m.display_name, 'hands', p_hands));
end $$;

create or replace function public.nj_draw(g uuid, p_agreed_order uuid[] default null) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; n int; total int; ids uuid[]; i int;
begin
  me := nj_me(g);
  perform nj_require(me.role = 'president', 'not_president');
  select * into gr from nj_groups where id = g for update;
  perform nj_require(gr.status = 'forming', 'already_drawn');
  select count(*), coalesce(sum(hands),0) into n, total from nj_members where group_id = g and status = 'active';
  perform nj_require(n >= 2, 'need_two');
  perform nj_require(not exists (select 1 from nj_members where group_id = g and status in ('pending','invited')), 'pending_members');
  perform nj_require(not exists (select 1 from nj_members where group_id = g and status = 'active' and rules_version < gr.rules_version), 'rules_not_accepted');
  perform nj_require(not gr.require_guarantor or not exists (select 1 from nj_members where group_id = g and status = 'active' and not guarantor_ok), 'guarantors_missing');
  perform nj_require(gr.deposit = 0 or not exists (select 1 from nj_members where group_id = g and status = 'active' and not deposit_paid), 'deposits_missing');
  if p_agreed_order is not null then
    -- every member must appear exactly as many times as they hold hands
    perform nj_require(coalesce(array_length(p_agreed_order,1),0) = total and not exists (
      select 1 from nj_members m where m.group_id = g and m.status = 'active'
        and (select count(*) from unnest(p_agreed_order) x where x = m.id) <> m.hands), 'bad_order');
    ids := p_agreed_order;
  else
    select array_agg(id order by gen_random_uuid()) into ids
      from (select m.id from nj_members m cross join lateral generate_series(1, m.hands) where m.group_id = g and m.status = 'active') s;
  end if;
  update nj_members set position = null where group_id = g;
  for i in 1..total loop
    update nj_members set position = i where id = ids[i] and position is null;
    insert into nj_rounds(group_id, cycle, idx, due_date, beneficiary_id)
    values (g, gr.cycle, i - 1, nj_round_date(gr, i - 1), case when gr.kind = 'rotation' then ids[i] end);
  end loop;
  update nj_groups set status = 'active', drawn_at = now(), drawn_by = auth.uid(),
         draw_method = case when p_agreed_order is null then 'random' else 'agreed' end where id = g;
  perform nj_log(g, case when p_agreed_order is null then 'draw_random' else 'draw_agreed' end,
    jsonb_build_object('cycle', gr.cycle, 'order', (select jsonb_agg(nj_name(x)) from unnest(ids) x)));
end $$;

create or replace function public.nj_pay(p_round uuid, p_member uuid, p_method text, p_reference text default null,
                                         p_proof text default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; gr nj_groups; m nj_members; me nj_members; pid uuid; is_self boolean;
begin
  select * into r from nj_rounds where id = p_round;
  select * into gr from nj_groups where id = r.group_id;
  select * into m from nj_members where id = p_member and group_id = r.group_id;
  me := nj_me(r.group_id);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(m.id is not null and m.status = 'active', 'bad_member');
  perform nj_require(r.status = 'open' and r.cycle = gr.cycle, 'round_closed');
  is_self := me.id = m.id;
  perform nj_require(is_self or nj_can_witness(gr.id, m.id, null), 'not_officer');
  perform nj_require(not exists (select 1 from nj_payments where round_id = p_round and member_id = p_member and status <> 'void'), 'already_recorded');
  insert into nj_payments(round_id, group_id, member_id, amount, fine, method, reference, proof_path, note,
                          member_ack_at, member_ack_by, officer_ack_at, officer_ack_by, created_by)
  values (p_round, gr.id, p_member, gr.amount * m.hands,
          case when current_date > r.due_date then gr.late_fine else 0 end,
          p_method, nullif(trim(p_reference),''), p_proof, nullif(trim(p_note),''),
          case when is_self then now() end, case when is_self then auth.uid() end,
          case when not is_self then now() end, case when not is_self then auth.uid() end,
          auth.uid())
  returning id into pid;
  perform nj_log(gr.id, case when is_self then 'payment_claimed' else 'payment_recorded' end,
    jsonb_build_object('payment', pid, 'member', p_member, 'name', m.display_name, 'round', r.idx + 1,
                       'method', p_method, 'reference', p_reference));
  return pid;
end $$;

create or replace function public.nj_record_payout(p_round uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; gr nj_groups; n int; settled int; amt int;
begin
  select * into r from nj_rounds where id = p_round for update;
  select * into gr from nj_groups where id = r.group_id;
  perform nj_require(nj_is_officer(r.group_id), 'not_officer');
  perform nj_require(r.status = 'open' and r.cycle = gr.cycle, 'round_closed');
  perform nj_require(r.beneficiary_id is not null, 'no_beneficiary');
  perform nj_require(not exists (select 1 from nj_rounds where group_id = r.group_id and cycle = r.cycle and idx < r.idx and status <> 'received'), 'earlier_round_open');
  select count(*) into n from nj_members where group_id = r.group_id and status = 'active';
  select count(*), coalesce(sum(amount),0) into settled, amt from nj_payments where round_id = p_round and status = 'settled';
  perform nj_require(settled >= n or char_length(trim(coalesce(p_reason,''))) >= 3, 'unpaid_reason_needed');
  amt := amt - r.bid_amount;
  update nj_rounds set status = 'recorded', payout_amount = amt, override_reason = nullif(trim(p_reason),''),
         recorded_by = auth.uid(), recorded_at = now() where id = p_round;
  perform nj_log(r.group_id, 'payout_recorded', jsonb_build_object('round', r.idx + 1, 'to', nj_name(r.beneficiary_id),
                 'amount', amt, 'paid', settled, 'of', n, 'reason', nullif(trim(p_reason),'')));
end $$;

create or replace function public.nj_bid(p_round uuid, p_amount integer) returns void
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; gr nj_groups; me nj_members; pot int;
begin
  select * into r from nj_rounds where id = p_round;
  select * into gr from nj_groups where id = r.group_id;
  me := nj_me(r.group_id);
  perform nj_require(gr.kind = 'bidding', 'not_bidding');
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(r.status = 'open' and r.beneficiary_id is null, 'bidding_closed');
  perform nj_require((select count(*) from nj_rounds where group_id = r.group_id and cycle = r.cycle and beneficiary_id = me.id) < me.hands, 'already_won');
  select coalesce(sum(hands),0) * gr.amount into pot from nj_members where group_id = r.group_id and status = 'active';
  perform nj_require(p_amount >= 0 and p_amount <= pot / 2, 'bad_bid');
  insert into nj_bids(round_id, member_id, amount) values (p_round, me.id, p_amount)
  on conflict (round_id, member_id) do update set amount = excluded.amount, created_at = now();
  perform nj_log(r.group_id, 'bid_placed', jsonb_build_object('round', r.idx + 1, 'name', me.display_name, 'amount', p_amount));
end $$;

create or replace function public.nj_close_bidding(p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; w record;
begin
  select * into r from nj_rounds where id = p_round for update;
  perform nj_require(nj_is_officer(r.group_id), 'not_officer');
  perform nj_require(r.status = 'open' and r.beneficiary_id is null, 'bidding_closed');
  select b.member_id, b.amount into w from nj_bids b join nj_members m on m.id = b.member_id
   where b.round_id = p_round and m.status = 'active'
     and (select count(*) from nj_rounds x where x.group_id = r.group_id and x.cycle = r.cycle and x.beneficiary_id = b.member_id) < m.hands
   order by b.amount desc, b.created_at asc limit 1;
  if w.member_id is null then
    select m.id as member_id, 0 as amount into w from nj_members m
     where m.group_id = r.group_id and m.status = 'active'
       and (select count(*) from nj_rounds x where x.group_id = r.group_id and x.cycle = r.cycle and x.beneficiary_id = m.id) < m.hands
     order by m.position limit 1;
  end if;
  update nj_rounds set beneficiary_id = w.member_id, bid_amount = w.amount where id = p_round;
  perform nj_log(r.group_id, 'bidding_closed', jsonb_build_object('round', r.idx + 1, 'winner', nj_name(w.member_id), 'bid', w.amount));
end $$;

-- ───────────── fund: only fines actually paid ─────────────
create or replace function public.nj_fund(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (
    coalesce((select sum(fine) from nj_payments where group_id = g and status = 'settled'),0)
  + coalesce((select sum(bid_amount) from nj_rounds where group_id = g and status = 'received'),0)
  + coalesce((select sum(a.fine) from nj_attendance a join nj_meetings mt on mt.id = a.meeting_id where mt.group_id = g and a.fine_paid),0)
  + coalesce((select sum(lr.amount) from nj_loan_repayments lr join nj_loans l on l.id = lr.loan_id where l.group_id = g and lr.status = 'settled'),0)
  - coalesce((select sum(principal) from nj_loans where group_id = g and status in ('disbursed','repaid')),0)
  )::int
$$;

create or replace function public.nj_absence_fine_paid(p_meeting uuid, p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare mt nj_meetings;
begin
  select * into mt from nj_meetings where id = p_meeting;
  perform nj_require(nj_can_witness(mt.group_id, p_member, null), 'not_officer');
  update nj_attendance set fine_paid = true where meeting_id = p_meeting and member_id = p_member and fine > 0;
  perform nj_log(mt.group_id, 'absence_fine_paid', jsonb_build_object('name', nj_name(p_member), 'date', mt.held_on));
end $$;

-- ───────────── meetings: plan, host, who brings what, hold ─────────────
create or replace function public.nj_plan_meeting(g uuid, p_date date, p_host uuid, p_location text, p_agenda text) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  perform nj_require(nj_is_officer(g), 'not_officer');
  perform nj_require(p_host is null or exists (select 1 from nj_members where id = p_host and group_id = g and status = 'active'), 'bad_member');
  insert into nj_meetings(group_id, held_on, status, host_id, location, agenda, created_by)
  values (g, p_date, 'planned', p_host, nullif(trim(p_location),''), nullif(trim(p_agenda),''), auth.uid()) returning id into mid;
  perform nj_log(g, 'meeting_planned', jsonb_build_object('date', p_date, 'host', nj_name(p_host), 'location', nullif(trim(p_location),'')));
  return mid;
end $$;

create or replace function public.nj_meeting_bring(p_meeting uuid, p_item text) returns void
language plpgsql security definer set search_path = public as $$
declare mt nj_meetings; me nj_members;
begin
  select * into mt from nj_meetings where id = p_meeting for update;
  me := nj_me(mt.group_id);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(mt.status = 'planned', 'round_closed');
  perform nj_require(char_length(trim(coalesce(p_item,''))) between 1 and 80, 'reason_needed');
  update nj_meetings set items = (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(items) x where x->>'member' <> me.id::text)
        || jsonb_build_array(jsonb_build_object('member', me.id, 'item', trim(p_item))) where id = p_meeting;
end $$;

create or replace function public.nj_hold_meeting(p_meeting uuid, p_notes text, p_present uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare mt nj_meetings; fine int;
begin
  select * into mt from nj_meetings where id = p_meeting for update;
  perform nj_require(nj_is_officer(mt.group_id), 'not_officer');
  perform nj_require(mt.status = 'planned', 'round_closed');
  select absence_fine into fine from nj_groups where id = mt.group_id;
  update nj_meetings set status = 'held', notes = nullif(trim(p_notes),'') where id = p_meeting;
  insert into nj_attendance(meeting_id, member_id, present, fine)
  select p_meeting, m.id, m.id = any(coalesce(p_present,'{}')), case when m.id = any(coalesce(p_present,'{}')) then 0 else fine end
  from nj_members m where m.group_id = mt.group_id and m.status = 'active'
  on conflict (meeting_id, member_id) do nothing;
  perform nj_log(mt.group_id, 'meeting_recorded', jsonb_build_object('date', mt.held_on,
    'absent', (select jsonb_agg(m.display_name) from nj_members m where m.group_id = mt.group_id and m.status = 'active' and not (m.id = any(coalesce(p_present,'{}'))))));
end $$;

-- ───────────── social / emergency fund ─────────────
create or replace function public.nj_social_balance_raw(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(amount) from nj_social where group_id = g and kind = 'in' and status = 'settled'),0)
        - coalesce((select sum(amount) from nj_social where group_id = g and kind = 'out' and status in ('approved','settled')),0))::int
$$;
create or replace function public.nj_social_balance(g uuid) returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  if not nj_is_member(g) then return null; end if;
  return nj_social_balance_raw(g);
end $$;

create or replace function public.nj_social_contribute(g uuid, p_member uuid, p_amount integer, p_method text, p_reference text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me nj_members; m nj_members; sid uuid; is_self boolean;
begin
  me := nj_me(g);
  select * into m from nj_members where id = p_member and group_id = g;
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(m.id is not null and m.status = 'active', 'bad_member');
  is_self := me.id = m.id;
  perform nj_require(is_self or nj_can_witness(g, m.id, null), 'not_officer');
  insert into nj_social(group_id, kind, member_id, amount, method, reference, member_ack_at, officer_ack_by, officer_ack_at, created_by)
  values (g, 'in', p_member, p_amount, p_method, nullif(trim(p_reference),''),
          case when is_self then now() end, case when not is_self then auth.uid() end, case when not is_self then now() end, auth.uid())
  returning id into sid;
  perform nj_log(g, 'social_in_recorded', jsonb_build_object('name', m.display_name, 'amount', p_amount, 'method', p_method));
  return sid;
end $$;

create or replace function public.nj_social_confirm(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s nj_social; me nj_members;
begin
  select * into s from nj_social where id = p_id for update;
  me := nj_me(s.group_id);
  perform nj_require(s.kind = 'in' and s.status = 'pending', 'not_pending');
  if s.member_ack_at is null and me.id = s.member_id then
    update nj_social set member_ack_at = now() where id = p_id;
  elsif s.officer_ack_at is null and nj_can_witness(s.group_id, s.member_id, s.created_by) then
    update nj_social set officer_ack_by = auth.uid(), officer_ack_at = now() where id = p_id;
  else perform nj_require(false, 'cannot_confirm'); end if;
  update nj_social set status = 'settled' where id = p_id and member_ack_at is not null and officer_ack_at is not null;
  perform nj_log(s.group_id, 'social_in_confirmed', jsonb_build_object('name', nj_name(s.member_id), 'amount', s.amount));
end $$;

create or replace function public.nj_social_request(g uuid, p_member uuid, p_amount integer, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me nj_members; sid uuid;
begin
  me := nj_me(g);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(exists (select 1 from nj_members where id = p_member and group_id = g and status = 'active'), 'bad_member');
  perform nj_require(char_length(trim(coalesce(p_reason,''))) >= 3, 'reason_needed');
  insert into nj_social(group_id, kind, member_id, amount, reason, created_by)
  values (g, 'out', p_member, p_amount, trim(p_reason), auth.uid()) returning id into sid;
  perform nj_log(g, 'social_out_requested', jsonb_build_object('name', nj_name(p_member), 'amount', p_amount, 'reason', trim(p_reason)));
  return sid;
end $$;

create or replace function public.nj_social_decide(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s nj_social; me nj_members;
begin
  select * into s from nj_social where id = p_id for update;
  me := nj_me(s.group_id);
  perform nj_require(s.kind = 'out' and s.status = 'pending', 'not_pending');
  perform nj_require(auth.uid() <> s.created_by and nj_can_witness(s.group_id, s.member_id, s.created_by), 'second_person');
  perform nj_require(not p_approve or s.amount <= nj_social_balance_raw(s.group_id), 'fund_too_low');
  update nj_social set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now() where id = p_id;
  perform nj_log(s.group_id, case when p_approve then 'social_out_approved' else 'social_out_rejected' end,
                 jsonb_build_object('name', nj_name(s.member_id), 'amount', s.amount));
end $$;

create or replace function public.nj_social_received(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s nj_social; me nj_members;
begin
  select * into s from nj_social where id = p_id for update;
  me := nj_me(s.group_id);
  perform nj_require(s.kind = 'out' and s.status = 'approved' and me.id = s.member_id, 'not_beneficiary');
  update nj_social set status = 'settled', member_ack_at = now() where id = p_id;
  perform nj_log(s.group_id, 'social_out_received', jsonb_build_object('name', me.display_name, 'amount', s.amount));
end $$;

-- ───────────── votes: one member, one vote; absolute majority ─────────────
create or replace function public.nj_vote_settle(p_vote uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v nj_votes; n int; yes int; no int; res text;
begin
  select * into v from nj_votes where id = p_vote for update;
  if v.status <> 'open' then return; end if;
  select count(*) into n from nj_members where group_id = v.group_id and status = 'active';
  select count(*) filter (where choice), count(*) filter (where not choice) into yes, no from nj_ballots where vote_id = p_vote;
  if yes * 2 > n then res := 'passed';
  elsif no * 2 >= n then res := 'failed';
  elsif now() >= v.closes_at then res := case when yes > no and (yes + no) * 2 >= n then 'passed' else 'failed' end;
  end if;
  if res is not null then
    update nj_votes set status = res, closed_at = now() where id = p_vote;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'vote_' || res, jsonb_build_object('question', v.question, 'yes', yes, 'no', no, 'members', n));
  end if;
end $$;

create or replace function public.nj_vote_create(g uuid, p_question text, p_details text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare me nj_members; vid uuid;
begin
  me := nj_me(g);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(p_days between 1 and 14, 'bad_date');
  insert into nj_votes(group_id, question, details, closes_at, created_by)
  values (g, trim(p_question), nullif(trim(p_details),''), now() + make_interval(days => p_days), auth.uid()) returning id into vid;
  perform nj_log(g, 'vote_opened', jsonb_build_object('question', trim(p_question), 'days', p_days));
  return vid;
end $$;

create or replace function public.nj_vote_cast(p_vote uuid, p_choice boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v nj_votes; me nj_members;
begin
  perform nj_vote_settle(p_vote);
  select * into v from nj_votes where id = p_vote;
  me := nj_me(v.group_id);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(v.status = 'open', 'vote_closed');
  insert into nj_ballots(vote_id, member_id, choice) values (p_vote, me.id, p_choice)
  on conflict (vote_id, member_id) do update set choice = excluded.choice, created_at = now();
  perform nj_vote_settle(p_vote);
end $$;

create or replace function public.nj_vote_refresh(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  perform nj_require(nj_is_member(g), 'not_member');
  for v in select id from nj_votes where group_id = g and status = 'open' and closes_at <= now() loop
    perform nj_vote_settle(v.id);
  end loop;
end $$;

-- ───────────── reminders (called only by the scheduled server function) ─────────────
create or replace function public.nj_reminder_batch() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare res jsonb;
begin
  perform nj_require(coalesce(auth.role(),'') = 'service_role', 'service_only');
  with due as (
    select m.user_id, r.id as ref_id, g.name as group_name, g.id as group_id, r.idx, r.due_date,
           g.amount * m.hands as amount, g.currency,
           case when r.due_date = current_date + 2 then 'due_soon'
                when r.due_date = current_date then 'due_today'
                when r.due_date in (current_date - 2, current_date - 7) then 'late' end as kind
    from nj_rounds r
    join nj_groups g on g.id = r.group_id and g.cycle = r.cycle and g.status = 'active'
    join nj_members m on m.group_id = g.id and m.status = 'active' and m.user_id is not null
    where r.status = 'open'
      and r.idx = (select min(x.idx) from nj_rounds x where x.group_id = g.id and x.cycle = g.cycle and x.status <> 'received')
      and not exists (select 1 from nj_payments p where p.round_id = r.id and p.member_id = m.id and p.status <> 'void')
  ), todo as (
    -- things waiting for this person's confirmation
    select u.user_id, u.group_id, g.name as group_name, count(*) as n from (
      select m.user_id, p.group_id from nj_payments p join nj_members m on m.id = p.member_id
       where p.status = 'pending' and p.member_ack_at is null and m.user_id is not null
      union all
      select o.user_id, p.group_id from nj_payments p join nj_members o on o.group_id = p.group_id
       where p.status = 'pending' and p.officer_ack_at is null and o.status = 'active' and o.role in ('president','treasurer')
         and o.id <> p.member_id and o.user_id <> p.created_by
      union all
      select m.user_id, r.group_id from nj_rounds r join nj_members m on m.id = r.beneficiary_id where r.status = 'approved'
    ) u join nj_groups g on g.id = u.group_id group by u.user_id, u.group_id, g.name
  ), items as (
    select d.user_id, d.ref_id, d.kind, jsonb_build_object('kind', d.kind, 'group', d.group_name, 'group_id', d.group_id,
             'round', d.idx + 1, 'due', d.due_date, 'amount', d.amount, 'currency', d.currency) as item
      from due d where d.kind is not null
    union all
    select t.user_id, t.group_id, 'confirm', jsonb_build_object('kind', 'confirm', 'group', t.group_name, 'group_id', t.group_id, 'count', t.n) from todo t
  ), fresh as (
    select i.* from items i
     where not exists (select 1 from nj_reminders_sent s where s.user_id = i.user_id and s.ref_id = i.ref_id and s.kind = i.kind and s.sent_on = current_date)
  ), marked as (
    insert into nj_reminders_sent(user_id, ref_id, kind) select user_id, ref_id, kind from fresh on conflict do nothing returning user_id
  )
  select coalesce(jsonb_agg(x), '[]') into res from (
    select f.user_id, u.email, p.full_name, p.lang, p.notify_email, p.notify_push,
           (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]') from nj_push_subs s where s.user_id = f.user_id) as subs,
           jsonb_agg(f.item) as items
      from fresh f join auth.users u on u.id = f.user_id join nj_profiles p on p.id = f.user_id
     group by f.user_id, u.email, p.full_name, p.lang, p.notify_email, p.notify_push
  ) x;
  delete from nj_reminders_sent where sent_on < current_date - 30;
  return res;
end $$;

create or replace function public.nj_push_gone(p_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(coalesce(auth.role(),'') = 'service_role', 'service_only');
  delete from nj_push_subs where endpoint = p_endpoint;
end $$;

-- ───────────── public view: hands, pot, currency ─────────────
create or replace function public.nj_public_view(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare gr nj_groups; cur nj_rounds;
begin
  select * into gr from nj_groups where share_token = p_token;
  if gr.id is null or length(p_token) < 20 then return null; end if;
  select * into cur from nj_rounds where group_id = gr.id and cycle = gr.cycle and status <> 'received' order by idx limit 1;
  return jsonb_build_object(
    'name', gr.name, 'kind', gr.kind, 'amount', gr.amount, 'currency', gr.currency, 'freq', gr.freq, 'cycle', gr.cycle,
    'status', gr.status, 'draw_method', gr.draw_method, 'drawn_at', gr.drawn_at,
    'pot', (select coalesce(sum(hands),0) * gr.amount from nj_members where group_id = gr.id and status = 'active'),
    'members', (select jsonb_agg(jsonb_build_object('id', m.id, 'name', split_part(m.display_name,' ',1) || coalesce(' ' || left(nullif(split_part(m.display_name,' ',2),''),1) || '.',''),
                 'position', m.position, 'role', m.role, 'hands', m.hands) order by m.position nulls last, m.created_at)
                from nj_members m where m.group_id = gr.id and m.status = 'active'),
    'rounds', (select jsonb_agg(jsonb_build_object('idx', r.idx, 'due', r.due_date, 'beneficiary', r.beneficiary_id,
                 'status', r.status, 'payout', r.payout_amount, 'bid', r.bid_amount,
                 'paid', (select coalesce(jsonb_agg(p.member_id), '[]') from nj_payments p where p.round_id = r.id and p.status = 'settled'),
                 'claimed', (select coalesce(jsonb_agg(p.member_id), '[]') from nj_payments p where p.round_id = r.id and p.status = 'pending')) order by r.idx)
               from nj_rounds r where r.group_id = gr.id and r.cycle = gr.cycle),
    'current', cur.idx,
    'fund', nj_fund(gr.id),
    'social', nj_social_balance_raw(gr.id),
    'updated', (select max(created_at) from nj_ledger where group_id = gr.id)
  );
end $$;

-- ───────────── security for the new pieces ─────────────
do $$
declare t text;
begin
  foreach t in array array['nj_social','nj_votes','nj_ballots','nj_push_subs','nj_reminders_sent'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
  end loop;
end $$;
grant select on public.nj_social, public.nj_votes, public.nj_ballots, public.nj_push_subs to authenticated;
revoke all on public.nj_reminders_sent from authenticated;

drop policy if exists nj_social_read on public.nj_social;
create policy nj_social_read on public.nj_social for select to authenticated using (public.nj_is_member(group_id));
drop policy if exists nj_votes_read on public.nj_votes;
create policy nj_votes_read on public.nj_votes for select to authenticated using (public.nj_is_member(group_id));
drop policy if exists nj_ballots_read on public.nj_ballots;
create policy nj_ballots_read on public.nj_ballots for select to authenticated
  using (exists (select 1 from public.nj_votes v where v.id = vote_id and public.nj_is_member(v.group_id)));
drop policy if exists nj_push_read on public.nj_push_subs;
create policy nj_push_read on public.nj_push_subs for select to authenticated using (user_id = (select auth.uid()));

-- new functions: signed-in users only; internal helpers and server-only ones locked down
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text) to anon;
grant execute on function
  public.nj_save_profile(text, text, boolean, boolean, boolean), public.nj_set_lang(text),
  public.nj_push_subscribe(text, text, text), public.nj_push_unsubscribe(text),
  public.nj_create_group(jsonb), public.nj_update_group(uuid, jsonb), public.nj_set_hands(uuid, integer),
  public.nj_draw(uuid, uuid[]), public.nj_pay(uuid, uuid, text, text, text, text), public.nj_record_payout(uuid, text),
  public.nj_bid(uuid, integer), public.nj_close_bidding(uuid), public.nj_absence_fine_paid(uuid, uuid),
  public.nj_plan_meeting(uuid, date, uuid, text, text), public.nj_meeting_bring(uuid, text), public.nj_hold_meeting(uuid, text, uuid[]),
  public.nj_social_balance(uuid), public.nj_social_contribute(uuid, uuid, integer, text, text), public.nj_social_confirm(uuid),
  public.nj_social_request(uuid, uuid, integer, text), public.nj_social_decide(uuid, boolean), public.nj_social_received(uuid),
  public.nj_vote_create(uuid, text, text, integer), public.nj_vote_cast(uuid, boolean), public.nj_vote_refresh(uuid)
to authenticated;
revoke execute on function public.nj_fund(uuid), public.nj_social_balance_raw(uuid), public.nj_vote_settle(uuid) from authenticated;
revoke execute on function public.nj_reminder_batch(), public.nj_push_gone(text) from authenticated;
grant execute on function public.nj_reminder_batch(), public.nj_push_gone(text) to service_role;
