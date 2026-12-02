import { getSettings } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { ImageUpload } from "@/components/ImageUpload";
import { SettingsForm } from "./SettingsForm";

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Entreprise" subtitle="Ces informations apparaissent sur vos factures, devis et contrats (PDF)." />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="Logo">
          <ImageUpload kind="logo" url={s.businessLogo} label="Logo de l’entreprise" hint="PNG (fond transparent conseillé), JPEG ou WebP. Affiché en en-tête des documents." />
        </Card>
        <Card title="Informations de l’entreprise"><SettingsForm s={s} mailReady={!!process.env.RESEND_API_KEY} /></Card>
      </div>
    </>
  );
}
