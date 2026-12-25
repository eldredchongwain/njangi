-- 011: postpone a round by vote, leave and settle up, reshuffle the remaining turns by vote
-- ─────────────────────────────────────────────────────────────────────────────────────────

alter table public.nj_members add column if not exists left_at timestamptz;
alter table public.nj_members add column if not exists refund_due integer not null default 0;
alter table public.nj_members drop constraint if exists nj_members_status_check;
alter table public.nj_members add constraint nj_members_status_check check (status in ('invited','pending','active','removed','left'));

-- a guarantor or the member's deposit can pay a contribution for someone who stops paying
alter table public.nj_payments drop constraint if exists nj_payments_method_check;
alter table public.nj_payments add constraint nj_payments_method_check check (method in ('momo','om','cash','bank','other','guarantor','deposit'));

alter table public.nj_votes drop constraint if exists nj_votes_action_check;
alter table public.nj_votes add constraint nj_votes_action_check check (action in ('set_post','set_setting','replace_member','swap_turns','approve_member',
  'share_out','withdraw_savings','savings_shareout','postpone_round','reshuffle','leave_group'));

-- members who left can still read the group (their refund, the history) but cannot act or vote
create or replace function public.nj_is_member(g uuid, active_only boolean default true) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nj_members where group_id = g and user_id = auth.uid()
                 and (status in ('active','left') or (not active_only and status in ('pending','invited'))))
$$;

