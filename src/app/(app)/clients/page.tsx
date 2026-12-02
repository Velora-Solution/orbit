import Link from "next/link";
import { paidByInvoice, isOpen } from "@/lib/billing";
import { FilePlus2, FolderPlus, Mail, MessageCircle, Pencil, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { waNumber } from "@/lib/relances";
import { DeleteButton } from "@/components/DeleteButton";
import { EntityForm } from "@/components/EntityForm";
import { Empty, PageHeader } from "@/components/ui";
import { money } from "@/lib/format";

export default async function ClientsPage() {
  const s = await getSettings();
  const supabase = await createClient();
  const refs = await getRefOptions();
  const [{ data: clients }, { data: invoices }, { data: projects }, { data: pays }] = await Promise.all([
    supabase.from("clients").select("*").order("name"),
    supabase.from("invoices").select("id,client_id,amount,status").neq("status", "cancelled"),
    supabase.from("projects").select("client_id,status"),
    supabase.from("payments").select("invoice_id,amount"),
  ]);
  const paidMap = paidByInvoice((pays ?? []) as { invoice_id: string; amount: number }[]);

  return (
    <>
      <PageHeader title="Clients" subtitle="Coordonnées, contrats, devis et facturation par client." actions={<EntityForm entity="clients" />} />
      {(clients ?? []).length === 0 ? (
        <Empty>Aucun client pour le moment. Ajoutez votre premier client.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {clients!.map((c) => {
            const billed = (invoices ?? []).filter((i) => i.client_id === c.id).reduce((a, i) => a + Number(i.amount), 0);
            const due = (invoices ?? []).filter((i) => i.client_id === c.id && isOpen(i.status)).reduce((a, i) => a + Math.max(0, Number(i.amount) - (paidMap.get(i.id) ?? 0)), 0);
            const n = (projects ?? []).filter((p) => p.client_id === c.id).length;
            return (
              <div key={c.id} className="card relative flex flex-col p-5 transition hover:border-white/20 hover:bg-white/[0.03]">
                <Link href={`/clients/${c.id}`} className="absolute inset-0 rounded-[inherit]" aria-label={`Ouvrir ${c.name}`} />
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-violet font-semibold text-black">
                    {c.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-medium">{c.name}</h3>
                    <p className="truncate text-sm text-muted">{c.company ?? "Particulier"}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-1 text-xs text-muted">
                  {c.email && <div className="flex items-center gap-2"><Mail size={13} /> {c.email}</div>}
                  {c.phone && <div className="flex items-center gap-2"><Phone size={13} /> {c.phone}</div>}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="inner p-2"><div className="text-base font-medium">{n}</div>projets</div>
                  <div className="inner p-2"><div className="text-base font-medium">{money(billed, s.currency)}</div>facturé</div>
                  <div className="inner p-2"><div className={`text-base font-medium ${due > 0 ? "text-warn" : ""}`}>{money(due, s.currency)}</div>dû</div>
                </div>
                <div className="relative z-10 mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" title="Appeler" aria-label="Appeler"><Phone size={14} /></a>}
                  {c.phone && <a href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noreferrer" className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" title="WhatsApp" aria-label="WhatsApp"><MessageCircle size={14} /></a>}
                  {c.email && <a href={`mailto:${c.email}`} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" title="Écrire un e-mail" aria-label="Écrire un e-mail"><Mail size={14} /></a>}
                  <EntityForm entity="projects" refs={refs} defaults={{ client_id: c.id }} variant="action" icon={<FolderPlus size={14} />} title="Nouveau projet" />
                  <EntityForm entity="invoices" refs={refs} defaults={{ client_id: c.id }} variant="action" icon={<FilePlus2 size={14} />} title="Nouvelle facture" />
                  <span className="ml-auto flex items-center gap-1.5">
                    <EntityForm entity="clients" record={c} refs={refs} variant="action" icon={<Pencil size={14} />} title="Modifier" />
                    <DeleteButton entity="clients" id={c.id} what={`le client ${c.name}`} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
