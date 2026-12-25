-- 010: savings. Members save any amount (two people confirm). Savings sit in the group's cash and can be lent.
-- Loan limit = a multiple of the borrower's own savings. Withdrawals need a group vote and are refused while
-- the member has a loan in progress or guarantees one. Year-end share-out: everyone gets their savings back,
-- and what the group earned (interest, fines) is shared by amount × time saved.

alter table public.nj_groups add column if not exists savings_enabled boolean not null default false;
alter table public.nj_groups add column if not exists last_shareout_at timestamptz;
alter table public.nj_fund_payouts add column if not exists kind text not null default 'share';
alter table public.nj_fund_payouts drop constraint if exists nj_fund_payouts_kind_check;
alter table public.nj_fund_payouts add constraint nj_fund_payouts_kind_check check (kind in ('share','savings'));
alter table public.nj_votes add column if not exists action_ref uuid;
alter table public.nj_votes drop constraint if exists nj_votes_action_check;
alter table public.nj_votes add constraint nj_votes_action_check check (action in ('set_post','set_setting','replace_member','swap_turns','approve_member','share_out','withdraw_savings','savings_shareout'));

create table if not exists public.nj_savings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  member_id uuid not null references public.nj_members on delete cascade,
  kind text not null check (kind in ('deposit','withdrawal')),
  amount integer not null check (amount > 0),
  method text check (method in ('momo','om','cash','bank','other')),
  reference text check (char_length(reference) <= 60),
  reason text check (char_length(reason) <= 300),
  status text not null default 'pending' check (status in ('pending','requested','approved','settled','rejected','void')),
  member_ack_at timestamptz,
  officer_ack_by uuid references auth.users, officer_ack_at timestamptz,
  settled_at timestamptz,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);
create index if not exists nj_savings_group on public.nj_savings(group_id);
create index if not exists nj_savings_member on public.nj_savings(member_id);

-- ───────────── balances ─────────────
create or replace function public.nj_savings_balance(p_member uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(case kind when 'deposit' then amount else -amount end) from nj_savings where member_id = p_member and status = 'settled'),0)
        - coalesce((select sum(amount) from nj_fund_payouts where member_id = p_member and kind = 'savings'),0))::int
$$;

create or replace function public.nj_savings_total(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(nj_savings_balance(id)),0)::int from nj_members where group_id = g
$$;

