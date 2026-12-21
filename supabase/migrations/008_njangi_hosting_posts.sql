-- Hosting token (fixed amount per member per round, handed to the beneficiary with the pot)
-- and posts of responsibility: vice-president, secretary, auditor, custom titles,
-- given by the president (appoint mode) or by a group vote (elect mode).

-- ───────────── columns ─────────────
alter table public.nj_groups add column if not exists host_token integer not null default 0 check (host_token >= 0);
alter table public.nj_groups add column if not exists post_mode text not null default 'appoint';
alter table public.nj_groups drop constraint if exists nj_groups_post_mode_check;
alter table public.nj_groups add constraint nj_groups_post_mode_check check (post_mode in ('appoint','elect'));
alter table public.nj_payments add column if not exists token integer not null default 0 check (token >= 0);
alter table public.nj_rounds add column if not exists token_total integer not null default 0;
alter table public.nj_members drop constraint if exists nj_members_role_check;
alter table public.nj_members add constraint nj_members_role_check check (role in ('president','vice_president','treasurer','secretary','auditor','member'));
alter table public.nj_members add column if not exists post_title text check (char_length(post_title) <= 40);
alter table public.nj_votes add column if not exists action text check (action in ('set_post'));
alter table public.nj_votes add column if not exists action_member uuid references public.nj_members;
alter table public.nj_votes add column if not exists action_role text;
alter table public.nj_votes add column if not exists action_title text;

-- ───────────── what each post can do ─────────────
-- money:   record payments for others, record handovers, invite, settings  → president, vice-president, treasurer
-- witness: be the second person (confirm payments, approve handovers)    → money posts + auditor
-- lead:    draw, start a new cycle, appoint posts                          → president, vice-president
-- meet:    plan meetings, take attendance, minutes                         → money posts + secretary
create or replace function public.nj_role_can(p_role text, p_cap text) returns boolean
language sql immutable set search_path = public as $$
  select case p_cap
    when 'money' then p_role in ('president','vice_president','treasurer')
    when 'witness' then p_role in ('president','vice_president','treasurer','auditor')
    when 'lead' then p_role in ('president','vice_president')
    when 'meet' then p_role in ('president','vice_president','treasurer','secretary')
    else false end
$$;

