import { money } from "../format";
import * as A from "./analysis";
import { isMalagasy } from "./chat";
import { norm, parseAmounts } from "./nlp";
import type { Pending, Reply } from "./engine";

/**
 * Mentor : accompagnement personnel et financier SANS modèle de langage externe.
 * Détection d’intention par lexiques (français, anglais, malagasy), conseils issus d’une bibliothèque
 * de méthodes reconnues, personnalisés avec les données réelles de l’utilisateur (revenus, dépenses, tâches).
 * Ce n’est pas un conseil financier, médical ou juridique professionnel.
 */

export type Lang = "fr" | "en" | "mg";
type L3 = Record<Lang, string>;

export function detectLang(original: string): Lang {
  if (isMalagasy(original)) return "mg";
  const n = norm(original);
  const en = (n.match(/\b(the|how|what|can|should|my|i|to|want|need|goal|save|saving|help|with|and|for|am|do|is|me)\b/g) ?? []).length;
  const fr = (n.match(/\b(le|la|les|je|mon|ma|mes|comment|pour|des|un|une|est|que|dois|veux|peux|et|de|du)\b/g) ?? []).length;
  return en > fr && en >= 2 ? "en" : "fr";
}

const pick = (l: Lang, o: L3) => o[l];

/* ------------------------------ Données personnelles ------------------------------ */

function monthKey(d: Date) { return d.toISOString().slice(0, 7); }

/** Moyennes des 3 derniers mois complets : encaissements et dépenses. */
export function cashflow(c: A.Ctx) {
  const keys: string[] = [];
  for (let i = 1; i <= 3; i++) { const d = new Date(Date.UTC(c.today.getFullYear(), c.today.getMonth() - i, 1)); keys.push(monthKey(d)); }
  const inc = keys.map((k) => c.data.payments.filter((p) => (p.paid_on ?? "").startsWith(k)).reduce((s, p) => s + p.amount, 0));
  const out = keys.map((k) => c.data.expenses.filter((e) => (e.spent_on ?? "").startsWith(k)).reduce((s, e) => s + e.amount, 0));
  const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  return { income: avg(inc), spend: avg(out), hasData: inc.some((x) => x > 0) || out.some((x) => x > 0) };
}

/* ------------------------------ Détection ------------------------------ */

