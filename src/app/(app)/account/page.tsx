import Link from "next/link";
import { Building2 } from "lucide-react";
import { getSettings } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { ImageUpload } from "@/components/ImageUpload";
import { logout } from "@/app/actions";
import { PasswordForm, ProfileForm } from "./AccountForms";

export default async function AccountPage() {
  const s = await getSettings();
  const initials = s.name.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
  return (
    <>
      <PageHeader title="Paramètres du compte" subtitle="Vos informations personnelles, votre photo de profil et votre sécurité." />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card title="Photo de profil">
          <ImageUpload kind="avatar" url={s.avatarUrl} initials={initials} label="Photo de profil" hint="PNG, JPEG ou WebP. Elle est recadrée automatiquement." />
        </Card>
        <Card title="Informations personnelles"><ProfileForm s={s} /></Card>
        <Card title="Sécurité"><PasswordForm /></Card>
        <Card title="Entreprise">
          <p className="mb-3 text-sm text-muted">Logo, coordonnées, NIF/STAT, moyens de paiement et TVA imprimés sur vos factures, devis et contrats.</p>
          <Link href="/settings" className="btn"><Building2 size={15} /> Paramètres de l’entreprise</Link>
        </Card>
        <form action={logout} className="xl:col-span-2"><button className="btn btn-danger">Se déconnecter</button></form>
      </div>
    </>
  );
}
