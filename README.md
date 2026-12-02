# Orbit

Personal command center for freelancers / small studios: **projects with automatic progress**, **clients**, **contracts & proforma quotes**, **finances** (invoices, deposits, expenses) and an **AI assistant** that can read/modify your data, export it and search the web.

Stack : Next.js 16 (App Router) · Supabase (Postgres + Auth + RLS) · Tailwind CSS 4 · Vercel. Interface en français, devise par défaut : Ariary (Ar).

## Fonctionnalités
- Connexion par e-mail / mot de passe (Supabase Auth) ; chaque table est protégée par RLS (chacun ne voit que ses données).
- **Projets** : échéances, budget, tâches pondérées → l’avancement est calculé automatiquement.
- **Clients** : coordonnées, projets, contrats, devis, factures, solde restant dû.
- **Contrats** (acompte, dates de signature et de livraison) et **devis proforma**, imprimables en PDF.
- **Finances** : factures (acompte / solde), dépenses par catégorie, score de paiement, graphiques, export CSV, rapport PDF (`/print/rapport`).
- **Assistant intégré** (`/assistant`) : moteur de langage naturel en français exécuté dans l’application, sans API externe ni clé. Il lit toutes vos données (synthèses, analyse des dépenses, chiffre d’affaires, rentabilité, retards), crée / modifie / supprime avec confirmation, exporte, et fait des recherches web (Wikipédia / DuckDuckGo, sans clé).
- Responsive : barre latérale sur ordinateur, navigation en bas sur mobile.

## Variables d’environnement
| Nom | Rôle |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clé publique (anon) Supabase |

## Développement
```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

The database schema lives in `supabase/migrations/`.

## Relances automatiques par e-mail

Variables d'environnement (Vercel → Settings → Environment Variables) :

- `RESEND_API_KEY` : clé API Resend (envoi des e-mails).
- `MAIL_FROM` : adresse d'expédition d'un domaine vérifié dans Resend (sinon `onboarding@resend.dev`, qui n'écrit qu'au propriétaire du compte Resend).
- `SUPABASE_SERVICE_ROLE_KEY` et `CRON_SECRET` : pour la tâche quotidienne `/api/cron/relances` (`vercel.json`) qui envoie les relances même si l'application n'est pas ouverte.

Sans la tâche quotidienne, les relances partent à l'ouverture de l'application. L'option est à activer dans Entreprise → Relances automatiques.