-- cash the group holds: savings + fines + bids + loan repayments − loans out − money paid out
create or replace function public.nj_fund(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (
    coalesce((select sum(fine) from nj_payments where group_id = g and status = 'settled'),0)
  + coalesce((select sum(bid_amount) from nj_rounds where group_id = g and status = 'received'),0)
  + coalesce((select sum(a.fine) from nj_attendance a join nj_meetings mt on mt.id = a.meeting_id where mt.group_id = g and a.fine_paid),0)
  + coalesce((select sum(lr.amount) from nj_loan_repayments lr join nj_loans l on l.id = lr.loan_id where l.group_id = g and lr.status = 'settled'),0)
  - coalesce((select sum(principal) from nj_loans where group_id = g and status in ('disbursed','repaid')),0)
  - coalesce((select sum(amount) from nj_fund_payouts where group_id = g),0)
  + coalesce((select sum(case kind when 'deposit' then amount else -amount end) from nj_savings where group_id = g and status = 'settled'),0)
  )::int
$$;

-- amount × days, since the last share-out (money saved early weighs more)
create or replace function public.nj_savings_weights(g uuid) returns table(member_id uuid, balance integer, weight numeric)
language sql stable security definer set search_path = public as $$
  select m.id, nj_savings_balance(m.id),
         greatest(0, coalesce((select sum(case s.kind when 'deposit' then 1 else -1 end * s.amount * greatest(1, current_date - s.settled_at::date))
                    from nj_savings s join nj_groups gr on gr.id = s.group_id
                   where s.member_id = m.id and s.status = 'settled' and s.settled_at > coalesce(gr.last_shareout_at, '-infinity'::timestamptz)), 0))
  from nj_members m where m.group_id = g and m.status = 'active'
$$;

-- ───────────── saving ─────────────
create or replace function public.nj_save(g uuid, p_member uuid, p_amount integer, p_method text, p_reference text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; m nj_members; me nj_members; is_self boolean; sid uuid;
begin
  select * into gr from nj_groups where id = g;
  select * into m from nj_members where id = p_member and group_id = g;
  me := nj_me(g);
  perform nj_require(gr.savings_enabled, 'savings_off');
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(m.id is not null and m.status = 'active', 'bad_member');
  perform nj_require(p_amount > 0, 'bad_amount');
  is_self := me.id = m.id;
  perform nj_require(is_self or nj_can_witness(g, m.id, null), 'not_officer');
  insert into nj_savings(group_id, member_id, kind, amount, method, reference, member_ack_at, officer_ack_by, officer_ack_at, created_by)
  values (g, m.id, 'deposit', p_amount, p_method, nullif(trim(coalesce(p_reference,'')),''),
          case when is_self then now() end, case when not is_self then auth.uid() end, case when not is_self then now() end, auth.uid())
  returning id into sid;
  perform nj_log(g, 'saving_recorded', jsonb_build_object('name', m.display_name, 'amount', p_amount, 'method', p_method));
  return sid;
end $$;

-- confirms a deposit (member + officer) or the handover of an approved withdrawal (officer hands, member confirms)
create or replace function public.nj_savings_confirm(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s nj_savings; me nj_members;
begin
  select * into s from nj_savings where id = p_id for update;
  me := nj_me(s.group_id);
  perform nj_require((s.kind = 'deposit' and s.status = 'pending') or (s.kind = 'withdrawal' and s.status = 'approved'), 'not_pending');
  if s.member_ack_at is null and me.id = s.member_id and (s.kind = 'deposit' or s.officer_ack_at is not null) then
    update nj_savings set member_ack_at = now() where id = p_id;
  elsif s.officer_ack_at is null and nj_can_witness(s.group_id, s.member_id, s.created_by) then
    update nj_savings set officer_ack_by = auth.uid(), officer_ack_at = now() where id = p_id;
  else
    perform nj_require(false, 'cannot_confirm');
  end if;
  update nj_savings set status = 'settled', settled_at = now() where id = p_id and member_ack_at is not null and officer_ack_at is not null;
  perform nj_log(s.group_id, case when s.kind = 'deposit' then 'saving_confirmed' else 'withdrawal_confirmed' end,
                 jsonb_build_object('name', nj_name(s.member_id), 'amount', s.amount));
end $$;

-- ───────────── withdrawing: the group votes ─────────────
create or replace function public.nj_request_withdrawal(g uuid, p_amount integer, p_reason text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; sid uuid; vid uuid;
begin
  select * into gr from nj_groups where id = g;
  me := nj_me(g);
  perform nj_require(gr.savings_enabled, 'savings_off');
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(p_amount > 0 and p_amount <= nj_savings_balance(me.id), 'over_savings');
  perform nj_require(p_amount <= nj_fund(g), 'fund_too_low');
  perform nj_require(not exists (select 1 from nj_loans where member_id = me.id and status in ('requested','approved','disbursed')), 'loan_open');
  perform nj_require(not exists (select 1 from nj_loans where guarantor_id = me.id and status in ('requested','approved','disbursed')), 'guarantee_open');
  perform nj_require(not exists (select 1 from nj_savings where member_id = me.id and kind = 'withdrawal' and status in ('requested','approved')), 'withdrawal_open');
  insert into nj_savings(group_id, member_id, kind, amount, reason, status, created_by)
  values (g, me.id, 'withdrawal', p_amount, nullif(trim(coalesce(p_reason,'')),''), 'requested', auth.uid()) returning id into sid;
  vid := nj_open_vote(g, 'Withdraw ' || p_amount || ' from ' || me.display_name || '''s savings', p_reason, p_days, 'withdraw_savings',
                      p_member => me.id, p_value => p_amount);
  update nj_votes set action_ref = sid where id = vid;
  perform nj_log(g, 'withdrawal_requested', jsonb_build_object('name', me.display_name, 'amount', p_amount));
  return sid;
end $$;

-- ───────────── year-end share-out: savings back + earnings by amount × time ─────────────
create or replace function public.nj_savings_preview(g uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare savings int; cash int; profit int; total_w numeric;
begin
  if not nj_is_member(g) then return null; end if;
  savings := nj_savings_total(g); cash := nj_fund(g); profit := greatest(0, cash - savings);
  select coalesce(sum(weight),0) into total_w from nj_savings_weights(g);
  return jsonb_build_object('savings', savings, 'cash', cash, 'profit', profit,
    'loans_out', exists (select 1 from nj_loans where group_id = g and status = 'disbursed'),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('member_id', w.member_id, 'balance', w.balance, 'weight', w.weight,
                 'share', case when total_w > 0 then floor(profit * w.weight / total_w) else 0 end) order by w.balance desc), '[]')
                from nj_savings_weights(g) w));
end $$;

create or replace function public.nj_propose_savings_shareout(g uuid, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; vid uuid; profit int;
begin
  select * into gr from nj_groups where id = g;
  me := nj_me(g);
  perform nj_require(gr.savings_enabled, 'savings_off');
  perform nj_require(me.id is not null and me.status = 'active' and nj_role_can(me.role, 'money'), 'not_officer');
  perform nj_require(not exists (select 1 from nj_loans where group_id = g and status = 'disbursed'), 'loans_out');
  perform nj_require(not exists (select 1 from nj_votes where group_id = g and status = 'open' and action in ('share_out','savings_shareout')), 'vote_open');
  perform nj_require(nj_savings_total(g) > 0, 'nothing_to_share');
  profit := greatest(0, nj_fund(g) - nj_savings_total(g));
  vid := nj_open_vote(g, 'Year-end share-out: savings back + ' || profit || ' earned', null, p_days, 'savings_shareout', p_value => profit);
  perform nj_log(g, 'savings_shareout_proposed', jsonb_build_object('amount', profit, 'savings', nj_savings_total(g), 'days', p_days));
  return vid;
end $$;

-- the ordinary fund share-out must not hand out members' savings
create or replace function public.nj_propose_share_out(g uuid, p_amount integer, p_basis text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare me nj_members; vid uuid;
begin
  me := nj_me(g);
  perform nj_require(me.id is not null and me.status = 'active' and nj_role_can(me.role, 'money'), 'not_officer');
  perform nj_require(p_basis in ('hands','contributions'), 'bad_setting');
  perform nj_require(p_amount > 0 and p_amount <= nj_fund(g) - nj_savings_total(g), 'fund_too_low');
  perform nj_require(not exists (select 1 from nj_votes where group_id = g and status = 'open' and action in ('share_out','savings_shareout')), 'vote_open');
  vid := nj_open_vote(g, 'Share out ' || p_amount || ' from the fund (' || p_basis || ')', null, p_days, 'share_out',
                      p_key => p_basis, p_value => p_amount);
  perform nj_log(g, 'share_out_proposed', jsonb_build_object('amount', p_amount, 'basis', p_basis, 'days', p_days));
  return vid;
end $$;

-- ───────────── loans: limit from the borrower's own savings ─────────────
create or replace function public.nj_loan_limit_base(p_member uuid) returns integer
language sql stable security definer set search_path = public as $$ select nj_savings_balance(p_member) $$;

do $$
declare src text;
begin
  foreach src in array array['public.nj_loan_request(uuid, integer, date, text, uuid)', 'public.nj_loan_decide(uuid, boolean)'] loop
    execute replace(pg_get_functiondef(src::regprocedure), 'nj_member_contributed(', 'nj_loan_limit_base(');
  end loop;
end $$;

-- replacing a member: their savings must be withdrawn first
do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_propose_replacement(uuid, text, text, integer)'::regprocedure) into src;
  if position('savings_left' in src) = 0 then
    src := replace(src, $r$'open_loan');$r$, $r$'open_loan');
  perform nj_require(nj_savings_balance(m.id) = 0, 'savings_left');$r$);
    execute src;
  end if;
end $$;

-- ───────────── votes: apply the two new kinds; a refused withdrawal is closed ─────────────
do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_apply_vote(public.nj_votes)'::regprocedure) into src;
  if position('withdraw_savings' in src) = 0 then
    src := replace(src, $r$  elsif v.action = 'share_out' then$r$, $r$  elsif v.action = 'withdraw_savings' then
    perform nj_require(nj_savings_balance(v.action_member) >= v.action_value and v.action_value <= nj_fund(v.group_id), 'over_savings');
    update nj_savings set status = 'approved' where id = v.action_ref and status = 'requested';
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'withdrawal_approved', jsonb_build_object('name', nj_name(v.action_member), 'amount', v.action_value, 'by_vote', true));

  elsif v.action = 'savings_shareout' then
    perform nj_require(not exists (select 1 from nj_loans where group_id = v.group_id and status = 'disbursed'), 'loans_out');
    amt := least(v.action_value::int, greatest(0, nj_fund(v.group_id) - nj_savings_total(v.group_id)));
    select coalesce(sum(weight),0) into total from nj_savings_weights(v.group_id);
    for x in select * from nj_savings_weights(v.group_id) loop
      if x.balance > 0 then
        insert into nj_fund_payouts(group_id, vote_id, member_id, amount, kind) values (v.group_id, v.id, x.member_id, x.balance, 'savings');
      end if;
      if total > 0 and floor(amt * x.weight / total) > 0 then
        insert into nj_fund_payouts(group_id, vote_id, member_id, amount, kind) values (v.group_id, v.id, x.member_id, floor(amt * x.weight / total)::int, 'share');
      end if;
    end loop;
    update nj_groups set last_shareout_at = now() where id = v.group_id;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'savings_shareout_done', jsonb_build_object('amount', amt, 'by_vote', true));

  elsif v.action = 'share_out' then$r$);
    execute src;
  end if;

  select pg_get_functiondef('public.nj_vote_settle(uuid)'::regprocedure) into src;
  if position('withdraw_savings' in src) = 0 then
    src := replace(src, $r$    if res = 'passed' and v.action is not null then$r$, $r$    if res = 'failed' and v.action = 'withdraw_savings' then
      update nj_savings set status = 'rejected' where id = v.action_ref and status = 'requested';
    end if;
    if res = 'passed' and v.action is not null then$r$);
    execute src;
  end if;
end $$;

-- statements and the app need everyone's balances
create or replace function public.nj_group_savings(g uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not nj_is_member(g) then return '{}'::jsonb; end if;
  return jsonb_build_object('total', nj_savings_total(g), 'cash', nj_fund(g),
    'balances', (select coalesce(jsonb_object_agg(id, nj_savings_balance(id)), '{}') from nj_members where group_id = g));
end $$;

-- ───────────── security ─────────────
alter table public.nj_savings enable row level security;
revoke all on public.nj_savings from anon;
revoke insert, update, delete, truncate on public.nj_savings from authenticated;
grant select on public.nj_savings to authenticated;
drop policy if exists nj_savings_read on public.nj_savings;
create policy nj_savings_read on public.nj_savings for select to authenticated using (public.nj_is_member(group_id));

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text) to anon;
revoke execute on function public.nj_savings_balance(uuid), public.nj_savings_total(uuid), public.nj_savings_weights(uuid),
  public.nj_loan_limit_base(uuid), public.nj_fund(uuid) from authenticated;
grant execute on function public.nj_save(uuid, uuid, integer, text, text), public.nj_savings_confirm(uuid),
  public.nj_request_withdrawal(uuid, integer, text, integer), public.nj_savings_preview(uuid),
  public.nj_propose_savings_shareout(uuid, integer), public.nj_propose_share_out(uuid, integer, text, integer),
  public.nj_group_savings(uuid) to authenticated;

-- savings can be switched on by officers while the njangi is forming; after the start, by an officer too (it adds, never changes, money rules)
do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_update_group(uuid, jsonb)'::regprocedure) into src;
  if position('savings_enabled' in src) = 0 then
    src := replace(src, $r$    loan_guarantor = coalesce((p->>'loan_guarantor')::boolean, loan_guarantor),$r$,
                        $r$    loan_guarantor = coalesce((p->>'loan_guarantor')::boolean, loan_guarantor),
    savings_enabled = coalesce((p->>'savings_enabled')::boolean, savings_enabled),$r$);
    execute src;
  end if;
  select pg_get_functiondef('public.nj_create_group(jsonb)'::regprocedure) into src;
  if position('savings_enabled' in src) = 0 then
    src := replace(src, $r$  returning id into g;$r$, $r$  returning id into g;
  update nj_groups set savings_enabled = coalesce((p->>'savings_enabled')::boolean, false) where id = g;$r$);
    execute src;
  end if;
end $$;
