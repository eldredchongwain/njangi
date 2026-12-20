-- Found by the Supabase security advisor: internal helpers must not be callable through the API.
-- They are still used inside the action functions (which run as the owner) and, for
-- nj_is_member / nj_member_of_folder, inside row-level-security policies.
revoke execute on function public.nj_log(uuid, text, jsonb) from authenticated;
revoke execute on function public.nj_me(uuid) from authenticated;
revoke execute on function public.nj_name(uuid) from authenticated;
revoke execute on function public.nj_is_officer(uuid) from authenticated;
revoke execute on function public.nj_officer_count(uuid) from authenticated;
revoke execute on function public.nj_can_witness(uuid, uuid, uuid) from authenticated;
revoke execute on function public.nj_require(boolean, text) from authenticated;
revoke execute on function public.nj_digits(text) from authenticated;
revoke execute on function public.nj_round_date(public.nj_groups, integer) from authenticated;
revoke execute on function public.nj_fund(uuid) from authenticated;
revoke execute on function public.nj_ledger_immutable() from public, anon, authenticated;

-- Members-only wrapper for the fund balance shown in the app
create or replace function public.nj_group_fund(g uuid) returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  if not nj_is_member(g) then return null; end if;
  return nj_fund(g);
end $$;
revoke execute on function public.nj_group_fund(uuid) from public, anon;
grant execute on function public.nj_group_fund(uuid) to authenticated;

-- Fixed search_path on the remaining helpers
alter function public.nj_digits(text) set search_path = public;
alter function public.nj_ledger_immutable() set search_path = public;
alter function public.nj_require(boolean, text) set search_path = public;
alter function public.nj_round_date(public.nj_groups, integer) set search_path = public;
