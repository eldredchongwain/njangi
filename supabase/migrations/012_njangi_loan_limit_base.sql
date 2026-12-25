-- 012: the loan limit counts the borrower's own savings when the group has savings,
-- and what they have contributed when it does not (so groups without savings can still lend)
create or replace function public.nj_loan_limit_base(p_member uuid) returns integer
language sql stable security definer set search_path = public as $$
  select case when g.savings_enabled then nj_savings_balance(m.id) else nj_member_contributed(m.id) end
    from nj_members m join nj_groups g on g.id = m.group_id where m.id = p_member
$$;
revoke execute on function public.nj_loan_limit_base(uuid) from public, anon, authenticated;
