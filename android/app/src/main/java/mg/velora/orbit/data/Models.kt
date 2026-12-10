package mg.velora.orbit.data

import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

/** Lit une chaîne en traitant le null JSON comme absent. */
fun JSONObject.str(key: String): String? = if (isNull(key) || !has(key)) null else optString(key)

fun JSONObject.num(key: String): Double = if (isNull(key)) 0.0 else optDouble(key, 0.0)

data class Client(val id: String, val name: String, val company: String?)
data class Project(val id: String, val clientId: String?, val name: String, val status: String, val deadline: LocalDate?, val budget: Double)
data class Task(val id: String, val projectId: String?, val title: String, val status: String, val weight: Double, val due: LocalDate?, val startMin: Int? = null, val endMin: Int? = null)
data class Contract(val id: String, val clientId: String?, val projectId: String?, val title: String, val status: String, val total: Double, val delivery: LocalDate?)
data class Invoice(val id: String, val clientId: String?, val projectId: String?, val number: String, val kind: String, val amount: Double, val due: LocalDate?, val status: String)
data class Payment(val invoiceId: String, val amount: Double, val paidOn: LocalDate?)
data class Expense(val amount: Double, val spentOn: LocalDate?)

data class Snapshot(
    val clients: List<Client>,
    val projects: List<Project>,
    val tasks: List<Task>,
    val contracts: List<Contract>,
    val invoices: List<Invoice>,
    val payments: List<Payment>,
    val expenses: List<Expense>,
    /** Lignes brutes (toutes les colonnes) de chaque table, pour les écrans de détail et les formulaires. */
    val raw: Map<String, List<JSONObject>> = emptyMap(),
) {
    fun rows(table: String): List<JSONObject> = raw[table].orEmpty()
    fun row(table: String, id: String?): JSONObject? = if (id == null) null else rows(table).firstOrNull { it.optString("id") == id }

    private val clientById = clients.associateBy { it.id }
    private val paidByInvoice = payments.groupBy { it.invoiceId }.mapValues { e -> e.value.sumOf { it.amount } }

    fun clientName(id: String?) = clientById[id]?.name ?: "—"
    fun paid(i: Invoice) = paidByInvoice[i.id] ?: 0.0
    fun isOpen(i: Invoice) = i.status != "paid" && i.status != "cancelled"
    fun remaining(i: Invoice) = if (isOpen(i)) (i.amount - paid(i)).coerceAtLeast(0.0) else 0.0

    fun tasksOf(p: Project) = tasks.filter { it.projectId == p.id }

    /** Avancement automatique : poids des tâches terminées / poids total. */
    fun progress(p: Project): Float {
        val t = tasksOf(p)
        val total = t.sumOf { it.weight }
        if (total <= 0.0) return if (p.status == "completed" || p.status == "done") 1f else 0f
        return (t.filter { it.status == "done" }.sumOf { it.weight } / total).toFloat().coerceIn(0f, 1f)
    }

    fun isActive(p: Project) = p.status !in setOf("completed", "done", "cancelled", "archived")
    val activeProjects get() = projects.filter { isActive(it) }

    fun collectedIn(year: Int, month: Int) = payments.filter { it.paidOn != null && it.paidOn.year == year && it.paidOn.monthValue == month }.sumOf { it.amount }
    fun dueIn(year: Int, month: Int) = invoices.filter { isOpen(it) && it.due != null && it.due.year == year && it.due.monthValue == month }.sumOf { remaining(it) }
    fun spentIn(year: Int, month: Int) = expenses.filter { it.spentOn != null && it.spentOn.year == year && it.spentOn.monthValue == month }.sumOf { it.amount }
    val outstanding get() = invoices.sumOf { remaining(it) }

    val overdueTasks get() = tasks.filter { it.status != "done" && it.due != null && it.due.isBefore(LocalDate.now()) }
    val overdueInvoices get() = invoices.filter { isOpen(it) && it.due != null && it.due.isBefore(LocalDate.now()) && remaining(it) > 0.005 }

    fun events(): List<Event> {
        val out = mutableListOf<Event>()
        val projectName = projects.associate { it.id to it.name }
        tasks.filter { it.status != "done" && it.due != null }.forEach {
            out += Event(it.due!!, Kind.TASK, it.title, projectName[it.projectId] ?: "Tâche", null, listOf(projectName[it.projectId] ?: it.title), "project:" + it.projectId, it.startMin, it.endMin)
        }
        invoices.filter { isOpen(it) && it.due != null && remaining(it) > 0.005 }.forEach {
            out += Event(it.due!!, Kind.INVOICE, "Facture ${it.number}", clientName(it.clientId), remaining(it), listOf(clientName(it.clientId)), "billing:invoices")
        }
        contracts.filter { it.delivery != null && it.status !in setOf("completed", "cancelled") }.forEach {
            out += Event(it.delivery!!, Kind.DELIVERY, it.title, clientName(it.clientId), null, listOf(clientName(it.clientId)), "documents:contracts")
        }
        return out.sortedBy { it.date }
    }
}

