# Reconnaissance : Bonsai et Moxie face à Orbit

Date : 2026-12-13. Sources publiques uniquement (aucune connexion, aucun compte).

## Limites de cette fiche (à lire d'abord)
- `help.hellobonsai.com` n'a **pas** pu être lu directement : la recherche n'a renvoyé aucune page de ce domaine. Les fonctions Bonsai viennent de ses pages marketing et de fiches tierces (Capterra, G2, Software Advice). À compléter par lecture directe du centre d'aide.
- `help.withmoxie.com` : des articles ont été repérés (aperçu général, automatisations, navigation) mais seuls les extraits des résultats de recherche ont été lus, pas les articles entiers.
- Les reproches ci-dessous viennent surtout de **sites concurrents ou d'affiliation** (Plutio, Agiled, AgencyHandy, blog Moxie). Ils sont biaisés. À recouper avec les avis bas de Capterra, G2 et Trustpilot.
- Aucun prix n'est repris ici : les chiffres lus sont de seconde main.

## Orbit aujourd'hui (lu dans le dépôt)
Clients, projets, tâches (avec heure début/fin), contrats avec tranches, devis, factures, paiements et remboursements, dépenses, charges récurrentes (dépenses), objectifs d'épargne, assistant, relances (cron quotidien `/api/cron/relances`), page d'impression de rapport, export. Pas de minuteur, pas de table d'entrées de temps, pas de lien client public.

## Bonsai (hellobonsai.com)
| Domaine | Ce que disent les sources |
|---|---|
| Temps | Heures et dépenses suivies dans l'appli transformées en factures |
| Facturation | Factures récurrentes pour retainers et abonnements ; rappels de paiement automatiques sur les retards |
| Portail client | Le client suit l'avancement, valide les livrables, échange |
| Contrats | Contrats modèles ; l'un des comparatifs indique qu'ils demandent le palier payant « Essentials » |
Reproches relevés (sources biaisées) : coût par utilisateur élevé ; stabilité jugée insuffisante pour le prix ; peu de vraie gestion de projet.

## Moxie (withmoxie.com)
| Domaine | Ce que disent les sources |
|---|---|
| Minuteur | On choisit client + projet + tâche, les heures sont ajoutées au bon endroit |
| Factures | Récurrentes depuis la fiche client ; cadence des rappels réglable (ou désactivable) dans Préférences → Factures |
| Propositions | Devis, propositions et contrats signables en ligne, notification à la signature |
| Portail client | Modules activables par client ; le client n'a pas besoin de compte |
| Automatisations | Page d'aide « Common automations » (non lue en détail) |
Reproches relevés (sources concurrentes) : courbe d'apprentissage, interface datée, mise en place longue, portail personnalisé réservé à un palier payant, équipe limitée à 5 membres, pas de contrats validés par un avocat.

## Écarts par priorité
| # | Fonction | Bonsai / Moxie | Orbit | Écart |
|---|---|---|---|---|
| 1 | Minuteur → lignes de facture | Oui (les deux) | Absent | **Total** : table `time_entries`, minuteur web + Android, import dans lignes de facture |
| 2 | Devis accepté → facture en un geste | Oui (signature puis facture) | `quoteToInvoice` existe ; pas d'état « accepté » à vérifier | Partiel : vérifier statut, un seul bouton depuis le devis accepté |
| 3 | Factures récurrentes | Oui (les deux) | Récurrence seulement pour les dépenses (migration 0003) | **Total** côté factures |
| 4 | Relances automatiques | Oui (les deux) | Cron quotidien en place (nécessite CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY) | Faible : vérifier la config en production |
| 5 | Rapport mensuel exportable | Rapports en général | Page `/print/rapport` | Partiel : à confirmer (mensuel, export CSV/PDF) |
| 6 | Lien client en lecture seule | Oui (portails) | Absent | **Total** : jeton public, page sans login |

## Sources
- [Bonsai sur Capterra](https://capterra.com/p/238825/Bonsai/)
- [Bonsai Features, G2](https://www.g2.com/products/bonsai/features)
- [Bonsai facturation (Zoom)](https://www.zoom.com/en/products/bonsai/features/invoicing/)
- [Moxie : aperçu complet](https://help.withmoxie.com/en/articles/6063708-moxie-a-complete-overview)
- [Moxie : automatisations courantes](https://help.withmoxie.com/en/articles/6974417-common-automations)
- [Moxie contre Bonsai, Plutio](https://www.plutio.com/compare/moxie-vs-bonsai)
- [Bonsai contre Moxie, Agiled](https://agiled.app/compare/bonsai-vs-moxie)
- [Alternatives à Bonsai, AgencyHandy](https://www.agencyhandy.com/bonsai-alternatives)
