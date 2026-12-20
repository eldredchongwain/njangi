-- Njangi: multi-user, accountable njangi (ROSCA) backend.
-- All tables are prefixed nj_ so they can live beside other apps in one Supabase project.
-- Clients may READ via row-level security, but every WRITE goes through the
-- security-definer functions below, which enforce the group's rules
-- (two-person confirmation, one-shot draw, append-only ledger).

-- ───────────────────────── tables ─────────────────────────
create table if not exists public.nj_profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 60),
  phone text check (phone is null or phone ~ '^[0-9+ ]{6,20}$'),
  share_reliability boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.nj_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  kind text not null default 'rotation' check (kind in ('rotation','bidding')),
  amount integer not null check (amount between 100 and 100000000),
  freq text not null check (freq in ('weekly','biweekly','monthly')),
  start_date date not null,
  late_fine integer not null default 0 check (late_fine >= 0),
  absence_fine integer not null default 0 check (absence_fine >= 0),
  deposit integer not null default 0 check (deposit >= 0),
  require_guarantor boolean not null default false,
  loans_enabled boolean not null default false,
  loan_rate numeric(5,2) not null default 0 check (loan_rate between 0 and 100),
  rules text not null default '' check (char_length(rules) <= 4000),
  rules_version integer not null default 1,
  status text not null default 'forming' check (status in ('forming','active','done')),
  cycle integer not null default 1,
  draw_method text check (draw_method in ('random','agreed')),
  drawn_at timestamptz,
  drawn_by uuid references auth.users,
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,6)),
  share_token text not null unique default replace(gen_random_uuid()::text,'-',''),
  created_by uuid not null references auth.users,
  created_at timestamptz not null default now()
);

create table if not exists public.nj_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  user_id uuid references auth.users,
  display_name text not null check (char_length(display_name) between 1 and 60),
  phone text,
  role text not null default 'member' check (role in ('president','treasurer','member')),
  status text not null default 'pending' check (status in ('invited','pending','active','removed')),
  position integer,
  guarantor_id uuid references public.nj_members,
  guarantor_ok boolean not null default false,
  deposit_paid boolean not null default false,
  rules_version integer not null default 0,
  rules_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create index if not exists nj_members_user on public.nj_members(user_id);
create index if not exists nj_members_group on public.nj_members(group_id);

create table if not exists public.nj_rounds (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  cycle integer not null,
  idx integer not null,
  due_date date not null,
  beneficiary_id uuid references public.nj_members,
  bid_amount integer not null default 0 check (bid_amount >= 0),
  status text not null default 'open' check (status in ('open','recorded','approved','received')),
  payout_amount integer,
  override_reason text,
  recorded_by uuid references auth.users, recorded_at timestamptz,
  approved_by uuid references auth.users, approved_at timestamptz,
  received_at timestamptz,
  unique (group_id, cycle, idx)
);

create table if not exists public.nj_payments (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.nj_rounds on delete cascade,
  group_id uuid not null references public.nj_groups on delete cascade,
  member_id uuid not null references public.nj_members,
  amount integer not null,
  fine integer not null default 0,
  method text not null check (method in ('momo','om','cash','bank','other')),
  reference text check (char_length(reference) <= 60),
  proof_path text,
  note text check (char_length(note) <= 300),
  member_ack_at timestamptz, member_ack_by uuid references auth.users,
  officer_ack_at timestamptz, officer_ack_by uuid references auth.users,
  provider_confirmed boolean not null default false,
  status text not null default 'pending' check (status in ('pending','settled','disputed','void')),
  dispute_reason text,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);
create unique index if not exists nj_payments_one_live on public.nj_payments(round_id, member_id) where status <> 'void';

create table if not exists public.nj_ledger (
  id bigint generated always as identity primary key,
  group_id uuid not null,
  actor uuid,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists nj_ledger_group on public.nj_ledger(group_id, id desc);

create table if not exists public.nj_meetings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  held_on date not null,
  notes text check (char_length(notes) <= 4000),
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);
create table if not exists public.nj_attendance (
  meeting_id uuid not null references public.nj_meetings on delete cascade,
  member_id uuid not null references public.nj_members,
  present boolean not null,
  fine integer not null default 0,
  primary key (meeting_id, member_id)
);

