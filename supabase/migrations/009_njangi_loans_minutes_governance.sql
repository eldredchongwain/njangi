-- 009: loans with interest per contribution period, late rules, guarantor consent,
-- money settings changed by vote after the start, minutes with sign-off and approval,
-- member replacement, turn swaps, membership by vote, sharing out the fund, terms acceptance.

-- ───────────────────────── columns ─────────────────────────
alter table public.nj_groups add column if not exists late_grace_days integer not null default 0 check (late_grace_days between 0 and 60);
alter table public.nj_groups add column if not exists loan_late_fine integer not null default 0 check (loan_late_fine >= 0);
alter table public.nj_groups add column if not exists loan_cap numeric(4,1) not null default 0 check (loan_cap between 0 and 100);
alter table public.nj_groups add column if not exists loan_guarantor boolean not null default false;
alter table public.nj_groups add column if not exists join_mode text not null default 'officer';
alter table public.nj_groups drop constraint if exists nj_groups_join_mode_check;
alter table public.nj_groups add constraint nj_groups_join_mode_check check (join_mode in ('officer','vote'));

-- rate_basis: 'flat' = one-off % on the whole loan (old loans); 'period' = % of what is still owed, charged at every contribution deadline
alter table public.nj_loans add column if not exists rate_basis text not null default 'flat' check (rate_basis in ('flat','period'));
alter table public.nj_loans add column if not exists late_fine integer not null default 0 check (late_fine >= 0);
alter table public.nj_loans add column if not exists guarantor_ok boolean not null default false;
alter table public.nj_loans add column if not exists reject_reason text check (char_length(reject_reason) <= 200);

alter table public.nj_meetings add column if not exists decisions text check (char_length(decisions) <= 4000);
alter table public.nj_meetings add column if not exists actions jsonb not null default '[]';
alter table public.nj_meetings add column if not exists minutes_status text not null default 'draft';
alter table public.nj_meetings drop constraint if exists nj_meetings_minutes_status_check;
alter table public.nj_meetings add constraint nj_meetings_minutes_status_check check (minutes_status in ('draft','signed','adopted'));
alter table public.nj_meetings add column if not exists signed_by uuid references auth.users;
alter table public.nj_meetings add column if not exists signed_at timestamptz;
alter table public.nj_meetings add column if not exists adopted_at timestamptz;

alter table public.nj_profiles add column if not exists terms_accepted_at timestamptz;

alter table public.nj_votes drop constraint if exists nj_votes_action_check;
alter table public.nj_votes add constraint nj_votes_action_check check (action in ('set_post','set_setting','replace_member','swap_turns','approve_member','share_out'));
alter table public.nj_votes add column if not exists action_key text;
alter table public.nj_votes add column if not exists action_value numeric;
alter table public.nj_votes add column if not exists action_member2 uuid references public.nj_members;
alter table public.nj_votes add column if not exists action_phone text;

-- ───────────────────────── new tables ─────────────────────────
create table if not exists public.nj_loan_charges (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.nj_loans on delete cascade,
  group_id uuid not null references public.nj_groups on delete cascade,
  due_date date not null,
  kind text not null check (kind in ('interest','late')),
  amount integer not null check (amount >= 0),
  base integer not null default 0,              -- what was still owed when the charge was made
  created_at timestamptz not null default now(),
  unique (loan_id, due_date, kind)
);
create index if not exists nj_loan_charges_loan on public.nj_loan_charges(loan_id);

create table if not exists public.nj_minute_approvals (
  meeting_id uuid not null references public.nj_meetings on delete cascade,
  member_id uuid not null references public.nj_members,
  created_at timestamptz not null default now(),
  primary key (meeting_id, member_id)
);

create table if not exists public.nj_fund_payouts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  vote_id uuid references public.nj_votes,
  member_id uuid not null references public.nj_members,
  amount integer not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','received')),
  received_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nj_fund_payouts_group on public.nj_fund_payouts(group_id);

