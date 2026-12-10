/**
 * Lexique d’entrée : convertit le malagasy (et l’anglais courant) ainsi que de nombreux
 * synonymes français vers les mots-clés canoniques compris par le moteur.
 * Les termes malagasy sont volontairement distinctifs pour éviter les faux positifs.
 */

type Rule = [string, string];

const L = "(?<![\\p{L}\\d_])";
const R = "(?![\\p{L}\\d_])";

/** Expressions (appliquées en premier, plus longues d’abord). */
const PHRASES: Rule[] = [
  // Paiements, échéancier, charges récurrentes
  ["fampahatsiahivana(?: ny)? (?:fandoavana|paiement|faktiora)|fampahatsiahivana", "relance de paiement"],
  ["famerenana vola|averina ny vola|avereno ny vola|mamerina vola", "rembourser"],
  ["foano ny faktiora|foanana ny faktiora|esorina ny faktiora", "annuler la facture"],
  ["fandoavana manaraka|tohin'ny (fandoavana|paiement)|paiement manaraka|ny manaraka amin'ny (fandoavana|paiement)", "prochain paiement"],
  ["fandoavana (efa )?(voaray|tonga)|vola voaray", "paiements reçus"],
  ["tantaran'ny (fandoavana|paiement)", "historique des paiements"],
  ["fandoavana (tokony ho )?(raisina|horaisina|ho avy|miandry)", "paiements à recevoir"],
  ["vola (tokony ho |horaisina|miandry|mbola tsy voaray)", "paiements à recevoir"],
  ["lany (isam-bolana|tsy miova|raikitra)|fandaniana (isam-bolana|tsy miova|raikitra)|saram-bola isam-bolana|charges? isam-bolana", "charges récurrentes"],
  ["fandoavana isam-bolana", "charge mensuelle"],
  ["mpanjifa (iray )?(nandoa|namoaka)|(efa )?nandoa", "a payé"],
  ["nahazo (vola|fandoavana)|voaray ny", "j'ai reçu"],
  ["tapakila fanamafisana|fanamafisana", "confirme"],
  ["mamorona (ny )?faktiora (ho an'ny )?(acompte|avance|mialoha)", "génère la facture d'acompte pour"],
  ["fakitira (ny )?(acompte|mialoha)|faktiora (ny )?(acompte|mialoha)", "facture d'acompte"],
  ["fakitira (ny )?(solde|farany)|faktiora (ny )?(solde|farany)", "facture de solde"],
  // Questions / politesse
  ["inona (no )?vaovao", "quoi de neuf"],
  ["toe-bola(?:ko|nao|ny)?|toe-bolan['’]?[a-z]*", "situation financière"],
  ["manao ahoana( ianao)?", "bonjour"],
  ["inona no (azonao|vitanao|mety hataonao) atao", "que peux-tu faire"],
  ["inona no (azonao|vitanao|mety hataonao)", "que peux-tu faire"],
  ["mba (ampio|aidio|vonjeo) aho", "aide"],
  ["inona no atao hoe", "qu'est-ce que"],
  ["inona (moa )?(ny|i)", "qu'est-ce que"],
  ["iza (moa )?(i|ny|no)", "qui est"],
  ["ohatrinona( ny| izao)?", "combien"],
  ["firy( ny| izao)?", "combien"],
  ["ahoana ny", "comment va"],
  ["ahoana", "comment"],
  // Temps
  ["ity herinandro ity", "cette semaine"],
  ["herinandro (lasa|teo aloha|farany)", "la semaine dernière"],
  ["(?:tamin'|amin'|ao amin')?ity volana ity", "ce mois"],
  ["volana (lasa|teo aloha|farany)", "mois dernier"],
  ["tamin'ny volana (lasa|teo aloha)", "le mois dernier"],
  ["ity taona ity", "cette année"],
  ["taona (lasa|teo aloha|farany)", "l'année dernière"],
  ["isan-taona", "par an"],
  ["isam-bolana", "par mois"],
  ["afaka rahampitso", "après-demain"],
  ["afak(?:o|a)maly", "avant-hier"],
  ["ho avy", "prochain"],
  ["amin'izao fotoana izao", "aujourd'hui"],
  // Documents / finances
  ["tsy (mbola )?(voaloa|voaloan'ny mpanjifa|voaloa mihitsy)", "impayée"],
  ["mbola tsy (voaloa|voaloan)", "impayée"],
  ["(efa )?(voaloa|voaloan'ny mpanjifa|voaloa tanteraka)", "payée"],
  ["tara (ny )?(fandoavana|vola)", "en retard"],
  ["mbola tsy (vita|tapitra|vitan)", "à faire"],
  ["efa (vita|tapitra)", "terminé"],
  ["ao anaty (dingana|fandehanana|asa)", "en cours"],
  ["mbola mandeha", "en cours"],
  ["tombom-barotra", "chiffre d'affaires"],
  ["vola (miditra|azo|niditra)", "revenus"],
  ["fidiram-bola", "revenus"],
  ["vola (mivoaka|lany|laniana)", "dépenses"],
  ["fahazoana tombony", "rentabilité"],
  ["vola mialoha", "acompte"],
  ["tolotra vidiny", "devis"],
  ["vinavina vidiny", "devis"],
  ["fanazavana ankapobeny", "synthèse"],
  ["toe-javatra (ankehitriny|ankapobeny)?", "situation"],
  ["tarehin-javatra", "situation"],
  ["daty farany", "échéance"],
  ["fe-potoana( farany)?", "échéance"],
  ["fotoana farany", "échéance"],
  ["ny zava-maika", "alertes"],
  ["zava-maika", "alertes"],
  ["laharam-pahamehana", "priorités"],
  ["tsy maintsy atao", "à faire"],
  ["antsoina hoe", "nommé"],
  ["mitondra ny anarana", "nommé"],
  ["miaraka amin'ny (vola|teti-bola|budget)", "avec un budget de"],
  ["teti-bola", "budget"],
  ["aterineto sy web", "internet"],
  ["amin'ny (aterineto|tranonkala|web)", "sur internet"],
  ["ho an'(?:ny|i|ireo)?", "pour"],
  ["ho (efa )?(vita|tapitra)", "terminé"],
  ["zavatra maika", "alertes"],
  ["sakafo|nahandro|hanina|restaurant", "repas"],
  ["fitaterana|fiara|solika|taxi|tatitra-bus", "transport"],
  ["finday|aterineto mobile|wifi", "internet et téléphone"],
  ["rindrambaiko|lohahevitra|logiciel", "logiciels"],
  ["fitaovana (birao|ho an'ny birao)|papier|biraom-panjakana", "fournitures de bureau"],
  ["valisoa|loka|fanomezana ho an'ny mpiasa", "récompenses"],
  ["ao anatin'ny", "dans"],
  ["afaka", "dans"],
  ["hatramin'ny", "avant le"],
  ["alefaso amin'ny", "exporte en"],
  ["mitatitra", "rapport"],
];

