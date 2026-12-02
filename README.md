# Orbit

Personal command center for freelancers / small studios: **projects with automatic progress**, **clients**, **contracts & proforma quotes**, **finances** (invoices, deposits, expenses) and an **AI assistant** that can read/modify your data, export it and search the web.

Stack: Next.js 16 (App Router) · Supabase (Postgres + Auth + RLS) · Tailwind CSS 4 · Anthropic API · Vercel.

## Features
- Email/password login (Supabase Auth); every table is protected by Row Level Security (each user only sees their own rows).
- **Projects**: deadlines, budget, tasks with weight → progress % is computed automatically (done = 100%, doing = 50%).
- **Clients**: contact details, projects, contracts, quotes, invoices, outstanding balance.
- **Contracts** (total, deposit/acompte, signed & delivery dates, terms) and **quotes / devis proforma** (line items, tax) with print-to-PDF pages.
- **Finances**: invoices (deposit / balance / full), expenses by category, payment score, revenue chart, spending donut, CSV export.
- **Assistant** (`/assistant`): chat with tool use over all your data (summaries, spending analysis, create/update/delete with confirmation, CSV export links) + live web search.
- Responsive: sidebar on desktop, bottom navigation on mobile.

## Environment variables
| Name | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key |
| `ANTHROPIC_API_KEY` | Enables the assistant (server-side only) |
| `ANTHROPIC_MODEL` | Optional, defaults to `claude-opus-5-5` |

## Develop
```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

The database schema lives in `supabase/migrations/`.
