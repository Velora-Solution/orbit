import { getSettings } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { SettingsForm } from "./SettingsForm";
import { logout } from "@/app/actions";

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Paramètres" subtitle="Profil, devise et informations de votre entreprise imprimées sur les contrats et devis." />
      <Card className="max-w-2xl">
        <SettingsForm s={s} />
      </Card>
      <form action={logout} className="mt-4">
        <button className="btn btn-danger">Se déconnecter</button>
      </form>
    </>
  );
}