/** Mots simples malagasy → français. */
const WORDS: Rule[] = [
  // Salutations / politesse
  ["salama", "bonjour"], ["miarahaba", "bonjour"], ["manahoana", "bonjour"], ["akory", "bonjour"],
  ["misaotra( betsaka| indrindra)?", "merci"], ["tsara( dia tsara)?", "parfait"], ["veloma", "merci"],
  ["fanampiana", "aide"], ["vonjeo", "aide"], ["aidio", "aide"],
  // Entités
  ["tetikasa", "projet"], ["tetik'asa", "projet"], ["tetikasa vaovao", "nouveau projet"], ["proje", "projet"],
  ["mpanjifa", "client"], ["mpanjifa vaovao", "nouveau client"], ["kliana", "client"],
  ["fakitira", "facture"], ["faktiora", "facture"], ["faktira", "facture"], ["fakturaa?", "facture"], ["taratasy fandoavana", "facture"],
  ["fandaniana", "dépenses"], ["saram-pandaniana", "dépenses"], ["lany", "dépenses"], ["lanja", "dépenses"],
  ["nandany", "j'ai dépensé"], ["mandany", "dépenser"], ["nividy", "j'ai acheté"], ["nandoa", "a payé"],
  ["fifanarahana", "contrat"], ["kaontra", "contrat"], ["fanekena", "contrat"],
  ["asa", "tâche"], ["andraikitra", "tâche"], ["raharaha", "tâche"], ["tolotra", "devis"], ["fandoavana", "paiement"], ["efa voaray", "reçu"], ["voaray", "reçu"], ["miandry", "en attente"], ["tohiny", "suivant"], ["manaraka", "suivant"], ["fanatanterahana", "livraison"],
  ["mpiasa", "salaires"], ["karama", "salaires"], ["tamba-bola", "acompte"], ["mialoha", "acompte"],
  // Analyses
  ["famintinana", "résumé"], ["fintina", "résumé"], ["mintiny", "résumé"], ["tatitra", "rapport"],
  ["fanadihadiana", "analyse"], ["tombony", "bénéfice"], ["vola", "argent"], ["sandam-bola", "bilan"],
  ["fitambaran-draharaha", "bilan"], ["hevitra", "conseil"], ["fanoloran-tena", "priorités"],
  ["tandremo", "alertes"], ["fampitandremana", "alertes"], ["maika", "urgent"],
  ["tara", "en retard"], ["mitaredretra", "en retard"], ["fahataran'ny", "retard"], ["fahatarana", "retard"],
  ["tapitra", "terminé"], ["vita", "terminé"], ["vitana", "terminé"], ["natsahatra", "pause"], ["mijanona", "pause"], ["foana", "annulé"],
  ["avancement", "avancement"], ["fandrosoana", "avancement"], ["fandehanana", "avancement"], ["dingana", "avancement"],
  ["fe-potoana", "échéance"], ["fanatitra", "livraison"], ["fanomezana", "livraison"],
  // Verbes d’action
  ["mamorona", "crée"], ["hamorona", "crée"], ["forony", "crée"], ["amorony", "crée"], ["manamboatra", "crée"], ["hanamboatra", "crée"], ["atombohy", "crée"], ["manomboka", "crée"],
  ["manampy", "ajoute"], ["hanampy", "ajoute"], ["ampio", "ajoute"], ["ampidiro", "ajoute"], ["asio", "ajoute"], ["asiana", "ajoute"], ["soraty", "note"],
  ["mamafa", "supprime"], ["hamafa", "supprime"], ["fafao", "supprime"], ["fafana", "supprime"], ["esory", "supprime"], ["esorina", "supprime"], ["asorio", "supprime"],
  ["manova", "modifie"], ["ovay", "modifie"], ["ovao", "modifie"], ["ahitsio", "modifie"],
  ["mamoaka", "exporte"], ["avoahy", "exporte"], ["avoaka", "exporte"], ["alaivo", "télécharge"], ["alaina", "télécharge"], ["tahirizo", "exporte"], ["alefaso", "exporte"],
  ["asehoy", "montre"], ["ampisehoy", "montre"], ["lazao", "montre"], ["hazavao", "explique"], ["jereo", "montre"], ["hijery", "montre"], ["tondroy", "montre"], ["lisitra", "liste"], ["rehetra", "tous"],
  ["nohamarinina", "confirme"], ["hamarino", "confirme"], ["marino", "confirme"],
  ["karohy", "recherche"], ["tadiavo", "recherche"], ["mikaroha", "recherche"], ["hikaroka", "recherche"], ["mitady", "recherche"], ["fikarohana", "recherche"],
  ["aterineto", "internet"], ["tranonkala", "internet"], ["tranokala", "internet"],
  // Questions
  ["inona", "quoi"], ["iza", "qui"], ["oviana", "quand"], ["aiza", "où"], ["nahoana", "pourquoi"],
  // Temps
  ["androany", "aujourd'hui"], ["omaly", "hier"], ["rahampitso", "demain"], ["tampitso", "demain"], ["rahatrizay", "après-demain"],
  ["herinandro", "semaine"], ["volana", "mois"], ["taona", "année"], ["andro", "jours"], ["isan'andro", "par jour"],
  ["tamin'ny", "le"], ["amin'ny", "le"],
  // Mois
  ["janoary", "janvier"], ["febroary", "février"], ["febroari", "février"], ["martsa", "mars"], ["aprily", "avril"], ["avrily", "avril"], ["mey", "mai"],
  ["jiona", "juin"], ["jona", "juin"], ["jolay", "juillet"], ["aogositra", "août"], ["septambra", "septembre"], ["oktobra", "octobre"], ["novambra", "novembre"], ["desambra", "décembre"],
  // Jours
  ["alatsinainy", "lundi"], ["talata", "mardi"], ["alarobia", "mercredi"], ["alakamisy", "jeudi"], ["zoma", "vendredi"], ["asabotsy", "samedi"], ["alahady", "dimanche"],
  // Monnaie
  ["ariary", "Ar"],
  // Divers
  ["vaovao", "nouveau"], ["farany", "dernier"], ["ankehitriny", "maintenant"], ["indrindra", ""], ["moa", ""], ["ve", ""], ["aho", ""], ["ho", ""], ["izy", ""], ["ianao", ""], ["ireo", "les"], ["ireto", "les"], ["ny", ""], ["sy", "et"], ["na", "ou"],
  ["mpanao", "client"], ["mpanome", "client"],
];

