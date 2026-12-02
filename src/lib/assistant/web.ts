/** Recherche web sans clé d’API : DuckDuckGo (réponses instantanées) + Wikipédia FR. */

export type WebResult = { summary: string; sources: { title: string; url: string }[] };

const UA = "OrbitAssistant/1.0 (assistant intégré)";

async function getJson(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export async function webSearch(query: string): Promise<WebResult | null> {
  const q = encodeURIComponent(query);
  const sources: { title: string; url: string }[] = [];
  let summary = "";

  // 1) Wikipédia (français) : meilleur article + résumé
  try {
    const found = await getJson(`https://fr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&format=json&srlimit=3&utf8=1`);
    const hits = (found?.query?.search ?? []) as { title: string }[];
    if (hits.length) {
      const sum = await getJson(`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hits[0].title.replace(/ /g, "_"))}`);
      if (sum?.extract) {
        summary = String(sum.extract);
        sources.push({ title: `${sum.title} — Wikipédia`, url: sum?.content_urls?.desktop?.page ?? `https://fr.wikipedia.org/wiki/${encodeURIComponent(hits[0].title)}` });
      }
      for (const h of hits.slice(1)) sources.push({ title: `${h.title} — Wikipédia`, url: `https://fr.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, "_"))}` });
    }
  } catch {
    /* source indisponible : on continue */
  }

  // 2) DuckDuckGo Instant Answer
  try {
    const d = await getJson(`https://api.duckduckgo.com/?q=${q}&format=json&no_html=1&skip_disambig=1&kl=fr-fr`);
    if (d?.AbstractText) {
      if (!summary) summary = String(d.AbstractText);
      if (d.AbstractURL) sources.push({ title: d.AbstractSource ?? "DuckDuckGo", url: d.AbstractURL });
    }
    const related = (d?.RelatedTopics ?? []) as { Text?: string; FirstURL?: string }[];
    for (const r of related.slice(0, 3)) if (r.Text && r.FirstURL) sources.push({ title: r.Text.slice(0, 80), url: r.FirstURL });
  } catch {
    /* ignoré */
  }

  if (!summary && !sources.length) return null;
  return { summary, sources: sources.slice(0, 5) };
}
