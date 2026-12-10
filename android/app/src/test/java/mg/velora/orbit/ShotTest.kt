package mg.velora.orbit

import android.app.Application
import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.core.app.ApplicationProvider
import mg.velora.orbit.data.*
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.ui.*
import org.json.JSONObject
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.time.LocalDate

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w360dp-h800dp-xxhdpi")
class ShotTest {
    @get:Rule val rule = androidx.compose.ui.test.junit4.createAndroidComposeRule<androidx.activity.ComponentActivity>()

    private fun j(vararg p: Pair<String, Any?>) = JSONObject().apply { p.forEach { (k, v) -> put(k, v ?: JSONObject.NULL) } }

    private fun snapshot(): Snapshot {
        val t = LocalDate.now()
        fun d(n: Long) = t.plusDays(n).toString()
        val raw = mapOf(
            "clients" to listOf(
                j("id" to "c1", "name" to "Rakoto Andrianina", "company" to "Vanille & Co", "email" to "rakoto@vanille.mg", "phone" to "0341234567"),
                j("id" to "c2", "name" to "Hery Rasoa", "company" to null, "email" to "hery@mail.mg"),
                j("id" to "c3", "name" to "Société Malagasy Tech Solutions Internationale", "company" to "MTS")),
            "projects" to listOf(
                j("id" to "p1", "client_id" to "c1", "name" to "Refonte du site e-commerce vanille", "status" to "active", "deadline" to d(12), "budget" to 4500000),
                j("id" to "p2", "client_id" to "c2", "name" to "Application mobile", "status" to "active", "deadline" to d(-3), "budget" to 1200000),
                j("id" to "p3", "client_id" to "c3", "name" to "Logo", "status" to "completed", "deadline" to d(-20), "budget" to 300000)),
            "tasks" to listOf(
                j("id" to "t1", "project_id" to "p1", "title" to "Maquettes écrans principaux", "status" to "done", "weight" to 2, "due_date" to d(-2)),
                j("id" to "t2", "project_id" to "p1", "title" to "Intégration du paiement mobile money Orange / Telma / Airtel", "status" to "doing", "weight" to 3, "due_date" to d(0), "priority" to "high", "start_time" to "09:30:00", "end_time" to "11:30:00"),
                j("id" to "t4", "project_id" to "p2", "title" to "Réunion client", "status" to "todo", "weight" to 1, "due_date" to d(0), "start_time" to "10:00:00", "end_time" to "11:00:00"),
                j("id" to "t5", "project_id" to "p1", "title" to "Livraison maquettes", "status" to "todo", "weight" to 1, "due_date" to d(0), "start_time" to "14:00:00"),
                j("id" to "t3", "project_id" to "p2", "title" to "Tests", "status" to "todo", "weight" to 1, "due_date" to d(-1))),
            "contracts" to listOf(j("id" to "k1", "client_id" to "c1", "project_id" to "p1", "title" to "Contrat site e-commerce", "status" to "active", "total_amount" to 4500000, "delivery_date" to d(12), "number" to "CT-0001")),
            "quotes" to listOf(j("id" to "q1", "client_id" to "c2", "title" to "Devis application", "status" to "sent", "total_amount" to 1200000, "number" to "DV-0001", "issue_date" to d(-5))),
            "invoices" to listOf(
                j("id" to "i1", "client_id" to "c1", "project_id" to "p1", "number" to "FA-0001", "kind" to "deposit", "amount" to 1350000, "due_date" to d(-4), "status" to "unpaid"),
                j("id" to "i2", "client_id" to "c2", "project_id" to "p2", "number" to "FA-0002", "kind" to "final", "amount" to 800000, "due_date" to d(5), "status" to "unpaid"),
                j("id" to "i3", "client_id" to "c3", "project_id" to "p3", "number" to "FA-0003", "kind" to "final", "amount" to 300000, "due_date" to d(-30), "status" to "paid")),
            "payments" to listOf(j("id" to "pay1", "invoice_id" to "i3", "amount" to 300000, "paid_on" to d(-10), "method" to "mvola"), j("id" to "pay2", "invoice_id" to "i1", "amount" to 500000, "paid_on" to d(-2), "method" to "cash")),
            "expenses" to listOf(j("id" to "e1", "amount" to 85000, "spent_on" to d(-3), "category" to "Logiciels", "label" to "Licence"), j("id" to "e2", "amount" to 40000, "spent_on" to d(-1), "category" to "Transport")),
            "recurring_charges" to listOf(j("id" to "r1", "label" to "Hébergement", "amount" to 60000, "category" to "Hébergement", "day_of_month" to 5, "active" to true)),
            "savings_goals" to listOf(j("id" to "s1", "name" to "Voiture", "target_amount" to 3000000, "target_date" to d(120))),
            "savings_entries" to listOf(j("id" to "se1", "goal_id" to "s1", "amount" to 800000, "kind" to "deposit", "entry_date" to d(-6))),
            "reminders" to emptyList(),
        )
        fun rows(k: String) = raw[k].orEmpty()
        return Snapshot(
            clients = rows("clients").map { Client(it.getString("id"), it.str("name") ?: "—", it.str("company")) },
            projects = rows("projects").map { Project(it.getString("id"), it.str("client_id"), it.str("name") ?: "Projet", it.str("status") ?: "active", date(it, "deadline"), it.num("budget")) },
            tasks = rows("tasks").map { Task(it.getString("id"), it.str("project_id"), it.str("title") ?: "Tâche", it.str("status") ?: "todo", it.num("weight"), date(it, "due_date"), minutes(it.str("start_time")), minutes(it.str("end_time"))) },
            contracts = rows("contracts").map { Contract(it.getString("id"), it.str("client_id"), it.str("project_id"), it.str("title") ?: "Contrat", it.str("status") ?: "draft", it.num("total_amount"), date(it, "delivery_date")) },
            invoices = rows("invoices").map { Invoice(it.getString("id"), it.str("client_id"), it.str("project_id"), it.str("number") ?: "—", it.str("kind") ?: "other", it.num("amount"), date(it, "due_date"), it.str("status") ?: "unpaid") },
            payments = rows("payments").map { Payment(it.getString("invoice_id"), it.num("amount"), date(it, "paid_on")) },
            expenses = rows("expenses").map { Expense(it.num("amount"), date(it, "spent_on")) },
            raw = raw,
        )
    }

