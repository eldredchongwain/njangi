-- 016: votes by hands or by person, two-thirds majorities, votes that close at a meeting,
--      a money PIN checked by the server, bids shared with waiting members, loan dates that follow postponements
-- ───────────────────────────────────────────────────────────────────────────────────────────────────────────

-- ── group settings (changed by vote once the njangi has started, like the other money rules) ──
alter table public.nj_groups add column if not exists vote_by_hands smallint not null default 0 check (vote_by_hands in (0, 1));
alter table public.nj_groups add column if not exists bids_to_members smallint not null default 0 check (bids_to_members in (0, 1));

create or replace function public.nj_vote_keys() returns text[]
language sql immutable as $$
  select array['loan_rate','loan_late_fine','loan_cap','late_fine','late_grace_days','absence_fine','vote_by_hands','bids_to_members']
$$;

do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_propose_setting(uuid, text, numeric, integer)'::regprocedure) into src;
  if position('vote_by_hands' in src) = 0 then
    src := replace(src, $r$and (p_key <> 'late_grace_days' or p_value <= 60)$r$,
                        $r$and (p_key <> 'late_grace_days' or p_value <= 60) and (p_key not in ('vote_by_hands','bids_to_members') or p_value in (0, 1))$r$);
    execute src;
  end if;
  select pg_get_functiondef('public.nj_update_group(uuid, jsonb)'::regprocedure) into src;
  if position('vote_by_hands =' in src) = 0 then
    src := replace(src, $r$    savings_enabled = coalesce((p->>'savings_enabled')::boolean, savings_enabled),$r$,
                        $r$    savings_enabled = coalesce((p->>'savings_enabled')::boolean, savings_enabled),
    vote_by_hands = coalesce((p->>'vote_by_hands')::smallint, vote_by_hands),
    bids_to_members = coalesce((p->>'bids_to_members')::smallint, bids_to_members),$r$);
    execute src;
  end if;
  select pg_get_functiondef('public.nj_create_group(jsonb)'::regprocedure) into src;
  if position('vote_by_hands' in src) = 0 then
    src := replace(src, $r$  update nj_groups set savings_enabled = coalesce((p->>'savings_enabled')::boolean, false) where id = g;$r$,
                        $r$  update nj_groups set savings_enabled = coalesce((p->>'savings_enabled')::boolean, false),
    vote_by_hands = coalesce((p->>'vote_by_hands')::smallint, 0), bids_to_members = coalesce((p->>'bids_to_members')::smallint, 0) where id = g;$r$);
    execute src;
  end if;
end $$;

-- ── votes: majority needed, and an optional meeting the vote closes at ──
alter table public.nj_votes add column if not exists majority text not null default 'half';
alter table public.nj_votes drop constraint if exists nj_votes_majority_check;
alter table public.nj_votes add constraint nj_votes_majority_check check (majority in ('half','two_thirds'));
alter table public.nj_votes add column if not exists meeting_id uuid references public.nj_meetings on delete set null;

-- Big decisions always need two thirds.
create or replace function public.nj_vote_majority() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.action in ('leave_group','replace_member','set_setting','reshuffle','share_out','savings_shareout') then
    new.majority := 'two_thirds';
  end if;
  return new;
end $$;
drop trigger if exists nj_votes_majority on public.nj_votes;
create trigger nj_votes_majority before insert on public.nj_votes for each row execute function public.nj_vote_majority();

