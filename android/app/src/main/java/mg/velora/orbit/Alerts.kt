package mg.velora.orbit

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import mg.velora.orbit.data.Api
import mg.velora.orbit.data.Repository
import mg.velora.orbit.data.SessionStore
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import java.time.LocalDate
import java.util.concurrent.TimeUnit

data class AlertItem(val group: Int, val title: String, val detail: String, val route: String, val kind: String, val date: LocalDate)

/** Alertes sur le téléphone : factures en retard ou à échéance, tâches à faire. Vérifiées toutes les 6 heures. */
object Alerts {
    const val CHANNEL = "orbit_alerts"
    private const val WORK = "orbit_alerts_check"
    const val EXTRA_ROUTE = "route"

    fun enabled(ctx: Context) = ctx.getSharedPreferences("orbit_prefs", Context.MODE_PRIVATE).getBoolean("notifications", true)
    fun setEnabled(ctx: Context, on: Boolean) {
        ctx.getSharedPreferences("orbit_prefs", Context.MODE_PRIVATE).edit().putBoolean("notifications", on).apply()
        if (on) schedule(ctx) else cancel(ctx)
    }

    fun canNotify(ctx: Context) = Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    fun createChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT >= 26) {
            val ch = NotificationChannel(CHANNEL, "Alertes Orbit", NotificationManager.IMPORTANCE_DEFAULT).apply { description = "Factures en retard, échéances et tâches du jour" }
            ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }

    fun schedule(ctx: Context) {
        if (!enabled(ctx)) return
        val req = PeriodicWorkRequestBuilder<AlertWorker>(6, TimeUnit.HOURS).setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req)
    }

    fun cancel(ctx: Context) { WorkManager.getInstance(ctx).cancelUniqueWork(WORK) }

    /** Résumé des points d'attention du jour (vide si tout va bien). */
    fun summary(s: Snapshot, currency: String): Pair<String, String>? {
        val today = LocalDate.now()
        val late = s.overdueInvoices
        val soon = s.invoices.filter { s.isOpen(it) && s.remaining(it) > 0.005 && it.due != null && !it.due.isBefore(today) && !it.due.isAfter(today.plusDays(2)) }
        val lateTasks = s.overdueTasks
        val dueToday = s.tasks.filter { it.status != "done" && it.due == today }
        val lines = mutableListOf<String>()
        if (late.isNotEmpty()) lines += "${late.size} facture(s) en retard : ${money(late.sumOf { s.remaining(it) }, currency)}"
        if (soon.isNotEmpty()) lines += "${soon.size} facture(s) à échéance sous 48 h : ${money(soon.sumOf { s.remaining(it) }, currency)}"
        if (lateTasks.isNotEmpty()) lines += "${lateTasks.size} tâche(s) en retard"
        if (dueToday.isNotEmpty()) lines += "${dueToday.size} tâche(s) à terminer aujourd'hui"
        if (lines.isEmpty()) return null
        return (if (late.isNotEmpty() || lateTasks.isNotEmpty()) "À traiter en priorité" else "À surveiller aujourd'hui") to lines.joinToString("\n")
    }

    /** Dépenses anormalement élevées ce mois-ci (titre, détail) ; null si tout est normal. */
    fun spendingAlert(s: Snapshot, currency: String): Pair<String, String>? {
        val today = LocalDate.now()
        val spent = s.spentIn(today.year, today.monthValue)
        if (spent <= 0.0) return null
        val prev = (1..3).map { today.minusMonths(it.toLong()) }.map { s.spentIn(it.year, it.monthValue) }.filter { it > 0.0 }
        val avg = if (prev.size >= 2) prev.average() else 0.0
        val got = s.collectedIn(today.year, today.monthValue)
        val lines = mutableListOf<String>()
        if (avg > 0 && spent > avg * 1.25) lines += "Déjà ${money(spent, currency)} dépensés ce mois (+${((spent / avg - 1) * 100).toInt()} % par rapport à votre moyenne de ${money(avg, currency)})."
        if (got > 0 && spent > got) lines += "Vos dépenses (${money(spent, currency)}) dépassent vos encaissements du mois (${money(got, currency)})."
        if (lines.isEmpty()) return null
        return "Dépenses élevées ce mois-ci" to lines.joinToString("\n") + "\nPensez à revoir vos plus grosses catégories."
    }

    /** Liste détaillée pour le centre de notifications. group : 0 en retard, 1 aujourd'hui, 2 cette semaine, 3 à venir. */
    fun items(s: Snapshot, currency: String): List<AlertItem> {
        val today = LocalDate.now()
        fun fmt(d: LocalDate) = "%02d/%02d".format(d.dayOfMonth, d.monthValue)
        fun grp(d: LocalDate) = when { d.isBefore(today) -> 0; d == today -> 1; !d.isAfter(today.plusDays(7)) -> 2; else -> 3 }
        val out = mutableListOf<AlertItem>()
        s.invoices.filter { s.isOpen(it) && s.remaining(it) > 0.005 && it.due != null && !it.due.isAfter(today.plusDays(14)) }.forEach {
            val d = it.due!!
            out += AlertItem(grp(d), if (d.isBefore(today)) "Facture ${it.number} en retard" else "Facture ${it.number} à échéance",
                "${s.clientName(it.clientId)} · reste ${money(s.remaining(it), currency)} · échéance ${fmt(d)}", "billing:invoices", "invoice", d)
        }
        s.tasks.filter { it.status != "done" && it.due != null && !it.due.isAfter(today.plusDays(14)) }.forEach {
            val d = it.due!!
            out += AlertItem(grp(d), if (d.isBefore(today)) "Tâche en retard" else "Tâche à faire", "${it.title} · ${fmt(d)}", if (it.projectId != null) "project:" + it.projectId else "projects", "task", d)
        }
        s.contracts.filter { it.delivery != null && it.status !in setOf("completed", "cancelled") && !it.delivery.isAfter(today.plusDays(14)) }.forEach {
            val d = it.delivery!!
            out += AlertItem(grp(d), if (d.isBefore(today)) "Livraison dépassée" else "Livraison prévue", "${it.title} · ${fmt(d)}", "documents:contracts", "delivery", d)
        }
        spendingAlert(s, currency)?.let { out += AlertItem(1, it.first, it.second.lineSequence().first(), "finances:expenses", "spending", today) }
        return out.sortedWith(compareBy({ it.group }, { it.date }))
    }

    @android.annotation.SuppressLint("MissingPermission")
    fun notify(ctx: Context, title: String, text: String, route: String, id: Int = 1001) {
        if (!canNotify(ctx)) return
        createChannel(ctx)
        val open = Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra(EXTRA_ROUTE, route)
        val pi = PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_stat_orbit).setContentTitle(title)
            .setContentText(text.lineSequence().first()).setStyle(NotificationCompat.BigTextStyle().bigText(text)).setContentIntent(pi).setAutoCancel(true).build()
        runCatching { NotificationManagerCompat.from(ctx).notify(id, n) }
    }
}

class AlertWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val store = SessionStore(applicationContext)
        var s = store.load() ?: return Result.success()
        if (!Alerts.enabled(applicationContext)) return Result.success()
        return try {
            if (s.expiresAt - System.currentTimeMillis() / 1000 < 60) { s = Api.refresh(s); store.save(s) }
            val snap = Repository.load(s)
            // Une seule notification par jour et par contenu : pas de répétition toutes les 6 h.
            val prefs = applicationContext.getSharedPreferences("orbit_prefs", Context.MODE_PRIVATE)
            Alerts.summary(snap, s.currency)?.let { sum ->
                val key = LocalDate.now().toString() + sum.second.hashCode()
                if (prefs.getString("last_alert", "") != key) {
                    prefs.edit().putString("last_alert", key).apply()
                    Alerts.notify(applicationContext, sum.first, sum.second, "billing:invoices")
                }
            }
            Alerts.spendingAlert(snap, s.currency)?.let { sp ->
                val key = LocalDate.now().toString() + sp.second.hashCode()
                if (prefs.getString("last_spend_alert", "") != key) {
                    prefs.edit().putString("last_spend_alert", key).apply()
                    Alerts.notify(applicationContext, sp.first, sp.second, "finances:expenses", 1002)
                }
            }
            Result.success()
        } catch (e: Throwable) { Result.retry() }
    }
}
