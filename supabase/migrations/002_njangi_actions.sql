-- Njangi actions. Every write goes through one of these functions.
-- Errors are short keys (e.g. 'not_officer') that the app translates.

-- ───────────── profile ─────────────
create or replace function public.nj_save_profile(p_name text, p_phone text, p_share boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(auth.uid() is not null, 'not_signed_in');
  insert into nj_profiles(id, full_name, phone, share_reliability)
  values (auth.uid(), trim(p_name), nullif(trim(p_phone),''), coalesce(p_share,false))
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone,
    share_reliability = excluded.share_reliability;
  update nj_members set display_name = trim(p_name) where user_id = auth.uid();
end $$;

-- ───────────── groups ─────────────
create or replace function public.nj_create_group(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; prof nj_profiles;
begin
  select * into prof from nj_profiles where id = auth.uid();
  perform nj_require(prof.id is not null, 'no_profile');
  insert into nj_groups(name, kind, amount, freq, start_date, late_fine, absence_fine, deposit,
                        require_guarantor, loans_enabled, loan_rate, rules, created_by)
  values (trim(p->>'name'), coalesce(p->>'kind','rotation'), (p->>'amount')::int, p->>'freq',
          (p->>'start_date')::date, coalesce((p->>'late_fine')::int,0), coalesce((p->>'absence_fine')::int,0),
          coalesce((p->>'deposit')::int,0), coalesce((p->>'require_guarantor')::boolean,false),
          coalesce((p->>'loans_enabled')::boolean,false), coalesce((p->>'loan_rate')::numeric,0),
          coalesce(p->>'rules',''), auth.uid())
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
      require_guarantor = coalesce((p->>'require_guarantor')::boolean, require_guarantor)
    where id = g;
  else
    perform nj_require(not (p ? 'amount' and (p->>'amount')::int <> gr.amount)
                   and not (p ? 'freq' and p->>'freq' <> gr.freq)
                   and not (p ? 'start_date' and (p->>'start_date')::date <> gr.start_date)
                   and not (p ? 'kind' and p->>'kind' <> gr.kind), 'locked_after_draw');
    update nj_groups set name = coalesce(trim(p->>'name'), name) where id = g;
  end if;
  update nj_groups set
    late_fine = coalesce((p->>'late_fine')::int, late_fine),
    absence_fine = coalesce((p->>'absence_fine')::int, absence_fine),
    loans_enabled = coalesce((p->>'loans_enabled')::boolean, loans_enabled),
    loan_rate = coalesce((p->>'loan_rate')::numeric, loan_rate),
    rules = coalesce(p->>'rules', rules),
    rules_version = rules_version + case when rules_changed then 1 else 0 end
  where id = g;
  -- the officer who changed the rules accepts the new version
  if rules_changed then
    update nj_members m set rules_version = gg.rules_version, rules_accepted_at = now()
    from nj_groups gg where gg.id = g and m.group_id = g and m.user_id = auth.uid();
  end if;
  perform nj_log(g, case when rules_changed then 'rules_changed' else 'group_updated' end, p);
end $$;

create or replace function public.nj_rotate_share_token(g uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t text := replace(gen_random_uuid()::text,'-','');
begin
  perform nj_require(nj_is_officer(g), 'not_officer');
  update nj_groups set share_token = t where id = g;
  perform nj_log(g, 'share_link_reset');
  return t;
end $$;

create or replace function public.nj_delete_group(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me nj_members;
begin
  me := nj_me(g);
  perform nj_require(me.role = 'president', 'not_president');
  perform nj_require((select status from nj_groups where id = g) = 'forming'
     and not exists (select 1 from nj_rounds where group_id = g), 'cannot_delete_started');
  perform nj_log(g, 'group_deleted');
  delete from nj_groups where id = g;
end $$;

-- ───────────── membership ─────────────
create or replace function public.nj_invite(g uuid, p_name text, p_phone text) returns uuid
language plpgsql security definer set search_path = public as $$
declare m uuid;
begin
  perform nj_require(nj_is_officer(g), 'not_officer');
  perform nj_require((select status from nj_groups where id = g) = 'forming', 'not_forming');
  perform nj_require(length(nj_digits(p_phone)) >= 8, 'bad_phone');
  perform nj_require(not exists (select 1 from nj_members where group_id = g and status <> 'removed'
                                 and nj_digits(phone) = nj_digits(p_phone)), 'phone_exists');
  insert into nj_members(group_id, display_name, phone, status) values (g, trim(p_name), trim(p_phone), 'invited')
  returning id into m;
  perform nj_log(g, 'member_invited', jsonb_build_object('member', m, 'name', trim(p_name)));
  return m;
end $$;

create or replace function public.nj_join(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; prof nj_profiles; inv nj_members;
begin
  select * into prof from nj_profiles where id = auth.uid();
  perform nj_require(prof.id is not null, 'no_profile');
  select * into gr from nj_groups where invite_code = upper(trim(p_code));
  perform nj_require(gr.id is not null, 'bad_code');
  if exists (select 1 from nj_members where group_id = gr.id and user_id = auth.uid()) then
    return gr.id;
  end if;
  perform nj_require(gr.status = 'forming', 'not_forming');
  -- an officer pre-added this phone number: claim that seat, already approved
  select * into inv from nj_members where group_id = gr.id and status = 'invited' and user_id is null
     and prof.phone is not null and nj_digits(phone) = nj_digits(prof.phone) limit 1;
  if inv.id is not null then
    update nj_members set user_id = auth.uid(), status = 'active', display_name = prof.full_name where id = inv.id;
    perform nj_log(gr.id, 'invite_claimed', jsonb_build_object('member', inv.id, 'name', prof.full_name));
  else
    insert into nj_members(group_id, user_id, display_name, phone, status)
    values (gr.id, auth.uid(), prof.full_name, prof.phone, 'pending');
    perform nj_log(gr.id, 'join_requested', jsonb_build_object('name', prof.full_name));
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
  update nj_members set status = p_status, position = null where id = p_member;
  perform nj_log(m.group_id, case p_status when 'active' then 'member_approved' else 'member_removed' end,
                 jsonb_build_object('member', p_member, 'name', m.display_name));
end $$;

create or replace function public.nj_set_role(p_member uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members; me nj_members;
begin
  select * into m from nj_members where id = p_member;
  me := nj_me(m.group_id);
  perform nj_require(me.role = 'president', 'not_president');
  perform nj_require(m.status = 'active' and p_role in ('president','treasurer','member'), 'bad_role');
  if p_role = 'president' then
    update nj_members set role = 'treasurer' where id = me.id;   -- hand over the presidency
  end if;
  perform nj_require(not (m.id = me.id and p_role <> 'president'), 'president_stays');
  update nj_members set role = p_role where id = p_member;
  perform nj_log(m.group_id, 'role_changed', jsonb_build_object('member', p_member, 'name', m.display_name, 'role', p_role));
end $$;

create or replace function public.nj_accept_rules(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  perform nj_require(nj_is_member(g, false), 'not_member');
  select rules_version into v from nj_groups where id = g;
  update nj_members set rules_version = v, rules_accepted_at = now() where group_id = g and user_id = auth.uid();
  perform nj_log(g, 'rules_accepted', jsonb_build_object('version', v));
end $$;

create or replace function public.nj_set_guarantor(g uuid, p_guarantor uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me nj_members;
begin
  me := nj_me(g);
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(p_guarantor <> me.id and exists (select 1 from nj_members where id = p_guarantor and group_id = g and status = 'active'), 'bad_guarantor');
  update nj_members set guarantor_id = p_guarantor, guarantor_ok = false where id = me.id;
  perform nj_log(g, 'guarantor_requested', jsonb_build_object('member', me.id, 'guarantor', p_guarantor, 'guarantor_name', nj_name(p_guarantor)));
end $$;

create or replace function public.nj_guarantor_respond(p_member uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members; me nj_members;
begin
  select * into m from nj_members where id = p_member;
  me := nj_me(m.group_id);
  perform nj_require(me.id is not null and m.guarantor_id = me.id, 'not_guarantor');
  if p_ok then update nj_members set guarantor_ok = true where id = p_member;
  else update nj_members set guarantor_id = null, guarantor_ok = false where id = p_member; end if;
  perform nj_log(m.group_id, case when p_ok then 'guarantor_accepted' else 'guarantor_declined' end,
                 jsonb_build_object('member', p_member, 'name', m.display_name));
end $$;

create or replace function public.nj_mark_deposit(p_member uuid, p_paid boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m nj_members;
begin
  select * into m from nj_members where id = p_member;
  perform nj_require(nj_can_witness(m.group_id, p_member, null), 'not_officer');
  update nj_members set deposit_paid = p_paid where id = p_member;
  perform nj_log(m.group_id, case when p_paid then 'deposit_received' else 'deposit_unmarked' end,
                 jsonb_build_object('member', p_member, 'name', m.display_name));
end $$;

-- ───────────── draw: one shot, done by the server, logged ─────────────
create or replace function public.nj_draw(g uuid, p_agreed_order uuid[] default null) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; n int; ids uuid[]; i int;
begin
  me := nj_me(g);
  perform nj_require(me.role = 'president', 'not_president');
  select * into gr from nj_groups where id = g for update;
  perform nj_require(gr.status = 'forming', 'already_drawn');
  select count(*) into n from nj_members where group_id = g and status = 'active';
  perform nj_require(n >= 2, 'need_two');
  perform nj_require(not exists (select 1 from nj_members where group_id = g and status in ('pending','invited')), 'pending_members');
  perform nj_require(not exists (select 1 from nj_members where group_id = g and status = 'active' and rules_version < gr.rules_version), 'rules_not_accepted');
  perform nj_require(not gr.require_guarantor or not exists (select 1 from nj_members where group_id = g and status = 'active' and not guarantor_ok), 'guarantors_missing');
  perform nj_require(gr.deposit = 0 or not exists (select 1 from nj_members where group_id = g and status = 'active' and not deposit_paid), 'deposits_missing');

  if p_agreed_order is not null then
    perform nj_require(array_length(p_agreed_order,1) = n and
      (select count(*) from nj_members where group_id = g and status = 'active' and id = any(p_agreed_order)) = n, 'bad_order');
    ids := p_agreed_order;
  else
    select array_agg(id order by gen_random_uuid()) into ids from nj_members where group_id = g and status = 'active';
  end if;

  for i in 1..n loop
    update nj_members set position = i where id = ids[i];
    insert into nj_rounds(group_id, cycle, idx, due_date, beneficiary_id)
    values (g, gr.cycle, i - 1, nj_round_date(gr, i - 1), case when gr.kind = 'rotation' then ids[i] end);
  end loop;
  update nj_groups set status = 'active', drawn_at = now(), drawn_by = auth.uid(),
         draw_method = case when p_agreed_order is null then 'random' else 'agreed' end where id = g;
  perform nj_log(g, case when p_agreed_order is null then 'draw_random' else 'draw_agreed' end,
    jsonb_build_object('cycle', gr.cycle, 'order', (select jsonb_agg(nj_name(x)) from unnest(ids) x)));
end $$;

-- ───────────── contributions: both sides must confirm ─────────────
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
  values (p_round, gr.id, p_member, gr.amount,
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

create or replace function public.nj_confirm_payment(p_payment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p nj_payments; m nj_members; me nj_members; side text;
begin
  select * into p from nj_payments where id = p_payment for update;
  perform nj_require(p.status in ('pending','disputed'), 'not_pending');
  select * into m from nj_members where id = p.member_id;
  me := nj_me(p.group_id);
  if p.member_ack_at is null and me.id = m.id then
    update nj_payments set member_ack_at = now(), member_ack_by = auth.uid() where id = p.id; side := 'member';
  elsif p.officer_ack_at is null and nj_can_witness(p.group_id, m.id, p.created_by) then
    update nj_payments set officer_ack_at = now(), officer_ack_by = auth.uid() where id = p.id; side := 'officer';
  else
    perform nj_require(false, 'cannot_confirm');
  end if;
  update nj_payments set status = 'settled', dispute_reason = null
   where id = p.id and member_ack_at is not null and officer_ack_at is not null;
  perform nj_log(p.group_id, 'payment_confirmed', jsonb_build_object('payment', p.id, 'name', m.display_name, 'side', side));
end $$;

create or replace function public.nj_dispute_payment(p_payment uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare p nj_payments; m nj_members; me nj_members;
begin
  select * into p from nj_payments where id = p_payment;
  select * into m from nj_members where id = p.member_id;
  me := nj_me(p.group_id);
  perform nj_require(me.id = m.id or nj_is_officer(p.group_id), 'not_officer');
  perform nj_require(p.status = 'pending', 'not_pending');
  perform nj_require(char_length(trim(coalesce(p_reason,''))) >= 3, 'reason_needed');
  update nj_payments set status = 'disputed', dispute_reason = trim(p_reason) where id = p.id;
  perform nj_log(p.group_id, 'payment_disputed', jsonb_build_object('payment', p.id, 'name', m.display_name, 'reason', trim(p_reason)));
end $$;

create or replace function public.nj_void_payment(p_payment uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare p nj_payments; r nj_rounds;
begin
  select * into p from nj_payments where id = p_payment;
  select * into r from nj_rounds where id = p.round_id;
  perform nj_require(nj_is_officer(p.group_id) or (p.created_by = auth.uid() and p.status = 'pending'), 'not_officer');
  perform nj_require(p.status <> 'void' and r.status = 'open', 'round_closed');
  perform nj_require(char_length(trim(coalesce(p_reason,''))) >= 3, 'reason_needed');
  update nj_payments set status = 'void', dispute_reason = trim(p_reason) where id = p.id;
  perform nj_log(p.group_id, 'payment_voided', jsonb_build_object('payment', p.id, 'name', nj_name(p.member_id), 'reason', trim(p_reason)));
end $$;

-- Called only by the payment-provider webhook (service role): marks a payment as proven by the provider.
create or replace function public.nj_provider_confirm(p_payment uuid, p_reference text, p_amount integer) returns void
language plpgsql security definer set search_path = public as $$
declare p nj_payments;
begin
  perform nj_require(coalesce(auth.role(),'') = 'service_role', 'service_only');
  select * into p from nj_payments where id = p_payment for update;
  perform nj_require(p.id is not null and p.status in ('pending','disputed'), 'not_pending');
  perform nj_require(p_amount >= p.amount + p.fine, 'amount_mismatch');
  update nj_payments set provider_confirmed = true, reference = coalesce(p_reference, reference),
    member_ack_at = coalesce(member_ack_at, now()), officer_ack_at = coalesce(officer_ack_at, now()),
    status = 'settled', dispute_reason = null where id = p.id;
  insert into nj_ledger(group_id, actor, action, detail)
  values (p.group_id, null, 'payment_provider_confirmed', jsonb_build_object('payment', p.id, 'name', nj_name(p.member_id), 'reference', p_reference));
end $$;

-- ───────────── payout: record → second person approves → beneficiary confirms ─────────────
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
  select count(*) into settled from nj_payments where round_id = p_round and status = 'settled';
  perform nj_require(settled >= n or char_length(trim(coalesce(p_reason,''))) >= 3, 'unpaid_reason_needed');
  amt := settled * gr.amount - r.bid_amount;
  update nj_rounds set status = 'recorded', payout_amount = amt, override_reason = nullif(trim(p_reason),''),
         recorded_by = auth.uid(), recorded_at = now() where id = p_round;
  perform nj_log(r.group_id, 'payout_recorded', jsonb_build_object('round', r.idx + 1, 'to', nj_name(r.beneficiary_id),
                 'amount', amt, 'paid', settled, 'of', n, 'reason', nullif(trim(p_reason),'')));
end $$;

create or replace function public.nj_approve_payout(p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; me nj_members;
begin
  select * into r from nj_rounds where id = p_round for update;
  me := nj_me(r.group_id);
  perform nj_require(r.status = 'recorded', 'not_recorded');
  perform nj_require(me.id is not null and me.status = 'active' and auth.uid() <> r.recorded_by and me.id <> r.beneficiary_id, 'second_person');
  -- an officer must approve, unless no officer is left who is neither the recorder nor the beneficiary
  perform nj_require(me.role in ('president','treasurer') or not exists (
      select 1 from nj_members o where o.group_id = r.group_id and o.status = 'active'
        and o.role in ('president','treasurer') and o.user_id <> r.recorded_by and o.id <> r.beneficiary_id), 'second_person');
  update nj_rounds set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_round;
  perform nj_log(r.group_id, 'payout_approved', jsonb_build_object('round', r.idx + 1, 'to', nj_name(r.beneficiary_id), 'amount', r.payout_amount));
end $$;

create or replace function public.nj_confirm_received(p_round uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; me nj_members;
begin
  select * into r from nj_rounds where id = p_round for update;
  me := nj_me(r.group_id);
  perform nj_require(me.id = r.beneficiary_id, 'not_beneficiary');
  perform nj_require(r.status = 'approved', 'not_approved');
  update nj_rounds set status = 'received', received_at = now() where id = p_round;
  perform nj_log(r.group_id, 'payout_received', jsonb_build_object('round', r.idx + 1, 'name', me.display_name, 'amount', r.payout_amount));
  if not exists (select 1 from nj_rounds where group_id = r.group_id and cycle = r.cycle and status <> 'received') then
    update nj_groups set status = 'done' where id = r.group_id;
    perform nj_log(r.group_id, 'cycle_completed', jsonb_build_object('cycle', r.cycle));
  end if;
end $$;

create or replace function public.nj_new_cycle(g uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; last_due date;
begin
  me := nj_me(g);
  perform nj_require(me.role = 'president', 'not_president');
  select * into gr from nj_groups where id = g for update;
  perform nj_require(gr.status = 'done', 'cycle_not_done');
  select max(due_date) into last_due from nj_rounds where group_id = g and cycle = gr.cycle;
  update nj_groups set cycle = cycle + 1, status = 'forming', drawn_at = null, drawn_by = null, draw_method = null,
    start_date = case freq when 'weekly' then last_due + 7 when 'biweekly' then last_due + 14
                 else (last_due + interval '1 month')::date end
  where id = g;
  update nj_members set position = null, guarantor_ok = guarantor_ok where group_id = g;
  perform nj_log(g, 'cycle_started', jsonb_build_object('cycle', gr.cycle + 1));
end $$;

-- ───────────── bidding njangi ─────────────
create or replace function public.nj_bid(p_round uuid, p_amount integer) returns void
language plpgsql security definer set search_path = public as $$
declare r nj_rounds; gr nj_groups; me nj_members; n int;
begin
  select * into r from nj_rounds where id = p_round;
  select * into gr from nj_groups where id = r.group_id;
  me := nj_me(r.group_id);
  perform nj_require(gr.kind = 'bidding', 'not_bidding');
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(r.status = 'open' and r.beneficiary_id is null, 'bidding_closed');
  perform nj_require(not exists (select 1 from nj_rounds where group_id = r.group_id and cycle = r.cycle and beneficiary_id = me.id), 'already_won');
  select count(*) into n from nj_members where group_id = r.group_id and status = 'active';
  perform nj_require(p_amount >= 0 and p_amount <= (n * gr.amount) / 2, 'bad_bid');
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
     and not exists (select 1 from nj_rounds x where x.group_id = r.group_id and x.cycle = r.cycle and x.beneficiary_id = b.member_id)
   order by b.amount desc, b.created_at asc limit 1;
  if w.member_id is null then   -- no bids: next in drawn order who has not eaten yet
    select m.id as member_id, 0 as amount into w from nj_members m
     where m.group_id = r.group_id and m.status = 'active'
       and not exists (select 1 from nj_rounds x where x.group_id = r.group_id and x.cycle = r.cycle and x.beneficiary_id = m.id)
     order by m.position limit 1;
  end if;
  update nj_rounds set beneficiary_id = w.member_id, bid_amount = w.amount where id = p_round;
  perform nj_log(r.group_id, 'bidding_closed', jsonb_build_object('round', r.idx + 1, 'winner', nj_name(w.member_id), 'bid', w.amount));
end $$;

-- ───────────── meetings & attendance ─────────────
create or replace function public.nj_record_meeting(g uuid, p_date date, p_notes text, p_present uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid; fine int;
begin
  perform nj_require(nj_is_officer(g), 'not_officer');
  select absence_fine into fine from nj_groups where id = g;
  insert into nj_meetings(group_id, held_on, notes, created_by) values (g, p_date, nullif(trim(p_notes),''), auth.uid()) returning id into mid;
  insert into nj_attendance(meeting_id, member_id, present, fine)
  select mid, m.id, m.id = any(coalesce(p_present,'{}')), case when m.id = any(coalesce(p_present,'{}')) then 0 else fine end
  from nj_members m where m.group_id = g and m.status = 'active';
  perform nj_log(g, 'meeting_recorded', jsonb_build_object('date', p_date,
    'absent', (select jsonb_agg(m.display_name) from nj_members m where m.group_id = g and m.status = 'active' and not (m.id = any(coalesce(p_present,'{}'))))));
  return mid;
end $$;

-- ───────────── loans from the group fund ─────────────
create or replace function public.nj_fund(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (
    coalesce((select sum(fine) from nj_payments where group_id = g and status = 'settled'),0)
  + coalesce((select sum(bid_amount) from nj_rounds where group_id = g and status = 'received'),0)
  + coalesce((select sum(a.fine) from nj_attendance a join nj_meetings mt on mt.id = a.meeting_id where mt.group_id = g),0)
  + coalesce((select sum(lr.amount) from nj_loan_repayments lr join nj_loans l on l.id = lr.loan_id where l.group_id = g and lr.status = 'settled'),0)
  - coalesce((select sum(principal) from nj_loans where group_id = g and status in ('disbursed','repaid')),0)
  )::int
$$;

create or replace function public.nj_loan_request(g uuid, p_principal integer, p_due date, p_purpose text, p_guarantor uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare gr nj_groups; me nj_members; lid uuid;
begin
  select * into gr from nj_groups where id = g;
  me := nj_me(g);
  perform nj_require(gr.loans_enabled, 'loans_off');
  perform nj_require(me.id is not null and me.status = 'active', 'not_member');
  perform nj_require(p_due > current_date, 'bad_date');
  perform nj_require(p_guarantor is null or (p_guarantor <> me.id and exists (select 1 from nj_members where id = p_guarantor and group_id = g and status = 'active')), 'bad_guarantor');
  insert into nj_loans(group_id, member_id, principal, rate, due_date, purpose, guarantor_id)
  values (g, me.id, p_principal, gr.loan_rate, p_due, nullif(trim(p_purpose),''), p_guarantor) returning id into lid;
  perform nj_log(g, 'loan_requested', jsonb_build_object('loan', lid, 'name', me.display_name, 'principal', p_principal, 'due', p_due));
  return lid;
end $$;

create or replace function public.nj_loan_decide(p_loan uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare l nj_loans;
begin
  select * into l from nj_loans where id = p_loan for update;
  perform nj_require(l.status = 'requested', 'not_pending');
  perform nj_require(nj_can_witness(l.group_id, l.member_id, null), 'not_officer');
  perform nj_require(not p_approve or l.principal <= nj_fund(l.group_id), 'fund_too_low');
  update nj_loans set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now() where id = p_loan;
  perform nj_log(l.group_id, case when p_approve then 'loan_approved' else 'loan_rejected' end, jsonb_build_object('loan', p_loan, 'name', nj_name(l.member_id), 'principal', l.principal));
end $$;

create or replace function public.nj_loan_disburse(p_loan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l nj_loans;
begin
  select * into l from nj_loans where id = p_loan for update;
  perform nj_require(l.status = 'approved', 'not_approved');
  perform nj_require(nj_can_witness(l.group_id, l.member_id, null), 'not_officer');
  perform nj_require(l.principal <= nj_fund(l.group_id), 'fund_too_low');
  update nj_loans set status = 'disbursed', disbursed_by = auth.uid(), disbursed_at = now() where id = p_loan;
  perform nj_log(l.group_id, 'loan_disbursed', jsonb_build_object('loan', p_loan, 'name', nj_name(l.member_id), 'principal', l.principal));
end $$;

create or replace function public.nj_loan_ack(p_loan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l nj_loans; me nj_members;
begin
  select * into l from nj_loans where id = p_loan;
  me := nj_me(l.group_id);
  perform nj_require(me.id = l.member_id and l.status = 'disbursed' and l.borrower_ack_at is null, 'cannot_confirm');
  update nj_loans set borrower_ack_at = now() where id = p_loan;
  perform nj_log(l.group_id, 'loan_received', jsonb_build_object('loan', p_loan, 'name', me.display_name));
end $$;

create or replace function public.nj_loan_repay(p_loan uuid, p_amount integer, p_method text, p_reference text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare l nj_loans; me nj_members; rid uuid; is_self boolean;
begin
  select * into l from nj_loans where id = p_loan;
  me := nj_me(l.group_id);
  perform nj_require(l.status = 'disbursed', 'not_disbursed');
  is_self := me.id = l.member_id;
  perform nj_require(is_self or nj_can_witness(l.group_id, l.member_id, null), 'not_officer');
  insert into nj_loan_repayments(loan_id, amount, method, reference, member_ack_at, officer_ack_by, officer_ack_at, created_by)
  values (p_loan, p_amount, p_method, nullif(trim(p_reference),''),
          case when is_self then now() end, case when not is_self then auth.uid() end, case when not is_self then now() end, auth.uid())
  returning id into rid;
  perform nj_log(l.group_id, 'loan_repayment_recorded', jsonb_build_object('loan', p_loan, 'name', nj_name(l.member_id), 'amount', p_amount));
  return rid;
end $$;

create or replace function public.nj_loan_repay_confirm(p_rep uuid) returns void
language plpgsql security definer set search_path = public as $$
declare rp nj_loan_repayments; l nj_loans; me nj_members; paid int;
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
  select coalesce(sum(amount),0) into paid from nj_loan_repayments where loan_id = l.id and status = 'settled';
  if paid >= round(l.principal * (1 + l.rate / 100)) then
    update nj_loans set status = 'repaid' where id = l.id;
    perform nj_log(l.group_id, 'loan_repaid', jsonb_build_object('loan', l.id, 'name', nj_name(l.member_id)));
  else
    perform nj_log(l.group_id, 'loan_repayment_confirmed', jsonb_build_object('loan', l.id, 'name', nj_name(l.member_id), 'paid', paid));
  end if;
end $$;

-- ───────────── reliability record (opt-in, portable across groups) ─────────────
create or replace function public.nj_reliability(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare allowed boolean; res jsonb;
begin
  allowed := p_user = auth.uid()
    or (select share_reliability from nj_profiles where id = p_user)
       and exists (select 1 from nj_members them join nj_members me on me.group_id = them.group_id
                   where them.user_id = p_user and me.user_id = auth.uid() and me.status = 'active');
  if not coalesce(allowed,false) then return null; end if;
  select jsonb_build_object(
    'groups', (select count(distinct group_id) from nj_members where user_id = p_user and status = 'active'),
    'cycles_completed', (select count(*) from nj_rounds r join nj_members m on m.id = r.beneficiary_id where m.user_id = p_user and r.status = 'received'),
    'payments', (select count(*) from nj_payments p join nj_members m on m.id = p.member_id where m.user_id = p_user and p.status = 'settled'),
    'on_time', (select count(*) from nj_payments p join nj_members m on m.id = p.member_id where m.user_id = p_user and p.status = 'settled' and p.fine = 0),
    'missed', (select count(*) from nj_rounds r join nj_members m on m.group_id = r.group_id
               join nj_groups g on g.id = r.group_id and g.cycle = r.cycle
               where m.user_id = p_user and m.status = 'active' and r.due_date < current_date - 14
                 and not exists (select 1 from nj_payments p where p.round_id = r.id and p.member_id = m.id and p.status = 'settled')),
    'loans_repaid', (select count(*) from nj_loans l join nj_members m on m.id = l.member_id where m.user_id = p_user and l.status = 'repaid'),
    'disputes', (select count(*) from nj_payments p join nj_members m on m.id = p.member_id where m.user_id = p_user and p.status = 'disputed')
  ) into res;
  return res;
end $$;

-- ───────────── read-only public view by share link (no sign-in) ─────────────
create or replace function public.nj_public_view(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare gr nj_groups; cur nj_rounds;
begin
  select * into gr from nj_groups where share_token = p_token;
  if gr.id is null or length(p_token) < 20 then return null; end if;
  select * into cur from nj_rounds where group_id = gr.id and cycle = gr.cycle and status <> 'received' order by idx limit 1;
  return jsonb_build_object(
    'name', gr.name, 'kind', gr.kind, 'amount', gr.amount, 'freq', gr.freq, 'cycle', gr.cycle,
    'status', gr.status, 'draw_method', gr.draw_method, 'drawn_at', gr.drawn_at,
    'members', (select jsonb_agg(jsonb_build_object('id', m.id, 'name', split_part(m.display_name,' ',1) || coalesce(' ' || left(nullif(split_part(m.display_name,' ',2),''),1) || '.',''),
                 'position', m.position, 'role', m.role) order by m.position nulls last, m.created_at)
                from nj_members m where m.group_id = gr.id and m.status = 'active'),
    'rounds', (select jsonb_agg(jsonb_build_object('idx', r.idx, 'due', r.due_date, 'beneficiary', r.beneficiary_id,
                 'status', r.status, 'payout', r.payout_amount, 'bid', r.bid_amount,
                 'paid', (select coalesce(jsonb_agg(p.member_id), '[]') from nj_payments p where p.round_id = r.id and p.status = 'settled'),
                 'claimed', (select coalesce(jsonb_agg(p.member_id), '[]') from nj_payments p where p.round_id = r.id and p.status = 'pending')) order by r.idx)
               from nj_rounds r where r.group_id = gr.id and r.cycle = gr.cycle),
    'current', cur.idx,
    'fund', nj_fund(gr.id),
    'updated', (select max(created_at) from nj_ledger where group_id = gr.id)
  );
end $$;
