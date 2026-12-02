import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card, Empty, PageHeader } from "@/components/ui";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const term = q.replace(/[%,()]/g, " ").trim();
  const supabase = await createClient();
  const like = `%${term}%`;
  const [clients, projects, tasks, invoices] = term
    ? await Promise.all([
        supabase.from("clients").select("id,name,company").or(`name.ilike.${like},company.ilike.${like},email.ilike.${like}`).limit(8),
        supabase.from("projects").select("id,name").or(`name.ilike.${like},description.ilike.${like}`).limit(8),
        supabase.from("tasks").select("id,title,project_id").ilike("title", like).limit(8),
        supabase.from("invoices").select("id,number").ilike("number", like).limit(8),
      ])
    : [null, null, null, null];

  const total = [clients, projects, tasks, invoices].reduce((a, r) => a + (r?.data?.length ?? 0), 0);
  return (
    <>
      <PageHeader title={term ? `Résultats pour « ${term} »` : "Recherche"} subtitle="Clients, projets, tâches et factures." />
      <form className="mb-4"><input name="q" defaultValue={q} placeholder="Rechercher…" className="field" autoFocus /></form>
      {term && total === 0 && <Empty>Aucun résultat.</Empty>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        {clients?.data?.length ? <Card><h3 className="mb-2 font-medium">Clients</h3>{clients.data.map((c) => <Link key={c.id} href={`/clients/${c.id}`} className="block rounded-xl px-2 py-2 text-sm hover:bg-white/5">{c.name} <span className="text-muted">{c.company}</span></Link>)}</Card> : null}
        {projects?.data?.length ? <Card><h3 className="mb-2 font-medium">Projets</h3>{projects.data.map((p) => <Link key={p.id} href={`/projects/${p.id}`} className="block rounded-xl px-2 py-2 text-sm hover:bg-white/5">{p.name}</Link>)}</Card> : null}
        {tasks?.data?.length ? <Card><h3 className="mb-2 font-medium">Tâches</h3>{tasks.data.map((t) => <Link key={t.id} href={`/projects/${t.project_id}`} className="block rounded-xl px-2 py-2 text-sm hover:bg-white/5">{t.title}</Link>)}</Card> : null}
        {invoices?.data?.length ? <Card><h3 className="mb-2 font-medium">Factures</h3>{invoices.data.map((i) => <Link key={i.id} href="/finances" className="block rounded-xl px-2 py-2 text-sm hover:bg-white/5">{i.number}</Link>)}</Card> : null}
      </div>
    </>
  );
}
