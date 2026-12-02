-- Épargne et objectifs financiers.
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  target_amount numeric(14,2) not null default 0 check (target_amount >= 0),
  target_date date,
  note text,
  created_at timestamptz not null default now()
);
create table public.savings_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  amount numeric(14,2) not null check (amount <> 0),
  entry_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
create index on public.savings_goals (user_id);
create index on public.savings_entries (user_id, entry_on);
create index on public.savings_entries (goal_id);
alter table public.savings_goals enable row level security;
alter table public.savings_entries enable row level security;
create policy "own rows select" on public.savings_goals for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows insert" on public.savings_goals for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows update" on public.savings_goals for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows delete" on public.savings_goals for delete to authenticated using (user_id = (select auth.uid()));
create policy "own rows select" on public.savings_entries for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows insert" on public.savings_entries for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows update" on public.savings_entries for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows delete" on public.savings_entries for delete to authenticated using (user_id = (select auth.uid()));
