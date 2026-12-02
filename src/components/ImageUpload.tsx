"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { setImage } from "@/app/actions";

async function resize(file: File, max: number, type: string): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Conversion impossible"))), type, 0.9));
}

export function ImageUpload({
  kind,
  url,
  initials,
  label,
  hint,
}: {
  kind: "avatar" | "logo";
  url: string;
  initials?: string;
  label: string;
  hint: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  const round = kind === "avatar";

  const onFile = async (file?: File) => {
    if (!file) return;
    setErr(null);
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return setErr("Format accepté : PNG, JPEG ou WebP.");
    if (file.size > 8 * 1024 * 1024) return setErr("Image trop lourde (8 Mo maximum).");
    setBusy(true);
    try {
      const png = kind === "logo" && file.type === "image/png";
      const blob = await resize(file, round ? 512 : 900, png ? "image/png" : "image/jpeg");
      const sb = createClient();
      const { data } = await sb.auth.getUser();
      if (!data.user) throw new Error("Session expirée");
      const path = `${data.user.id}/${kind}-${Date.now()}.${png ? "png" : "jpg"}`;
      const up = await sb.storage.from("branding").upload(path, blob, { contentType: blob.type, upsert: false });
      if (up.error) throw up.error;
      const pub = sb.storage.from("branding").getPublicUrl(path).data.publicUrl;
      const r = await setImage(kind, pub);
      if (r.error) throw new Error(r.error);
      start(() => router.refresh());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Échec de l’envoi");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  };

  const remove = async () => {
    setBusy(true);
    const r = await setImage(kind, "");
    setBusy(false);
    if (r.error) return setErr(r.error);
    start(() => router.refresh());
  };

  return (
    <div className="flex items-center gap-4">
      <div
        className={`grid h-20 w-20 shrink-0 place-items-center overflow-hidden bg-gradient-to-br from-accent to-violet text-xl font-semibold text-black ${
          round ? "rounded-full" : "rounded-2xl !bg-white"
        }`}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className={`h-full w-full ${round ? "object-cover" : "object-contain p-1"}`} />
        ) : (
          <span>{initials ?? "Logo"}</span>
        )}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        <p className="mb-2 text-xs text-muted">{hint}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" disabled={busy} onClick={() => ref.current?.click()}>
            <Camera size={15} /> {busy ? "Envoi…" : url ? "Changer" : "Choisir une image"}
          </button>
          {url && (
            <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
              <Trash2 size={15} /> Retirer
            </button>
          )}
        </div>
        {err && <p className="mt-2 text-xs text-bad">{err}</p>}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}
