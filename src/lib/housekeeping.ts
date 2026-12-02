import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Settings } from "./session";
import { generateRecurring } from "./recurring";
import { generateRelances, sendPendingRelances } from "./relances";

const last = new Map<string, number>();

/** Tâches de fond (charges récurrentes, relances) : lancées après l’envoi de la page, au plus toutes les 5 minutes par utilisateur. */
export function scheduleHousekeeping(supabase: SupabaseClient, s: Settings) {
  const now = Date.now();
  if (now - (last.get(s.userId) ?? 0) < 5 * 60_000) return;
  last.set(s.userId, now);
  after(async () => {
    try {
      await generateRecurring(supabase);
      await generateRelances(supabase, s);
      await sendPendingRelances(supabase, s);
    } catch {
      /* sera retenté au prochain chargement */
    }
  });
}