create table if not exists public.nj_bids (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.nj_rounds on delete cascade,
  member_id uuid not null references public.nj_members,
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (round_id, member_id)
);

create table if not exists public.nj_loans (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.nj_groups on delete cascade,
  member_id uuid not null references public.nj_members,
  principal integer not null check (principal > 0),
  rate numeric(5,2) not null,
  due_date date not null,
  purpose text check (char_length(purpose) <= 200),
  guarantor_id uuid references public.nj_members,
  status text not null default 'requested' check (status in ('requested','approved','rejected','disbursed','repaid')),
  decided_by uuid references auth.users, decided_at timestamptz,
  disbursed_by uuid references auth.users, disbursed_at timestamptz,
  borrower_ack_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.nj_loan_repayments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.nj_loans on delete cascade,
  amount integer not null check (amount > 0),
  method text not null check (method in ('momo','om','cash','bank','other')),
  reference text check (char_length(reference) <= 60),
  member_ack_at timestamptz,
  officer_ack_by uuid references auth.users, officer_ack_at timestamptz,
  status text not null default 'pending' check (status in ('pending','settled','void')),
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

-- ───────────────────────── ledger is append-only ─────────────────────────
create or replace function public.nj_ledger_immutable() returns trigger
language plpgsql as $$ begin raise exception 'The ledger cannot be changed or deleted'; end $$;
drop trigger if exists nj_ledger_no_change on public.nj_ledger;
create trigger nj_ledger_no_change before update or delete on public.nj_ledger
  for each row execute function public.nj_ledger_immutable();

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.nj_digits(p text) returns text
language sql immutable as $$
  select case when length(d) = 9 then '237' || d else d end
  from (select regexp_replace(coalesce(p,''), '\D', '', 'g') as d) x
$$;

create or replace function public.nj_me(g uuid) returns public.nj_members
language sql stable security definer set search_path = public as $$
  select * from nj_members where group_id = g and user_id = auth.uid() and status <> 'removed' limit 1
$$;

create or replace function public.nj_is_member(g uuid, active_only boolean default true) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nj_members where group_id = g and user_id = auth.uid()
                 and (status = 'active' or (not active_only and status in ('pending','invited'))))
$$;

create or replace function public.nj_is_officer(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nj_members where group_id = g and user_id = auth.uid()
                 and status = 'active' and role in ('president','treasurer'))
$$;

create or replace function public.nj_officer_count(g uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from nj_members where group_id = g and status = 'active' and role in ('president','treasurer')
$$;

create or replace function public.nj_log(g uuid, a text, d jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into nj_ledger(group_id, actor, action, detail) values (g, auth.uid(), a, coalesce(d,'{}'))
$$;

create or replace function public.nj_round_date(g public.nj_groups, i integer) returns date
language sql immutable as $$
  select case g.freq
    when 'weekly' then g.start_date + i * 7
    when 'biweekly' then g.start_date + i * 14
    else (g.start_date + make_interval(months => i))::date end
$$;

create or replace function public.nj_name(p_member uuid) returns text
language sql stable security definer set search_path = public as $$
  select display_name from nj_members where id = p_member
$$;

-- Can the caller act as the "second person" (officer side) for something that concerns
-- member p_member and was started by user p_starter?
create or replace function public.nj_can_witness(g uuid, p_member uuid, p_starter uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me nj_members; subj nj_members;
begin
  me := nj_me(g);
  if me.id is null or me.status <> 'active' then return false; end if;
  select * into subj from nj_members where id = p_member;
  if auth.uid() = p_starter then return false; end if;           -- never confirm your own entry
  if me.id = subj.id then return false; end if;                   -- never be your own officer
  if me.role in ('president','treasurer') then return true; end if;
  -- groups with a single officer: any other active member can witness that officer's own items
  return nj_officer_count(g) < 2 and subj.role in ('president','treasurer');
end $$;

create or replace function public.nj_require(cond boolean, msg text) returns void
language plpgsql as $$ begin if not cond then raise exception '%', msg using errcode = 'P0001'; end if; end $$;
