package mg.velora.orbit.data

/** Définition des formulaires : reflète src/lib/entities.ts du site pour que mobile et web restent identiques. */
enum class FT { TEXT, TEXTAREA, NUMBER, DATE, TIME, SELECT, REF, CHECKBOX, ITEMS, SCHEDULE }

data class FieldDef(
    val name: String,
    val label: String,
    val type: FT,
    val required: Boolean = false,
    val options: List<Pair<String, String>> = emptyList(),
    val ref: String? = null,
    val default: Any? = null,
    val money: Boolean = false,
    val custom: Boolean = false,
    val hint: String? = null,
)

data class EntityDef(val table: String, val label: String, val singular: String, val fields: List<FieldDef>)

val STATUS_FR = mapOf(
    "weekly" to "Chaque semaine", "monthly" to "Chaque mois", "quarterly" to "Chaque trimestre", "yearly" to "Chaque année",
    "unpaid" to "Impayée", "partial" to "Partielle", "paid" to "Payée", "pending" to "En attente",
    "active" to "En cours", "planned" to "Planifié", "paused" to "En pause", "done" to "Terminé", "completed" to "Terminé", "cancelled" to "Annulé",
    "draft" to "Brouillon", "sent" to "Envoyé", "signed" to "Signé", "accepted" to "Accepté", "rejected" to "Refusé",
    "todo" to "À faire", "doing" to "En cours", "high" to "Haute", "medium" to "Moyenne", "low" to "Basse",
    "deposit" to "Acompte", "balance" to "Solde", "full" to "Totale", "other" to "Autre",
)
fun tr(k: String?): String = if (k == null) "" else STATUS_FR[k] ?: k.replaceFirstChar { it.uppercase() }

private fun o(vararg v: String) = v.map { it to tr(it) }

val EXPENSE_CATEGORIES = listOf("Activité", "Repas", "Fournitures de bureau", "Récompenses", "Internet et téléphone", "Logiciels", "Transport", "Salaires", "Autre")
private val CATS = EXPENSE_CATEGORIES.map { it to it }

val PAYMENT_METHODS = listOf("mvola" to "MVola", "orange_money" to "Orange Money", "airtel_money" to "Airtel Money", "virement" to "Virement bancaire", "especes" to "Espèces", "cheque" to "Chèque", "autre" to "Autre")

