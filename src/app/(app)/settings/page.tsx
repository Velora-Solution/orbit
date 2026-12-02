import { getSettings } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { SettingsForm } from "./SettingsForm";
import { logout } from "@/app/actions";

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Settings" subtitle="Profile, currency and the business details printed on contracts and quotes." />
      <Card className="max-w-2xl">
        <SettingsForm s={s} />
      </Card>
      <form action={logout} className="mt-4">
        <button className="btn btn-danger">Sign out</button>
      </form>
    </>
  );
}