-- ───────────────────────── fund: share-outs leave the fund ─────────────────────────
create or replace function public.nj_fund(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (
    coalesce((select sum(fine) from nj_payments where group_id = g and status = 'settled'),0)
  + coalesce((select sum(bid_amount) from nj_rounds where group_id = g and status = 'received'),0)
  + coalesce((select sum(a.fine) from nj_attendance a join nj_meetings mt on mt.id = a.meeting_id where mt.group_id = g and a.fine_paid),0)
  + coalesce((select sum(lr.amount) from nj_loan_repayments lr join nj_loans l on l.id = lr.loan_id where l.group_id = g and lr.status = 'settled'),0)
  - coalesce((select sum(principal) from nj_loans where group_id = g and status in ('disbursed','repaid')),0)
  - coalesce((select sum(amount) from nj_fund_payouts where group_id = g),0)
  )::int
$$;

-- ───────────────────────── loans ─────────────────────────
-- Contribution deadlines follow the group's own rhythm (weekly, every 2 weeks, monthly).
-- Interest for a 'period' loan is charged at each deadline after the money was handed over,
-- on what is still owed of the loan amount at that moment. Repayments pay charges first, then the loan amount.
create or replace function public.nj_loan_accrue(p_loan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l nj_loans; gr nj_groups; d date; k int; repaid int; charged int; outstanding int; owed int;
begin
  select * into l from nj_loans where id = p_loan;
  if l.id is null or l.status <> 'disbursed' or l.rate_basis <> 'period' or l.disbursed_at is null then return; end if;
  select * into gr from nj_groups where id = l.group_id;
  for k in 0..2000 loop
    d := nj_round_date(gr, k);
    exit when d > current_date;
    continue when d <= l.disbursed_at::date;
    continue when exists (select 1 from nj_loan_charges where loan_id = l.id and due_date = d and kind = 'interest');
    select coalesce(sum(amount),0) into repaid from nj_loan_repayments where loan_id = l.id and status = 'settled' and created_at::date <= d;
    select coalesce(sum(amount),0) into charged from nj_loan_charges where loan_id = l.id and due_date < d;
    outstanding := l.principal - greatest(0, repaid - charged);
    owed := l.principal + charged - repaid;
    exit when owed <= 0;
    insert into nj_loan_charges(loan_id, group_id, due_date, kind, amount, base)
    values (l.id, l.group_id, d, 'interest', round(greatest(outstanding,0) * l.rate / 100)::int, greatest(outstanding,0))
    on conflict do nothing;
    if d > l.due_date and l.late_fine > 0 then
      insert into nj_loan_charges(loan_id, group_id, due_date, kind, amount, base)
      values (l.id, l.group_id, d, 'late', l.late_fine, owed) on conflict do nothing;
    end if;
  end loop;
end $$;

create or replace function public.nj_loan_owed(p_loan uuid) returns integer
language sql stable security definer set search_path = public as $$
  select case when l.rate_basis = 'flat' then round(l.principal * (1 + l.rate / 100))::int
              else l.principal + coalesce((select sum(amount) from nj_loan_charges where loan_id = l.id),0)::int end
       - coalesce((select sum(amount) from nj_loan_repayments where loan_id = l.id and status = 'settled'),0)::int
  from nj_loans l where l.id = p_loan
$$;

create or replace function public.nj_loan_accrue_group(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  for x in select id from nj_loans where group_id = g and status = 'disbursed' loop
    perform nj_loan_accrue(x.id);
  end loop;
end $$;

create or replace function public.nj_accrue_all() returns void
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  for x in select id from nj_loans where status = 'disbursed' and rate_basis = 'period' loop
    perform nj_loan_accrue(x.id);
  end loop;
end $$;

create or replace function public.nj_member_contributed(p_member uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount),0)::int from nj_payments where member_id = p_member and status = 'settled'
$$;

drop function if exists public.nj_loan_request(uuid, integer, date, text, uuid);
create or replace function public.nj_loan_request(g uuid, p_principal integer, p_due date, p_purpose text, p_guarantor uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; lid uuid;
begin
  select * into gr from nj_groups where id = g;
  me := nj_me(g);
  perform nj_require(gr.loans_enabled, 'loans_off');
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(p_principal > 0, 'bad_amount');
  perform nj_require(p_due > current_date, 'bad_date');
  perform nj_require(not exists (select 1 from nj_loans where member_id = me.id and status in ('requested','approved','disbursed')), 'loan_open');
  perform nj_require(gr.loan_cap = 0 or p_principal <= gr.loan_cap * nj_member_contributed(me.id), 'over_cap');
  perform nj_require(not gr.loan_guarantor or p_guarantor is not null, 'guarantor_needed');
  perform nj_require(p_guarantor is null or (p_guarantor <> me.id and exists (select 1 from nj_members where id = p_guarantor and group_id = g and status = 'active')), 'bad_guarantor');
  insert into nj_loans(group_id, member_id, principal, rate, rate_basis, late_fine, due_date, purpose, guarantor_id)
  values (g, me.id, p_principal, gr.loan_rate, 'period', gr.loan_late_fine, p_due, nullif(trim(p_purpose),''), p_guarantor) returning id into lid;
  perform nj_log(g, 'loan_requested', jsonb_build_object('loan', lid, 'name', me.display_name, 'principal', p_principal, 'due', p_due,
                 'rate', gr.loan_rate, 'freq', gr.freq, 'guarantor', nj_name(p_guarantor)));
  return lid;
end $$;

create or replace function public.nj_loan_guarantor_respond(p_loan uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare l nj_loans; me nj_members;
begin
  select * into l from nj_loans where id = p_loan for update;
  me := nj_me(l.group_id);
  perform nj_require(me.id is not null and me.id = l.guarantor_id, 'not_guarantor');
  perform nj_require(l.status = 'requested' and not l.guarantor_ok, 'not_pending');
  if p_ok then
    update nj_loans set guarantor_ok = true where id = p_loan;
  else
    update nj_loans set status = 'rejected', reject_reason = 'guarantor_declined', decided_at = now() where id = p_loan;
  end if;
  perform nj_log(l.group_id, case when p_ok then 'loan_guarantor_accepted' else 'loan_guarantor_declined' end,
                 jsonb_build_object('loan', p_loan, 'name', nj_name(l.member_id), 'guarantor', me.display_name));
end $$;

create or replace function public.nj_loan_decide(p_loan uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare l nj_loans; gr nj_groups;
begin
  select * into l from nj_loans where id = p_loan for update;
  select * into gr from nj_groups where id = l.group_id;
  perform nj_require(l.status = 'requested', 'not_pending');
  perform nj_require(nj_can_witness(l.group_id, l.member_id, null), 'not_officer');
  perform nj_require(not p_approve or l.guarantor_id is null or l.guarantor_ok, 'guarantor_pending');
  perform nj_require(not p_approve or l.principal <= nj_fund(l.group_id), 'fund_too_low');
  perform nj_require(not p_approve or gr.loan_cap = 0 or l.principal <= gr.loan_cap * nj_member_contributed(l.member_id), 'over_cap');
  update nj_loans set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now() where id = p_loan;
  perform nj_log(l.group_id, case when p_approve then 'loan_approved' else 'loan_rejected' end, jsonb_build_object('loan', p_loan, 'name', nj_name(l.member_id), 'principal', l.principal));
end $$;

create or replace function public.nj_loan_repay_confirm(p_rep uuid) returns void
language plpgsql security definer set search_path = public as $$
declare rp nj_loan_repayments; l nj_loans; me nj_members; owed int;
begin
  select * into rp from nj_loan_repayments where id = p_rep for update;
  select * into l from nj_loans where id = rp.loan_id;
  me := nj_me(l.group_id);
  perform nj_require(rp.status = 'pending', 'not_pending');
  if rp.member_ack_at is null and me.id = l.member_id then
    update nj_loan_repayments set member_ack_at = now() where id = p_rep;
  elsif rp.officer_ack_at is null and nj_can_witness(l.group_id, l.member_id, rp.created_by) then
    update nj_loan_repayments set officer_ack_by = auth.uid(), officer_ack_at = now() where id = p_rep;
  else perform nj_require(false, 'cannot_confirm'); end if;
  update nj_loan_repayments set status = 'settled' where id = p_rep and member_ack_at is not null and officer_ack_at is not null;
  perform nj_loan_accrue(l.id);
  owed := nj_loan_owed(l.id);
  if owed <= 0 then
    update nj_loans set status = 'repaid' where id = l.id and status = 'disbursed';
    perform nj_log(l.group_id, 'loan_repaid', jsonb_build_object('loan', l.id, 'name', nj_name(l.member_id)));
  else
    perform nj_log(l.group_id, 'loan_repayment_confirmed', jsonb_build_object('loan', l.id, 'name', nj_name(l.member_id), 'owed', owed));
  end if;
end $$;

-- Everything the app shows about a group's loans, worked out on the server.
create or replace function public.nj_group_loans(g uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; res jsonb; nd date; k int;
begin
  if not nj_is_member(g) then return '[]'::jsonb; end if;   -- people still waiting for approval see no loans, and no error
  perform nj_loan_accrue_group(g);
  select * into gr from nj_groups where id = g;
  for k in 0..2000 loop nd := nj_round_date(gr, k); exit when nd > current_date; end loop;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id, 'member_id', l.member_id, 'name', nj_name(l.member_id), 'principal', l.principal, 'rate', l.rate,
    'rate_basis', l.rate_basis, 'late_fine', l.late_fine, 'status', l.status, 'due_date', l.due_date, 'purpose', l.purpose,
    'guarantor_id', l.guarantor_id, 'guarantor', nj_name(l.guarantor_id), 'guarantor_ok', l.guarantor_ok,
    'reject_reason', l.reject_reason, 'created_at', l.created_at, 'disbursed_at', l.disbursed_at, 'borrower_ack_at', l.borrower_ack_at,
    'interest', coalesce((select sum(amount) from nj_loan_charges c where c.loan_id = l.id and c.kind = 'interest'),0),
    'late', coalesce((select sum(amount) from nj_loan_charges c where c.loan_id = l.id and c.kind = 'late'),0),
    'repaid', coalesce((select sum(amount) from nj_loan_repayments r where r.loan_id = l.id and r.status = 'settled'),0),
    'owed', case when l.status in ('disbursed','repaid') then greatest(nj_loan_owed(l.id),0) end,
    'next_due', case when l.status = 'disbursed' and l.rate_basis = 'period' then nd end,
    'next_interest', case when l.status = 'disbursed' and l.rate_basis = 'period' then
        round(greatest(l.principal - greatest(0,
          coalesce((select sum(amount) from nj_loan_repayments r where r.loan_id = l.id and r.status = 'settled'),0)
        - coalesce((select sum(amount) from nj_loan_charges c where c.loan_id = l.id),0)), 0) * l.rate / 100) end,
    'charges', (select coalesce(jsonb_agg(jsonb_build_object('date', c.due_date, 'kind', c.kind, 'amount', c.amount, 'base', c.base) order by c.due_date, c.kind), '[]')
                from nj_loan_charges c where c.loan_id = l.id),
    'repayments', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'amount', r.amount, 'method', r.method, 'reference', r.reference,
                  'status', r.status, 'member_ack', r.member_ack_at is not null, 'officer_ack', r.officer_ack_at is not null,
                  'created_by', r.created_by, 'created_at', r.created_at) order by r.created_at), '[]')
                from nj_loan_repayments r where r.loan_id = l.id)
  ) order by l.created_at desc), '[]') into res
  from nj_loans l where l.group_id = g;
  return res;