-- ───────────── turn order helpers (internal) ─────────────
-- put the open rounds' beneficiaries back in the given order and refresh members' positions
create or replace function public.nj_assign_open_turns(g uuid, p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; r record; i int := 0;
begin
  select * into gr from nj_groups where id = g;
  for r in select id from nj_rounds where group_id = g and cycle = gr.cycle and status = 'open' and beneficiary_id is not null order by idx loop
    i := i + 1;
    update nj_rounds set beneficiary_id = p_ids[i] where id = r.id;
  end loop;
  update nj_members m set position = (select min(idx) + 1 from nj_rounds x where x.group_id = g and x.cycle = gr.cycle and x.beneficiary_id = m.id)
   where m.group_id = g and m.status in ('active','left');
end $$;

-- open turns in their current order, active members first, members who left last
create or replace function public.nj_open_turns(g uuid, p_shuffle boolean) returns uuid[]
language sql volatile security definer set search_path = public as $$
  select array_agg(r.beneficiary_id order by (m.status = 'left'), case when p_shuffle and m.status <> 'left' then random() end, r.idx)
    from nj_rounds r join nj_groups gr on gr.id = r.group_id join nj_members m on m.id = r.beneficiary_id
   where r.group_id = g and r.cycle = gr.cycle and r.status = 'open'
$$;

-- ───────────── postpone a round ─────────────
create or replace function public.nj_propose_postpone(p_round uuid, p_new_date date, p_shift_rest boolean, p_reason text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; gr nj_groups; me nj_members; nxt date; delta int; vid uuid;
begin
  select * into r from nj_rounds where id = p_round;
  select * into gr from nj_groups where id = r.group_id;
  me := nj_me(r.group_id);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(gr.status = 'active' and r.cycle = gr.cycle and r.status = 'open', 'round_closed');
  delta := p_new_date - r.due_date;
  perform nj_require(delta between 1 and 90, 'bad_date');
  perform nj_require(char_length(trim(coalesce(p_reason,''))) >= 3, 'reason_needed');
  select due_date into nxt from nj_rounds where group_id = r.group_id and cycle = r.cycle and idx = r.idx + 1;
  perform nj_require(coalesce(p_shift_rest, false) or nxt is null or p_new_date < nxt, 'overlaps_next');
  perform nj_require(not exists (select 1 from nj_votes where group_id = r.group_id and status = 'open' and action = 'postpone_round'), 'vote_open');
  vid := nj_open_vote(r.group_id, 'Postpone round ' || (r.idx + 1) || ' to ' || to_char(p_new_date, 'DD Mon YYYY')
                      || case when p_shift_rest then ' (and move the later rounds too)' else '' end,
                      p_reason, p_days, 'postpone_round', p_key => case when p_shift_rest then 'all' else 'one' end, p_value => delta);
  update nj_votes set action_ref = p_round where id = vid;
  perform nj_log(r.group_id, 'postpone_proposed', jsonb_build_object('round', r.idx + 1, 'date', p_new_date, 'all', coalesce(p_shift_rest, false), 'days', p_days));
  return vid;
end $$;

-- ───────────── reshuffle the remaining turns (new random draw) ─────────────
create or replace function public.nj_propose_reshuffle(g uuid, p_reason text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; vid uuid;
begin
  select * into gr from nj_groups where id = g;
  perform nj_require(nj_is_officer(g), 'not_officer');
  perform nj_require(gr.status = 'active' and gr.kind = 'rotation', 'not_active');
  perform nj_require((select count(distinct r.beneficiary_id) from nj_rounds r join nj_members m on m.id = r.beneficiary_id
                       where r.group_id = g and r.cycle = gr.cycle and r.status = 'open' and m.status = 'active') >= 2, 'nothing_to_shuffle');
  perform nj_require(not exists (select 1 from nj_votes where group_id = g and status = 'open' and action in ('reshuffle','swap_turns','leave_group')), 'vote_open');
  vid := nj_open_vote(g, 'New random draw for the turns not yet received', p_reason, p_days, 'reshuffle');
  perform nj_log(g, 'reshuffle_proposed', jsonb_build_object('days', p_days));
  return vid;
end $$;

create or replace function public.nj_do_reshuffle(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ids uuid[];
begin
  ids := nj_open_turns(g, true);
  perform nj_assign_open_turns(g, ids);
  insert into nj_ledger(group_id, actor, action, detail)
  values (g, null, 'turns_reshuffled', jsonb_build_object('order', (select jsonb_agg(nj_name(x)) from unnest(ids) x), 'by_vote', true));
end $$;

-- ───────────── leave and settle up ─────────────
-- Before receiving the pot: the member stops paying, their turn moves to the end of the cycle,
-- and at that turn they get back what they paid in this cycle; the rest of that pot goes to the group fund.
-- After receiving the pot: they cannot leave; they keep paying, or their guarantor or deposit pays.
create or replace function public.nj_leave_check(m nj_members) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups;
begin
  select * into gr from nj_groups where id = m.group_id;
  perform nj_require(m.status = 'active', 'bad_member');
  perform nj_require(gr.status = 'active', 'not_active');
  perform nj_require(gr.kind = 'rotation', 'rotation_only');
  perform nj_require(m.role <> 'president', 'president_stays');
  perform nj_require(not exists (select 1 from nj_rounds where group_id = m.group_id and cycle = gr.cycle and beneficiary_id = m.id
                                  and status in ('recorded','approved','received')), 'already_received');
  perform nj_require(not exists (select 1 from nj_loans where member_id = m.id and status in ('requested','approved','disbursed')), 'loan_open');
  perform nj_require(not exists (select 1 from nj_loans where guarantor_id = m.id and status in ('requested','approved','disbursed')), 'guarantee_open');
  perform nj_require(nj_savings_balance(m.id) = 0, 'savings_left');
end $$;

create or replace function public.nj_request_leave(p_member uuid, p_reason text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare m nj_members; me nj_members; vid uuid; paid int;
begin
  select * into m from nj_members where id = p_member;
  me := nj_me(m.group_id);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(me.id = m.id or nj_is_officer(m.group_id), 'not_officer');
  perform nj_leave_check(m);
  perform nj_require(not exists (select 1 from nj_votes where group_id = m.group_id and status = 'open' and action in ('leave_group','reshuffle','swap_turns')), 'vote_open');
  select coalesce(sum(p.amount),0) into paid from nj_payments p join nj_rounds r on r.id = p.round_id join nj_groups gr on gr.id = r.group_id
   where p.member_id = m.id and p.status = 'settled' and r.cycle = gr.cycle;
  vid := nj_open_vote(m.group_id, m.display_name || ' leaves the group and gets back ' || paid || ' at the end of the cycle', p_reason, p_days,
                      'leave_group', p_member => m.id, p_value => paid);
  perform nj_log(m.group_id, 'leave_requested', jsonb_build_object('name', m.display_name, 'amount', paid, 'days', p_days));
  return vid;
end $$;

create or replace function public.nj_do_leave(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members; paid int;
begin
  select * into m from nj_members where id = p_member for update;
  perform nj_leave_check(m);
  select coalesce(sum(p.amount),0) into paid from nj_payments p join nj_rounds r on r.id = p.round_id join nj_groups gr on gr.id = r.group_id
   where p.member_id = m.id and p.status = 'settled' and r.cycle = gr.cycle;
  update nj_members set status = 'left', left_at = now(), refund_due = paid where id = m.id;
  update nj_payments set status = 'void', note = left(coalesce(note || ' · ', '') || 'member left', 300)
   where member_id = m.id and status in ('pending','disputed');
  perform nj_assign_open_turns(m.group_id, nj_open_turns(m.group_id, false));
  insert into nj_ledger(group_id, actor, action, detail)
  values (m.group_id, null, 'member_left', jsonb_build_object('name', m.display_name, 'amount', paid, 'by_vote', true));
end $$;

-- ───────────── apply the new vote actions ─────────────
do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_apply_vote(public.nj_votes)'::regprocedure) into src;
  if position('postpone_round' in src) = 0 then
    src := replace(src, $r$  elsif v.action = 'share_out' then$r$, $r$  elsif v.action = 'postpone_round' then
    perform nj_require(exists (select 1 from nj_rounds where id = v.action_ref and status = 'open'), 'round_closed');
    if v.action_key = 'all' then
      update nj_rounds later set due_date = later.due_date + v.action_value::int
        from nj_rounds base where base.id = v.action_ref and later.group_id = base.group_id and later.cycle = base.cycle
         and later.idx >= base.idx and later.status = 'open';
    else
      update nj_rounds set due_date = due_date + v.action_value::int where id = v.action_ref;
    end if;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'round_postponed', jsonb_build_object('round', (select idx + 1 from nj_rounds where id = v.action_ref),
            'date', (select due_date from nj_rounds where id = v.action_ref), 'all', v.action_key = 'all', 'by_vote', true));

  elsif v.action = 'reshuffle' then
    perform nj_do_reshuffle(v.group_id);

  elsif v.action = 'leave_group' then
    perform nj_do_leave(v.action_member);

  elsif v.action = 'share_out' then$r$);
    execute src;
  end if;
end $$;

-- ───────────── a member who left gets back what they paid in; the rest of that pot goes to the fund ─────────────
do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_record_payout(uuid, text)'::regprocedure) into src;
  if position('refund_due' in src) = 0 then
    src := replace(src, 'declare r nj_rounds; gr nj_groups; n int;', 'declare rem int; r nj_rounds; gr nj_groups; n int;');
    src := replace(src, $r$  amt := amt - r.bid_amount;$r$, $r$  if exists (select 1 from nj_members where id = r.beneficiary_id and status = 'left') then
    select greatest(0, m.refund_due - coalesce((select sum(xr.payout_amount) from nj_rounds xr where xr.beneficiary_id = m.id and xr.cycle = r.cycle
             and xr.status in ('recorded','approved','received') and xr.recorded_at > m.left_at), 0)) into rem
      from nj_members m where m.id = r.beneficiary_id;
    r.bid_amount := greatest(0, amt - rem);
    update nj_rounds set bid_amount = r.bid_amount where id = p_round;
  end if;
  amt := amt - r.bid_amount;$r$);
    execute src;
  end if;
end $$;

-- ───────────── permissions ─────────────
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text) to anon;
revoke execute on function public.nj_assign_open_turns(uuid, uuid[]), public.nj_open_turns(uuid, boolean), public.nj_do_reshuffle(uuid),
  public.nj_leave_check(public.nj_members), public.nj_do_leave(uuid) from authenticated;
grant execute on function public.nj_propose_postpone(uuid, date, boolean, text, integer), public.nj_propose_reshuffle(uuid, text, integer),
  public.nj_request_leave(uuid, text, integer), public.nj_is_member(uuid, boolean) to authenticated;
