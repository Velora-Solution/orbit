create table public.recurring_charges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  description text not null,
  vendor text,
  category text not null default 'Autre',
  amount numeric(14,2) not null default 0,
  frequency text not null default 'monthly' check (frequency in ('weekly','monthly','quarterly','yearly')),
  start_date date not null default current_date,
  end_date date,
  active boolean not null default true,
  last_generated date,
  created_at timestamptz not null default now()
);
create index on public.recurring_charges (user_id);
alter table public.recurring_charges enable row level security;
create policy "own rows select" on public.recurring_charges for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows insert" on public.recurring_charges for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows update" on public.recurring_charges for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows delete" on public.recurring_charges for delete to authenticated using (user_id = (select auth.uid()));

alter table public.expenses add column recurring_id uuid references public.recurring_charges(id) on delete set null;
create unique index expenses_recurring_unique on public.expenses (recurring_id, spent_on) where recurring_id is not null;
create index on public.expenses (recurring_id);
