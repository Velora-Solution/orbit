import * as A from "./analysis";
import { briefing, isMalagasy } from "./chat";
import { norm } from "./nlp";
import type { Reply } from "./engine";
import type { Lang } from "./coach";

/**
 * Conversation générale en français, anglais et malagasy : salutations, états d’âme, humour, présentation,
 * glossaire de termes d’affaires/finances, et réponse de repli intelligente. Aucun modèle externe.
 */

const EN_START = /^(hello|hi|hey|yo|thanks|thank you|thx|bye|goodbye|good (morning|evening|night|afternoon)|what'?s up|whats up|how are you|how'?s it going|i'?m |i am |who |what |tell me|can you|could you|do you|are you|please|why |where |when |which |show me|give me|help)/;

export function langOf(original: string): Lang {
  if (isMalagasy(original)) return "mg";
  const n = norm(original).trim();
  if (EN_START.test(n)) return "en";
  const en = (n.match(/\b(the|how|what|can|should|my|to|want|need|goal|save|saving|help|with|and|for|am|do|is|me|you|your|are|it|this|that|next|payments?|invoices?|unpaid|overdue|late|tasks?|projects?|clients?|spend|spent|revenue|expenses?|show|which|where|profitability|contracts?|quotes?|recurring|charges?|situation|summary|income)\b/g) ?? []).length;
  const fr = (n.match(/\b(le|la|les|je|mon|ma|mes|comment|pour|des|un|une|est|que|dois|veux|peux|et|de|du|tu|vous|suis)\b/g) ?? []).length;
  return en > fr && en >= 1 ? "en" : "fr";
}

const pickBy = <T,>(arr: T[], seed: string): T => {
  let h = 11;
  for (const ch of seed + new Date().getMinutes()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
};

type L3<T = string> = Record<Lang, T>;
const o = <T,>(x: L3<T>, l: Lang) => x[l];

const SUGG: L3<string[]> = {
  fr: ["Fais un résumé de ma situation", "Comment économiser 3 000 000 Ar en 6 mois ?", "Quelles factures sont impayées ?", "Comment mieux gérer mon temps ?"],
  en: ["Give me a summary of my situation", "How to save 3,000,000 Ar in 6 months?", "Which invoices are unpaid?", "How can I manage my time better?"],
  mg: ["Ataovy ny famintinana ny toe-draharahako", "Ahoana ny hanangona 3 000 000 Ar ao anatin'ny 6 volana?", "Inona avy ny faktiora tsy voaloa?", "Ahoana ny fitantanana tsara ny fotoana?"],
};

const JOKES: L3<string[]> = {
  fr: ["Pourquoi les factures ne jouent-elles jamais à cache-cache ? Parce qu'on les retrouve toujours… en retard ! 😄", "Un budget, c'est dire à son argent où aller plutôt que de se demander où il est passé. 😉", "Mon plus grand talent : retrouver une facture impayée en 0,2 seconde. Le plus dur reste de convaincre le client de la payer ! 😄"],
  en: ["Why did the invoice go to therapy? It had too many unresolved issues… and a lot of overdue feelings! 😄", "A budget is telling your money where to go instead of wondering where it went. 😉", "My best skill: finding an unpaid invoice in 0.2 seconds. The hard part is convincing the client to pay it! 😄"],
  mg: ["Nahoana no tsy mba milalao miafina ny faktiora? Satria hita foana izy… tara! 😄", "Ny budget dia milaza amin'ny vola izay alehany fa tsy manontany hoe aiza no nalehany. 😉", "Ny talentako lehibe: mahita faktiora tsy voaloa ao anatin'ny 0,2 segondra. Ny sarotra dia ny mampandoa ny mpanjifa! 😄"],
};

function briefEn(c: A.Ctx): string {
  const today = c.today.toISOString().slice(0, 10);
  const open = c.data.invoices.filter((i) => i.status !== "paid" && i.amount - i.paid_amount > 0.005);
  const late = open.filter((i) => i.due_date && i.due_date < today);
  const lateTasks = c.data.tasks.filter((x) => x.status !== "done" && x.due_date && x.due_date < today).length;
  const active = c.data.projects.filter((p) => !["done", "completed", "cancelled"].includes(p.status)).length;
  const bits = [] as string[];
  if (active) bits.push(`${active} active project${active > 1 ? "s" : ""}`);
  if (late.length) bits.push(`${late.length} overdue invoice${late.length > 1 ? "s" : ""}`);
  if (lateTasks) bits.push(`${lateTasks} overdue task${lateTasks > 1 ? "s" : ""}`);
  return bits.length ? `Right now: ${bits.join(", ")}.` : "Everything is calm right now.";
}

const reply = (text: string, l: Lang, extra: string[] = []): Reply => ({ text, suggestions: [...extra, ...SUGG[l]].slice(0, 4) });

export function talk(original: string, c: A.Ctx): Reply | null {
  const t = norm(original).replace(/[!?.,;:]+/g, " ").replace(/\s+/g, " ").trim();
  const words = t.split(" ").filter(Boolean).length;
  const l = langOf(original);
  const name = c.name;
  const brief = l === "en" ? briefEn(c) : briefing(c, l === "mg");
  const R = (text: string) => reply(text, l);

  // Salutations (anglais ; le français et le malagasy sont déjà traités par smallTalk)
  if (l === "en" && words <= 6 && /^(hello|hi|hey|yo|good (morning|evening|afternoon)|greetings)\b/.test(t)) {
    const h = c.today.getHours();
    const how = /how are you|how'?s it going/.test(t) ? `I'm doing great, thanks! 😊 ` : "";
    return R(`${how}${h >= 18 ? "Good evening" : h < 12 ? "Good morning" : "Hello"} ${name}! 👋\n\n${brief}\n\nWhat would you like to look at — your numbers, your goals, or just some advice?`);
  }
  // Comment ça va
  if (/\b(how are you|how'?s it going|how do you do|what'?s up|whats up|sup)\b/.test(t) && l === "en") {
    return R(`I'm doing great, thanks for asking! 😊 How about you, ${name}?\n\nI can look at your invoices, projects and spending, or coach you on goals, habits and decisions.`);
  }
  if (/\b(tu vas bien|ca va bien|comment tu vas|quoi de neuf|du nouveau)\b/.test(t) && words <= 7) {
    return R(`Ça va très bien, merci ! 😊 Du côté d'Orbit : ${brief.replace("En ce moment : ", "")}\n\nQu'est-ce qu'on fait ensemble ?`);
  }
  if (/\b(inona no vaovao|inona ny vaovao|vaovao ve)\b/.test(t)) {
    return R(`Ity ny vaovao ao amin'ny Orbit, ${name}: ${brief.replace("Ankehitriny: ", "")}\n\nInona no hojerentsika?`);
  }
  if (l === "en" && /\b(what'?s new|anything new)\b/.test(t)) return R(`Here's what's new in Orbit, ${name}: ${brief.replace("En ce moment : ", "")}`);

  // Je vais bien / états d'âme positifs
  if (/^(i'?m (fine|good|great|ok|okay|well|happy)|i am (fine|good|great|ok|happy)|fine thanks|im (fine|good|great))\b/.test(t) || /\b(je vais bien|je suis (content|contente|heureux|heureuse|ravi|ravie|fier|fiere)|ca va bien|trop bien|tsara ihany aho|faly aho|salama aho)\b/.test(t)) {
    return R(o({ fr: `Ça fait plaisir à entendre, ${name} ! 🌟 Profitons de cet élan : voulez-vous fixer un petit objectif pour aujourd'hui ?`, en: `Great to hear, ${name}! 🌟 Let's use that momentum: want to set one small goal for today?`, mg: `Faly aho mandre izany, ${name}! 🌟 Raiso tombontsoa ity hery ity: te hanao tanjona kely iray ho an'androany ve ianao?` }, l));
  }
  // États d'âme négatifs légers → laisse le coach (MOTIV) pour fatigue/stress ; ici tristesse générale
  if (!/commencer|start/.test(t) && /\b(je suis (triste|nul|perdu|perdue|decu|decue|paume)|i'?m (sad|lost|confused)|i feel (lost|down|sad)|sosotra aho|very ketraka)\b/.test(t)) {
    return R(o({ fr: `Je suis là, ${name}. 🤍 Dites-moi ce qui vous préoccupe : l'argent, le travail, le temps, une décision ? On avance une petite étape à la fois, ensemble.`, en: `I'm here, ${name}. 🤍 Tell me what's weighing on you: money, work, time, a decision? We'll take it one small step at a time.`, mg: `Eto aho, ${name}. 🤍 Lazao ahy izay mampisaina anao: vola, asa, fotoana, fanapahan-kevitra? Dingana kely isaky ny mandroso isika.` }, l));
  }
  if (/\b(par ou commencer|je ne sais pas par ou|where (do i|should i) start|where to start|i don'?t know where|tsy fantatro (izay|hoe)|aiza no hanombohana|hanomboka aiza)\b/.test(t)) {
    return R(o({
      fr: `Bonne question, ${name} ! Voici un parcours simple :\n\n1. **Aujourd'hui** : « Fais un résumé de ma situation » pour voir l'essentiel.\n2. **Cette semaine** : enregistrez vos dépenses et relancez les factures en retard.\n3. **Ce mois-ci** : fixez **un objectif** (« Comment économiser 3 000 000 Ar en 6 mois ? »).\n4. **Chaque semaine** : 10 minutes de revue (dépenses, tâches, encaissements).\n\n${brief}`,
      en: `Good question, ${name}! Here's a simple path:\n\n1. **Today**: "Give me a summary of my situation" to see the essentials.\n2. **This week**: log your expenses and chase overdue invoices.\n3. **This month**: set **one goal** ("How to save 3,000,000 Ar in 6 months?").\n4. **Every week**: a 10-minute review (spending, tasks, income).\n\n${brief}`,
      mg: `Fanontaniana tsara, ${name}! Ity ny lalana tsotra:\n\n1. **Anio**: « Ataovy ny famintinana ny toe-draharahako » hahitana ny fototra.\n2. **Ity herinandro ity**: soraty ny lany ary antsoy ny faktiora tara.\n3. **Ity volana ity**: mametraha **tanjona iray** (« Ahoana ny hanangona 3 000 000 Ar ao anatin'ny 6 volana? »).\n4. **Isan'herinandro**: 10 minitra famerenana (lany, asa, vola miditra).\n\n${brief}`,
    }, l));
  }

  // Remerciements (anglais) — fr/mg déjà gérés mais on fiabilise les formes longues
  if (/^(thanks|thank you|thx|many thanks|thanks a lot|cheers)\b/.test(t) && words <= 6) return R(`You're welcome, ${name}! 😊 Anything else I can look at?`);
  if (/^(merci|misaotra)\b/.test(t) && words > 5) return R(o({ fr: "Avec plaisir ! 😊 Dites-moi si je peux faire autre chose.", en: "", mg: "Tsy misy fisaorana! 😊 Raha mila zavatra hafa ianao dia eto foana aho." }, l));
  if (/^(bye|goodbye|see you|good night|see ya)\b/.test(t) && words <= 5) return R(`See you soon, ${name}! 👋 I'm here whenever you need me.`);

  // Qui es-tu / qui t'a créé / capacités
  if (/\b(who are you|what are you|who made you|who created you|who built you|qui t'a (cree|fait|programme)|qui t'a cree|qui vous a cree|iza no namorona anao|iza no nanao anao)\b/.test(t)) {
    return R(o({
      fr: "Je suis l'assistant et mentor intégré d'**Orbit**, conçu pour vous accompagner dans votre travail et vos finances. Je fonctionne **sans service d'IA externe** : je m'appuie sur vos données Orbit, une bibliothèque de méthodes éprouvées, et des recherches web publiques quand vous le demandez. 😊",
      en: "I'm the built-in assistant and mentor of **Orbit**, here to support your work and your finances. I run **without any external AI service**: I rely on your Orbit data, a library of proven methods, and public web searches when you ask. 😊",
      mg: "Izaho no mpanampy sy mentor ao anatin'ny **Orbit**, natao hanampy anao amin'ny asa sy ny vola. Mandeha **tsy mampiasa serivisy AI ivelany** aho: miorina amin'ny angonao ao amin'ny Orbit, ny fomba voaporofo, ary ny fikarohana web rehefa angatahinao. 😊",
    }, l));
  }
  if (/\b(what can you do|what do you do|how do you work|how can you help|can you help me|can you help)\b/.test(t) && l === "en") {
    return R(`Here's what I can do, ${name}:\n\n- 📊 **Your numbers**: invoices, payments, expenses, projects, clients, contracts, quotes\n- ✍️ **Actions**: create projects/tasks/expenses, record payments, generate instalment invoices (I always ask you to confirm)\n- 🎯 **Mentor**: financial goals (costed plan), budget, emergency fund, debt, habits, time, decisions, pricing\n- 🔎 **Web**: say "Recherche web : …"\n- 🌍 I understand **French, English and Malagasy**\n\nTry: "How to save 3,000,000 Ar in 6 months?"`);
  }
  if (/\b(tu parles|parles[- ]tu|tu comprends|tu peux parler|do you speak|can you speak|can you understand|azonao ve ny miteny|mahay miteny|mahay malagasy ve|miresaka amiko|miresaka amiko ve)\b/.test(t)) {
    return R(o({ fr: "Oui ! Je comprends et je réponds en **français, anglais et malagasy** — écrivez-moi dans la langue qui vous est la plus naturelle, vous pouvez même les mélanger. 🌍", en: "Yes! I understand and reply in **French, English and Malagasy** — write in whichever feels most natural, you can even mix them. 🌍", mg: "Eny! Azoko ary valiako amin'ny **malagasy, frantsay ary anglisy** — manoratra amin'ny fiteny mahazatra anao, na afangaro aza. 🌍" }, l));
  }

  // Humour
  if (/\b(blague|joke|funny|rigolo|drole|tantara mampihomehy|mampihomehy|mitantara|raha mahatsikaiky|tsikaiky)\b/.test(t)) {
    const j = pickBy(JOKES[l], original);
    return R(j);
  }
  // Compliments / critiques
  if (/\b(bravo|bien joue|good job|well done|great job|awesome|tu es (genial|super|top|incroyable)|you'?re (great|awesome|amazing|the best)|mahay (be )?ianao|tsara ianao|misaotra anao be)\b/.test(t) && words <= 8) {
    return R(o({ fr: `Merci, ça me fait plaisir ! 😊 Dites-moi comment je peux être encore plus utile.`, en: `Thank you, that means a lot! 😊 Tell me how I can be even more useful.`, mg: `Misaotra, faly aho! 😊 Lazao ahy ny fanampiana bebe kokoa azoko atao.` }, l));
  }
  if (/\b(tu es (nul|inutile|bete|stupide|mauvais)|t'es (nul|inutile|bete)|you'?re (useless|stupid|bad|dumb)|you suck|ratsy ianao|tsy mahay ianao|adala ianao)\b/.test(t)) {
    return R(o({ fr: `Désolé de ne pas avoir été à la hauteur, ${name}. 🙏 Dites-moi précisément ce que vous attendiez (même en une phrase) : je m'améliore avec vos retours, et je peux déjà faire plus que ce que j'ai montré.`, en: `Sorry I fell short, ${name}. 🙏 Tell me exactly what you expected (even in one sentence): I improve with your feedback, and I can do more than I've shown.`, mg: `Miala tsiny fa tsy nahafa-po, ${name}. 🙏 Lazao mazava izay niandrasanao (fehezanteny iray aza): mitatitra ny fanitsiana aho, ary mbola misy azoko atao mihoatra izay nasehoko.` }, l));
  }
  if (/\b(je t'aime|i love you|tiako ianao|love you)\b/.test(t)) return R(o({ fr: "Merci, c'est gentil 🤍 Je suis là pour vous aider à avancer !", en: "That's kind of you 🤍 I'm here to help you move forward!", mg: "Misaotra, tsara fanahy 🤍 Eto aho hanampy anao hiroso!" }, l));

  return glossary(original, t, l);
}

/* ------------------------------ Glossaire ------------------------------ */

type Term = { re: RegExp; title: L3; body: L3 };
const TERMS: Term[] = [
  { re: /\bacomptes?|deposit|advance payment|vola mialoha|tamba-bola\b/, title: { fr: "Acompte", en: "Deposit (advance payment)", mg: "Acompte (vola mialoha)" }, body: { fr: "Somme versée **avant** la livraison pour confirmer la commande (souvent 30–50 %). Elle fait partie du prix total et se déduit de la facture finale. Elle protège le prestataire et engage le client.", en: "An amount paid **before** delivery to confirm the order (often 30–50%). It is part of the total price and is deducted from the final invoice. It protects the provider and commits the client.", mg: "Vola aloa **alohan'ny** fanomezana ny asa mba hanamafisana ny baiko (matetika 30–50 %). Anisan'ny vidiny rehetra izy ary esorina amin'ny faktiora farany. Miaro ny mpanome asa ary manery ny mpanjifa." } },
  { re: /\b(devis|quote|quotation|estimate|proforma|pro-forma|tolotra vidiny)\b/, title: { fr: "Devis / proforma", en: "Quote / proforma", mg: "Devis / proforma" }, body: { fr: "Document qui détaille **le prix proposé** avant le travail. Une fois accepté par le client, il peut devenir un contrat. Le devis précise la validité (ex. 30 jours). La facture proforma sert d'estimation, sans valeur comptable.", en: "A document detailing **the proposed price** before the work. Once accepted by the client it can become a contract. It states a validity period (e.g. 30 days). A proforma invoice is an estimate with no accounting value.", mg: "Taratasy milaza **ny vidiny atolotra** alohan'ny asa. Rehefa nekena ny mpanjifa dia mety ho contrat. Misy fe-potoana manan-kery (ohatra 30 andro). Ny proforma dia vinavina fotsiny, tsy misy sanda ara-ketsampirimo." } },
  { re: /\btva|vat|sales tax|hetra (amin'ny )?(sanda|vidiny)\b/, title: { fr: "TVA", en: "VAT", mg: "TVA" }, body: { fr: "Taxe sur la valeur ajoutée, collectée sur les ventes et reversée à l'État. À Madagascar le taux normal est généralement de **20 %** ; les entreprises sous certains seuils ou régimes peuvent en être exonérées. Vérifiez votre régime fiscal auprès de l'administration ou d'un comptable.", en: "Value-added tax collected on sales and passed to the state. In Madagascar the standard rate is generally **20%**; businesses under certain thresholds or regimes may be exempt. Check your tax regime with the tax office or an accountant.", mg: "Hetra amin'ny sandan'ny fanampiana, angonina amin'ny varotra ary averina amin'ny Fanjakana. Eto Madagasikara dia matetika **20 %** ny taha fototra; mety ho afaka ny orinasa ambanin'ny fetra na rafitra sasany. Hamarino amin'ny sampan-draharahan'ny hetra na mpanao kaonty ny toe-javatra misy anao." } },
  { re: /\b(nif|numero d'identification fiscale|tax id)\b/, title: { fr: "NIF", en: "NIF (tax ID)", mg: "NIF" }, body: { fr: "**Numéro d'Identification Fiscale** : identifiant unique d'un contribuable auprès de l'administration fiscale malgache. Il figure sur les factures professionnelles.", en: "**Tax Identification Number**: a taxpayer's unique ID with the Malagasy tax administration. It appears on professional invoices.", mg: "**Laharana famantarana ara-pitantanana hetra**: laharana tokana ho an'ny mpandoa hetra amin'ny fiadidiana ny hetra eto Madagasikara. Hita ao amin'ny faktiora ara-barotra." } },
  { re: /\bstat\b|numero stat|statistique/, title: { fr: "STAT", en: "STAT number", mg: "STAT" }, body: { fr: "**Numéro statistique** délivré par l'INSTAT à une entreprise. Il apparaît, avec le NIF, sur les documents commerciaux (factures, devis).", en: "**Statistical number** issued by INSTAT to a business. It appears, with the NIF, on commercial documents (invoices, quotes).", mg: "**Laharana statistika** omen'ny INSTAT ny orinasa. Miseho miaraka amin'ny NIF amin'ny taratasy ara-barotra (faktiora, devis)." } },
  { re: /\b(marge|margin|mari-pahazoana tombony)\b/, title: { fr: "Marge", en: "Margin", mg: "Marge" }, body: { fr: "Différence entre ce que vous **encaissez** et ce que ça vous **coûte**. Marge % = (revenus − coûts) ÷ revenus × 100. Une bonne marge finance votre salaire, vos imprévus et votre croissance.", en: "The difference between what you **earn** and what it **costs** you. Margin % = (revenue − costs) ÷ revenue × 100. A healthy margin funds your pay, surprises and growth.", mg: "Ny **tsy fitovian'ny** izay **azonao** sy izay **lanilanao**. Marge % = (vola miditra − lany) ÷ vola miditra × 100. Ny marge tsara dia mamatsy ny karamanao, ny tsy ampoizina ary ny fitomboana." } },
  { re: /\b(tresorerie|cash ?flow|liquidites)\b/, title: { fr: "Trésorerie", en: "Cash flow", mg: "Trésorerie" }, body: { fr: "L'argent **réellement disponible** et le rythme auquel il entre et sort. On peut être rentable sur le papier et manquer de trésorerie si les clients paient tard. Gardez un matelas de 1 à 3 mois de dépenses.", en: "The money **actually available** and the pace it comes in and out. You can be profitable on paper yet short of cash if clients pay late. Keep a cushion of 1–3 months of expenses.", mg: "Ny vola **tena misy** sy ny hafainganan'ny fidirany sy fivoahany. Mety hahazo tombony an-taratasy nefa tsy ampy vola raha tara mandoa ny mpanjifa. Tazomy ny vola ampy 1 ka hatramin'ny 3 volana lany." } },
  { re: /\b(charges? fixes?|couts? fixes?|fixed costs?)\b/, title: { fr: "Charges fixes", en: "Fixed costs", mg: "Lany raikitra" }, body: { fr: "Dépenses qui reviennent **chaque mois** quelle que soit l'activité (loyer, internet, abonnements, assurances). Déclarez-les dans Orbit (Finances → Récurrentes) pour qu'elles soient générées automatiquement.", en: "Expenses that come back **every month** regardless of activity (rent, internet, subscriptions, insurance). Add them in Orbit (Finances → Recurring) to have them generated automatically.", mg: "Lany miverimberina **isam-bolana** na inona na inona asa atao (hofan-trano, internet, abonnement, fiantohana). Ampidiro ao amin'ny Orbit (Finances → Récurrentes) mba hamoronina ho azy." } },
  { re: /\b(interets? composes?|compound interest|interest rate|taux d'interet|interest|zanabola)\b/, title: { fr: "Intérêts composés", en: "Compound interest", mg: "Zanabola mitambatra" }, body: { fr: "Les intérêts **génèrent eux-mêmes des intérêts**. Plus vous épargnez tôt et longtemps, plus l'effet est fort. Exemple : 1 000 000 Ar à 8 %/an → ≈ 2 159 000 Ar après 10 ans. Attention : le même mécanisme joue **contre vous** sur une dette.", en: "Interest **earns interest itself**. The earlier and longer you save, the stronger the effect. Example: 1,000,000 Ar at 8%/year → ≈ 2,159,000 Ar after 10 years. Careful: the same mechanism works **against you** on a debt.", mg: "Ny zanabola dia **mahatonga zanabola ihany koa**. Arakaraka ny hamaroan'ny taona sy ny fitahirizana aloha no mihamafy. Ohatra: 1 000 000 Ar amin'ny 8 %/taona → ≈ 2 159 000 Ar afaka 10 taona. Tandremo: mitovy ny fomba amin'ny trosa ka **manohitra anao**." } },
  { re: /\b(inflation|vidim-bokatra mitombo)\b/, title: { fr: "Inflation", en: "Inflation", mg: "Fiakaran'ny vidim-piainana" }, body: { fr: "Hausse générale des prix : avec le temps, la même somme **achète moins**. Épargnez dans une façon qui protège le pouvoir d'achat et révisez vos tarifs chaque année.", en: "A general rise in prices: over time the same sum **buys less**. Save in ways that protect purchasing power and review your rates every year.", mg: "Fiakaran'ny vidim-piainana amin'ny ankapobeny: rehefa mandeha ny fotoana dia **mividy kely kokoa** ny vola mitovy. Mitahiry amin'ny fomba miaro ny hery fividianana ary havaozy isan-taona ny vidinao." } },
  { re: /\b(epargne|savings?|fitahirizana|tahiry)\b/, title: { fr: "Épargne", en: "Savings", mg: "Fitahirizana" }, body: { fr: "La part de vos revenus **que vous ne dépensez pas**. Méthode simple : « payez-vous d'abord » — mettez de côté dès l'encaissement. Dans Orbit : Plus → Épargne, avec objectifs, dépôts et historique.", en: "The part of your income **you don't spend**. A simple method: \"pay yourself first\" — set it aside as soon as money arrives. In Orbit: More → Savings, with goals, deposits and history.", mg: "Ny ampahany amin'ny vola miditra **tsy lanilanao**. Fomba tsotra: « mitahiry aloha » — atokana raha vao miditra ny vola. Ao amin'ny Orbit: Plus → Épargne, misy tanjona, fampidirana ary tantara." } },
  { re: /\b(budget|teti-bola)\b/, title: { fr: "Budget", en: "Budget", mg: "Teti-bola" }, body: { fr: "Un **plan** qui dit à votre argent où aller avant que le mois commence. Règle simple 50/30/20 : besoins / envies / épargne. Demandez-moi « Aide-moi à réduire mes dépenses ».", en: "A **plan** that tells your money where to go before the month begins. Simple 50/30/20 rule: needs / wants / savings. Ask me \"Help me cut my spending\".", mg: "**Drafitra** milaza amin'ny vola izay alehany alohan'ny hanombohan'ny volana. Fitsipika tsotra 50/30/20: ilaina / faniriana / fitahirizana. Anontanio aho hoe « Ampio aho hampihena ny lany »." } },
  { re: /\b(livrables?|deliverables?)\b/, title: { fr: "Livrables", en: "Deliverables", mg: "Livrable" }, body: { fr: "Ce que le prestataire **remet concrètement** au client (site en ligne, maquettes, code source, documents…). À lister précisément dans le contrat pour éviter les malentendus.", en: "What the provider **actually hands over** to the client (live site, mockups, source code, documents…). List them precisely in the contract to avoid misunderstandings.", mg: "Izay **tena atolotry** ny mpanome asa ny mpanjifa (tranonkala an-tserasera, maquette, code source, taratasy…). Soraty mazava ao amin'ny contrat mba tsy hisy tsy fahazoana." } },
  { re: /\b(clause penale|penalites? de retard|late (payment )?(fee|penalty))\b/, title: { fr: "Clause pénale / pénalités de retard", en: "Penalty clause / late fees", mg: "Clause pénale" }, body: { fr: "Clause du contrat qui fixe **à l'avance** une indemnité en cas de retard ou de manquement (ex. 2 % par mois de retard). Le juge peut la modérer si elle est excessive. Faites relire vos contrats importants par un juriste.", en: "A contract clause that sets **in advance** compensation for delay or breach (e.g. 2% per month late). A judge may reduce it if excessive. Have important contracts reviewed by a lawyer.", mg: "Andalana ao amin'ny contrat mametra **mialoha** ny onitra raha misy fahatarana na tsy fanajana (ohatra 2 % isam-bolana). Mety hohamenoin'ny mpitsara raha be loatra. Asao jerena amin'ny mpahay lalàna ny contrat lehibe." } },
  { re: /\b(freelance|auto-?entrepreneur|travailleur independant|mpiasa an-tsehatra)\b/, title: { fr: "Freelance", en: "Freelancer", mg: "Freelance" }, body: { fr: "Un professionnel **indépendant** qui travaille pour plusieurs clients sans être salarié. Il gère lui-même ses tarifs, ses factures, ses impôts et sa trésorerie — c'est exactement ce qu'Orbit vous aide à suivre.", en: "An **independent** professional working for several clients without being an employee. They manage their own rates, invoices, taxes and cash flow — exactly what Orbit helps you track.", mg: "Mpiasa **tsy miankina** miasa ho an'ny mpanjifa maromaro fa tsy mpiasa. Izy ihany no mitantana ny vidiny, faktiora, hetra ary vola — izany indrindra no anampiana anao ao amin'ny Orbit." } },
];

const ASK = /\b(c'est quoi|qu'est[- ]ce (que )?(c'est )?(qu'|que )?(est |un |une |le |la |l')?|what('?s| is| are| does)|define|meaning of|explique|expliquer|explain|signifie|inona (ny|moa ny|no atao hoe)|dikan'ny|hazavao ny|tiako ho fantatra)\b/;

function glossary(original: string, t: string, l: Lang): Reply | null {
  if (!ASK.test(t) && !/\b(definition|meaning)\b/.test(t)) return null;
  // Évite d'intercepter les demandes sur les données (« qu'est-ce que j'ai dépensé »).
  if (/\b(mes|mon|ma|my)\b/.test(t) && !/\b(c'est quoi|what is)\b/.test(t)) return null;
  const hit = TERMS.find((x) => x.re.test(t));
  if (!hit) return null;
  const text = `## 📘 ${hit.title[l]}\n\n${hit.body[l]}\n\n${o({ fr: "_Notion générale : pour votre cas précis, voyez un comptable ou un juriste._", en: "_General notion: for your specific case, consult an accountant or lawyer._", mg: "_Hevitra ankapobeny: ho an'ny tranga manokana dia mangataha mpanao kaonty na mpahay lalàna._" }, l)}`;
  return { text, suggestions: SUGG[l] };
}

/* ------------------------------ Repli ------------------------------ */

export function fallback(original: string, l: Lang, q: string): Reply {
  const text = o({
    fr: `Je n'ai pas bien saisi « ${q.slice(0, 80)} », mais je ne veux pas vous laisser sans réponse. 🙂\n\nJe peux :\n- 📊 analyser vos **projets, clients, factures, dépenses, contrats, devis**\n- ✍️ **créer** ou modifier des éléments (avec votre confirmation)\n- 🎯 vous **coacher** : objectifs financiers, budget, habitudes, temps, décisions\n- 🔎 chercher sur le web (« Recherche web : … »)\n\nReformulez en une phrase, ou choisissez une suggestion ci-dessous.`,
    en: `I didn't quite get "${q.slice(0, 80)}", but I don't want to leave you without an answer. 🙂\n\nI can:\n- 📊 analyse your **projects, clients, invoices, expenses, contracts, quotes**\n- ✍️ **create** or edit items (with your confirmation)\n- 🎯 **coach** you: financial goals, budget, habits, time, decisions\n- 🔎 search the web ("Recherche web : …")\n\nRephrase in one sentence, or pick a suggestion below.`,
    mg: `Tsy azoko tsara ny hoe « ${q.slice(0, 80)} », nefa tsy tiako ny tsy hamaly anao. 🙂\n\nAzoko atao:\n- 📊 ny manadihady ny **tetikasa, mpanjifa, faktiora, lany, contrat, devis**\n- ✍️ ny **mamorona** na manova zavatra (miaraka amin'ny fanamafisanao)\n- 🎯 ny **mitari-dalana** anao: tanjona ara-bola, budget, fahazarana, fotoana, fanapahan-kevitra\n- 🔎 ny mikaroka amin'ny web (« Recherche web : … »)\n\nAfaka avereno amin'ny fehezanteny iray, na misafidiana ny soso-kevitra etsy ambany.`,
  }, l);
  return { text, suggestions: [...SUGG[l].slice(0, 3), `Recherche web : ${q.slice(0, 60)}`] };
}

export function helpText(l: Lang, name: string): string {
  return l === "en"
    ? `Hello ${name} 👋 I'm Orbit's built-in assistant and mentor.\n\n- 📊 **Your numbers**: "Summary of my situation", "Unpaid invoices", "How much did I spend this month?", "Which tasks are late?"\n- ✍️ **Actions** (always with your confirmation): "I spent 45,000 Ar on meals", "Create the project Online shop for Dupont"\n- 🎯 **Mentor**: "How to save 5,000,000 Ar in 8 months?", "Help me cut my spending", "How can I manage my time better?"\n- 📘 **Explanations**: "What is a deposit?", "What is VAT?"\n- 🔎 **Web**: "Recherche web : …"\n\nYou can write in **English, French or Malagasy**.`
    : `Salama ${name} 👋 Izaho no mpanampy sy mentor ao anatin'ny Orbit.\n\n- 📊 **Ny isa**: « Famintinana ny toe-draharaha », « Faktiora tsy voaloa », « Firy ny lany tamin'ity volana ity? », « Inona avy ny asa tara? »\n- ✍️ **Asa hatao** (mangataka fanamafisana foana): « Nandany 45 000 Ar tamin'ny sakafo aho », « Mamorona tetikasa vaovao… »\n- 🎯 **Mentor**: « Ahoana ny hanangona 5 000 000 Ar ao anatin'ny 8 volana? », « Ampio aho hampihena ny lany », « Ahoana ny fitantanana ny fotoana? »\n- 📘 **Fanazavana**: « Inona ny acompte? », « Inona ny TVA? »\n- 🔎 **Web**: « Recherche web : … »\n\nAfaka manoratra amin'ny **malagasy, frantsay na anglisy** ianao.`;
}
