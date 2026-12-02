-- Remboursements : un remboursement est un paiement de montant négatif (le net se calcule par simple somme).
alter table public.payments drop constraint if exists payments_amount_check;
alter table public.payments add constraint payments_amount_check check (amount <> 0);

-- Annulation d'une facture.
alter table public.invoices drop constraint if exists invoices_status_check;
alter table public.invoices add constraint invoices_status_check check (status in ('unpaid','pending','partial','paid','cancelled'));

-- Relances de paiement générées automatiquement.
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  step text not null,
  offset_days int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  channel text,
  dismissed_at timestamptz,
  unique (invoice_id, step)
);
create index on public.reminders (user_id);
alter table public.reminders enable row level security;
create policy "own rows select" on public.reminders for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows insert" on public.reminders for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows update" on public.reminders for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows delete" on public.reminders for delete to authenticated using (user_id = (select auth.uid()));