create or replace function public.nj_is_officer(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nj_members where group_id = g and user_id = auth.uid() and status = 'active' and nj_role_can(role, 'money'))
$$;
create or replace function public.nj_can(g uuid, p_cap text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nj_members where group_id = g and user_id = auth.uid() and status = 'active' and nj_role_can(role, p_cap))
$$;
create or replace function public.nj_officer_count(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from nj_members where group_id = g and status = 'active' and nj_role_can(role, 'witness')
$$;
create or replace function public.nj_can_witness(g uuid, p_member uuid, p_starter uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me nj_members; subj nj_members;
begin
  me := nj_me(g);
  if me.id is null or me.status <> 'active' then return false; end if;
  select * into subj from nj_members where id = p_member;
  if auth.uid() = p_starter then return false; end if;
  if me.id = subj.id then return false; end if;
  if nj_role_can(me.role, 'witness') then return true; end if;
  return nj_officer_count(g) < 2 and nj_role_can(subj.role, 'witness');
end $$;

-- ───────────── groups: token and post mode ─────────────
create or replace function public.nj_create_group(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; prof nj_profiles;
begin
  select * into prof from nj_profiles where id = auth.uid();
  perform nj_require(prof.id is not null, 'no_profile');
  insert into nj_groups(name, kind, amount, freq, start_date, late_fine, absence_fine, deposit,
                        require_guarantor, loans_enabled, loan_rate, rules, currency, social_amount, host_token, post_mode, created_by)
  values (trim(p->>'name'), coalesce(p->>'kind','rotation'), (p->>'amount')::int, p->>'freq',
          (p->>'start_date')::date, coalesce((p->>'late_fine')::int,0), coalesce((p->>'absence_fine')::int,0),
          coalesce((p->>'deposit')::int,0), coalesce((p->>'require_guarantor')::boolean,false),
          coalesce((p->>'loans_enabled')::boolean,false), coalesce((p->>'loan_rate')::numeric,0),
          coalesce(p->>'rules',''), coalesce(p->>'currency','XAF'), coalesce((p->>'social_amount')::int,0),
          coalesce((p->>'host_token')::int,0), coalesce(p->>'post_mode','appoint'), auth.uid())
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
      host_token = coalesce((p->>'host_token')::int, host_token),
      post_mode = coalesce(p->>'post_mode', post_mode),
      require_guarantor = coalesce((p->>'require_guarantor')::boolean, require_guarantor)
    where id = g;
  else
    perform nj_require(not (p ? 'amount' and (p->>'amount')::int <> gr.amount)
                   and not (p ? 'freq' and p->>'freq' <> gr.freq)
                   and not (p ? 'start_date' and (p->>'start_date')::date <> gr.start_date)
                   and not (p ? 'currency' and p->>'currency' <> gr.currency)
                   and not (p ? 'host_token' and (p->>'host_token')::int <> gr.host_token)
                   and not (p ? 'post_mode' and p->>'post_mode' <> gr.post_mode)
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

-- ───────────── contributions carry the hosting token ─────────────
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
declare r nj_rounds; gr nj_groups; n int; settled int; amt int; tok int;
begin
  select * into r from nj_rounds where id = p_round for update;
  select * into gr from nj_groups where id = r.group_id;
  perform nj_require(nj_is_officer(r.group_id), 'not_officer');
  perform nj_require(r.status = 'open' and r.cycle = gr.cycle, 'round_closed');
  perform nj_require(r.beneficiary_id is not null, 'no_beneficiary');
  perform nj_require(not exists (select 1 from nj_rounds where group_id = r.group_id and cycle = r.cycle and idx < r.idx and status <> 'received'), 'earlier_round_open');
  select count(*) into n from nj_members where group_id = r.group_id and status = 'active';
  select count(*), coalesce(sum(amount),0), coalesce(sum(token),0) into settled, amt, tok from nj_payments where round_id = p_round and status = 'settled';
  perform nj_require(settled >= n or char_length(trim(coalesce(p_reason,''))) >= 3, 'unpaid_reason_needed');
  amt := amt - r.bid_amount;
  update nj_rounds set status = 'recorded', payout_amount = amt, token_total = tok, override_reason = nullif(trim(p_reason),''),
         recorded_by = auth.uid(), recorded_at = now() where id = p_round;
  perform nj_log(r.group_id, 'payout_recorded', jsonb_build_object('round', r.idx + 1, 'to', nj_name(r.beneficiary_id),
                 'amount', amt, 'tokens', tok, 'paid', settled, 'of', n, 'reason', nullif(trim(p_reason),'')));
end $$;

create or replace function public.nj_approve_payout(p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; me nj_members; others int;
begin
  select * into r from nj_rounds where id = p_round for update;
  me := nj_me(r.group_id);
  perform nj_require(r.status = 'recorded', 'not_recorded');
  perform nj_require(me.id is not null and me.status = 'active' and auth.uid() <> r.recorded_by, 'second_person');
  select count(*) into others from nj_members o where o.group_id = r.group_id and o.status = 'active'
     and o.user_id <> r.recorded_by and o.id <> r.beneficiary_id;
  perform nj_require(me.id <> r.beneficiary_id or others = 0, 'second_person');
  perform nj_require(nj_role_can(me.role, 'witness') or not exists (
      select 1 from nj_members o where o.group_id = r.group_id and o.status = 'active'
        and nj_role_can(o.role, 'witness') and o.user_id <> r.recorded_by and o.id <> r.beneficiary_id), 'second_person');
  update nj_rounds set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_round;
  perform nj_log(r.group_id, 'payout_approved', jsonb_build_object('round', r.idx + 1, 'to', nj_name(r.beneficiary_id), 'amount', r.payout_amount));
end $$;

-- ───────────── lead posts: president or vice-president ─────────────
create or replace function public.nj_draw(g uuid, p_agreed_order uuid[] default null) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; n int; total int; ids uuid[]; i int;
begin
  me := nj_me(g);
  perform nj_require(me.status = 'active' and nj_role_can(me.role, 'lead'), 'not_president');
  select * into gr from nj_groups where id = g for update;
  perform nj_require(gr.status = 'forming', 'already_drawn');
  select count(*), coalesce(sum(hands),0) into n, total from nj_members where group_id = g and status = 'active';
  perform nj_require(n >= 2, 'need_two');
  perform nj_require(not exists (select 1 from nj_members where group_id = g and status in ('pending','invited')), 'pending_members');
  perform nj_require(not exists (select 1 from nj_members where group_id = g and status = 'active' and rules_version < gr.rules_version), 'rules_not_accepted');
  perform nj_require(not gr.require_guarantor or not exists (select 1 from nj_members where group_id = g and status = 'active' and not guarantor_ok), 'guarantors_missing');
  perform nj_require(gr.deposit = 0 or not exists (select 1 from nj_members where group_id = g and status = 'active' and not deposit_paid), 'deposits_missing');
  if p_agreed_order is not null then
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

create or replace function public.nj_new_cycle(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; last_due date;
begin
  me := nj_me(g);
  perform nj_require(me.status = 'active' and nj_role_can(me.role, 'lead'), 'not_president');
  select * into gr from nj_groups where id = g for update;
  perform nj_require(gr.status = 'done', 'cycle_not_done');
  select max(due_date) into last_due from nj_rounds where group_id = g and cycle = gr.cycle;
  update nj_groups set cycle = cycle + 1, status = 'forming', drawn_at = null, drawn_by = null, draw_method = null,
    start_date = case freq when 'weekly' then last_due + 7 when 'biweekly' then last_due + 14
                 else (last_due + interval '1 month')::date end
  where id = g;
  update nj_members set position = null where group_id = g;
  perform nj_log(g, 'cycle_started', jsonb_build_object('cycle', gr.cycle + 1));
end $$;

-- ───────────── posts: one internal function used by appointment and by votes ─────────────
create or replace function public.nj_apply_post(p_member uuid, p_role text, p_title text) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members; old_pres uuid;
begin
  select * into m from nj_members where id = p_member;
  perform nj_require(m.status = 'active' and p_role in ('president','vice_president','treasurer','secretary','auditor','member'), 'bad_role');
  if p_role = 'president' and m.role <> 'president' then
    select id into old_pres from nj_members where group_id = m.group_id and status = 'active' and role = 'president';
    update nj_members set role = 'member' where id = old_pres;          -- presidency moves; old president becomes a member
  end if;
  perform nj_require(not (m.role = 'president' and p_role <> 'president'), 'president_stays');
  update nj_members set role = p_role, post_title = nullif(trim(coalesce(p_title, '')), '') where id = p_member;
end $$;

drop function if exists public.nj_set_role(uuid, text);
create or replace function public.nj_set_role(p_member uuid, p_role text, p_title text default null) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members; me nj_members; gr nj_groups;
begin
  select * into m from nj_members where id = p_member;
  select * into gr from nj_groups where id = m.group_id;
  me := nj_me(m.group_id);
  perform nj_require(gr.post_mode = 'appoint', 'elected_posts');
  perform nj_require(me.status = 'active' and nj_role_can(me.role, 'lead'), 'not_president');
  -- a vice-president appoints every post except the top two
  perform nj_require(me.role = 'president' or (p_role not in ('president','vice_president') and m.role not in ('president','vice_president')), 'not_president');
  if p_role = 'president' then
    perform nj_require(me.role = 'president' and m.id <> me.id, 'bad_role');
    update nj_members set role = 'vice_president', post_title = null where id = me.id;   -- outgoing president steps to vice-president
  end if;
  perform nj_require(not (m.id = me.id and p_role <> 'president' and me.role = 'president'), 'president_stays');
  update nj_members set role = p_role, post_title = nullif(trim(coalesce(p_title, '')), '') where id = p_member;
  perform nj_log(m.group_id, 'role_changed', jsonb_build_object('member', p_member, 'name', m.display_name, 'role', p_role, 'title', nullif(trim(coalesce(p_title,'')),'')));
end $$;

-- elect mode: any member proposes; a passed vote applies the post
create or replace function public.nj_propose_post(p_member uuid, p_role text, p_title text, p_days integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare m nj_members; me nj_members; gr nj_groups; vid uuid; q text;
begin
  select * into m from nj_members where id = p_member;
  select * into gr from nj_groups where id = m.group_id;
  me := nj_me(m.group_id);
  perform nj_require(gr.post_mode = 'elect', 'appointed_posts');
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(m.status = 'active' and p_role in ('president','vice_president','treasurer','secretary','auditor','member'), 'bad_role');
  perform nj_require(not (m.role = 'president' and p_role <> 'president'), 'president_stays');
  perform nj_require(p_days between 1 and 14, 'bad_date');
  q := 'Post: ' || m.display_name || ' → ' || p_role || coalesce(' (' || nullif(trim(coalesce(p_title,'')),'') || ')', '');
  insert into nj_votes(group_id, question, closes_at, created_by, action, action_member, action_role, action_title)
  values (m.group_id, q, now() + make_interval(days => p_days), auth.uid(), 'set_post', p_member, p_role, nullif(trim(coalesce(p_title,'')),''))
  returning id into vid;
  perform nj_log(m.group_id, 'post_proposed', jsonb_build_object('name', m.display_name, 'role', p_role, 'title', nullif(trim(coalesce(p_title,'')),''), 'days', p_days));
  return vid;
end $$;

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
    if res = 'passed' and v.action = 'set_post' then
      begin
        perform nj_apply_post(v.action_member, v.action_role, v.action_title);
        insert into nj_ledger(group_id, actor, action, detail)
        values (v.group_id, null, 'role_changed', jsonb_build_object('member', v.action_member, 'name', nj_name(v.action_member), 'role', v.action_role, 'title', v.action_title, 'by_vote', true));
      exception when others then
        insert into nj_ledger(group_id, actor, action, detail)
        values (v.group_id, null, 'post_not_applied', jsonb_build_object('name', nj_name(v.action_member), 'reason', sqlerrm));
      end;
    end if;
  end if;
end $$;

-- ───────────── meetings: secretary can run them ─────────────
create or replace function public.nj_plan_meeting(g uuid, p_date date, p_host uuid, p_location text, p_agenda text) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  perform nj_require(nj_can(g, 'meet'), 'not_officer');
  perform nj_require(p_host is null or exists (select 1 from nj_members where id = p_host and group_id = g and status = 'active'), 'bad_member');
  insert into nj_meetings(group_id, held_on, status, host_id, location, agenda, created_by)
  values (g, p_date, 'planned', p_host, nullif(trim(p_location),''), nullif(trim(p_agenda),''), auth.uid()) returning id into mid;
  perform nj_log(g, 'meeting_planned', jsonb_build_object('date', p_date, 'host', nj_name(p_host), 'location', nullif(trim(p_location),'')));
  return mid;
end $$;

create or replace function public.nj_hold_meeting(p_meeting uuid, p_notes text, p_present uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare mt nj_meetings; fine int;
begin
  select * into mt from nj_meetings where id = p_meeting for update;
  perform nj_require(nj_can(mt.group_id, 'meet'), 'not_officer');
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

create or replace function public.nj_record_meeting(g uuid, p_date date, p_notes text, p_present uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid; fine int;
begin
  perform nj_require(nj_can(g, 'meet'), 'not_officer');
  select absence_fine into fine from nj_groups where id = g;
  insert into nj_meetings(group_id, held_on, notes, created_by) values (g, p_date, nullif(trim(p_notes),''), auth.uid()) returning id into mid;
  insert into nj_attendance(meeting_id, member_id, present, fine)
  select mid, m.id, m.id = any(coalesce(p_present,'{}')), case when m.id = any(coalesce(p_present,'{}')) then 0 else fine end
  from nj_members m where m.group_id = g and m.status = 'active';
  perform nj_log(g, 'meeting_recorded', jsonb_build_object('date', p_date,
    'absent', (select jsonb_agg(m.display_name) from nj_members m where m.group_id = g and m.status = 'active' and not (m.id = any(coalesce(p_present,'{}'))))));
  return mid;
end $$;

-- ───────────── reminders: everyone who can confirm gets the "waiting for you" nudge ─────────────
create or replace function public.nj_reminder_batch() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare res jsonb;
begin
  perform nj_require(coalesce(auth.role(),'') = 'service_role', 'service_only');
  with due as (
    select m.user_id, r.id as ref_id, g.name as group_name, g.id as group_id, r.idx, r.due_date,
           g.amount * m.hands + case when r.beneficiary_id = m.id then 0 else g.host_token end as amount, g.currency,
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
    select u.user_id, u.group_id, g.name as group_name, count(*) as n from (
      select m.user_id, p.group_id from nj_payments p join nj_members m on m.id = p.member_id
       where p.status = 'pending' and p.member_ack_at is null and m.user_id is not null
      union all
      select o.user_id, p.group_id from nj_payments p join nj_members o on o.group_id = p.group_id
       where p.status = 'pending' and p.officer_ack_at is null and o.status = 'active' and nj_role_can(o.role, 'witness')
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

-- ───────────── access ─────────────
revoke execute on function public.nj_role_can(text, text), public.nj_can(uuid, text), public.nj_apply_post(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.nj_set_role(uuid, text, text), public.nj_propose_post(uuid, text, text, integer) from public, anon;
grant execute on function public.nj_set_role(uuid, text, text), public.nj_propose_post(uuid, text, text, integer) to authenticated;
revoke execute on function public.nj_is_officer(uuid), public.nj_officer_count(uuid), public.nj_can_witness(uuid, uuid, uuid), public.nj_vote_settle(uuid), public.nj_reminder_batch() from public, anon, authenticated;
grant execute on function public.nj_reminder_batch() to service_role;

-- People still waiting for approval open the group too: nothing to refresh for them, no error.
create or replace function public.nj_vote_refresh(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if not nj_is_member(g) then return; end if;
  for v in select id from nj_votes where group_id = g and status = 'open' and closes_at <= now() loop
    perform nj_vote_settle(v.id);
  end loop;
end $$;
