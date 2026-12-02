create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  paid_on date not null default current_date,
  method text not null default 'autre',
  reference text,
  note text,
  created_at timestamptz not null default now()
);
create index on public.payments (user_id);
create index on public.payments (invoice_id);
create index on public.payments (user_id, paid_on);
alter table public.payments enable row level security;
create policy "own rows select" on public.payments for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows insert" on public.payments for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows update" on public.payments for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows delete" on public.payments for delete to authenticated using (user_id = (select auth.uid()));

alter table public.invoices drop constraint if exists invoices_status_check;
alter table public.invoices add constraint invoices_status_check check (status in ('unpaid','pending','partial','paid'));
alter table public.invoices add column if not exists schedule_index int;
alter table public.contracts add column if not exists schedule jsonb not null default '[]'::jsonb;

-- Reprise de l'existant : les factures déjà payées deviennent un paiement complet.
insert into public.payments (user_id, invoice_id, amount, paid_on, method, note)
select user_id, id, amount, coalesce(paid_at, created_at::date), 'autre', 'Reprise de l’historique'
from public.invoices where status = 'paid' and amount > 0;