-- A question for the group, which the proposer can mark as needing two thirds.
create or replace function public.nj_vote_create(g uuid, p_question text, p_details text, p_days integer, p_two_thirds boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare vid uuid;
begin
  vid := nj_vote_create(g, p_question, p_details, p_days);
  if coalesce(p_two_thirds, false) then update nj_votes set majority = 'two_thirds' where id = vid; end if;
  return vid;
end $$;

-- Close a vote at the end of a planned meeting's day, so members vote before and discuss at the meeting.
create or replace function public.nj_vote_link_meeting(p_vote uuid, p_meeting uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v nj_votes; mt nj_meetings;
begin
  select * into v from nj_votes where id = p_vote for update;
  select * into mt from nj_meetings where id = p_meeting;
  perform nj_require(v.id is not null and v.status = 'open', 'vote_closed');
  perform nj_require(v.created_by = auth.uid() or nj_is_officer(v.group_id), 'not_officer');
  perform nj_require(mt.group_id = v.group_id and mt.status = 'planned' and mt.held_on between current_date and current_date + 60, 'bad_meeting');
  update nj_votes set meeting_id = mt.id, closes_at = ((mt.held_on + 1)::timestamp at time zone 'Africa/Douala') where id = p_vote;
  perform nj_log(v.group_id, 'vote_linked_meeting', jsonb_build_object('question', v.question, 'date', mt.held_on));
end $$;

-- Settle a vote: weights are 1 per member, or the member's hands when the group votes by hands.
create or replace function public.nj_vote_settle(p_vote uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v nj_votes; gr nj_groups; n int; yes int; no int; res text; two boolean; other_yes boolean; other_no boolean;
begin
  select * into v from nj_votes where id = p_vote for update;
  if v.status <> 'open' then return; end if;
  select * into gr from nj_groups where id = v.group_id;
  select coalesce(sum(case when gr.vote_by_hands = 1 then greatest(hands, 1) else 1 end), 0) into n
    from nj_members where group_id = v.group_id and status = 'active';
  select coalesce(sum(case when gr.vote_by_hands = 1 then greatest(m.hands, 1) else 1 end) filter (where b.choice), 0),
         coalesce(sum(case when gr.vote_by_hands = 1 then greatest(m.hands, 1) else 1 end) filter (where not b.choice), 0)
    into yes, no
    from nj_ballots b join nj_members m on m.id = b.member_id and m.status = 'active' where b.vote_id = p_vote;
  two := v.majority = 'two_thirds';
  -- a turn swap also needs the other member's own yes, so it waits for it until the vote closes
  other_yes := exists (select 1 from nj_ballots where vote_id = p_vote and member_id = v.action_member2 and choice);
  other_no := exists (select 1 from nj_ballots where vote_id = p_vote and member_id = v.action_member2 and not choice);
  if v.action = 'swap_turns' and not other_yes and not other_no and now() < v.closes_at then
    if (two and no * 3 > n) or (not two and no * 2 >= n) then res := 'failed'; end if;
  elsif two and yes * 3 >= n * 2 then res := 'passed';
  elsif two and no * 3 > n then res := 'failed';
  elsif not two and yes * 2 > n then res := 'passed';
  elsif not two and no * 2 >= n then res := 'failed';
  elsif now() >= v.closes_at then
    res := case when (yes + no) * 2 >= n and ((two and yes * 3 >= (yes + no) * 2) or (not two and yes > no)) then 'passed' else 'failed' end;
  end if;
  if v.action = 'swap_turns' and res = 'passed' and not other_yes then res := 'failed'; end if;
  if res is not null then
    update nj_votes set status = res, closed_at = now() where id = p_vote;
    insert into nj_ledger(group_id, actor, action, detail)
    values (v.group_id, null, 'vote_' || res, jsonb_build_object('question', v.question, 'yes', yes, 'no', no, 'members', n,
            'two_thirds', two, 'by_hands', gr.vote_by_hands = 1));
    if res = 'failed' and v.action = 'withdraw_savings' then
      update nj_savings set status = 'rejected' where id = v.action_ref and status = 'requested';
    end if;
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

-- ── loan deadlines follow when all later rounds are postponed ──
create table if not exists public.nj_date_shifts (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.nj_groups on delete cascade,
  cycle integer not null,
  from_date date not null,
  days integer not null check (days between 1 and 90),
  created_at timestamptz not null default now()
);
alter table public.nj_date_shifts enable row level security;
revoke all on public.nj_date_shifts from anon, authenticated;

create or replace function public.nj_round_base(g nj_groups, i integer) returns date
language sql immutable set search_path = public as $$
  select case g.freq
    when 'weekly' then g.start_date + i * 7
    when 'biweekly' then g.start_date + i * 14
    else (g.start_date + make_interval(months => i))::date end
$$;

create or replace function public.nj_round_date(g nj_groups, i integer) returns date
language sql stable security definer set search_path = public as $$
  select nj_round_base(g, i) + coalesce((select sum(days) from nj_date_shifts s
    where s.group_id = g.id and s.cycle = g.cycle and s.from_date <= nj_round_base(g, i)), 0)::int
$$;

do $$
declare src text;
begin
  select pg_get_functiondef('public.nj_apply_vote(public.nj_votes)'::regprocedure) into src;
  if position('nj_date_shifts' in src) = 0 then
    src := replace(src, $r$         and later.idx >= base.idx and later.status = 'open';$r$, $r$         and later.idx >= base.idx and later.status = 'open';
      insert into nj_date_shifts(group_id, cycle, from_date, days)
      select base.group_id, base.cycle, nj_round_base(g, base.idx), v.action_value::int
        from nj_rounds base join nj_groups g on g.id = base.group_id where base.id = v.action_ref;$r$);
    execute src;
  end if;
end $$;

-- ── bids shared straight away among the members still waiting for the pot ──
create or replace function public.nj_share_bid() returns trigger
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; waiting int; each_hand int; m record;
begin
  if new.status <> 'received' or old.status = 'received' or coalesce(new.bid_amount, 0) <= 0 then return new; end if;
  select * into gr from nj_groups where id = new.group_id;
  if gr.bids_to_members <> 1 or gr.kind <> 'bidding' then return new; end if;
  if exists (select 1 from nj_members where id = new.beneficiary_id and status = 'left') then return new; end if;
  select coalesce(sum(greatest(x.hands, 1) - (select count(*) from nj_rounds r where r.group_id = x.group_id and r.cycle = new.cycle
            and r.beneficiary_id = x.id and r.status = 'received')), 0) into waiting
    from nj_members x where x.group_id = new.group_id and x.status = 'active' and x.id <> new.beneficiary_id;
  if waiting <= 0 then return new; end if;
  each_hand := floor(new.bid_amount::numeric / waiting);
  if each_hand <= 0 then return new; end if;
  for m in select x.id, greatest(x.hands, 1) - (select count(*) from nj_rounds r where r.group_id = x.group_id and r.cycle = new.cycle
             and r.beneficiary_id = x.id and r.status = 'received') as left_hands
             from nj_members x where x.group_id = new.group_id and x.status = 'active' and x.id <> new.beneficiary_id loop
    if m.left_hands > 0 then
      insert into nj_fund_payouts(group_id, member_id, amount, kind) values (new.group_id, m.id, each_hand * m.left_hands, 'share');
    end if;
  end loop;
  insert into nj_ledger(group_id, actor, action, detail)
  values (new.group_id, null, 'bid_shared', jsonb_build_object('round', new.idx + 1, 'amount', new.bid_amount, 'per_hand', each_hand));
  return new;
end $$;
drop trigger if exists nj_rounds_share_bid on public.nj_rounds;
create trigger nj_rounds_share_bid after update of status on public.nj_rounds for each row execute function public.nj_share_bid();

-- ── money PIN, checked by the server ──
-- One PIN per person (stored only as a bcrypt hash). Entering it opens a 5-minute window for money actions.
-- 5 wrong tries lock it for 15 minutes. A forgotten PIN can be replaced within 15 minutes of signing in with a fresh code.
create table if not exists public.nj_pins (
  user_id uuid primary key references auth.users on delete cascade,
  pin_hash text not null,
  fails integer not null default 0,
  locked_until timestamptz,
  ok_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.nj_pins enable row level security;
revoke all on public.nj_pins from anon, authenticated;

create or replace function public.nj_pin_fresh() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nj_pins where user_id = auth.uid() and ok_until > now())
$$;

create or replace function public.nj_pin_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('has_pin', exists (select 1 from nj_pins where user_id = auth.uid()),
    'fresh', nj_pin_fresh(),
    'can_reset', coalesce((select last_sign_in_at > now() - interval '15 minutes' from auth.users where id = auth.uid()), false),
    'locked_until', (select locked_until from nj_pins where user_id = auth.uid() and locked_until > now()))
$$;

create or replace function public.nj_pin_set(p_old text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare p nj_pins; recent boolean;
begin
  perform nj_require(auth.uid() is not null, 'not_signed_in');
  perform nj_require(coalesce(p_new, '') ~ '^[0-9]{4,6}$', 'bad_pin');
  select * into p from nj_pins where user_id = auth.uid() for update;
  select coalesce(last_sign_in_at > now() - interval '15 minutes', false) into recent from auth.users where id = auth.uid();
  if p.user_id is not null and not recent then
    perform nj_require(p.locked_until is null or p.locked_until < now(), 'pin_locked');
    perform nj_require(crypt(coalesce(p_old, ''), p.pin_hash) = p.pin_hash, 'wrong_pin');
  end if;
  insert into nj_pins(user_id, pin_hash, ok_until) values (auth.uid(), crypt(p_new, gen_salt('bf', 8)), now() + interval '5 minutes')
  on conflict (user_id) do update set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, ok_until = excluded.ok_until, updated_at = now();
end $$;

create or replace function public.nj_pin_verify(p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare p nj_pins;
begin
  select * into p from nj_pins where user_id = auth.uid() for update;
  if p.user_id is null then return jsonb_build_object('ok', false, 'reason', 'no_pin'); end if;
  if p.locked_until > now() then return jsonb_build_object('ok', false, 'reason', 'pin_locked', 'until', p.locked_until); end if;
  if crypt(coalesce(p_pin, ''), p.pin_hash) = p.pin_hash then
    update nj_pins set fails = 0, locked_until = null, ok_until = now() + interval '5 minutes' where user_id = p.user_id;
    return jsonb_build_object('ok', true);
  end if;
  update nj_pins set fails = fails + 1, locked_until = case when fails + 1 >= 5 then now() + interval '15 minutes' end,
         ok_until = null where user_id = p.user_id;
  return jsonb_build_object('ok', false, 'reason', case when p.fails + 1 >= 5 then 'pin_locked' else 'wrong_pin' end, 'tries_left', greatest(0, 4 - p.fails));
end $$;

-- Every action that moves or confirms money now needs a fresh PIN, for officers and members alike.
do $$
declare f text; src text;
begin
  foreach f in array array[
    'nj_pay(uuid,uuid,text,text,text,text)', 'nj_confirm_payment(uuid)', 'nj_void_payment(uuid,text)',
    'nj_record_payout(uuid,text)', 'nj_approve_payout(uuid)', 'nj_confirm_received(uuid)', 'nj_mark_deposit(uuid,boolean)',
    'nj_loan_request(uuid,integer,date,text,uuid)', 'nj_loan_decide(uuid,boolean)', 'nj_loan_disburse(uuid)', 'nj_loan_ack(uuid)',
    'nj_loan_repay(uuid,integer,text,text)', 'nj_loan_repay_confirm(uuid)', 'nj_loan_guarantor_respond(uuid,boolean)',
    'nj_absence_fine_paid(uuid,uuid)', 'nj_social_contribute(uuid,uuid,integer,text,text)', 'nj_social_confirm(uuid)',
    'nj_social_request(uuid,uuid,integer,text)', 'nj_social_decide(uuid,boolean)', 'nj_social_received(uuid)',
    'nj_fund_payout_received(uuid)', 'nj_save(uuid,uuid,integer,text,text)', 'nj_savings_confirm(uuid)',
    'nj_request_withdrawal(uuid,integer,text,integer)'] loop
    select pg_get_functiondef(('public.' || f)::regprocedure) into src;
    if position('pin_needed' in src) = 0 then
      src := regexp_replace(src, E'\\nbegin\\n', E'\nbegin\n  perform nj_require(nj_pin_fresh(), ''pin_needed'');\n');
      execute src;
    end if;
  end loop;
end $$;

-- ── permissions ──
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text), public.nj_public_settings() to anon;
revoke execute on function public.nj_round_base(nj_groups, integer), public.nj_round_date(nj_groups, integer),
  public.nj_vote_majority(), public.nj_share_bid() from authenticated;
grant execute on function public.nj_vote_create(uuid, text, text, integer, boolean), public.nj_vote_link_meeting(uuid, uuid),
  public.nj_pin_fresh(), public.nj_pin_status(), public.nj_pin_set(text, text), public.nj_pin_verify(text) to authenticated;
alter function public.nj_vote_keys() set search_path = public;
