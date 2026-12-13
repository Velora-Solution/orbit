-- Minuteur par projet : entrées de temps facturables (table nouvelle, rien d'existant n'est modifié).
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  description text not null default '',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  invoice_id uuid references public.invoices(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);
create index on public.time_entries (user_id);
create index on public.time_entries (project_id);
create index on public.time_entries (invoice_id);
-- Un seul minuteur en cours par utilisateur.
create unique index time_entries_one_running on public.time_entries (user_id) where ended_at is null;

alter table public.time_entries enable row level security;
create policy "own rows select" on public.time_entries for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows insert" on public.time_entries for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows update" on public.time_entries for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows delete" on public.time_entries for delete to authenticated using (user_id = (select auth.uid()));