/** Anglais courant + synonymes français → mots-clés canoniques. */
const SYNONYMS: Rule[] = [
  ["invoices?|bills?|billing|facturation|factures? clients?", "facture"],
  ["unpaid|outstanding|dettes?|creances?|encours|restant dû|restant du|arrieres?", "impayée"],
  ["overdue|late|retardataires?|en souffrance", "en retard"],
  ["expenses?|spend(?:ing)?|spent|costs?|expenditures?|outgoings?|decaissements?|décaissements?|sorties?", "dépenses"],
  ["revenues?|income|earnings|sales|turnover|encaissements?|entrées d'argent|entrees d'argent", "revenus"],
  ["profit(ability)?|margin|marge nette", "rentabilité"],
  ["summary|overview|recap|recapitulatif|récapitulatif|point global|etat general|état général|en bref|dashboard", "résumé"],
  ["projects?|chantiers?|missions?|realisations?|réalisations?|travaux", "projet"],
  ["customers?|prospects?|acheteurs?|donneurs? d'ordre|partenaires?", "client"],
  ["tasks?|to-?dos?|taches? a faire|tâches? à faire|actions? a mener|actions? à mener", "tâche"],
  ["quotes?|estimates?|estimations?|offres? de prix|pro-?forma", "devis"],
  ["contracts?|agreements?|conventions?|engagements?", "contrat"],
  ["deposits?|advance|avance|arrhes", "acompte"],
  ["deadlines?|due dates?|dates? limites?|dates? butoirs?|delais?|délais?|echeances?|échéances?", "échéance"],
  ["delete|remove|erase|drop|retirer|enlever|effacer|jeter|virer", "supprime"],
  ["create|make|new|add|ajouter|creer|créer|inscrire|enregistrer|saisir", "crée"],
  ["export|download|save as|telecharger|télécharger|sortir en", "exporte"],
  ["report|compte[- ]rendu|dossier complet|rapport d'activite|rapport d'activité", "rapport"],
  ["search(?: for| the web)?|look up|google|chercher", "recherche"],
  ["how much|combien de|quel montant", "combien"],
  ["paid|settled|reglee?s?|réglée?s?|soldees?|soldé(?:e|s|es)?", "payée"],
  ["show|display|list|give me|montre-moi|montrez-moi|affiche(?:r)?|donne-moi|fais voir", "montre"],
  ["recurring|subscriptions?|subscription|standing orders?|fixed costs?|charges? fixes?|couts? fixes?|frais fixes|depenses? fixes?|dépenses? fixes?", "charges récurrentes"],
  ["next payments?|upcoming payments?|payment schedule|schedule of payments|echeancier|échéancier|payment plan", "prochain paiement"],
  ["balance due|remaining balance|reste du|reste dû|solde restant|solde du|solde dû", "solde à payer"],
  ["help|assist(?:ance)?|support|que peux tu|tu peux quoi|tu sers a quoi|tu sers à quoi", "aide"],
  ["thanks|thank you|thx|merci beaucoup|mille mercis", "merci"],
  ["hello|hi|hey|bonne journee|bonne journée|bonsoir", "bonjour"],
  ["cash flow|cashflow|tresorerie|trésorerie|liquidites|liquidités", "bilan"],
  ["bilan financier|situation financiere|situation financière|etat des finances|état des finances", "bilan"],
  ["(?:my |mes )?finances|financial situation|how am i doing|how is my business", "situation"],
  ["priorites|priorités|urgences?|alertes?|warnings?|a surveiller|à surveiller|points? d'attention", "alertes"],
  ["this month", "ce mois"], ["last month", "le mois dernier"], ["this year", "cette année"], ["last year", "l'année dernière"],
  ["this week", "cette semaine"], ["last week", "la semaine dernière"], ["today", "aujourd'hui"], ["tomorrow", "demain"], ["yesterday", "hier"],
  ["biggest|largest|plus gros(?:se)?s?|plus importants?|principaux", "plus gros"],
  ["best clients?|meilleurs? clients?|top clients?", "classement des clients"],
];

