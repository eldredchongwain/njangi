-- 015: Insights for the app admin — totals across all groups only, never one group's or one person's details
-- ──────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.nj_admin_insights() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare months jsonb; totals jsonb; countries jsonb; ontime_all numeric;
begin
  perform nj_require(nj_is_app_admin(), 'not_admin');

  with m as (
    select generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month')::date as month
  ), pay as (
    select date_trunc('month', p.created_at)::date as month, p.group_id, p.member_id, p.amount, g.currency,
           (p.created_at::date <= r.due_date + coalesce(g.late_grace_days, 0)) as on_time
      from nj_payments p join nj_rounds r on r.id = p.round_id join nj_groups g on g.id = p.group_id
     where p.status = 'settled' and p.created_at >= date_trunc('month', now()) - interval '11 months'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'month', to_char(m.month, 'YYYY-MM'),
      'signups', (select count(*) from nj_profiles x where date_trunc('month', x.created_at)::date = m.month),
      'groups_new', (select count(*) from nj_groups x where date_trunc('month', x.created_at)::date = m.month),
      'active_groups', (select count(distinct group_id) from pay where pay.month = m.month),
      'active_members', (select count(distinct member_id) from pay where pay.month = m.month),
      'payments', (select count(*) from pay where pay.month = m.month),
      'on_time_pct', (select round(100.0 * count(*) filter (where on_time) / nullif(count(*), 0)) from pay where pay.month = m.month),
      'money', (select coalesce(jsonb_object_agg(currency, total), '{}') from (select currency, sum(amount) total from pay where pay.month = m.month group by currency) s)
    ) order by m.month), '[]') into months from m;

  select round(100.0 * count(*) filter (where p.created_at::date <= r.due_date + coalesce(g.late_grace_days, 0)) / nullif(count(*), 0))
    into ontime_all
    from nj_payments p join nj_rounds r on r.id = p.round_id join nj_groups g on g.id = p.group_id where p.status = 'settled';

  -- Where members are, from the country code of phone numbers we have (a 9-digit number starting 6 or 2 counts as Cameroon,
  -- a 10-digit one as Canada/USA); people known only by email are counted apart.
  with people as (
    select coalesce(nullif(regexp_replace(coalesce(pr.phone, u.phone, ''), '\D', '', 'g'), ''), '') as digits
      from nj_profiles pr left join auth.users u on u.id = pr.id
  ), c as (
    select case when digits = '' then 'Email only (unknown)'
                when digits like '237%' or (length(digits) = 9 and digits ~ '^[26]') then 'Cameroon'
                when digits like '236%' then 'Central African Republic' when digits like '235%' then 'Chad' when digits like '241%' then 'Gabon'
                when digits like '242%' then 'Congo' when digits like '243%' then 'DR Congo' when digits like '240%' then 'Equatorial Guinea'
                when digits like '234%' then 'Nigeria' when digits like '1%' or length(digits) = 10 then 'Canada / USA'
                when digits like '44%' then 'United Kingdom' when digits like '33%' then 'France' when digits like '49%' then 'Germany'
                when digits like '32%' then 'Belgium' when digits like '41%' then 'Switzerland' when digits like '27%' then 'South Africa'
                else 'Other' end as country
      from people
  )
  select coalesce(jsonb_object_agg(country, n), '{}') into countries from (select country, count(*) n from c group by country) s;

  totals := jsonb_build_object(
    'users', (select count(*) from nj_profiles),
    'groups', (select count(*) from nj_groups),
    'groups_running', (select count(*) from nj_groups where status = 'active'),
    'groups_forming', (select count(*) from nj_groups where status = 'forming'),
    'cycles_completed', (select count(*) from nj_groups where status = 'done') + (select coalesce(sum(cycle - 1), 0) from nj_groups where cycle > 1),
    'groups_renewed', (select count(*) from nj_groups where cycle > 1),
    'members', (select count(*) from nj_members where status in ('active','left')),
    'payments', (select count(*) from nj_payments where status = 'settled'),
    'on_time_pct', ontime_all,
    'money', (select coalesce(jsonb_object_agg(currency, total), '{}') from (select g.currency, sum(p.amount) total from nj_payments p join nj_groups g on g.id = p.group_id where p.status = 'settled' group by g.currency) s),
    'pots_received', (select count(*) from nj_rounds where status = 'received'),
    'loans', (select count(*) from nj_loans where status in ('disbursed','repaid')),
    'loans_money', (select coalesce(jsonb_object_agg(currency, total), '{}') from (select g.currency, sum(l.principal) total from nj_loans l join nj_groups g on g.id = l.group_id where l.status in ('disbursed','repaid') group by g.currency) s),
    'savings_money', (select coalesce(jsonb_object_agg(currency, total), '{}') from (select g.currency, sum(s.amount) total from nj_savings s join nj_groups g on g.id = s.group_id where s.status = 'settled' and s.kind = 'deposit' group by g.currency) s),
    'groups_with_loans', (select count(*) from nj_groups where loans_enabled),
    'groups_with_savings', (select count(*) from nj_groups where savings_enabled),
    'as_of', now());

  return jsonb_build_object('totals', totals, 'months', months, 'countries', countries);
end $$;

revoke execute on function public.nj_admin_insights() from public, anon;
grant execute on function public.nj_admin_insights() to authenticated;
