// Traduction légère (en / mg) des libellés des tableaux et phrases fixes de l'analyse.
type L = "en" | "mg";

const WORDS: Record<string, [string, string]> = {
  "N°": ["No.", "Laharana"], "Acompte": ["Deposit", "Tahiry mialoha"], "Avancement": ["Progress", "Fandrosoana"], "Catégorie": ["Category", "Sokajy"],
  "Charge": ["Workload", "Entana"], "Client": ["Client", "Mpanjifa"], "Contrat": ["Contract", "Fifanarahana"],
  "Date": ["Date", "Daty"], "Description": ["Description", "Fanoritsoritana"], "Dépenses": ["Expenses", "Fandaniana"],
  "Encaissé": ["Collected", "Voaray"], "Facture": ["Invoice", "Faktiora"], "Factures": ["Invoices", "Faktiora"],
  "Facturé": ["Billed", "Nalefa faktiora"], "Livraison": ["Delivery", "Fanaterana"], "Marge": ["Margin", "Tombony"],
  "Mois": ["Month", "Volana"], "Montant": ["Amount", "Vola"], "Moyen": ["Method", "Fomba"], "Paiement": ["Payment", "Fandoavana"],
  "Part": ["Share", "Anjara"], "Poids": ["Weight", "Lanja"], "Priorité": ["Priority", "Laharana aloha"], "Projet": ["Project", "Tetikasa"],
  "Projets": ["Projects", "Tetikasa"], "Périodicité": ["Frequency", "Fiverenana"], "Prochaine échéance": ["Next due date", "Daty fara-take manaraka"],
  "Reste à payer": ["Balance due", "Sisa aloa"], "Reste": ["Remaining", "Sisa"], "Statut": ["Status", "Toerana"],
  "Total TTC": ["Total incl. tax", "Totaliny miampy hetra"], "Total": ["Total", "Total"], "Type": ["Type", "Karazana"],
  "Tâche": ["Task", "Asa"], "Tâches": ["Tasks", "Asa"], "Valable jusqu’au": ["Valid until", "Manan-kery hatramin'ny"],
  "Échéance": ["Due date", "Daty farany"], "Étape": ["Step", "Dingana"], "Évolution": ["Trend", "Fivoarana"],
};

const SENTENCES: Record<string, [string, string]> = {
  "Aucun encaissement sur cette période.": ["No payments received in this period.", "Tsy nisy vola voaray tamin'ity vanim-potoana ity."],
  "Aucun projet en retard 🎉": ["No late projects 🎉", "Tsy misy tetikasa tara 🎉"],
  "Aucune facture en retard 🎉": ["No overdue invoices 🎉", "Tsy misy faktiora tara 🎉"],
  "Aucune tâche en retard 🎉": ["No late tasks 🎉", "Tsy misy asa tara 🎉"],
  "Aucun projet.": ["No projects.", "Tsy misy tetikasa."], "Aucune tâche.": ["No tasks.", "Tsy misy asa."],
  "Aucun projet correspondant.": ["No matching project.", "Tsy misy tetikasa mifanaraka."],
  "Aucune facture correspondante.": ["No matching invoice.", "Tsy misy faktiora mifanaraka."],
  "Tous les acomptes ont été reçus.": ["All deposits have been received.", "Voaray ny tahiry mialoha rehetra."],
  "Projet terminé.": ["Project completed.", "Vita ny tetikasa."],
  "Le projet avance normalement.": ["The project is progressing normally.", "Mandroso araka ny tokony ho izy ny tetikasa."],
  "Factures en retard": ["Overdue invoices", "Faktiora tara"], "Factures payées": ["Paid invoices", "Faktiora voaloa"],
  "Factures à encaisser": ["Invoices to collect", "Faktiora andraisana vola"], "Projets en cours": ["Ongoing projects", "Tetikasa mandeha"],
  "Projets en retard": ["Late projects", "Tetikasa tara"], "Projets terminés": ["Completed projects", "Tetikasa vita"],
  "Tâches en retard": ["Late tasks", "Asa tara"], "Tâches à faire": ["Tasks to do", "Asa tsy maintsy atao"],
};

export function localize(text: string, lang: string): string {
  if (lang !== "en" && lang !== "mg") return text;
  const i = lang === "en" ? 0 : 1;
  const tr = (s: string) => (SENTENCES[s] ?? WORDS[s])?.[i] ?? s;
  const lines = text.split("\n");
  return lines
    .map((line, n) => {
      const trimmed = line.trim();
      if (SENTENCES[trimmed]) return line.replace(trimmed, SENTENCES[trimmed][i]);
      const next = lines[n + 1]?.trim() ?? "";
      const isHeader = trimmed.startsWith("|") && /^\|[\s:|-]+\|?$/.test(next);
      if (isHeader) return line.replace(/[^|]+/g, (cell) => { const m = cell.match(/^(\s*)(.*?)(\s*)$/)!; return m[1] + tr(m[2]) + m[3]; });
      const bold = trimmed.match(/^(#{1,4}\s+|\*\*)(.+?)(\*\*)?:?$/);
      if (bold && (SENTENCES[bold[2]] || WORDS[bold[2]])) return line.replace(bold[2], tr(bold[2]));
      return line;
    })
    .join("\n");
}
