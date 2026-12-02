create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, company text, email text, phone text, address text, notes text,
  created_at timestamptz not null default now()
);
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null, description text,
  status text not null default 'active' check (status in ('planned','active','paused','done','cancelled')),
  start_date date, deadline date, budget numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  due_date date, weight int not null default 1 check (weight > 0), completed_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  title text not null, reference text,
  total_amount numeric(14,2) not null default 0, deposit_amount numeric(14,2) not null default 0,
  deposit_paid boolean not null default false,
  signed_date date, start_date date, delivery_date date,
  status text not null default 'draft' check (status in ('draft','sent','signed','completed','cancelled')),
  terms text, created_at timestamptz not null default now()
);
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  number text not null, issue_date date not null default current_date, valid_until date,
  status text not null default 'draft' check (status in ('draft','sent','accepted','rejected')),
  tax_rate numeric(5,2) not null default 0, items jsonb not null default '[]'::jsonb, notes text,
  created_at timestamptz not null default now()
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  number text not null,
  kind text not null default 'full' check (kind in ('deposit','balance','full','other')),
  amount numeric(14,2) not null default 0, due_date date,
  status text not null default 'unpaid' check (status in ('unpaid','pending','paid')),
  paid_at date, created_at timestamptz not null default now()
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  category text not null default 'Other', description text, vendor text,
  amount numeric(14,2) not null default 0, spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')), content text not null,
  created_at timestamptz not null default now()
);

create index on public.clients (user_id);
create index on public.projects (user_id);
create index on public.projects (client_id);
create index on public.tasks (user_id);
create index on public.tasks (project_id);
create index on public.contracts (user_id);
create index on public.contracts (client_id);
create index on public.contracts (project_id);
create index on public.quotes (user_id);
create index on public.quotes (client_id);
create index on public.quotes (project_id);
create index on public.invoices (user_id);
create index on public.invoices (client_id);
create index on public.invoices (project_id);
create index on public.invoices (contract_id);
create index on public.expenses (user_id);
create index on public.expenses (project_id);
create index on public.chat_messages (user_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['clients','projects','tasks','contracts','quotes','invoices','expenses','chat_messages']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own rows delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;