const compile = (rules: Rule[], boundaries: boolean) =>
  rules.map(([from, to]) => ({ re: new RegExp(boundaries ? `${L}(?:${from})${R}` : from, "giu"), to }));

const PH = compile(PHRASES, true);
const WD = compile(WORDS.sort((a, b) => b[0].length - a[0].length), true);
const SY = compile(SYNONYMS, true);

const NUM_MG: Record<string, number> = { iray: 1, isa: 1, roa: 2, telo: 3, efatra: 4, dimy: 5, enina: 6, fito: 7, valo: 8, sivy: 9, folo: 10, iraika: 1, roapolo: 20, telopolo: 30 };
const NUM_RE = Object.keys(NUM_MG).join("|");

/** Montants en malagasy : « 5 arivo » = 5 000, « 2 tapitrisa » = 2 000 000, « 3 alina » = 30 000, « 2 hetsy » = 200 000. */
function amounts(s: string) {
  const mult = (unit: string) => (/^arivo$/i.test(unit) ? 1_000 : /^alina$/i.test(unit) ? 10_000 : /^hetsy$/i.test(unit) ? 100_000 : 1_000_000);
  return s
    .replace(new RegExp(`${L}(${NUM_RE})\\s+(arivo|alina|hetsy|tapitrisa)${R}`, "giu"), (_, n: string, u: string) => `${NUM_MG[n.toLowerCase()] * mult(u)}`)
    .replace(new RegExp(`${L}(\\d+(?:[.,]\\d+)?)\\s*(arivo|alina|hetsy|tapitrisa)${R}`, "giu"), (_, n: string, u: string) => `${Math.round(parseFloat(n.replace(",", ".")) * mult(u))}`);
}

/** « roa andro » → « 2 jours », « telo herinandro » → « 3 semaines »… */
function durations(s: string) {
  return s.replace(new RegExp(`${L}(${NUM_RE})\\s+(andro|herinandro|volana)${R}`, "giu"), (_, n: string, u: string) => {
    const k = NUM_MG[n.toLowerCase()];
    const unit = /herinandro/i.test(u) ? "semaine" : /andro/i.test(u) ? "jour" : "mois";
    return `${k} ${unit}${unit === "mois" ? "" : "s"}`;
  });
}

/** Traduit le texte de l’utilisateur en français « canonique » avant l’analyse. */
export function toFrench(input: string): string {
  let s = amounts(input);
  s = durations(s);
  for (const { re, to } of PH) s = s.replace(re, to);
  for (const { re, to } of WD) s = s.replace(re, to);
  for (const { re, to } of SY) s = s.replace(re, to);
  return s.replace(/\b([\p{L}']{3,})(\s+\1\b)+/giu, "$1").replace(/\s+/g, " ").trim();
}
