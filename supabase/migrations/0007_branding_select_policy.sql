-- L’envoi avec upsert (remplacement d’un fichier) exige aussi le droit de lecture : sans lui, « new row violates row-level security policy ».
create policy "branding own select" on storage.objects for select to authenticated
  using (bucket_id = 'branding' and (storage.foldername(name))[1] = (select auth.uid())::text);