    private fun vm(): AppViewModel {
        val app = ApplicationProvider.getApplicationContext<Application>()
        SessionStore(app).clear()
        val v = AppViewModel(app)
        val ms = AppViewModel::class.java.getDeclaredMethod("setSession", Session::class.java); ms.isAccessible = true
        ms.invoke(v, Session("tok", "ref", System.currentTimeMillis() / 1000 + 3600, "uid", "rakoto@example.mg", "Andry Rakoto", "", "MGA"))
        val m = AppViewModel::class.java.getDeclaredMethod("setSnapshot", Snapshot::class.java); m.isAccessible = true; m.invoke(v, snapshot())
        return v
    }

    private val nav = Nav(go = {}, back = {}, web = {})

    private fun shoot(name: String, content: @Composable (AppViewModel, Snapshot) -> Unit) {
        val v = vm(); val snap = snapshot()
        File("/tmp/shots").mkdirs()
                rule.runOnUiThread { rule.activity.actionBar?.hide() }
        Palette.mode = "light"
        rule.setContent { OrbitTheme { Box(Modifier.fillMaxSize().background(Palette.Bg).statusBarsPadding()) { content(v, snap) } } }
        for (mode in listOf("light", "dark")) {
            Palette.mode = mode
            androidx.compose.runtime.snapshots.Snapshot.sendApplyNotifications()
            rule.mainClock.advanceTimeBy(600); org.robolectric.shadows.ShadowLooper.idleMainLooper()
            val dv = rule.activity.window.decorView
            val bmp = Bitmap.createBitmap(dv.width.coerceAtLeast(1), dv.height.coerceAtLeast(1), Bitmap.Config.ARGB_8888)
            dv.draw(android.graphics.Canvas(bmp))
            File("/tmp/shots/${name}_$mode.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        }
    }

    private val hdr: @Composable () -> Unit = {}

    @Test fun home() = shoot("home") { v, s -> HomeScreen(v, s, nav, hdr) }
    @Test fun calendar() = shoot("calendar") { v, s -> CalendarScreen(s, "MGA", nav) { m, _, _ -> androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.padding(16.dp)) { androidx.compose.material3.Text(m, fontSize = 18.sp) } } }
    @Test fun projects() = shoot("projects") { v, s -> ProjectsScreen(v, s, nav, {}, hdr) }
    @Test fun chat() = shoot("chat") { v, _ -> ChatScreen(v, nav, hdr) }
    @Test fun plus() = shoot("plus") { v, _ -> PlusScreen(v, nav) }
    @Test fun clients() = shoot("clients") { v, s -> ClientsScreen(v, s, nav) }
    @Test fun contacts() = shoot("contacts") { _, s -> ContactsScreen(s, nav) }
    @Test fun pdfs() {
        val v = vm(); val snap = snapshot(); File("/tmp/shots").mkdirs()
        val ctx = androidx.test.core.app.ApplicationProvider.getApplicationContext<Application>()
        for ((tbl, rec) in listOf("invoices" to snap.rows("invoices").first(), "contracts" to snap.rows("contracts").first(), "quotes" to snap.rows("quotes").first())) {
            runCatching {
                val meta = JSONObject().put("business_name", "Velora Solution").put("business_address", "Lot II A 45, Antananarivo 101").put("business_email", "contact@velora.mg").put("business_phone", "034 12 345 67").put("business_nif", "4001234567").put("business_stat", "62011 11 2024 0 00123").put("business_bank", "Virement BNI Madagascar : 00005 00001 12345678901 22 · MVola 034 12 345 67")
                PdfMaker.previewBitmaps(snap, tbl, rec, meta, "MGA", "Andry Rakoto").forEachIndexed { i, b -> File("/tmp/shots/pdf_${tbl}_$i.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) } }
            }.onFailure { File("/tmp/shots/pdf_$tbl.err").writeText(it.stackTraceToString().take(1500)) }
        }
    }
    @Test fun client() = shoot("client") { v, s -> ClientDetail(v, s, "c1", nav) }
    @Test fun project() = shoot("project") { v, s -> ProjectDetail(v, s, "p1", nav) }
    @Test fun billing() = shoot("billing") { v, s -> BillingScreen(v, s, "overview", nav) }
    @Test fun invoices() = shoot("invoices") { v, s -> BillingScreen(v, s, "invoices", nav) }
    @Test fun documents() = shoot("documents") { v, s -> DocumentsScreen(v, s, "contracts", nav) }
    @Test fun finances() = shoot("finances") { v, s -> FinancesScreen(v, s, "expenses", nav) }
    @Test fun savings() = shoot("savings") { v, s -> SavingsScreen(v, s, nav) }
    @Test fun account() = shoot("account") { v, _ -> AccountScreen(v, nav) }
    @Test fun lock() = shoot("lock") { _, _ -> mg.velora.orbit.ui.LockScreen(androidx.test.core.app.ApplicationProvider.getApplicationContext(), {}, {}) }
    @Test fun notifications() = shoot("notifications") { v, s -> NotificationsScreen(v, s, nav) }
    @Test fun search() = shoot("search") { v, s -> SearchScreen(v, s, nav) }
    @Test fun billingPayments() = shoot("billing_payments") { v, s -> BillingScreen(v, s, "payments", nav) }
    @Test fun billingRelances() = shoot("billing_relances") { v, s -> BillingScreen(v, s, "relances", nav) }
    @Test fun quotes() = shoot("quotes") { v, s -> DocumentsScreen(v, s, "quotes", nav) }
    @Test fun financesRecurring() = shoot("finances_recurring") { v, s -> FinancesScreen(v, s, "recurring", nav) }
    @Test fun financesCategories() = shoot("finances_categories") { v, s -> FinancesScreen(v, s, "categories", nav) }
    @Test fun settings() = shoot("settings") { v, _ -> SettingsScreen(v, nav) }
    @Test fun formInvoice() = shoot("form_invoice") { v, s -> EntityFormDialog(v, s, "invoices", null, onClose = {}) }
    @Test fun confirm() = shoot("confirm") { _, _ -> ConfirmDialog("Supprimer la facture ?", "FA-0001 sera supprimée définitivement.", "Supprimer", {}) {} }
    @Test fun loading() = shoot("loading") { _, _ -> androidx.compose.foundation.layout.Column(androidx.compose.ui.Modifier.padding(16.dp)) { LoadingState(true, null) {} } }
    @Test fun nav() = shoot("nav") { _, _ -> androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.padding(16.dp)) { BottomBar(listOf(androidx.compose.material.icons.Icons.Rounded.Home to "Accueil", androidx.compose.material.icons.Icons.Rounded.CalendarMonth to "Calendrier", androidx.compose.material.icons.Icons.Rounded.FolderOpen to "Projets", androidx.compose.material.icons.Icons.Rounded.AutoAwesome to "Assistant", androidx.compose.material.icons.Icons.Rounded.GridView to "Plus"), 2, {}) } }
    @Test fun savingDetail() = shoot("saving_detail") { v, s -> SavingDetail(v, s, s.rows("savings_goals").first().id(), nav) }
    @Test fun avatar() = shoot("avatar") { v, _ -> AvatarSheetContent(v.session!!, "Vanille & Co", 3, "1.3.11", {}, {}, {}) }
    @Test fun login() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        SessionStore(app).let { runCatching { it.clear() } }
        shoot("login") { _, _ -> LoginScreen(AppViewModel(app)) }
    }
}