val ENTITIES: Map<String, EntityDef> = listOf(
    EntityDef("clients", "Clients", "client", listOf(
        FieldDef("name", "Nom", FT.TEXT, required = true),
        FieldDef("company", "Société", FT.TEXT),
        FieldDef("email", "E-mail", FT.TEXT),
        FieldDef("phone", "Téléphone", FT.TEXT),
        FieldDef("address", "Adresse", FT.TEXT),
        FieldDef("notes", "Notes", FT.TEXTAREA),
    )),
    EntityDef("projects", "Projets", "projet", listOf(
        FieldDef("name", "Nom du projet", FT.TEXT, required = true),
        FieldDef("client_id", "Client", FT.REF, ref = "clients"),
        FieldDef("status", "Statut", FT.SELECT, options = o("planned", "active", "paused", "done", "cancelled"), default = "active"),
        FieldDef("budget", "Budget", FT.NUMBER, money = true, default = 0),
        FieldDef("start_date", "Date de début", FT.DATE),
        FieldDef("deadline", "Échéance", FT.DATE),
        FieldDef("description", "Description", FT.TEXTAREA),
    )),
    EntityDef("tasks", "Tâches", "tâche", listOf(
        FieldDef("title", "Tâche", FT.TEXT, required = true),
        FieldDef("project_id", "Projet", FT.REF, required = true, ref = "projects"),
        FieldDef("status", "Statut", FT.SELECT, options = o("todo", "doing", "done"), default = "todo"),
        FieldDef("priority", "Priorité", FT.SELECT, options = o("low", "medium", "high"), default = "medium"),
        FieldDef("due_date", "Échéance", FT.DATE),
        FieldDef("weight", "Poids (effort)", FT.NUMBER, default = 1),
        FieldDef("start_time", "Heure de début", FT.TIME),
        FieldDef("end_time", "Heure de fin", FT.TIME),
    )),
    EntityDef("contracts", "Contrats", "contrat", listOf(
        FieldDef("title", "Intitulé", FT.TEXT, required = true),
        FieldDef("description", "Description et résumé des prestations (apparaît sur le contrat)", FT.TEXTAREA, hint = "• Création du site vitrine (5 pages)\n• Formation d'une demi-journée"),
        FieldDef("reference", "Référence", FT.TEXT),
        FieldDef("status", "Statut", FT.SELECT, options = o("draft", "sent", "signed", "completed", "cancelled"), default = "draft"),
        FieldDef("client_id", "Client", FT.REF, ref = "clients"),
        FieldDef("project_id", "Projet", FT.REF, ref = "projects"),
        FieldDef("total_amount", "Montant total (calculé si échéancier)", FT.NUMBER, money = true, default = 0),
        FieldDef("deposit_amount", "Acompte (calculé si échéancier)", FT.NUMBER, money = true, default = 0),
        FieldDef("schedule", "Échéancier de paiement (ex. 50 % à la signature, 50 % à la livraison)", FT.SCHEDULE),
        FieldDef("deposit_paid", "Acompte reçu", FT.CHECKBOX),
        FieldDef("signed_date", "Date de signature", FT.DATE),
        FieldDef("start_date", "Date de début", FT.DATE),
        FieldDef("delivery_date", "Date de livraison", FT.DATE),
        FieldDef("terms", "Conditions générales", FT.TEXTAREA),
    )),
    EntityDef("quotes", "Devis", "devis", listOf(
        FieldDef("description", "Description et résumé de la prestation (apparaît sur le devis)", FT.TEXTAREA, hint = "• Refonte du site vitrine (5 pages)\n• Hébergement et nom de domaine 1 an"),
        FieldDef("number", "Numéro (automatique si vide)", FT.TEXT),
        FieldDef("status", "Statut", FT.SELECT, options = o("draft", "sent", "accepted", "rejected"), default = "draft"),
        FieldDef("client_id", "Client", FT.REF, ref = "clients"),
        FieldDef("project_id", "Projet", FT.REF, ref = "projects"),
        FieldDef("issue_date", "Date d'émission", FT.DATE),
        FieldDef("valid_until", "Valable jusqu'au", FT.DATE),
        FieldDef("tax_rate", "Taux de TVA %", FT.NUMBER, default = 0),
        FieldDef("items", "Lignes du devis", FT.ITEMS),
        FieldDef("notes", "Notes", FT.TEXTAREA),
    )),
    EntityDef("invoices", "Factures", "facture", listOf(
        FieldDef("number", "Numéro (automatique si vide)", FT.TEXT),
        FieldDef("kind", "Type", FT.SELECT, options = o("deposit", "balance", "full", "other"), default = "full"),
        FieldDef("client_id", "Client", FT.REF, ref = "clients"),
        FieldDef("project_id", "Projet", FT.REF, ref = "projects"),
        FieldDef("contract_id", "Contrat", FT.REF, ref = "contracts"),
        FieldDef("issue_date", "Date d'émission", FT.DATE),
        FieldDef("due_date", "Date d'échéance", FT.DATE),
        FieldDef("items", "Lignes de la facture (laisser vide pour saisir un montant global)", FT.ITEMS),
        FieldDef("tax_rate", "Taux de TVA %", FT.NUMBER, default = 0),
        FieldDef("amount", "Montant total TTC (calculé si lignes)", FT.NUMBER, money = true, default = 0),
        FieldDef("notes", "Notes et conditions", FT.TEXTAREA),
    )),
    EntityDef("expenses", "Dépenses", "dépense", listOf(
        FieldDef("description", "Description", FT.TEXT, required = true),
        FieldDef("amount", "Montant", FT.NUMBER, required = true, money = true, default = 0),
        FieldDef("spent_on", "Date", FT.DATE),
        FieldDef("category", "Catégorie", FT.SELECT, options = CATS, custom = true, default = "Autre"),
        FieldDef("vendor", "Fournisseur", FT.TEXT),
        FieldDef("project_id", "Projet", FT.REF, ref = "projects"),
    )),
    EntityDef("savings_goals", "Objectifs d'épargne", "objectif d'épargne", listOf(
        FieldDef("name", "Nom de l'objectif (ex. Voiture, Fonds d'urgence)", FT.TEXT, required = true),
        FieldDef("target_amount", "Montant à atteindre (0 = épargne libre)", FT.NUMBER, money = true, default = 0),
        FieldDef("target_date", "Date souhaitée", FT.DATE),
        FieldDef("note", "Note", FT.TEXT),
    )),
    EntityDef("recurring_charges", "Charges récurrentes", "charge récurrente", listOf(
        FieldDef("description", "Libellé (ex. Abonnement internet)", FT.TEXT, required = true),
        FieldDef("amount", "Montant", FT.NUMBER, required = true, money = true, default = 0),
        FieldDef("frequency", "Périodicité", FT.SELECT, options = o("monthly", "weekly", "quarterly", "yearly"), default = "monthly"),
        FieldDef("category", "Catégorie", FT.SELECT, options = CATS, custom = true, default = "Autre"),
        FieldDef("vendor", "Fournisseur", FT.TEXT),
        FieldDef("start_date", "Première échéance", FT.DATE, required = true),
        FieldDef("end_date", "Fin (facultatif)", FT.DATE),
        FieldDef("project_id", "Projet", FT.REF, ref = "projects"),
        FieldDef("active", "Charge active (génère une dépense à chaque échéance)", FT.CHECKBOX, default = true),
    )),
).associateBy { it.table }