const GOAL = /\b(objectif|goal|economis\w*|epargn\w*|sauvegard\w*|saving|save|atteindre|reach|achieve|hanangona|hitahiry|tahiry|tanjona|hividy|acheter|buy|afford|financer|constituer)\b/;
const DURATION = /(\d+(?:[.,]\d+)?)\s*(mois|months?|volana|ans?|annees?|years?|taona|semaines?|weeks?|herinandro)/;
const BUDGET = /\b(budget|50\/30\/20|reste a vivre|depenser moins|reduire (mes )?depenses|spend less|cut costs|lany be loatra|mampihena (ny )?(lany|fandaniana)|fandaniana be loatra)\b/;
const DEBT = /\b(dettes?|debt|trosa|credit|emprunt|loan|rembours\w* (mon|ma|mes))\b/;
const EMERGENCY = /\b(fonds d'urgence|epargne de precaution|emergency fund|rainy day|vola vonjy|tahiry vonjy|matelas)\b/;
const HABIT = /\b(habitudes?|habits?|routine|fahazarana|discipline|constance|consistency|regularite)\b/;
const TIME = /\b(productiv\w*|procrastin\w*|focus|concentration|gestion du temps|gerer (mieux )?(mon|le|ma) (temps|journee)|mieux gerer|time management|manage my time|prioriser|prioritize|overwhelm\w*|debord\w*|trop de taches|asa be loatra|mandaniana fotoana|fitantanana ny fotoana)\b/;
const DECISION = /\b(decisions?|decider|choisir|hesit\w*|should i|hanapa-kevitra|safidy|dois[- ]je (accepter|prendre|investir|acheter|quitter|augmenter|baisser|choisir|changer|commencer|arreter))\b/;
const MOTIV = /\b(motivation|demotiv\w*|decourag\w*|burn ?out|epuis\w*|fatigu\w*|stress\w*|anxie\w*|tired|exhausted|discouraged|sosotra|reraka|ketraka|kivy|tsy misy hery|tsy mahay)\b/;
const PRICING = /\b(mes tarifs|mon tarif|tarification|augmenter mes prix|combien facturer|negocier|pricing|my rates|raise my prices|vidiny (ho an'ny|amin'ny) asa|ahoana ny fametrahana vidiny)\b/;
const MENTOR = /\b(mentor|coach|coaching|conseils?|advice|torohevitra|toro-hevitra|aide[- ]moi a|help me (grow|improve|plan)|developpement personnel|personal development|self[- ]improvement|fampandrosoana)\b/;
const GROW = /\b(gagner plus|devenir riche|plus riche|get rich|make more money|earn more|become rich|hahazo vola be|hanambola|hampitombo ny vola|developper mon (activite|business|entreprise)|grow my (business|income)|hampitombo (ny )?(vola miditra|asa)|augmenter mes revenus|plus de clients|more clients|trouver des clients)\b/;

const fixNums = (s: string) => s.replace(/(?<=\d),(?=\d{3}(?!\d))/g, " ");

export function isCoach(original: string, prev?: { intent?: string; amount?: number }): boolean {
  const t = norm(original);
  if (prev?.intent === "goal" && prev.amount && DURATION.test(t)) return true;
  const amounts = parseAmounts(fixNums(original));
  if (GOAL.test(t) && (DURATION.test(t) || (amounts.length && /\b(atteindre|reach|comment|how|ahoana|economiser|epargner|save|hanangona|hitahiry|achieve)\b/.test(t)))) return true;
  return [BUDGET, DEBT, EMERGENCY, HABIT, TIME, DECISION, MOTIV, PRICING, MENTOR, GROW].some((r) => r.test(t));
}

/* ------------------------------ Réponses ------------------------------ */

const DISCLAIMER: L3 = {
  fr: "_Ce sont des repères généraux, pas un avis financier ou professionnel. Pour une décision importante, consultez un spécialiste._",
  en: "_These are general guidelines, not professional financial advice. For a major decision, consult a specialist._",
  mg: "_Torohevitra ankapobeny ireo, fa tsy fanoloran-kevitra ara-bola na ara-pitsaboana. Raha lehibe ny fanapahan-kevitra dia mangataha manam-pahaizana._",
};

function followUps(l: Lang, topic: "goal" | "budget" | "time" | "habit" | "decision" | "mind" | "work" | "menu"): string[] {
  const m: Record<string, L3[]> = {
    goal: [{ fr: "Comment économiser 5 000 000 Ar en 8 mois ?", en: "How to save 5,000,000 Ar in 8 months?", mg: "Ahoana ny hanangona 5 000 000 Ar ao anatin'ny 8 volana?" }, { fr: "Aide-moi à réduire mes dépenses", en: "Help me cut my spending", mg: "Ampio aho hampihena ny lany" }],
    budget: [{ fr: "Analyse mes dépenses du mois", en: "Analyse my spending this month", mg: "Fakafakao ny lany amin'ity volana ity" }, { fr: "Comment constituer un fonds d'urgence ?", en: "How do I build an emergency fund?", mg: "Ahoana ny fananganana tahiry vonjy?" }],
    time: [{ fr: "Quelles tâches sont en retard ?", en: "Which tasks are late?", mg: "Inona avy ny asa tara?" }, { fr: "Comment bâtir de bonnes habitudes ?", en: "How do I build good habits?", mg: "Ahoana ny fananganana fahazarana tsara?" }],
    habit: [{ fr: "Comment mieux gérer mon temps ?", en: "How can I manage my time better?", mg: "Ahoana ny fitantanana tsara ny fotoana?" }, { fr: "Je manque de motivation", en: "I'm lacking motivation", mg: "Reraka sy kivy aho" }],
    decision: [{ fr: "Comment fixer mes tarifs ?", en: "How should I set my rates?", mg: "Ahoana ny fametrahana ny vidiko?" }, { fr: "Fais un résumé de ma situation", en: "Give me a summary of my situation", mg: "Ataovy ny famintinana ny toe-draharahako" }],
    mind: [{ fr: "Comment mieux gérer mon temps ?", en: "How can I manage my time better?", mg: "Ahoana ny fitantanana tsara ny fotoana?" }, { fr: "Quelles tâches dois-je faire aujourd'hui ?", en: "What should I do today?", mg: "Inona no tokony hataoko anio?" }],
    work: [{ fr: "Quels clients me rapportent le plus ?", en: "Which clients bring in the most?", mg: "Iza amin'ny mpanjifa no mitondra vola betsaka?" }, { fr: "Comment fixer mes tarifs ?", en: "How should I set my rates?", mg: "Ahoana ny fametrahana ny vidiko?" }],
    menu: [{ fr: "Comment économiser 3 000 000 Ar en 6 mois ?", en: "How to save 3,000,000 Ar in 6 months?", mg: "Ahoana ny hanangona 3 000 000 Ar ao anatin'ny 6 volana?" }, { fr: "Comment mieux gérer mon temps ?", en: "How can I manage my time better?", mg: "Ahoana ny fitantanana tsara ny fotoana?" }, { fr: "J'hésite sur une décision", en: "I'm torn about a decision", mg: "Misalasala amin'ny fanapahan-kevitra aho" }],
  };
  return (m[topic] ?? m.menu).map((x) => x[l]);
}

const webTip = (l: Lang, q: string) => ({ fr: `Recherche web : ${q}`, en: `Recherche web : ${q}`, mg: `Recherche web : ${q}` })[l];

export function coachReply(original: string, c: A.Ctx, prev?: { intent?: string; amount?: number }): Reply | null {
  const t = norm(original);
  const l = detectLang(original);
  const cur = c.currency;
  const name = c.name;
  const flow = cashflow(c);
  const surplus = flow.income - flow.spend;
  const lateTasks = c.data.tasks.filter((x) => x.status !== "done" && x.due_date && x.due_date < c.today.toISOString().slice(0, 10)).length;
  const todayIso = c.today.toISOString().slice(0, 10);
  const dueToday = c.data.tasks.filter((x) => x.status !== "done" && x.due_date === todayIso).length;
  const data = flow.hasData;
  const ctx = (intent: string, amount?: number) => ({ intent, ...(amount ? { amount } : {}) });

  /* ----- 1. Objectif financier chiffré ----- */
  const amounts = parseAmounts(fixNums(original)).filter((a) => !DURATION.test(norm(a.match)) );
  const dur = t.match(DURATION);
  const followDur = !!dur && prev?.intent === "goal" && !!prev.amount && !amounts.length;
  if ((GOAL.test(t) || followDur) && (dur || amounts.length)) {
    const target = (amounts.find((a) => a.hasUnit || a.value >= 10000) ?? amounts[0])?.value ?? prev?.amount;
    if (target && target > 0) {
      if (!dur) {
        return {
          text: pick(l, {
            fr: `Objectif de **${money(target, cur)}** noté 🎯. **En combien de temps** voulez-vous l'atteindre ? (par exemple « en 8 mois » ou « en 2 ans »). Je calculerai l'effort mensuel et je le comparerai à vos revenus et dépenses réels.`,
            en: `Goal of **${money(target, cur)}** noted 🎯. **How long** do you want to take (e.g. "in 8 months" or "in 2 years")? I'll work out the monthly effort and compare it with your real income and spending.`,
            mg: `Voasoratra ny tanjona **${money(target, cur)}** 🎯. **Ao anatin'ny fotoana ohatrinona** no tianao hahatratrarana azy? (ohatra « ao anatin'ny 8 volana » na « 2 taona »). Hakajiko ny vola ilaina isam-bolana ary hampitahaina amin'ny vola miditra sy lany marina.`,
          }),
          suggestions: [pick(l, { fr: `Comment économiser ${money(target, cur)} en 6 mois ?`, en: `How to save ${money(target, cur)} in 6 months?`, mg: `Ahoana ny hanangona ${money(target, cur)} ao anatin'ny 6 volana?` }), pick(l, { fr: `Comment économiser ${money(target, cur)} en 12 mois ?`, en: `How to save ${money(target, cur)} in 12 months?`, mg: `Ahoana ny hanangona ${money(target, cur)} ao anatin'ny 12 volana?` }), pick(l, { fr: `Comment économiser ${money(target, cur)} en 24 mois ?`, en: `How to save ${money(target, cur)} in 24 months?`, mg: `Ahoana ny hanangona ${money(target, cur)} ao anatin'ny 24 volana?` })],
          context: ctx("goal", target),
        };
      }
      const n = parseFloat(dur[1].replace(",", "."));
      const unit = dur[2];
      const months = /^(an|annee|year|taona)/.test(unit) ? n * 12 : /^(semaine|week|herinandro)/.test(unit) ? n / 4.345 : n;
      const m = Math.max(1, Math.round(months));
      const perMonth = target / m;
      const perWeek = target / (m * 4.345);
      const perDay = target / (m * 30.4);
      const end = new Date(c.today); end.setMonth(end.getMonth() + m);
      const endIso = end.toISOString().slice(0, 10);
      const pct = flow.income > 0 ? Math.round((perMonth / flow.income) * 100) : null;
      let verdict: string;
      if (!data) verdict = pick(l, { fr: "Je n'ai pas encore assez d'historique (3 mois de paiements et de dépenses) pour juger la faisabilité : enregistrez vos entrées et sorties et je pourrai être précis.", en: "I don't have enough history yet (3 months of payments and expenses) to judge feasibility: keep recording your income and spending and I'll be precise.", mg: "Mbola tsy ampy ny tantara (3 volana fandoavana sy lany) hamaritana raha azo atao: ataovy ao ny vola miditra sy mivoaka dia ho mazava kokoa aho." });
      else if (surplus >= perMonth) verdict = pick(l, { fr: `✅ **Réaliste** : vous dégagez en moyenne **${money(surplus, cur)}/mois** (revenus ${money(flow.income, cur)} − dépenses ${money(flow.spend, cur)}), soit plus que l'effort demandé${pct ? ` (≈ ${pct} % de vos revenus)` : ""}.`, en: `✅ **Realistic**: you free up about **${money(surplus, cur)}/month** (income ${money(flow.income, cur)} − spending ${money(flow.spend, cur)}), more than the effort required${pct ? ` (≈ ${pct}% of your income)` : ""}.`, mg: `✅ **Azo atao**: mijanona eo amin'ny **${money(surplus, cur)}/volana** ny sisa (miditra ${money(flow.income, cur)} − lany ${money(flow.spend, cur)}), mihoatra noho ny ilaina${pct ? ` (≈ ${pct} % ny vola miditra)` : ""}.` });
      else if (surplus > 0) verdict = pick(l, { fr: `⚠️ **Serré** : vous dégagez ≈ **${money(surplus, cur)}/mois**, il manque ≈ **${money(perMonth - surplus, cur)}/mois**. Allongez le délai à ≈ **${Math.ceil(target / surplus)} mois**, ou réduisez les dépenses / augmentez les revenus de cet écart.`, en: `⚠️ **Tight**: you free up ≈ **${money(surplus, cur)}/month**, short by ≈ **${money(perMonth - surplus, cur)}/month**. Extend the deadline to ≈ **${Math.ceil(target / surplus)} months**, or cut spending / raise income by that gap.`, mg: `⚠️ **Henjana**: ≈ **${money(surplus, cur)}/volana** ny sisa, tsy ampy ≈ **${money(perMonth - surplus, cur)}/volana**. Alavirio ho ≈ **${Math.ceil(target / surplus)} volana** ny fe-potoana, na ampihenao ny lany / ampitomboy ny vola miditra.` });
      else verdict = pick(l, { fr: `🔴 **Pas encore possible tel quel** : vos dépenses (${money(flow.spend, cur)}) dépassent vos encaissements moyens (${money(flow.income, cur)}). Commencez par équilibrer le budget, puis lancez l'épargne.`, en: `🔴 **Not feasible as is**: spending (${money(flow.spend, cur)}) exceeds average income (${money(flow.income, cur)}). Balance the budget first, then start saving.`, mg: `🔴 **Tsy mbola azo atao toy izao**: mihoatra ny vola miditra (${money(flow.income, cur)}) ny lany (${money(flow.spend, cur)}). Ampitovy aloha ny budget, vao manomboka mitahiry.` });
      const text = pick(l, {
        fr: `## 🎯 Plan pour atteindre ${money(target, cur)} en ${m} mois\n\n- **Par mois** : ${money(perMonth, cur)}\n- **Par semaine** : ${money(perWeek, cur)}\n- **Par jour** : ${money(perDay, cur)}\n\n${verdict}\n\n**Méthode**\n1. **Payez-vous d'abord** : programmez un virement/dépôt dès l'encaissement, avant de dépenser.\n2. **Mettez-le à part** (compte ou portefeuille mobile séparé) pour ne pas le toucher.\n3. **Suivez-le chaque semaine** dans Orbit (Épargne) et ajustez.\n\nJe peux créer cet objectif dans Orbit : « ${money(target, cur)} d'ici ${endIso} ».\n\n${DISCLAIMER.fr}\n\n**Voulez-vous que je crée cet objectif d'épargne ?**`,
        en: `## 🎯 Plan to reach ${money(target, cur)} in ${m} months\n\n- **Per month**: ${money(perMonth, cur)}\n- **Per week**: ${money(perWeek, cur)}\n- **Per day**: ${money(perDay, cur)}\n\n${verdict}\n\n**Method**\n1. **Pay yourself first**: set up a transfer/deposit as soon as money comes in, before spending.\n2. **Keep it apart** (separate account or mobile wallet) so you don't touch it.\n3. **Review weekly** in Orbit (Savings) and adjust.\n\nI can create this goal in Orbit: "${money(target, cur)} by ${endIso}".\n\n${DISCLAIMER.en}\n\n**Shall I create this savings goal?**`,
        mg: `## 🎯 Drafitra hahatratrarana ${money(target, cur)} ao anatin'ny ${m} volana\n\n- **Isam-bolana**: ${money(perMonth, cur)}\n- **Isan'herinandro**: ${money(perWeek, cur)}\n- **Isan'andro**: ${money(perDay, cur)}\n\n${verdict}\n\n**Fomba**\n1. **Mitahiry aloha** alohan'ny handany: apetraka ho azy ny vola hotahirizina raha vao miditra ny vola.\n2. **Asaivo ao amin'ny toerana hafa** (kaonty na mobile money hafa) mba tsy ho tsapaina.\n3. **Jereo isan'herinandro** ao amin'ny Orbit (Épargne) ary ovao raha ilaina.\n\nAzoko amboarina ao amin'ny Orbit ity tanjona ity: « ${money(target, cur)} hatramin'ny ${endIso} ».\n\n${DISCLAIMER.mg}\n\n**Tianao ve ny hamoronako ity tanjona fitahirizana ity?**`,
      });
      const goalName = (/(voiture|car|auto|vehicule)/.test(t) ? "Voiture" : /(maison|house|trano)/.test(t) ? "Maison" : /(terrain|tany)/.test(t) ? "Terrain" : /(moto)/.test(t) ? "Moto" : /(voyage|trip|travel|dia)/.test(t) ? "Voyage" : /(ordinateur|laptop|pc)/.test(t) ? "Ordinateur" : /(urgence|emergency|vonjy)/.test(t) ? "Fonds d'urgence" : /(business|entreprise|asa)/.test(t) ? "Business" : "Mon objectif");
      const pending: Pending = { kind: "create", entity: "savings_goals", values: { name: goalName, target_amount: target, target_date: endIso, note: `Plan : ${money(perMonth, cur)}/mois` }, label: `objectif d'épargne « ${goalName} »` };
      return { text, suggestions: ["Oui, confirmer", "Non, annuler"], pending, context: ctx("goal", target) };
    }
  }

  /* ----- 2. Fonds d'urgence ----- */
  if (EMERGENCY.test(t)) {
    const goal = data ? flow.spend * 3 : 0;
    return {
      text: pick(l, {
        fr: `## 🛟 Constituer un fonds d'urgence\n\n**Règle de base** : mettre de côté **3 à 6 mois de dépenses** essentielles — davantage si vos revenus sont irréguliers (freelance, projets).\n${data ? `\nSelon vos dépenses moyennes (${money(flow.spend, cur)}/mois), visez **${money(goal, cur)}** pour 3 mois et **${money(flow.spend * 6, cur)}** pour 6 mois.\n` : ""}\n**Étapes**\n1. Premier palier : **1 mois** de dépenses.\n2. Épargnez un petit montant fixe **dès chaque encaissement** (même 5–10 %).\n3. Gardez-le **liquide et séparé** ; ne l'utilisez que pour une vraie urgence.\n4. Reconstituez-le après usage.\n\n${DISCLAIMER.fr}`,
        en: `## 🛟 Building an emergency fund\n\n**Core rule**: set aside **3–6 months of essential expenses** — more if your income is irregular (freelance, projects).\n${data ? `\nBased on your average spending (${money(flow.spend, cur)}/month), aim for **${money(goal, cur)}** for 3 months and **${money(flow.spend * 6, cur)}** for 6.\n` : ""}\n**Steps**\n1. First milestone: **1 month** of expenses.\n2. Save a small fixed amount **every time money comes in** (even 5–10%).\n3. Keep it **liquid and separate**; use it only for a real emergency.\n4. Rebuild it after use.\n\n${DISCLAIMER.en}`,
        mg: `## 🛟 Fananganana tahiry vonjy\n\n**Fitsipika fototra**: tahirizo ny **lany ilaina mandritra ny 3 ka hatramin'ny 6 volana** — ambonimbony kokoa raha tsy miova ny vola miditra (asa an-tsehatra, tetikasa).\n${data ? `\nAraka ny lany antonony (${money(flow.spend, cur)}/volana), tanjony ny **${money(goal, cur)}** ho an'ny 3 volana ary **${money(flow.spend * 6, cur)}** ho an'ny 6 volana.\n` : ""}\n**Dingana**\n1. Dingana voalohany: **1 volana** amin'ny lany.\n2. Mitahiry vola kely raikitra **isaky ny miditra ny vola** (na 5–10 % aza).\n3. Tazomy **mora alaina fa misaraka** ary ampiasao raha vonjy marina ihany.\n4. Averina fenoina aorian'ny fampiasana.\n\n${DISCLAIMER.mg}`,
      }),
      suggestions: followUps(l, "goal"), context: ctx("emergency"),
    };
  }

  /* ----- 3. Dettes ----- */
  if (DEBT.test(t)) {
    return {
      text: pick(l, {
        fr: `## 💳 Sortir des dettes\n\n1. **Listez tout** : créancier, montant, taux, mensualité minimum.\n2. Choisissez une méthode :\n   - **Avalanche** : payer d'abord la dette au **taux le plus élevé** → moins d'intérêts au total.\n   - **Boule de neige** : payer d'abord la **plus petite** dette → victoires rapides, motivation.\n3. Payez le **minimum partout** et mettez tout le surplus sur la dette ciblée.\n4. **Évitez d'en contracter de nouvelles** pendant ce temps ; négociez un étalement avec le créancier si besoin.\n${data && surplus > 0 ? `\nD'après vos 3 derniers mois, vous pouvez consacrer ≈ **${money(surplus, cur)}/mois** au remboursement.\n` : ""}\n${DISCLAIMER.fr}`,
        en: `## 💳 Getting out of debt\n\n1. **List everything**: lender, amount, rate, minimum payment.\n2. Pick a method:\n   - **Avalanche**: pay the **highest-rate** debt first → least interest overall.\n   - **Snowball**: pay the **smallest** debt first → quick wins, motivation.\n3. Pay the **minimum on all**, put every extra on the targeted debt.\n4. **Avoid new debt** meanwhile; negotiate a repayment plan if needed.\n${data && surplus > 0 ? `\nBased on your last 3 months, you can put ≈ **${money(surplus, cur)}/month** towards repayment.\n` : ""}\n${DISCLAIMER.en}`,
        mg: `## 💳 Fivoahana amin'ny trosa\n\n1. **Soraty daholo**: iza no trosana, habeny, tahan'ny interest, ny farafahakeliny isam-bolana.\n2. Fidio ny fomba:\n   - **Avalanche**: aloavy aloha ny trosa **interest ambony indrindra** → latsaka ny interest ankapobeny.\n   - **Snowball**: aloavy aloha ny **kely indrindra** → fandresena haingana, mampitombo hery.\n3. Aloavy ny **farafahakeliny rehetra**, ary ny sisa dia ataovy amin'ny trosa kendrena.\n4. **Aza mamorona trosa vaovao** mandritra izany; mifanehera amin'ny mpampira-bola raha ilaina ny fanalavana.\n${data && surplus > 0 ? `\nAraka ny 3 volana farany, azonao atokana ≈ **${money(surplus, cur)}/volana** amin'ny famerenana.\n` : ""}\n${DISCLAIMER.mg}`,
      }),
      suggestions: followUps(l, "budget"), context: ctx("debt"),
    };
  }

  /* ----- 4. Budget / réduire les dépenses ----- */
  if (BUDGET.test(t)) {
    const inc = flow.income;
    return {
      text: pick(l, {
        fr: `## 📊 Un budget simple (50 / 30 / 20)\n\n- **50 % besoins** (loyer, nourriture, transport, charges)\n- **30 % envies** (loisirs, restaurants, achats plaisir)\n- **20 % épargne / dettes**\n${data && inc > 0 ? `\nAppliqué à vos revenus moyens (${money(inc, cur)}/mois) : besoins ≈ ${money(inc * 0.5, cur)}, envies ≈ ${money(inc * 0.3, cur)}, épargne ≈ ${money(inc * 0.2, cur)}. Vos dépenses réelles : **${money(flow.spend, cur)}** (${Math.round((flow.spend / inc) * 100)} % des revenus).\n` : ""}\n**Pour réduire**\n1. Repérez vos **3 plus grosses catégories** (Finances → Dépenses).\n2. Coupez d'abord les **abonnements inutilisés**.\n3. Fixez un **plafond par catégorie**, et regardez-le chaque semaine.\n4. Règle des **24 h** avant tout achat non essentiel.\n\nOrbit vous **prévient par notification** quand vos dépenses du mois sont anormalement élevées.\n\n${DISCLAIMER.fr}`,
        en: `## 📊 A simple budget (50 / 30 / 20)\n\n- **50% needs** (rent, food, transport, bills)\n- **30% wants** (leisure, eating out, treats)\n- **20% savings / debt**\n${data && inc > 0 ? `\nApplied to your average income (${money(inc, cur)}/month): needs ≈ ${money(inc * 0.5, cur)}, wants ≈ ${money(inc * 0.3, cur)}, savings ≈ ${money(inc * 0.2, cur)}. Your actual spending: **${money(flow.spend, cur)}** (${Math.round((flow.spend / inc) * 100)}% of income).\n` : ""}\n**To cut costs**\n1. Find your **3 biggest categories** (Finances → Expenses).\n2. Cancel **unused subscriptions** first.\n3. Set a **cap per category** and review it weekly.\n4. **24-hour rule** before any non-essential purchase.\n\nOrbit **sends you a notification** when this month's spending is unusually high.\n\n${DISCLAIMER.en}`,
        mg: `## 📊 Budget tsotra (50 / 30 / 20)\n\n- **50 % ilaina** (hofan-trano, sakafo, fitaterana, fandoavana)\n- **30 % faniriana** (fialam-boly, restaurant, fanomezana tena)\n- **20 % fitahirizana / trosa**\n${data && inc > 0 ? `\nAmin'ny vola miditra antonony (${money(inc, cur)}/volana): ilaina ≈ ${money(inc * 0.5, cur)}, faniriana ≈ ${money(inc * 0.3, cur)}, fitahirizana ≈ ${money(inc * 0.2, cur)}. Ny lany marina: **${money(flow.spend, cur)}** (${Math.round((flow.spend / inc) * 100)} % ny vola miditra).\n` : ""}\n**Hampihenana ny lany**\n1. Jereo ny **sokajy 3 lehibe indrindra** (Finances → Dépenses).\n2. Esory aloha ny **abonnement tsy ampiasaina**.\n3. Manaova **fetra isaky ny sokajy** ary jereo isan'herinandro.\n4. Fitsipika **24 ora** alohan'ny fividianana tsy ilaina.\n\nIty Orbit ity dia **mampandre amin'ny notification** raha be loatra ny lany amin'ny volana.\n\n${DISCLAIMER.mg}`,
      }),
      suggestions: followUps(l, "budget"), context: ctx("budget"),
    };
  }

  /* ----- 5. Tarifs / développer l'activité ----- */
  if (PRICING.test(t) || GROW.test(t)) {
    return {
      text: pick(l, {
        fr: `## 💼 Fixer ses tarifs et développer son activité\n\n**Tarifs**\n1. Partez de votre **coût réel** : dépenses mensuelles + épargne cible + impôts/charges, divisés par vos heures facturables (≈ 60 % de vos heures).\n2. Facturez la **valeur apportée** au client, pas seulement le temps passé.\n3. Proposez **3 offres** (base / standard / premium) : le client compare au lieu de négocier le prix.\n4. Demandez un **acompte** (30–50 %) et un échéancier clair — Orbit génère les factures de tranche pour vous.\n5. **Augmentez vos prix** de 5–10 % pour chaque nouveau client tant qu'ils acceptent sans hésiter.\n\n**Développer**\n- Relancez vos **anciens clients** (le moins cher à acquérir).\n- Demandez un **témoignage** après chaque projet réussi.\n- Concentrez-vous sur **un créneau** précis plutôt que tout faire.\n${data ? `\nVos dépenses moyennes sont de ${money(flow.spend, cur)}/mois : c'est votre **seuil de rentabilité** minimum à couvrir chaque mois.\n` : ""}\n${DISCLAIMER.fr}`,
        en: `## 💼 Setting your rates and growing your business\n\n**Rates**\n1. Start from your **real cost**: monthly expenses + target savings + taxes, divided by your billable hours (≈ 60% of your hours).\n2. Charge for the **value delivered**, not just time spent.\n3. Offer **3 packages** (basic / standard / premium): clients compare instead of haggling.\n4. Ask for a **deposit** (30–50%) and a clear schedule — Orbit generates instalment invoices for you.\n5. **Raise prices** 5–10% with each new client while they accept without hesitation.\n\n**Growth**\n- Re-engage **past clients** (cheapest to win).\n- Ask for a **testimonial** after each successful project.\n- Focus on **one niche** rather than doing everything.\n${data ? `\nYour average spending is ${money(flow.spend, cur)}/month: that's your minimum **break-even** to cover each month.\n` : ""}\n${DISCLAIMER.en}`,
        mg: `## 💼 Fametrahana vidiny sy fampandrosoana ny asa\n\n**Vidiny**\n1. Atombohy amin'ny **vidin'ny tena marina**: lany isam-bolana + tahiry kendrena + hetra, zarao amin'ny ora azo alefa faktiora (≈ 60 % amin'ny oranao).\n2. Alefaso ny faktiora araka ny **sanda omena** ny mpanjifa, fa tsy ny fotoana laniana ihany.\n3. Manolora **safidy 3** (fototra / antonony / premium): mampitaha ny mpanjifa fa tsy mifanditra vidiny.\n4. Angataho **vola mialoha** (30–50 %) sy fandaharam-pandoavana mazava — ny Orbit no mamorona ny faktiora isaky ny tranche.\n5. **Ampitomboy** 5–10 % ny vidiny isaky ny mpanjifa vaovao raha ekeny tsy misalasala.\n\n**Fampandrosoana**\n- Antsoy indray ny **mpanjifa taloha** (lafo tsy dia lafo indrindra hahazoana).\n- Angataho **fijoroana ho vavolombelona** aorian'ny tetikasa nahomby.\n- Mifantoha amin'ny **sehatra iray** fa tsy manao zavatra rehetra.\n${data ? `\nNy lanynao antonony dia ${money(flow.spend, cur)}/volana: izany no **fetra farafahakeliny** tsy maintsy tratrarina isaky ny volana.\n` : ""}\n${DISCLAIMER.mg}`,
      }),
      suggestions: followUps(l, "work"), context: ctx("work"),
    };
  }

  /* ----- 6. Habitudes ----- */
  if (HABIT.test(t)) {
    return {
      text: pick(l, {
        fr: `## 🌱 Construire de bonnes habitudes\n\n1. **Commencez minuscule** : 2 minutes par jour suffisent au début (la régularité compte plus que l'intensité).\n2. **Accrochez-la à une habitude existante** : « Après mon café, je note mes dépenses du jour ».\n3. **Rendez-la évidente** : rappel dans Orbit, objet visible.\n4. **Suivez votre série** : ne **jamais manquer deux fois** de suite.\n5. **Récompensez-vous** tout de suite après.\n\n**Idées d'habitudes financières** : noter chaque dépense, revue hebdomadaire 10 min (dimanche), virement automatique vers l'épargne, relancer les factures le même jour de chaque semaine.\n${dueToday ? `\nAujourd'hui vous avez **${dueToday} tâche(s)** à terminer — un bon point de départ pour votre routine.\n` : ""}\nPour être rappelé, créez une tâche récurrente ou activez les notifications d'Orbit.`,
        en: `## 🌱 Building good habits\n\n1. **Start tiny**: 2 minutes a day is enough at first (consistency beats intensity).\n2. **Anchor it to an existing habit**: "After my coffee, I log today's spending".\n3. **Make it obvious**: a reminder in Orbit, a visible cue.\n4. **Track your streak**: **never miss twice** in a row.\n5. **Reward yourself** right after.\n\n**Money-habit ideas**: log every expense, a 10-minute weekly review (Sunday), automatic transfer to savings, chase invoices on the same weekday each week.\n${dueToday ? `\nToday you have **${dueToday} task(s)** to finish — a good anchor for your routine.\n` : ""}\nTo be reminded, create a task or turn on Orbit notifications.`,
        mg: `## 🌱 Fananganana fahazarana tsara\n\n1. **Atombohy kely**: 2 minitra isan'andro dia ampy aloha (ny fitoviana no mihoatra noho ny hamafiny).\n2. **Ampifandraiso amin'ny fahazarana efa misy**: « Aorian'ny kafe dia soratako ny lanin'ny andro ».\n3. **Ataovy hita**: fampahatsiahivana ao amin'ny Orbit, famantarana hita maso.\n4. **Arahy ny andiany**: **aza tsy hanao indroa misesy**.\n5. **Valio tena** avy hatrany aorian'izany.\n\n**Hevitra momba ny vola**: manoratra ny lany rehetra, fandinihana 10 minitra isan'herinandro (Alahady), fampidirana ho azy ho amin'ny tahiry, fampahatsiahivana faktiora amin'ny andro iray isan'herinandro.\n${dueToday ? `\nAnio dia misy **asa ${dueToday}** hovitaina — fototra tsara ho an'ny fahazarana.\n` : ""}\nMba ho voatsiaro, mamoròna asa na ampiasao ny notification an'ny Orbit.`,
      }),
      suggestions: followUps(l, "habit"), context: ctx("habit"),
    };
  }

  /* ----- 7. Gestion du temps / productivité ----- */
  if (TIME.test(t)) {
    return {
      text: pick(l, {
        fr: `## ⏱️ Mieux gérer son temps\n\n1. **3 priorités par jour** maximum (la « règle des 3 ») : ce qui, fait aujourd'hui, rend le reste plus facile.\n2. **Bloc de concentration** : 25–50 min sans téléphone (méthode Pomodoro), puis 5–10 min de pause.\n3. **Faites d'abord le plus difficile** le matin (« manger la grenouille »).\n4. **Règle des 2 minutes** : si ça prend moins de 2 min, faites-le tout de suite.\n5. **Planifiez dans le calendrier** (la vue Planning d'Orbit affiche vos tâches heure par heure) plutôt qu'une liste infinie.\n6. **Dites non** ou reportez ce qui ne sert pas vos objectifs.\n\n**Votre situation** : ${lateTasks ? `**${lateTasks} tâche(s) en retard** — traitez d'abord la plus ancienne ou la plus rentable, et replanifiez ou supprimez le reste.` : "aucune tâche en retard 👏"}${dueToday ? ` ${dueToday} à terminer aujourd'hui.` : ""}\n\nDites « Quelles tâches sont en retard ? » et je vous les liste.`,
        en: `## ⏱️ Managing your time better\n\n1. **Max 3 priorities a day** ("rule of 3"): what, done today, makes the rest easier.\n2. **Focus blocks**: 25–50 min with no phone (Pomodoro), then a 5–10 min break.\n3. **Do the hardest thing first** in the morning ("eat the frog").\n4. **2-minute rule**: if it takes under 2 minutes, do it now.\n5. **Schedule it in the calendar** (Orbit's Planning view shows your tasks hour by hour) instead of an endless list.\n6. **Say no** to, or postpone, what doesn't serve your goals.\n\n**Your situation**: ${lateTasks ? `**${lateTasks} overdue task(s)** — tackle the oldest or most profitable first, then reschedule or drop the rest.` : "no overdue tasks 👏"}${dueToday ? ` ${dueToday} to finish today.` : ""}\n\nAsk "Which tasks are late?" and I'll list them.`,
        mg: `## ⏱️ Fitantanana tsara ny fotoana\n\n1. **Laharam-pahamehana 3 isan'andro** raha be indrindra: izay raha vita anio dia mahamora ny sisa.\n2. **Fotoana fifantohana**: 25–50 minitra tsy misy finday (Pomodoro), avy eo fitsaharana 5–10 minitra.\n3. **Atao aloha ny sarotra indrindra** amin'ny maraina.\n4. **Fitsipika 2 minitra**: raha latsaka 2 minitra ny asa dia atao avy hatrany.\n5. **Apetraka ao amin'ny calendrier** (ny planning ao amin'ny Orbit dia mampiseho ny asa isaky ny ora) fa tsy lisitra tsy misy farany.\n6. **Lazao hoe tsia** na ahemoty izay tsy manompo ny tanjona.\n\n**Toe-draharahanao**: ${lateTasks ? `**asa ${lateTasks} tara** — vitaovy aloha ny taloha indrindra na ny mahasoa indrindra, ary alamino na fafao ny sisa.` : "tsy misy asa tara 👏"}${dueToday ? ` ${dueToday} hovitaina anio.` : ""}\n\nLazao hoe « Inona avy ny asa tara? » dia ho lisitrako.`,
      }),
      suggestions: followUps(l, "time"), context: ctx("time"),
    };
  }

  /* ----- 8. Décision ----- */
  if (DECISION.test(t)) {
    const capacity = data ? pick(l, { fr: `\n**Côté finances** : vous dégagez ≈ ${money(surplus, cur)}/mois en moyenne. Vérifiez que la décision reste supportable même dans un mois faible.`, en: `\n**Money check**: you free up ≈ ${money(surplus, cur)}/month on average. Make sure the decision stays affordable even in a weak month.`, mg: `\n**Ara-bola**: ≈ ${money(surplus, cur)}/volana ny sisa antonony. Jereo raha mbola azo tohanana ny fanapahan-kevitra na dia volana malemy aza.` }) : "";
    return {
      text: pick(l, {
        fr: `## 🧭 Prendre une bonne décision\n\n1. **Précisez la vraie question** et la date limite (une décision sans délai traîne).\n2. **Listez 2–3 options** (y compris « ne rien faire »).\n3. Pour chacune : **meilleur cas / pire cas / cas probable**, et le **coût en argent, temps et énergie**.\n4. **Réversible ?** Si oui, décidez vite et ajustez ; si non, prenez plus de temps.\n5. Test **10-10-10** : comment vous sentirez-vous dans 10 minutes, 10 mois, 10 ans ?\n6. Demandez l'avis d'**une personne de confiance** qui a déjà vécu cela, puis **tranchez** et notez pourquoi.${capacity}\n\nDécrivez-moi la situation (options, montants, délai) et je vous aiderai à comparer.\n\n${DISCLAIMER.fr}`,
        en: `## 🧭 Making a good decision\n\n1. **Define the real question** and a deadline (no deadline, no decision).\n2. **List 2–3 options** (including "do nothing").\n3. For each: **best / worst / likely case**, and the **cost in money, time and energy**.\n4. **Reversible?** If yes, decide fast and adjust; if not, take more time.\n5. **10-10-10 test**: how will you feel in 10 minutes, 10 months, 10 years?\n6. Ask **one trusted person** who's been there, then **decide** and write down why.${capacity}\n\nDescribe the situation (options, amounts, deadline) and I'll help you compare.\n\n${DISCLAIMER.en}`,
        mg: `## 🧭 Fanapahan-kevitra tsara\n\n1. **Faritaony ny fanontaniana marina** sy ny daty farany (raha tsy misy daty dia mitaredretra).\n2. **Lisitrao ny safidy 2–3** (anisan'izany ny « tsy manao na inona na inona »).\n3. Isaky ny safidy: **tranga tsara indrindra / ratsy indrindra / azo inoana**, ary ny **vidiny amin'ny vola, fotoana ary hery**.\n4. **Azo averina ve?** Raha eny, fanapahana haingana ary ovaina; raha tsia, mandehana tsikelikely.\n5. Fitsapana **10-10-10**: ahoana ny fihetseham-ponao afaka 10 minitra, 10 volana, 10 taona?\n6. Anontanio **olona iray azo itokisana** efa niaina izany, avy eo **maka fanapahan-kevitra** ary soraty ny antony.${capacity}\n\nHazavao ny toe-javatra (safidy, vola, daty) dia hanampy handrefy aho.\n\n${DISCLAIMER.mg}`,
      }),
      suggestions: followUps(l, "decision"), context: ctx("decision"),
    };
  }

  /* ----- 9. Motivation / stress ----- */
  if (MOTIV.test(t)) {
    return {
      text: pick(l, {
        fr: `Merci de me le dire, ${name} 🤍. Se sentir fatigué ou découragé arrive à tout le monde qui construit quelque chose — ce n'est pas un échec.\n\n**Pour retrouver de l'élan**\n1. **Une seule petite action** aujourd'hui (10 minutes) : la plus simple de votre liste.\n2. **Mesurez ce qui est déjà fait** : regardez vos projets terminés et vos paiements reçus.\n3. **Dormez, mangez, bougez** : ce sont des bases qui décident de l'énergie.\n4. **Parlez-en** à quelqu'un de confiance. Si cela dure ou pèse beaucoup, un professionnel de santé peut aider — vous n'avez pas à tout porter seul·e.\n\n${briefingLine(c, l)}\n\n${DISCLAIMER.fr}`,
        en: `Thank you for telling me, ${name} 🤍. Feeling tired or discouraged happens to everyone who builds something — it isn't failure.\n\n**To get momentum back**\n1. **One small action** today (10 minutes): the easiest one on your list.\n2. **Measure what's already done**: look at completed projects and payments received.\n3. **Sleep, eat, move**: the basics decide your energy.\n4. **Talk to someone** you trust. If it lasts or weighs heavily, a health professional can help — you don't have to carry it all alone.\n\n${briefingLine(c, l)}\n\n${DISCLAIMER.en}`,
        mg: `Misaotra nilaza izany tamiko, ${name} 🤍. Mahazo ny olona rehetra manangana zavatra ny reraka sy ny kivy — tsy fahatafintohinana izany.\n\n**Hamerenana ny hery**\n1. **Hetsika kely iray** anio (10 minitra): ilay mora indrindra ao amin'ny lisitrao.\n2. **Refaso ny efa vita**: jereo ny tetikasa vita sy ny vola efa voaray.\n3. **Matory, mihinana, mihetsika**: ireo fototra ireo no mamaritra ny hery.\n4. **Miresaka** amin'olona itokisanao. Raha maharitra na mavesatra loatra dia afaka manampy ny mpitsabo — tsy tsy maintsy mitondra irery ianao.\n\n${briefingLine(c, l)}\n\n${DISCLAIMER.mg}`,
      }),
      suggestions: followUps(l, "mind"), context: ctx("mind"),
    };
  }

  /* ----- 10. Menu mentor ----- */
  if (MENTOR.test(t)) {
    return {
      text: pick(l, {
        fr: `## 🧑‍🏫 Je suis aussi votre mentor, ${name}\n\nJe peux vous accompagner sur :\n\n- 🎯 **Objectifs financiers** : « Comment économiser 5 000 000 Ar en 8 mois ? » (plan chiffré + création de l'objectif)\n- 📊 **Budget et dépenses** : réduire, 50/30/20, fonds d'urgence, dettes\n- ⏱️ **Temps et productivité** : priorités, concentration, planning\n- 🌱 **Habitudes et motivation**\n- 🧭 **Décisions** : comparer des options, acheter ou non, accepter un projet\n- 💼 **Activité** : fixer ses tarifs, trouver des clients\n\nVous pouvez m'écrire en **français, anglais ou malagasy**. Pour des informations extérieures, dites « Recherche web : … ».\n\n${briefingLine(c, l)}\n\n${DISCLAIMER.fr}`,
        en: `## 🧑‍🏫 I'm also your mentor, ${name}\n\nI can guide you on:\n\n- 🎯 **Financial goals**: "How to save 5,000,000 Ar in 8 months?" (a costed plan + goal creation)\n- 📊 **Budget and spending**: cutting costs, 50/30/20, emergency fund, debt\n- ⏱️ **Time and productivity**: priorities, focus, planning\n- 🌱 **Habits and motivation**\n- 🧭 **Decisions**: comparing options, buy or not, accept a project\n- 💼 **Business**: setting rates, finding clients\n\nWrite to me in **French, English or Malagasy**. For outside information, say "Recherche web : …".\n\n${briefingLine(c, l)}\n\n${DISCLAIMER.en}`,
        mg: `## 🧑‍🏫 Mentor anao koa aho, ${name}\n\nAzoko arahina ianao amin'ny:\n\n- 🎯 **Tanjona ara-bola**: « Ahoana ny hanangona 5 000 000 Ar ao anatin'ny 8 volana? » (drafitra voakajy + famoronana ny tanjona)\n- 📊 **Budget sy lany**: mampihena, 50/30/20, tahiry vonjy, trosa\n- ⏱️ **Fotoana sy famokarana**: laharam-pahamehana, fifantohana, planning\n- 🌱 **Fahazarana sy hery**\n- 🧭 **Fanapahan-kevitra**: mampitaha safidy, mividy sa tsia, manaiky tetikasa\n- 💼 **Asa**: mametraka vidiny, mitady mpanjifa\n\nAfaka manoratra amin'ny **malagasy, frantsay na anglisy** ianao. Raha mila fanazavana avy any ivelany dia lazao hoe « Recherche web : … ».\n\n${briefingLine(c, l)}\n\n${DISCLAIMER.mg}`,
      }),
      suggestions: followUps(l, "menu"), context: ctx("mentor"),
    };
  }

  void webTip;
  return null;
}

function briefingLine(c: A.Ctx, l: Lang): string {
  const f = cashflow(c);
  if (!f.hasData) return "";
  const s = f.income - f.spend;
  return pick(l, {
    fr: `📌 **Votre situation** (moyenne des 3 derniers mois) : encaissé ${money(f.income, c.currency)}/mois, dépensé ${money(f.spend, c.currency)}/mois, solde ${s >= 0 ? "+" : ""}${money(s, c.currency)}.`,
    en: `📌 **Your situation** (3-month average): received ${money(f.income, c.currency)}/month, spent ${money(f.spend, c.currency)}/month, balance ${s >= 0 ? "+" : ""}${money(s, c.currency)}.`,
    mg: `📌 **Toe-draharahanao** (antonony 3 volana): voaray ${money(f.income, c.currency)}/volana, lany ${money(f.spend, c.currency)}/volana, sisa ${s >= 0 ? "+" : ""}${money(s, c.currency)}.`,
  });
}
