-- Row-level security: members read their own groups; nobody writes tables directly.
do $$
declare t text;
begin
  foreach t in array array['nj_profiles','nj_groups','nj_members','nj_rounds','nj_payments','nj_ledger',
                           'nj_meetings','nj_attendance','nj_bids','nj_loans','nj_loan_repayments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

drop policy if exists nj_profiles_self on public.nj_profiles;
create policy nj_profiles_self on public.nj_profiles for select to authenticated using (id = (select auth.uid()));

drop policy if exists nj_groups_read on public.nj_groups;
create policy nj_groups_read on public.nj_groups for select to authenticated using (public.nj_is_member(id, false));

drop policy if exists nj_members_read on public.nj_members;
create policy nj_members_read on public.nj_members for select to authenticated using (public.nj_is_member(group_id, false));

drop policy if exists nj_rounds_read on public.nj_rounds;
create policy nj_rounds_read on public.nj_rounds for select to authenticated using (public.nj_is_member(group_id));

drop policy if exists nj_payments_read on public.nj_payments;
create policy nj_payments_read on public.nj_payments for select to authenticated using (public.nj_is_member(group_id));

drop policy if exists nj_ledger_read on public.nj_ledger;
create policy nj_ledger_read on public.nj_ledger for select to authenticated using (public.nj_is_member(group_id));

drop policy if exists nj_meetings_read on public.nj_meetings;
create policy nj_meetings_read on public.nj_meetings for select to authenticated using (public.nj_is_member(group_id));

drop policy if exists nj_attendance_read on public.nj_attendance;
create policy nj_attendance_read on public.nj_attendance for select to authenticated
  using (exists (select 1 from public.nj_meetings m where m.id = meeting_id and public.nj_is_member(m.group_id)));

drop policy if exists nj_bids_read on public.nj_bids;
create policy nj_bids_read on public.nj_bids for select to authenticated
  using (exists (select 1 from public.nj_rounds r where r.id = round_id and public.nj_is_member(r.group_id)));

drop policy if exists nj_loans_read on public.nj_loans;
create policy nj_loans_read on public.nj_loans for select to authenticated using (public.nj_is_member(group_id));

drop policy if exists nj_repay_read on public.nj_loan_repayments;
create policy nj_repay_read on public.nj_loan_repayments for select to authenticated
  using (exists (select 1 from public.nj_loans l where l.id = loan_id and public.nj_is_member(l.group_id)));

-- Functions: signed-in users only, except the public share view (anyone with the link)
-- and the provider webhook confirmation (server only).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'nj\_%' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
grant execute on function public.nj_public_view(text) to anon;
revoke execute on function public.nj_provider_confirm(uuid, text, integer) from authenticated;
grant execute on function public.nj_provider_confirm(uuid, text, integer) to service_role;

-- Proof-of-payment screenshots: private bucket, folder = group id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nj-proofs', 'nj-proofs', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create or replace function public.nj_member_of_folder(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare g uuid;
begin
  begin g := split_part(p_name, '/', 1)::uuid; exception when others then return false; end;
  return nj_is_member(g);
end $$;
revoke execute on function public.nj_member_of_folder(text) from public, anon;
grant execute on function public.nj_member_of_folder(text) to authenticated;

drop policy if exists nj_proofs_read on storage.objects;
create policy nj_proofs_read on storage.objects for select to authenticated
  using (bucket_id = 'nj-proofs' and public.nj_member_of_folder(name));
drop policy if exists nj_proofs_write on storage.objects;
create policy nj_proofs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'nj-proofs' and public.nj_member_of_folder(name));

-- Live updates for the app
do $$
declare t text;
begin
  foreach t in array array['nj_payments','nj_rounds','nj_members','nj_ledger','nj_groups','nj_bids','nj_loans','nj_loan_repayments'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;