end $$;

-- ───────────────────────── contributions: grace days before the late fine ─────────────────────────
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
  insert into nj_payments(round_id, group_id, member_id, amount, token, fine, method, reference, proof_path, note,
                          member_ack_at, member_ack_by, officer_ack_at, officer_ack_by, created_by)
  values (p_round, gr.id, p_member, gr.amount * m.hands,
          case when r.beneficiary_id = m.id then 0 else gr.host_token end,
          case when current_date > r.due_date + gr.late_grace_days then gr.late_fine else 0 end,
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

-- ───────────────────────── groups: new settings; money rules locked after the start ─────────────────────────
create or replace function public.nj_create_group(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; prof nj_profiles;
begin
  select * into prof from nj_profiles where id = auth.uid();
  perform nj_require(prof.id is not null, 'no_profile');
  insert into nj_groups(name, kind, amount, freq, start_date, late_fine, absence_fine, deposit,
                        require_guarantor, loans_enabled, loan_rate, rules, currency, social_amount, host_token, post_mode,
                        late_grace_days, loan_late_fine, loan_cap, loan_guarantor, join_mode, created_by)
  values (trim(p->>'name'), coalesce(p->>'kind','rotation'), (p->>'amount')::int, p->>'freq',
          (p->>'start_date')::date, coalesce((p->>'late_fine')::int,0), coalesce((p->>'absence_fine')::int,0),
          coalesce((p->>'deposit')::int,0), coalesce((p->>'require_guarantor')::boolean,false),
          coalesce((p->>'loans_enabled')::boolean,false), coalesce((p->>'loan_rate')::numeric,0),
          coalesce(p->>'rules',''), coalesce(p->>'currency','XAF'), coalesce((p->>'social_amount')::int,0),
          coalesce((p->>'host_token')::int,0), coalesce(p->>'post_mode','appoint'),
          coalesce((p->>'late_grace_days')::int,0), coalesce((p->>'loan_late_fine')::int,0),
          coalesce((p->>'loan_cap')::numeric,0), coalesce((p->>'loan_guarantor')::boolean,false),
          coalesce(p->>'join_mode','officer'), auth.uid())
  returning id into g;
  insert into nj_members(group_id, user_id, display_name, phone, role, status, rules_version, rules_accepted_at)
  values (g, auth.uid(), prof.full_name, prof.phone, 'president', 'active', 1, now());
  perform nj_log(g, 'group_created', p - 'rules');
  return g;
end $$;

-- money settings that, once the njangi has started, only a vote can change
create or replace function public.nj_vote_keys() returns text[]
language sql immutable as $$ select array['loan_rate','loan_late_fine','loan_cap','late_fine','late_grace_days','absence_fine'] $$;

create or replace function public.nj_update_group(g uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; rules_changed boolean; k text;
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
      host_token = coalesce((p->>'host_token')::int, host_token),
      post_mode = coalesce(p->>'post_mode', post_mode),
      join_mode = coalesce(p->>'join_mode', join_mode),
      require_guarantor = coalesce((p->>'require_guarantor')::boolean, require_guarantor),
      late_fine = coalesce((p->>'late_fine')::int, late_fine),
      late_grace_days = coalesce((p->>'late_grace_days')::int, late_grace_days),
      absence_fine = coalesce((p->>'absence_fine')::int, absence_fine),
      loan_rate = coalesce((p->>'loan_rate')::numeric, loan_rate),
      loan_late_fine = coalesce((p->>'loan_late_fine')::int, loan_late_fine),
      loan_cap = coalesce((p->>'loan_cap')::numeric, loan_cap)
    where id = g;
  else
    perform nj_require(not (p ? 'amount' and (p->>'amount')::int <> gr.amount)
                   and not (p ? 'freq' and p->>'freq' <> gr.freq)
                   and not (p ? 'start_date' and (p->>'start_date')::date <> gr.start_date)
                   and not (p ? 'currency' and p->>'currency' <> gr.currency)
                   and not (p ? 'host_token' and (p->>'host_token')::int <> gr.host_token)
                   and not (p ? 'post_mode' and p->>'post_mode' <> gr.post_mode)
                   and not (p ? 'join_mode' and p->>'join_mode' <> gr.join_mode)
                   and not (p ? 'kind' and p->>'kind' <> gr.kind), 'locked_after_draw');
    foreach k in array nj_vote_keys() loop
      perform nj_require(not (p ? k and (p->>k)::numeric is distinct from (to_jsonb(gr)->>k)::numeric), 'needs_vote');
    end loop;
    update nj_groups set name = coalesce(trim(p->>'name'), name) where id = g;
  end if;
  update nj_groups set
    social_amount = coalesce((p->>'social_amount')::int, social_amount),
    loans_enabled = coalesce((p->>'loans_enabled')::boolean, loans_enabled),
    loan_guarantor = coalesce((p->>'loan_guarantor')::boolean, loan_guarantor),
    rules = coalesce(p->>'rules', rules),
    rules_version = rules_version + case when rules_changed then 1 else 0 end
  where id = g;
  if rules_changed then
    update nj_members m set rules_version = gg.rules_version, rules_accepted_at = now()
    from nj_groups gg where gg.id = g and m.group_id = g and m.user_id = auth.uid();
  end if;
  perform nj_log(g, case when rules_changed then 'rules_changed' else 'group_updated' end, p);
end $$;

-- ───────────────────────── votes that change things ─────────────────────────
create or replace function public.nj_open_vote(g uuid, p_question text, p_details text, p_days integer, p_action text,
  p_member uuid default null, p_member2 uuid default null, p_key text default null, p_value numeric default null,
  p_title text default null, p_phone text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare vid uuid;
begin
  perform nj_require(p_days between 1 and 14, 'bad_date');
  insert into nj_votes(group_id, question, details, closes_at, created_by, action, action_member, action_member2, action_key, action_value, action_title, action_phone)
  values (g, left(p_question, 300), nullif(trim(coalesce(p_details,'')),''), now() + make_interval(days => p_days), auth.uid(),
          p_action, p_member, p_member2, p_key, p_value, p_title, p_phone)
  returning id into vid;
  return vid;
end $$;

create or replace function public.nj_propose_setting(g uuid, p_key text, p_value numeric, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare me nj_members; gr nj_groups; vid uuid;
begin
  select * into gr from nj_groups where id = g;
  me := nj_me(g);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(p_key = any(nj_vote_keys()), 'bad_setting');
  perform nj_require(p_value >= 0 and (p_key not in ('loan_rate') or p_value <= 100)
                     and (p_key <> 'loan_cap' or p_value <= 100) and (p_key <> 'late_grace_days' or p_value <= 60), 'bad_amount');
  vid := nj_open_vote(g, 'Setting: ' || p_key || ' → ' || p_value, null, p_days, 'set_setting', p_key => p_key, p_value => p_value);
  perform nj_log(g, 'setting_proposed', jsonb_build_object('key', p_key, 'value', p_value, 'old', to_jsonb(gr)->p_key, 'days', p_days));
  return vid;
end $$;

-- replace a member who leaves after the start; the new person takes the same seat and turn
create or replace function public.nj_propose_replacement(p_member uuid, p_name text, p_phone text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare m nj_members; me nj_members; gr nj_groups; vid uuid;
begin
  select * into m from nj_members where id = p_member;
  select * into gr from nj_groups where id = m.group_id;
  me := nj_me(m.group_id);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(gr.status = 'active', 'not_active');
  perform nj_require(m.status = 'active', 'bad_member');
  perform nj_require(m.role <> 'president', 'president_stays');
  perform nj_require(char_length(trim(coalesce(p_name,''))) between 1 and 60, 'bad_name');
  perform nj_require(length(nj_digits(p_phone)) >= 8, 'bad_phone');
  perform nj_require(not exists (select 1 from nj_members where group_id = m.group_id and status <> 'removed' and nj_digits(phone) = nj_digits(p_phone)), 'phone_exists');
  perform nj_require(not exists (select 1 from nj_loans where member_id = m.id and status in ('requested','approved','disbursed')), 'open_loan');
  vid := nj_open_vote(m.group_id, 'Replace ' || m.display_name || ' with ' || trim(p_name), null, p_days, 'replace_member',
                      p_member => p_member, p_title => trim(p_name), p_phone => trim(p_phone));
  perform nj_log(m.group_id, 'replacement_proposed', jsonb_build_object('name', m.display_name, 'new_name', trim(p_name), 'days', p_days));
  return vid;
end $$;

-- swap turns (emergency): one of the two proposes, the group votes, and the other must vote yes
create or replace function public.nj_propose_swap(p_other uuid, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare o nj_members; me nj_members; gr nj_groups; vid uuid;
begin
  select * into o from nj_members where id = p_other;
  select * into gr from nj_groups where id = o.group_id;
  me := nj_me(o.group_id);
  perform nj_require(me.id is not null and me.status = 'active' and o.status = 'active' and me.id <> o.id, 'bad_member');
  perform nj_require(gr.status = 'active' and gr.kind = 'rotation', 'not_active');
  perform nj_require(exists (select 1 from nj_rounds where group_id = gr.id and cycle = gr.cycle and status = 'open' and beneficiary_id = me.id)
                 and exists (select 1 from nj_rounds where group_id = gr.id and cycle = gr.cycle and status = 'open' and beneficiary_id = o.id), 'no_turn');
  vid := nj_open_vote(gr.id, 'Swap turns: ' || me.display_name || ' ↔ ' || o.display_name, null, p_days, 'swap_turns',
                      p_member => me.id, p_member2 => o.id);
  perform nj_log(gr.id, 'swap_proposed', jsonb_build_object('name', me.display_name, 'other', o.display_name, 'days', p_days));
  return vid;
end $$;

-- share money from the group fund (interest, fines) between members, by hands or by contributions
create or replace function public.nj_propose_share_out(g uuid, p_amount integer, p_basis text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare me nj_members; vid uuid;
begin
  me := nj_me(g);
  perform nj_require(me.id is not null and me.status = 'active' and nj_role_can(me.role, 'money'), 'not_officer');
  perform nj_require(p_basis in ('hands','contributions'), 'bad_setting');
  perform nj_require(p_amount > 0 and p_amount <= nj_fund(g), 'fund_too_low');
  perform nj_require(not exists (select 1 from nj_votes where group_id = g and status = 'open' and action = 'share_out'), 'vote_open');
  vid := nj_open_vote(g, 'Share out ' || p_amount || ' from the fund (' || p_basis || ')', null, p_days, 'share_out',
                      p_key => p_basis, p_value => p_amount);
  perform nj_log(g, 'share_out_proposed', jsonb_build_object('amount', p_amount, 'basis', p_basis, 'days', p_days));
  return vid;
end $$;

create or replace function public.nj_fund_payout_received(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare fp nj_fund_payouts; me nj_members;
begin
  select * into fp from nj_fund_payouts where id = p_id for update;
  me := nj_me(fp.group_id);
  perform nj_require(me.id = fp.member_id and fp.status = 'pending', 'cannot_confirm');
  update nj_fund_payouts set status = 'received', received_at = now() where id = p_id;
  perform nj_log(fp.group_id, 'share_received', jsonb_build_object('name', me.display_name, 'amount', fp.amount));
end $$;

create or replace function public.nj_apply_vote(v public.nj_votes) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members; gr nj_groups; newid uuid; r1 uuid; r2 uuid; total numeric; amt int; x record; w numeric;
begin
  if v.action = 'set_post' then
    perform nj_apply_post(v.action_member, v.action_role, v.action_title);
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'role_changed', jsonb_build_object('member', v.action_member, 'name', nj_name(v.action_member), 'role', v.action_role, 'title', v.action_title, 'by_vote', true));

  elsif v.action = 'set_setting' then
    perform nj_require(v.action_key = any(nj_vote_keys()), 'bad_setting');
    execute format('update nj_groups set %I = $1 where id = $2', v.action_key)
      using (case when v.action_key in ('loan_rate','loan_cap') then v.action_value else round(v.action_value) end), v.group_id;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'setting_changed', jsonb_build_object('key', v.action_key, 'value', v.action_value, 'by_vote', true));

  elsif v.action = 'approve_member' then
    select * into m from nj_members where id = v.action_member;
    perform nj_require(m.status = 'pending', 'bad_member');
    update nj_members set status = 'active' where id = m.id;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'member_approved', jsonb_build_object('member', m.id, 'name', m.display_name, 'by_vote', true));

  elsif v.action = 'replace_member' then
    select * into m from nj_members where id = v.action_member;
    select * into gr from nj_groups where id = v.group_id;
    perform nj_require(m.status = 'active' and m.role <> 'president', 'bad_member');
    perform nj_require(not exists (select 1 from nj_loans where member_id = m.id and status in ('requested','approved','disbursed')), 'open_loan');
    insert into nj_members(group_id, display_name, phone, status, hands, position, rules_version)
    values (v.group_id, v.action_title, v.action_phone, 'invited', m.hands, m.position, 0) returning id into newid;
    update nj_rounds set beneficiary_id = newid where group_id = v.group_id and cycle = gr.cycle and status = 'open' and beneficiary_id = m.id;
    update nj_members set status = 'removed', position = null where id = m.id;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'member_replaced', jsonb_build_object('name', m.display_name, 'new_name', v.action_title, 'by_vote', true));

  elsif v.action = 'swap_turns' then
    perform nj_require(exists (select 1 from nj_ballots where vote_id = v.id and member_id = v.action_member2 and choice), 'other_must_agree');
    select * into gr from nj_groups where id = v.group_id;
    select id into r1 from nj_rounds where group_id = gr.id and cycle = gr.cycle and status = 'open' and beneficiary_id = v.action_member order by idx limit 1;
    select id into r2 from nj_rounds where group_id = gr.id and cycle = gr.cycle and status = 'open' and beneficiary_id = v.action_member2 order by idx limit 1;
    perform nj_require(r1 is not null and r2 is not null, 'no_turn');
    update nj_rounds set beneficiary_id = v.action_member2 where id = r1;
    update nj_rounds set beneficiary_id = v.action_member where id = r2;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'turns_swapped', jsonb_build_object('name', nj_name(v.action_member), 'other', nj_name(v.action_member2), 'by_vote', true));

  elsif v.action = 'share_out' then
    amt := v.action_value::int;
    perform nj_require(amt <= nj_fund(v.group_id), 'fund_too_low');
    if v.action_key = 'hands' then
      select sum(hands) into total from nj_members where group_id = v.group_id and status = 'active';
    else
      select sum(nj_member_contributed(id)) into total from nj_members where group_id = v.group_id and status = 'active';
    end if;
    perform nj_require(coalesce(total,0) > 0, 'nothing_to_share');
    for x in select id, hands from nj_members where group_id = v.group_id and status = 'active' loop
      w := case when v.action_key = 'hands' then x.hands else nj_member_contributed(x.id) end;
      if floor(amt * w / total) > 0 then
        insert into nj_fund_payouts(group_id, vote_id, member_id, amount) values (v.group_id, v.id, x.id, floor(amt * w / total)::int);
      end if;
    end loop;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'share_out_done', jsonb_build_object('amount', amt, 'basis', v.action_key, 'by_vote', true));
  end if;
end $$;

create or replace function public.nj_vote_settle(p_vote uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v nj_votes; n int; yes int; no int; res text;
begin
  select * into v from nj_votes where id = p_vote for update;
  if v.status <> 'open' then return; end if;
  select count(*) into n from nj_members where group_id = v.group_id and status = 'active';
  select count(*) filter (where choice), count(*) filter (where not choice) into yes, no from nj_ballots where vote_id = p_vote;
  -- a turn swap also needs the other member's own yes, so it waits for it until the vote closes
  if v.action = 'swap_turns' and not exists (select 1 from nj_ballots where vote_id = p_vote and member_id = v.action_member2 and choice)
     and now() < v.closes_at and not exists (select 1 from nj_ballots where vote_id = p_vote and member_id = v.action_member2 and not choice) then
    if no * 2 >= n then res := 'failed'; end if;
  elsif yes * 2 > n then res := 'passed';
  elsif no * 2 >= n then res := 'failed';
  elsif now() >= v.closes_at then res := case when yes > no and (yes + no) * 2 >= n then 'passed' else 'failed' end;
  end if;
  if v.action = 'swap_turns' and res = 'passed' and not exists (select 1 from nj_ballots where vote_id = p_vote and member_id = v.action_member2 and choice) then
    res := 'failed';
  end if;
  if res is not null then
    update nj_votes set status = res, closed_at = now() where id = p_vote;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'vote_' || res, jsonb_build_object('question', v.question, 'yes', yes, 'no', no, 'members', n));
    if res = 'passed' and v.action is not null then
      begin
        perform nj_apply_vote(v);
      exception when others then
        insert into nj_ledger(group_id, actor, action, detail)
        values (v.group_id, null, 'vote_not_applied', jsonb_build_object('question', v.question, 'reason', sqlerrm));
      end;
    end if;
  end if;
end $$;

-- the app calls this when a group opens: close finished votes, add loan interest that fell due
create or replace function public.nj_vote_refresh(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if not nj_is_member(g) then return; end if;
  for v in select id from nj_votes where group_id = g and status = 'open' and closes_at <= now() loop
    perform nj_vote_settle(v.id);
  end loop;
  perform nj_loan_accrue_group(g);
end $$;

-- ───────────────────────── membership: by officer or by vote; claiming a replacement seat ─────────────────────────
create or replace function public.nj_join(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; prof nj_profiles; inv nj_members; mid uuid;
begin
  select * into prof from nj_profiles where id = auth.uid();
  perform nj_require(prof.id is not null, 'no_profile');
  select * into gr from nj_groups where invite_code = upper(trim(p_code));
  perform nj_require(gr.id is not null, 'bad_code');
  if exists (select 1 from nj_members where group_id = gr.id and user_id = auth.uid() and status <> 'removed') then
    return gr.id;
  end if;
  -- an officer pre-added this phone number, or a vote made this person a replacement: claim that seat
  select * into inv from nj_members where group_id = gr.id and status = 'invited' and user_id is null
     and prof.phone is not null and nj_digits(phone) = nj_digits(prof.phone) limit 1;
  if inv.id is not null then
    update nj_members set user_id = auth.uid(), status = 'active', display_name = prof.full_name where id = inv.id;
    perform nj_log(gr.id, 'invite_claimed', jsonb_build_object('member', inv.id, 'name', prof.full_name));
    return gr.id;
  end if;
  perform nj_require(gr.status = 'forming', 'not_forming');
  perform nj_require(not exists (select 1 from nj_members where group_id = gr.id and user_id = auth.uid()), 'removed_before');
  insert into nj_members(group_id, user_id, display_name, phone, status)
  values (gr.id, auth.uid(), prof.full_name, prof.phone, 'pending') returning id into mid;
  perform nj_log(gr.id, 'join_requested', jsonb_build_object('name', prof.full_name));
  if gr.join_mode = 'vote' then
    perform nj_open_vote(gr.id, 'Welcome ' || prof.full_name || ' into the group?', null, 7, 'approve_member', p_member => mid);
  end if;
  return gr.id;
end $$;

create or replace function public.nj_set_member_status(p_member uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members; gr nj_groups;
begin
  select * into m from nj_members where id = p_member;
  select * into gr from nj_groups where id = m.group_id;
  perform nj_require(p_status in ('active','removed'), 'bad_status');
  perform nj_require(nj_is_officer(m.group_id) or (p_status = 'removed' and m.user_id = auth.uid()), 'not_officer');
  perform nj_require(gr.status = 'forming', 'not_forming');
  perform nj_require(not (p_status = 'removed' and m.role = 'president'), 'president_stays');
  perform nj_require(not (p_status = 'active' and m.status = 'pending' and gr.join_mode = 'vote'), 'approval_by_vote');
  update nj_members set status = p_status, position = null where id = p_member;
  if p_status = 'removed' then
    update nj_votes set status = 'failed', closed_at = now() where action = 'approve_member' and action_member = p_member and status = 'open';
  end if;
  perform nj_log(m.group_id, case p_status when 'active' then 'member_approved' else 'member_removed' end,
                 jsonb_build_object('member', p_member, 'name', m.display_name));
end $$;

-- ───────────────────────── minutes: write, sign, members approve ─────────────────────────
create or replace function public.nj_minutes_save(p_meeting uuid, p_notes text, p_decisions text, p_actions jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare mt nj_meetings;
begin
  select * into mt from nj_meetings where id = p_meeting for update;
  perform nj_require(nj_can(mt.group_id, 'meet'), 'not_officer');
  perform nj_require(mt.status = 'held', 'not_held');
  perform nj_require(mt.minutes_status = 'draft', 'minutes_locked');
  perform nj_require(jsonb_typeof(coalesce(p_actions,'[]')) = 'array' and jsonb_array_length(coalesce(p_actions,'[]')) <= 30, 'bad_actions');
  update nj_meetings set notes = nullif(trim(coalesce(p_notes,'')),''), decisions = nullif(trim(coalesce(p_decisions,'')),''),
         actions = coalesce(p_actions,'[]') where id = p_meeting;
  perform nj_log(mt.group_id, 'minutes_saved', jsonb_build_object('date', mt.held_on));
end $$;

create or replace function public.nj_minutes_sign(p_meeting uuid) returns void
language plpgsql security definer set search_path = public as $$
declare mt nj_meetings;
begin
  select * into mt from nj_meetings where id = p_meeting for update;
  perform nj_require(nj_can(mt.group_id, 'meet'), 'not_officer');
  perform nj_require(mt.status = 'held' and mt.minutes_status = 'draft', 'minutes_locked');
  update nj_meetings set minutes_status = 'signed', signed_by = auth.uid(), signed_at = now() where id = p_meeting;
  perform nj_log(mt.group_id, 'minutes_signed', jsonb_build_object('date', mt.held_on, 'name', nj_name((nj_me(mt.group_id)).id)));
end $$;

create or replace function public.nj_minutes_approve(p_meeting uuid) returns void
language plpgsql security definer set search_path = public as $$
declare mt nj_meetings; me nj_members; n int; a int;
begin
  select * into mt from nj_meetings where id = p_meeting for update;
  me := nj_me(mt.group_id);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(mt.minutes_status = 'signed', 'not_signed');
  insert into nj_minute_approvals(meeting_id, member_id) values (p_meeting, me.id) on conflict do nothing;
  select count(*) into n from nj_members where group_id = mt.group_id and status = 'active';
  select count(*) into a from nj_minute_approvals where meeting_id = p_meeting;
  if a * 2 > n then
    update nj_meetings set minutes_status = 'adopted', adopted_at = now() where id = p_meeting;
    perform nj_log(mt.group_id, 'minutes_adopted', jsonb_build_object('date', mt.held_on, 'approvals', a, 'members', n));
  else
    perform nj_log(mt.group_id, 'minutes_approved', jsonb_build_object('date', mt.held_on, 'name', me.display_name));
  end if;
end $$;

-- ───────────────────────── terms of use ─────────────────────────
create or replace function public.nj_accept_terms() returns void
language plpgsql security definer set search_path = public as $$
begin
  update nj_profiles set terms_accepted_at = now() where id = auth.uid();
end $$;

-- ───────────────────────── nightly job: add interest that fell due, then reminders ─────────────────────────
do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_reminder_batch()'::regprocedure) into src;
  if position('nj_accrue_all' in src) = 0 then
    src := replace(src, $r$perform nj_require(coalesce(auth.role(),'') = 'service_role', 'service_only');$r$,
                        $r$perform nj_require(coalesce(auth.role(),'') = 'service_role', 'service_only');
  perform nj_accrue_all();$r$);
    execute src;
  end if;
end $$;


-- ───────────────────────── deleting a group cleans up everything that points at its members ─────────────────────────
-- Members are only ever deleted together with their group (otherwise they are marked 'removed'),
-- so links to a member either go with it or are cleared.
do $$
declare x record; act text;
begin
  for x in select c.conname, c.conrelid::regclass as tbl, a.attname as col
             from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
            where c.confrelid = 'public.nj_members'::regclass and c.contype = 'f' loop
    act := case when (x.tbl::text, x.col::text) in (('nj_members','guarantor_id'),('nj_rounds','beneficiary_id'),('nj_loans','guarantor_id'),
                                                    ('nj_meetings','host_id'),('nj_votes','action_member'),('nj_votes','action_member2'))
                then 'set null' else 'cascade' end;
    execute format('alter table %s drop constraint %I', x.tbl, x.conname);
    execute format('alter table %s add constraint %I foreign key (%I) references public.nj_members(id) on delete %s', x.tbl, x.conname, x.col, act);
  end loop;
end $$;

-- ───────────────────────── security ─────────────────────────
do $$
declare t text;
begin
  foreach t in array array['nj_loan_charges','nj_minute_approvals','nj_fund_payouts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
drop policy if exists nj_loan_charges_read on public.nj_loan_charges;
create policy nj_loan_charges_read on public.nj_loan_charges for select to authenticated using (public.nj_is_member(group_id));
drop policy if exists nj_minute_approvals_read on public.nj_minute_approvals;
create policy nj_minute_approvals_read on public.nj_minute_approvals for select to authenticated
  using (exists (select 1 from public.nj_meetings mt where mt.id = meeting_id and public.nj_is_member(mt.group_id)));
drop policy if exists nj_fund_payouts_read on public.nj_fund_payouts;
create policy nj_fund_payouts_read on public.nj_fund_payouts for select to authenticated using (public.nj_is_member(group_id));

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text) to anon;
-- internal helpers: never callable from the app
revoke execute on function public.nj_loan_accrue(uuid), public.nj_loan_accrue_group(uuid), public.nj_accrue_all(),
  public.nj_loan_owed(uuid), public.nj_member_contributed(uuid), public.nj_open_vote(uuid, text, text, integer, text, uuid, uuid, text, numeric, text, text),
  public.nj_apply_vote(public.nj_votes), public.nj_vote_keys(), public.nj_fund(uuid), public.nj_vote_settle(uuid)
  from authenticated;
grant execute on function
  public.nj_loan_request(uuid, integer, date, text, uuid), public.nj_loan_guarantor_respond(uuid, boolean),
  public.nj_loan_decide(uuid, boolean), public.nj_loan_repay_confirm(uuid), public.nj_group_loans(uuid),
  public.nj_pay(uuid, uuid, text, text, text, text), public.nj_create_group(jsonb), public.nj_update_group(uuid, jsonb),
  public.nj_propose_setting(uuid, text, numeric, integer), public.nj_propose_replacement(uuid, text, text, integer),
  public.nj_propose_swap(uuid, integer), public.nj_propose_share_out(uuid, integer, text, integer),
  public.nj_fund_payout_received(uuid), public.nj_vote_refresh(uuid), public.nj_join(text), public.nj_set_member_status(uuid, text),
  public.nj_minutes_save(uuid, text, text, jsonb), public.nj_minutes_sign(uuid), public.nj_minutes_approve(uuid),
  public.nj_accept_terms()
to authenticated;
grant execute on function public.nj_accrue_all() to service_role;
alter function public.nj_vote_keys() set search_path = public;
