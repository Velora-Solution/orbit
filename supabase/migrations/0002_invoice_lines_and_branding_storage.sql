alter table public.invoices
  add column if not exists items jsonb not null default '[]'::jsonb,
  add column if not exists tax_rate numeric(5,2) not null default 0,
  add column if not exists notes text,
  add column if not exists issue_date date not null default current_date,
  add column if not exists quote_id uuid references public.quotes(id) on delete set null;
create index if not exists invoices_quote_id_idx on public.invoices (quote_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 3145728, array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do nothing;

create policy "branding own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'branding' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "branding own update" on storage.objects for update to authenticated
  using (bucket_id = 'branding' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "branding own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'branding' and (storage.foldername(name))[1] = (select auth.uid())::text);