enum class Kind(val label: String) { TASK("Tâches"), INVOICE("Factures"), DELIVERY("Livraisons") }

data class Event(val date: LocalDate, val kind: Kind, val title: String, val subtitle: String, val amount: Double?, val people: List<String>, val route: String = "calendar", val startMin: Int? = null, val endMin: Int? = null)

/** « 08:30:00 » → minutes depuis minuit (510). */
fun minutes(t: String?): Int? = t?.takeIf { it.length >= 5 }?.let { (it.substring(0, 2).toIntOrNull() ?: return null) * 60 + (it.substring(3, 5).toIntOrNull() ?: return null) }

fun hhmm(m: Int) = "%02d:%02d".format(m / 60, m % 60)

fun date(o: JSONObject, k: String): LocalDate? = o.str(k)?.take(10)?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

private fun <T> JSONArray.map(f: (JSONObject) -> T): List<T> = List(length()) { f(getJSONObject(it)) }

object Repository {
    private val TABLES = listOf("clients", "projects", "tasks", "contracts", "quotes", "invoices", "payments", "expenses", "recurring_charges", "savings_goals", "savings_entries", "reminders")

    suspend fun load(s: Session): Snapshot = coroutineScope {
        val jobs = TABLES.associateWith { t -> async { Api.table(t, "*", s) } }
        val raw = jobs.mapValues { (_, j) -> j.await().let { a -> List(a.length()) { a.getJSONObject(it) } } }
        fun rows(t: String) = raw[t].orEmpty()
        Snapshot(
            clients = rows("clients").map { Client(it.getString("id"), it.str("name") ?: "—", it.str("company")) },
            projects = rows("projects").map { Project(it.getString("id"), it.str("client_id"), it.str("name") ?: "Projet", it.str("status") ?: "active", date(it, "deadline"), it.num("budget")) },
            tasks = rows("tasks").map { Task(it.getString("id"), it.str("project_id"), it.str("title") ?: "Tâche", it.str("status") ?: "todo", it.num("weight").let { w -> if (w <= 0) 1.0 else w }, date(it, "due_date"), minutes(it.str("start_time")), minutes(it.str("end_time"))) },
            contracts = rows("contracts").map { Contract(it.getString("id"), it.str("client_id"), it.str("project_id"), it.str("title") ?: "Contrat", it.str("status") ?: "draft", it.num("total_amount"), date(it, "delivery_date")) },
            invoices = rows("invoices").map { Invoice(it.getString("id"), it.str("client_id"), it.str("project_id"), it.str("number") ?: "—", it.str("kind") ?: "other", it.num("amount"), date(it, "due_date"), it.str("status") ?: "unpaid") },
            payments = rows("payments").map { Payment(it.getString("invoice_id"), it.num("amount"), date(it, "paid_on")) },
            expenses = rows("expenses").map { Expense(it.num("amount"), date(it, "spent_on")) },
            raw = raw,
        )
    }
}

/** « 1 100 000 Ar » : séparateur de milliers (espace insécable fine) et symbole selon la devise. */
fun money(v: Double, currency: String): String {
    val symbol = when (currency) { "EUR" -> "€"; "USD" -> "$"; else -> "Ar" }
    val decimals = if (currency == "MGA") 0 else 2
    val sign = if (v < 0) "– " else ""
    val n = abs(v)
    val body = if (decimals == 0) groupDigits(n.roundToLong().toString()) else {
        val s = String.format(Locale.US, "%.2f", n)
        groupDigits(s.substringBefore('.')) + "," + s.substringAfter('.')
    }
    return "$sign$body\u00A0$symbol"
}

/** « 400 k Ar », « 1,2 M Ar » pour les petits espaces. */
fun moneyShort(v: Double, currency: String): String {
    val symbol = when (currency) { "EUR" -> "€"; "USD" -> "$"; else -> "Ar" }
    val n = abs(v)
    val body = when {
        n >= 1_000_000 -> String.format(Locale.FRANCE, "%.1f M", n / 1_000_000).replace(",0", "")
        n >= 1_000 -> String.format(Locale.FRANCE, "%.0f k", n / 1_000)
        else -> n.roundToLong().toString()
    }
    return "${if (v < 0) "– " else ""}$body $symbol"
}

private fun groupDigits(s: String): String = s.reversed().chunked(3).joinToString(" ").reversed()
