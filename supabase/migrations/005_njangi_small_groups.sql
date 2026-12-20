-- Small groups: when nobody exists besides the recorder and the beneficiary (e.g. a 2-person
-- njangi), the beneficiary may approve the handover; they still confirm receipt separately.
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
  perform nj_require(me.role in ('president','treasurer') or not exists (
      select 1 from nj_members o where o.group_id = r.group_id and o.status = 'active'
        and o.role in ('president','treasurer') and o.user_id <> r.recorded_by and o.id <> r.beneficiary_id), 'second_person');
  update nj_rounds set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_round;
  perform nj_log(r.group_id, 'payout_approved', jsonb_build_object('round', r.idx + 1, 'to', nj_name(r.beneficiary_id), 'amount', r.payout_amount));
end $$;
