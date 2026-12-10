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


// Phrases libres : [motif français, anglais, malagasy] ($1… = groupes capturés).
const RULES: [RegExp, string, string][] = [
  // dates relatives
  [/il y a (\d+) jours?/g, "$1 day(s) ago", "$1 andro lasa"],
  [/dans (\d+) jours?/g, "in $1 day(s)", "afaka $1 andro"],
  [/\baujourd[’']hui\b/g, "today", "androany"], [/\bdemain\b/g, "tomorrow", "rahampitso"], [/\bhier\b/g, "yesterday", "omaly"],
  [/\bjanv\./g, "Jan", "Jan"], [/\bfévr\./g, "Feb", "Feb"], [/\bmars\b(?= \d{4})/g, "Mar", "Mar"], [/\bavr\./g, "Apr", "Apr"], [/\bmai\b(?= \d{4})/g, "May", "Mey"],
  [/\bjuin\b(?= \d{4})/g, "Jun", "Jon"], [/\bjuil\./g, "Jul", "Jul"], [/\baoût\b(?= \d{4})/g, "Aug", "Aog"], [/\bsept\./g, "Sep", "Sep"], [/\boct\./g, "Oct", "Okt"], [/\bnov\./g, "Nov", "Nov"], [/\bdéc\./g, "Dec", "Des"],
  // statuts et mots de tableau
  [/\bEn cours\b/g, "In progress", "Mandeha"], [/(?<![\wÀ-ÿ])À faire\b/g, "To do", "Atao"], [/\bTerminé(e)?s?(?![\wÀ-ÿ])/g, "Done", "Vita"], [/\bPlanifié(?![\wÀ-ÿ])/g, "Planned", "Voalahatra"],
  [/\bEnvoyé(e)?(?![\wÀ-ÿ])/g, "Sent", "Nalefa"], [/\bPayé(e)?(?![\wÀ-ÿ])/g, "Paid", "Voaloa"], [/\bBrouillon\b/g, "Draft", "Penina"], [/\bAnnulé(e)?(?![\wÀ-ÿ])/g, "Cancelled", "Nofoanana"],
  [/\bPartiellement payé(e)?(?![\wÀ-ÿ])/g, "Partially paid", "Voaloa tapaka"], [/\bAccepté(e)?(?![\wÀ-ÿ])/g, "Accepted", "Neken'ny mpanjifa"], [/\bSigné(e)?(?![\wÀ-ÿ])/g, "Signed", "Voasonia"],
  [/\bHaute\b/g, "High", "Avo"], [/\bMoyenne\b/g, "Medium", "Salantsalany"], [/\bBasse\b/g, "Low", "Ambany"],
  [/\bTotale\b/g, "Full", "Feno"], [/\bMensuelle\b/g, "Monthly", "Isam-bolana"], [/\bHebdomadaire\b/g, "Weekly", "Isan-kerinandro"], [/\bAnnuelle\b/g, "Yearly", "Isan-taona"], [/\bTrimestrielle\b/g, "Quarterly", "Isaky ny telovolana"],
  [/\bterminée(?![\wÀ-ÿ])/g, "ended", "vita"], [/\ben pause\b/g, "paused", "najanona"], [/\bnouveau\b/g, "new", "vaovao"],
  [/ce mois-ci \((\S+) (\d{4})\)/g, "this month ($1 $2)", "tamin'ity volana ity ($1 $2)"],
  [/cette année \((\d{4})\)/g, "this year ($1)", "tamin'ity taona ity ($1)"],
  [/\bce mois-ci\b/g, "this month", "tamin'ity volana ity"],
  // mois en toutes lettres
  [/\bjanvier(?= \d{4})/g, "January", "Janoary"],
  [/\bfévrier(?= \d{4})/g, "February", "Febroary"],
  [/\bmars(?= \d{4})/g, "March", "Martsa"],
  [/\bavril(?= \d{4})/g, "April", "Aprily"],
  [/\bmai(?= \d{4})/g, "May", "Mey"],
  [/\bjuin(?= \d{4})/g, "June", "Jona"],
  [/\bjuillet(?= \d{4})/g, "July", "Jolay"],
  [/\baoût(?= \d{4})/g, "August", "Aogositra"],
  [/\bseptembre(?= \d{4})/g, "September", "Septambra"],
  [/\boctobre(?= \d{4})/g, "October", "Oktobra"],
  [/\bnovembre(?= \d{4})/g, "November", "Novambra"],
  [/\bdécembre(?= \d{4})/g, "December", "Desambra"],
  // titres
  [/Situation au /g, "Situation as of ", "Toe-javatra tamin'ny "], [/Points d’attention/g, "Points of attention", "Zavatra mila jerena"],
  [/Prochaines échéances/g, "Upcoming deadlines", "Daty ho avy"], [/Analyse des dépenses — /g, "Expense analysis — ", "Famakafakana ny fandaniana — "],
  [/Répartition par catégorie/g, "Breakdown by category", "Fizarana araka ny sokajy"], [/Plus grosses dépenses/g, "Largest expenses", "Fandaniana lehibe indrindra"],
  [/### Analyse/g, "### Insights", "### Fandinihana"], [/Par projet/g, "By project", "Isaky ny tetikasa"], [/Par mois/g, "By month", "Isam-bolana"],
  [/Principaux clients/g, "Top clients", "Mpanjifa lehibe indrindra"], [/Chiffre d’affaires — /g, "Revenue — ", "Vola miditra — "],
  [/Rentabilité \(/g, "Profitability (", "Tombony ("], [/Charges récurrentes/g, "Recurring charges", "Fandaniana miverina"],
  [/Paiements à recevoir/g, "Payments to receive", "Fandoavana andrasana"], [/Paiements reçus/g, "Payments received", "Fandoavana voaray"],
  [/Prochain paiement\b/g, "Next payment", "Fandoavana manaraka"], [/Devis proforma/g, "Proforma quotes", "Devis proforma"], [/^## Devis$/gm, "## Quotes", "## Devis"],
  [/^## Contrats$/gm, "## Contracts", "## Fifanarahana"], [/Relances à envoyer/g, "Reminders to send", "Fampahatsiahivana halefa"], [/^## Relances$/gm, "## Reminders", "## Fampahatsiahivana"],
  [/🔴 En retard/g, "🔴 Overdue", "🔴 Tara"], [/🟠 Dans les 30 prochains jours/g, "🟠 Within the next 30 days", "🟠 Anatin'ny 30 andro ho avy"],
  [/🔵 Plus tard/g, "🔵 Later", "🔵 Aoriana"], [/⚪ Sans date d’échéance/g, "⚪ No due date", "⚪ Tsy misy daty farany"],
  // phrases de situation
  [/\*\*Projets\*\* : (\d+) en cours \(avancement moyen \*\*(\d+) %\*\*\), (\d+) terminé\(s\), (\d+) planifié\(s\)\./g, "**Projects**: $1 in progress (average progress **$2 %**), $3 done, $4 planned.", "**Tetikasa**: $1 mandeha (fandrosoana antonony **$2 %**), $3 vita, $4 voalahatra."],
  [/\*\*Chiffre d’affaires encaissé\*\* : (.+?) sur l’année, dont (.+?) ce mois-ci\./g, "**Revenue collected**: $1 this year, of which $2 this month.", "**Vola voaray**: $1 tamin'ity taona ity, ao anatin'izany $2 tamin'ity volana ity."],
  [/\*\*À encaisser\*\* : (.+?) \((\d+) facture\(s\)(?:, dont (\d+) en retard pour (.+?))?\)\./g, "**To collect**: $1 ($2 invoice(s), $3 overdue for $4).", "**Hanaovana vola**: $1 (faktiora $2, $3 tara $4)."],
  [/\*\*Dépenses\*\* : (.+?) ce mois-ci, (.+?) sur l’année\./g, "**Expenses**: $1 this month, $2 this year.", "**Fandaniana**: $1 tamin'ity volana ity, $2 tamin'ity taona ity."],
  [/\*\*Résultat net de l’année\*\* : /g, "**Net result for the year**: ", "**Vokatra net amin'ity taona ity**: "],
  [/\*\*Charges fixes\*\* : (.+?) par mois \((\d+) charge\(s\) récurrente\(s\)\)\./g, "**Fixed charges**: $1 per month ($2 recurring charge(s)).", "**Fandaniana raikitra**: $1 isam-bolana ($2)."],
  [/Aucun retard ni échéance critique dans les 7 prochains jours ✅/g, "No late items or critical deadlines in the next 7 days ✅", "Tsy misy fahatarana na daty maika anatin'ny 7 andro ho avy ✅"],
  [/Aucun retard ni échéance critique\. Tout est sous contrôle ✅/g, "No late items or critical deadlines. Everything is under control ✅", "Tsy misy fahatarana. Tsara ny zava-drehetra ✅"],
  [/Projet \*\*(.+?)\*\* : échéance dépassée \((.+?)\), avancement (\d+) %\./g, "Project **$1**: deadline passed ($2), $3 % complete.", "Tetikasa **$1**: lany daty ($2), vita $3 %."],
  [/Tâche \*\*(.+?)\*\* \((.+?)\) : en retard depuis le (.+?)\./g, "Task **$1** ($2): late since $3.", "Asa **$1** ($2): tara hatramin'ny $3."],
  [/Facture \*\*(.+?)\*\* \((.+?)\) : (.+?) restant à payer, échue (.+?)\./g, "Invoice **$1** ($2): $3 left to pay, due $4.", "Faktiora **$1** ($2): $3 sisa aloa, daty farany $4."],
  [/Projet \*\*(.+?)\*\* : échéance (.+?) \((.+?)\), avancement (\d+) %\./g, "Project **$1**: due $2 ($3), $4 % complete.", "Tetikasa **$1**: daty farany $2 ($3), vita $4 %."],
  [/Contrat \*\*(.+?)\*\* : acompte de (.+?) non encore reçu\./g, "Contract **$1**: deposit of $2 not yet received.", "Fifanarahana **$1**: mbola tsy voaray ny tahiry mialoha $2."],
  [/… et (\d+) autre\(s\) tâche\(s\) en retard\./g, "… and $1 more late task(s).", "… ary asa tara $1 hafa."],
  [/Échéance du projet « (.+?) »/g, "Project deadline “$1”", "Daty farany ny tetikasa “$1”"],
  // dépenses / CA
  [/\*\*Total : (.+?)\*\* · période précédente : (.+?) \((.+?)\) · moyenne (.+?) \/ jour · (\d+) dépense\(s\)\./g, "**Total: $1** · previous period: $2 ($3) · average $4 / day · $5 expense(s).", "**Total: $1** · vanim-potoana teo aloha: $2 ($3) · antonony $4 isan'andro · fandaniana $5."],
  [/Aucune dépense enregistrée sur cette période\./g, "No expenses recorded in this period.", "Tsy misy fandaniana voasoratra tamin'ity vanim-potoana ity."],
  [/Le poste \*\*(.+?)\*\* représente \*\*(.+?)\*\* des dépenses \((.+?)\)\./g, "**$1** accounts for **$2** of expenses ($3).", "**$1** no maka **$2** amin'ny fandaniana ($3)."],
  [/Deux postes \(« (.+?) » et « (.+?) »\) concentrent plus de 70 % du total : c’est là que se trouvent vos principales marges d’économie\./g, "Two items (“$1” and “$2”) make up over 70 % of the total: that is where your main savings potential is.", "Poste roa (“$1” sy “$2”) no mihoatra 70 % ny total: izany no toerana azo itaovana tahiry."],
  [/Hausse notable sur \*\*(.+?)\*\* : (.+?) contre (.+?) sur la période précédente/g, "Notable increase in **$1**: $2 vs $3 in the previous period", "Fiakarana mazava amin'ny **$1**: $2 raha $3 tamin'ny vanim-potoana teo aloha"],
  [/Baisse sur \*\*(.+?)\*\* par rapport à la période précédente\./g, "Decrease in **$1** compared with the previous period.", "Fihenam-bidy amin'ny **$1** raha oharina amin'ny vanim-potoana teo aloha."],
  [/Les dépenses progressent nettement : vérifiez qu’elles correspondent à des projets facturés\./g, "Expenses are rising sharply: check they match billed projects.", "Miakatra be ny fandaniana: jereo raha mifanaraka amin'ny tetikasa nalefa faktiora izany."],
  [/(\S+ %) des dépenses ne sont rattachées à aucun projet : les affecter améliorerait le calcul de rentabilité\./g, "$1 of expenses are not linked to any project: assigning them would improve the profitability calculation.", "$1 amin'ny fandaniana tsy mifandray amin'ny tetikasa: ny mampifandray azy dia hanatsara ny kajy tombony."],
  [/\*\*Encaissé : (.+?)\*\* · période précédente : (.+?) \((.+?)\) · (\d+) paiement\(s\) reçu\(s\)\./g, "**Collected: $1** · previous period: $2 ($3) · $4 payment(s) received.", "**Voaray: $1** · vanim-potoana teo aloha: $2 ($3) · fandoavana $4 voaray."],
  [/\*\*Reste à encaisser\*\* : (.+?) \((\d+) facture\(s\)(?:, dont (\d+) en retard : (.+?))?\)\./g, "**Still to collect**: $1 ($2 invoice(s), $3 overdue: $4).", "**Mbola horaisina**: $1 (faktiora $2, $3 tara: $4)."],
  [/Meilleur mois : /g, "Best month: ", "Volana tsara indrindra: "], [/Meilleur client : /g, "Best client: ", "Mpanjifa tsara indrindra: "],
  // factures
  [/\*\*(\d+) facture\(s\)\*\* · montant \*\*(.+?)\*\* · reste à encaisser \*\*(.+?)\*\*\./g, "**$1 invoice(s)** · amount **$2** · left to collect **$3**.", "**Faktiora $1** · vola **$2** · mbola horaisina **$3**."],
  [/Conseil : relancez ces clients en priorité ; je peux marquer une facture comme payée dès réception \(« Enregistre un paiement de (.+?) sur la facture INV-… »\)\./g, "Tip: follow up with these clients first; I can mark an invoice as paid once you receive the money (“Record a payment of $1 on invoice INV-…”).", "Torohevitra: araho aloha ireto mpanjifa ireto; azoko ambara ho voaloa ny faktiora rehefa tonga ny vola (“Enregistre un paiement de $1 sur la facture INV-…”)."],
  [/… (\d+) autre\(s\)\. Utilisez « Exporte mes factures » pour tout obtenir\./g, "… $1 more. Use “Export my invoices” to get everything.", "… $1 hafa. Ampiasao ny “Exporte mes factures” raha te hahazo daholo."],
  // projets
  [/\*\*Client\*\* : (.+?) · \*\*Statut\*\* : (.+?) · \*\*Échéance\*\* : /g, "**Client**: $1 · **Status**: $2 · **Due**: ", "**Mpanjifa**: $1 · **Toerana**: $2 · **Daty farany**: "],
  [/non définie/g, "not set", "tsy voafaritra"],
  [/\*\*Avancement : (\d+) %\*\* \((\d+)\/(\d+) tâches terminées\) — /g, "**Progress: $1 %** ($2/$3 tasks done) — ", "**Fandrosoana: $1 %** (asa vita $2/$3) — "],
  [/⚠️ Échéance dépassée de (\d+) jour\(s\)\./g, "⚠️ Deadline passed by $1 day(s).", "⚠️ Lany daty $1 andro."],
  [/⚠️ Échéance dans (\d+) jour\(s\) pour (\d+) % d’avancement : risque de retard\./g, "⚠️ Due in $1 day(s) at $2 % progress: risk of delay.", "⚠️ Hiafara afaka $1 andro, vita $2 % ihany: mety ho tara."],
  [/⚠️ (\d+) tâche\(s\) en retard\./g, "⚠️ $1 late task(s).", "⚠️ asa tara $1."],
  [/Aucune tâche : ajoutez-en pour que l’avancement soit calculé automatiquement\./g, "No tasks: add some so progress is calculated automatically.", "Tsy misy asa: ampio mba ho voakajy ho azy ny fandrosoana."],
  [/Contrat : /g, "Contract: ", "Fifanarahana: "], [/acompte (.+?) (reçu|non reçu)/g, "deposit $1 $2", "tahiry mialoha $1 $2"],
  [/\breçu(?![\wÀ-ÿ])/g, "received", "voaray"], [/non reçu/g, "not received", "tsy voaray"], [/en attente/g, "pending", "miandry"],
  [/livraison (?=\d)/g, "delivery ", "fanaterana "],
  [/\[Ouvrir la fiche du projet\]/g, "[Open project page]", "[Sokafy ny pejin'ny tetikasa]"], [/\[Ouvrir la fiche client\]/g, "[Open client page]", "[Sokafy ny pejin'ny mpanjifa]"],
  [/Dites « Détail du projet <nom> » pour obtenir les tâches et les finances d’un projet\./g, "Say “Project details <name>” to get a project's tasks and finances.", "Lazao hoe “Détail du projet <anarana>” raha te hahita ny asa sy ny volan'ny tetikasa."],
  // clients
  [/Aucune coordonnée enregistrée\./g, "No contact details recorded.", "Tsy misy fampahalalana fifandraisana voasoratra."],
  [/\*\*Facturé\*\* (.+?) · \*\*encaissé\*\* (.+?) · \*\*reste à payer (.+?)\*\*\. Dites « Prochain paiement de (.+?) » pour l’échéancier\./g, "**Billed** $1 · **collected** $2 · **balance due $3**. Say “Next payment of $4” for the schedule.", "**Nalefa faktiora** $1 · **voaray** $2 · **sisa aloa $3**. Lazao hoe “Prochain paiement de $4” hijerena ny fandaharana."],
  [/échéance (?=\d)/g, "due ", "daty farany "],
  [/Aucun client enregistré\./g, "No clients recorded.", "Tsy misy mpanjifa voasoratra."], [/Aucun contrat enregistré\./g, "No contracts recorded.", "Tsy misy fifanarahana voasoratra."], [/Aucun devis enregistré\./g, "No quotes recorded.", "Tsy misy devis voasoratra."],
  [/Aucune charge récurrente enregistrée\. Dites par exemple : « Ajoute une charge mensuelle de (.+?) pour l’abonnement internet » ou ouvrez Finances → Charges récurrentes\./g, "No recurring charges recorded. Try: “Add a monthly charge of $1 for the internet subscription” or open Finances → Recurring charges.", "Tsy misy fandaniana miverina voasoratra. Ohatra: “Ajoute une charge mensuelle de $1 pour l’abonnement internet” na sokafy ny Finances → Récurrentes."],
  [/⚠️ Acomptes en attente : /g, "⚠️ Deposits pending: ", "⚠️ Tahiry mialoha miandry: "],
  [/Chaque contrat peut être imprimé ou enregistré en PDF depuis la page « Contrats et devis »\./g, "Each contract can be printed or saved as a PDF from the “Contracts and quotes” page.", "Azo atonta na tehirizina PDF ny fifanarahana rehetra ao amin'ny pejy “Contrats et devis”."],
  [/Devis acceptés : /g, "Accepted quotes: ", "Devis neken'ny mpanjifa: "],
  [/Encaissé \*\*(.+?)\*\* − dépenses \*\*(.+?)\*\* = \*\*résultat net (.+?)\*\*/g, "Collected **$1** − expenses **$2** = **net result $3**", "Voaray **$1** − fandaniana **$2** = **vokatra net $3**"],
  [/ \(marge (.+?)\)/g, " (margin $1)", " (tombony $1)"],
  [/Aucun projet n’a encore de facture payée ou de dépense rattachée\./g, "No project has a paid invoice or linked expense yet.", "Mbola tsy misy tetikasa manana faktiora voaloa na fandaniana mifandray."],
  [/\*\*(\d+) charge\(s\) active\(s\)\*\* · \*\*(.+?) par mois\*\* · soit \*\*(.+?) par an\*\*\./g, "**$1 active charge(s)** · **$2 per month** · i.e. **$3 per year**.", "**Fandaniana miasa $1** · **$2 isam-bolana** · na **$3 isan-taona**."],
  [/Premier poste : \*\*(.+?)\*\* \((.+?) \/ mois, (.+?) des charges fixes\)\./g, "Top item: **$1** ($2 / month, $3 of fixed charges).", "Poste voalohany: **$1** ($2 isam-bolana, $3 amin'ny fandaniana raikitra)."],
  [/Chaque échéance crée automatiquement une dépense\. Vous pouvez en ajouter \(« Ajoute une charge mensuelle de … pour … »\) ou en suspendre une \(« Mets en pause la charge Internet »\)\./g, "Each due date automatically creates an expense. You can add one (“Add a monthly charge of … for …”) or pause one (“Pause the Internet charge”).", "Isaky ny daty dia miteraka fandaniana ho azy. Azonao ampiana na atsaharina ny iray (“Mets en pause la charge Internet”)."],
  [/\*\*Total attendu : (.+?)\*\* \((\d+) paiement\(s\)\), dont \*\*(.+?) en retard\*\*\./g, "**Total expected: $1** ($2 payment(s)), of which **$3 overdue**.", "**Total andrasana: $1** (fandoavana $2), ao anatin'izany **$3 tara**."],
  [/Aucun paiement en attente 🎉/g, "No pending payments 🎉", "Tsy misy fandoavana miandry 🎉"], [/Aucun paiement enregistré\./g, "No payments recorded.", "Tsy misy fandoavana voasoratra."],
  [/Aucun contrat correspondant\. /g, "No matching contract. ", "Tsy misy fifanarahana mifanaraka. "],
  [/Retrouvez le détail, l’historique et les récapitulatifs dans la page /g, "Find details, history and summaries on the ", "Hitanao ao amin'ny pejy "],
  [/\[Facturation\]\(/g, "[Billing](", "[Facturation]("],
  [/\| Facture (?=\S)/g, "| Invoice ", "| Faktiora "], [/\| Tranche /g, "| Instalment ", "| Tapa "],
  [/\*\*(\d+) paiement\(s\)\*\* pour \*\*(.+?)\*\*\./g, "**$1 payment(s)** totalling **$2**.", "**Fandoavana $1** mitentina **$2**."],
  [/ — échéance (?=\d)/g, " — due ", " — daty farany "],
  [/payé$/gm, "paid", "voaloa"], [/pas encore facturé/g, "not yet invoiced", "mbola tsy nalefa faktiora"],
  [/🎉 Contrat entièrement payé\./g, "🎉 Contract fully paid.", "🎉 Voaloa tanteraka ny fifanarahana."],
  [/\*\*Prochain paiement : (.+?) — (.+?)\*\*/g, "**Next payment: $1 — $2**", "**Fandoavana manaraka: $1 — $2**"],
  [/, à recevoir le /g, ", expected on ", ", andrasana amin'ny "],
  [/Votre espace est encore vide\. Commencez par \*\*ajouter un client\*\* et \*\*créer un projet\*\*/g, "Your workspace is still empty. Start by **adding a client** and **creating a project**", "Mbola foana ny toerana misy anao. Atombohy amin'ny **fanampiana mpanjifa** sy **famoronana tetikasa**"],
  [/Aucune relance à envoyer/g, "No reminders to send", "Tsy misy fampahatsiahivana halefa"],
  [/\[Ouvrir les relances\]/g, "[Open reminders]", "[Sokafy ny fampahatsiahivana]"],
  [/Exemple de message pour/g, "Sample message for", "Ohatra hafatra ho an'i"],
];

export function localize(text: string, lang: string): string {
  if (lang !== "en" && lang !== "mg") return text;
  const i = lang === "en" ? 0 : 1;
  const tr = (s: string) => (SENTENCES[s] ?? WORDS[s])?.[i] ?? s;
  const lines = text.split("\n");
  const out = lines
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
  return RULES.reduce((acc, [re, en, mg]) => acc.replace(re, lang === "en" ? en : mg), out);
}

/** Traduit les suggestions de relance (mêmes règles + quelques phrases courantes). */
const SUGG: Record<string, [string, string]> = {
  "Quelles factures sont en retard ?": ["Which invoices are overdue?", "Faktiora inona no tara?"],
  "Quels sont mes prochains paiements ?": ["What are my next payments?", "Inona ny fandoavana manaraka?"],
  "Historique des paiements reçus": ["Payment history", "Tantaran'ny fandoavana voaray"],
  "Analyse mes dépenses du mois": ["Analyse this month's expenses", "Fakafakao ny fandaniana tamin'ity volana ity"],
  "Quelle est ma rentabilité ?": ["What is my profitability?", "Ohatrinona ny tombony?"],
  "Génère un rapport complet": ["Generate a full report", "Hamoròna tatitra feno"],
  "Et le mois dernier ?": ["And last month?", "Ary ny volana lasa?"], "Et cette année ?": ["And this year?", "Ary ity taona ity?"],
  "Exporte mes dépenses en CSV": ["Export my expenses as CSV", "Alefaso CSV ny fandaniana"], "Exporte mes factures en CSV": ["Export my invoices as CSV", "Alefaso CSV ny faktiora"],
  "Quels projets sont en retard ?": ["Which projects are late?", "Tetikasa inona no tara?"], "Quelles tâches sont en retard ?": ["Which tasks are late?", "Asa inona no tara?"],
  "Où en sont mes projets ?": ["Where do my projects stand?", "Ahoana ny toetran'ny tetikasako?"],
  "Quelles factures sont impayées ?": ["Which invoices are unpaid?", "Faktiora inona no tsy voaloa?"],
  "Analyse mes dépenses de l’année": ["Analyse this year's expenses", "Fakafakao ny fandaniana tamin'ity taona ity"],
  "Chiffre d’affaires cette année": ["Revenue this year", "Vola niditra tamin'ity taona ity"],
  "Quel est mon chiffre d’affaires cette année ?": ["What is my revenue this year?", "Ohatrinona ny vola niditra tamin'ity taona ity?"],
  "Quel est le prochain paiement de mes clients ?": ["What is my clients' next payment?", "Inona ny fandoavana manaraka ataon'ny mpanjifa?"],
  "Ajoute une charge mensuelle de 50 000 Ar pour Internet": ["Add a monthly charge of 50,000 Ar for Internet", "Ampio fandaniana isam-bolana 50 000 Ar ho an'ny Internet"],
};
export function localizeSuggestions(list: string[] | undefined, lang: string): string[] | undefined {
  if (!list || (lang !== "en" && lang !== "mg")) return list;
  const i = lang === "en" ? 0 : 1;
  return list.map((x) => SUGG[x]?.[i] ?? x);
}
