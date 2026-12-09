package mg.velora.orbit

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.toMutableStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import mg.velora.orbit.ui.AccountScreen
import mg.velora.orbit.ui.Avatar
import mg.velora.orbit.ui.BillingScreen
import mg.velora.orbit.ui.BottomBar
import mg.velora.orbit.ui.CalendarScreen
import mg.velora.orbit.ui.ChatScreen
import mg.velora.orbit.ui.CircleButton
import mg.velora.orbit.ui.ClientDetail
import mg.velora.orbit.ui.ClientsScreen
import mg.velora.orbit.ui.DocumentsScreen
import mg.velora.orbit.ui.EmptyNote
import mg.velora.orbit.ui.EntityFormDialog
import mg.velora.orbit.ui.FinancesScreen
import mg.velora.orbit.ui.HomeScreen
import mg.velora.orbit.ui.LoginScreen
import mg.velora.orbit.ui.Nav
import mg.velora.orbit.ui.OrbitTheme
import mg.velora.orbit.ui.Palette
import mg.velora.orbit.ui.PlusScreen
import mg.velora.orbit.ui.ProjectDetail
import mg.velora.orbit.ui.ProjectsScreen
import mg.velora.orbit.ui.SavingsScreen
import mg.velora.orbit.ui.SearchScreen
import mg.velora.orbit.ui.SettingsScreen
import mg.velora.orbit.ui.openWeb
import java.time.LocalDate

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()
    private var pendingRoute by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        Alerts.createChannel(this)
        pendingRoute = intent?.getStringExtra(Alerts.EXTRA_ROUTE)
        setContent { OrbitTheme { Root(vm, pendingRoute) { pendingRoute = null } } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        pendingRoute = intent.getStringExtra(Alerts.EXTRA_ROUTE)
    }
}

private val TAB_ROUTES = listOf("home", "calendar", "projects", "chat")

private fun tabIndex(route: String) = when {
    route == "home" -> 0
    route == "calendar" -> 1
    route == "projects" || route.startsWith("project:") -> 2
    route == "chat" -> 3
    else -> 4
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Root(vm: AppViewModel, incoming: String?, consumed: () -> Unit) {
    val ctx = LocalContext.current
    if (vm.session == null) { LoginScreen(vm); return }

    val stack = rememberSaveable(saver = listSaver(save = { it.toList() }, restore = { it.toMutableStateList() })) { mutableStateListOf("home") }
    val route = stack.last()
    var showAlerts by remember { mutableStateOf(false) }
    var showMenu by remember { mutableStateOf(false) }
    var newForm by remember { mutableStateOf<String?>(null) }
    val snackbar = remember { SnackbarHostState() }

    val askPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { Alerts.schedule(ctx) }
    LaunchedEffect(vm.session?.userId) {
        if (Build.VERSION.SDK_INT >= 33 && !Alerts.canNotify(ctx)) askPermission.launch(Manifest.permission.POST_NOTIFICATIONS) else Alerts.schedule(ctx)
    }
    LaunchedEffect(incoming) { if (incoming != null) { stack.clear(); stack += "home"; if (incoming != "home") stack += incoming; consumed() } }
    LaunchedEffect(vm.toast) { vm.toast?.let { snackbar.showSnackbar(it); vm.clearToast() } }

    fun go(r: String) {
        if (r == route) return
        if (r in TAB_ROUTES || r == "plus") { stack.clear(); stack += "home"; if (r != "home") stack += r } else stack += r
    }
    val nav = Nav(go = ::go, back = { if (stack.size > 1) stack.removeAt(stack.lastIndex) }, web = { openWeb(ctx, it) })
    BackHandler(enabled = stack.size > 1) { nav.back() }

    val snap = vm.snapshot
    val s = vm.session!!

    @Composable
    fun TopBar(title: String? = null) {
        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.clip(RoundedCornerShape(50)).clickable(onClickLabel = "Compte") { showMenu = true }) {
                Avatar(s.name.ifBlank { s.email }, s.avatarUrl, size = 46.dp, ring = true)
            }
            if (title != null) Text(title, fontSize = 20.sp, fontWeight = FontWeight.Medium, color = Palette.Ink, modifier = Modifier.padding(start = 12.dp))
            Box(Modifier.weight(1f))
            CircleButton(Icons.Rounded.Search, "Rechercher", { go("search") })
            Box(Modifier.padding(start = 10.dp)) {
                CircleButton(Icons.Rounded.Notifications, "Alertes", { showAlerts = true }, badge = snap != null && Alerts.summary(snap, s.currency) != null)
            }
        }
    }

    Box(Modifier.fillMaxSize().background(Palette.Bg)) {
        Box(Modifier.fillMaxSize().statusBarsPadding()) {
            if (snap == null) {
                Column(Modifier.fillMaxSize().padding(16.dp)) {
                    TopBar()
                    EmptyNote(if (vm.loading) "Chargement de vos données…" else (vm.error ?: "Aucune donnée."))
                    if (!vm.loading) TextButton({ vm.refresh() }) { Text("Réessayer") }
                }
            } else {
                PullToRefreshBox(isRefreshing = vm.loading, onRefresh = { vm.refresh() }, modifier = Modifier.fillMaxSize()) {
                    val base = route.substringBefore(":")
                    val arg = route.substringAfter(":", "")
                    when (base) {
                        "home" -> HomeScreen(vm, snap, nav) { TopBar() }
                        "calendar" -> CalendarScreen(snap, s.currency, nav) { month, prev, next ->
                            Column(Modifier.padding(horizontal = 16.dp)) {
                                TopBar()
                                Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                                    CircleButton(Icons.Rounded.ChevronLeft, "Mois précédent", prev)
                                    Text(month, fontSize = 18.sp, fontWeight = FontWeight.Medium, color = Palette.Ink, modifier = Modifier.padding(horizontal = 18.dp))
                                    CircleButton(Icons.Rounded.ChevronRight, "Mois suivant", next)
                                }
                            }
                        }
                        "projects" -> ProjectsScreen(vm, snap, nav, onNew = { newForm = "projects" }) { TopBar("Projets") }
                        "chat" -> ChatScreen(vm, nav) { TopBar("Assistant") }
                        "plus" -> PlusScreen(vm, nav)
                        "clients" -> ClientsScreen(vm, snap, nav)
                        "client" -> ClientDetail(vm, snap, arg, nav)
                        "project" -> ProjectDetail(vm, snap, arg, nav)
                        "documents" -> DocumentsScreen(vm, snap, arg.ifBlank { "contracts" }, nav)
                        "billing" -> BillingScreen(vm, snap, arg.ifBlank { "overview" }, nav)
                        "finances" -> FinancesScreen(vm, snap, arg.ifBlank { "invoices" }, nav)
                        "savings" -> SavingsScreen(vm, snap, nav)
                        "search" -> SearchScreen(vm, snap, nav)
                        "account" -> AccountScreen(vm, nav)
                        "settings" -> SettingsScreen(vm, nav)
                        else -> PlusScreen(vm, nav)
                    }
                }
            }
        }
        SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.navigationBars).padding(bottom = 88.dp))
        BottomBar(
            listOf(Icons.Rounded.Home to "Accueil", Icons.Rounded.CalendarMonth to "Calendrier", Icons.Rounded.MenuBook to "Projets", Icons.Rounded.ChatBubbleOutline to "Assistant", Icons.Rounded.Apps to "Plus"),
            tabIndex(route), { i -> go(if (i < 4) TAB_ROUTES[i] else "plus") },
            Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.navigationBars).padding(bottom = 14.dp),
        )
    }

    if (snap != null && newForm != null) EntityFormDialog(vm, snap, newForm!!, null, emptyMap(), onClose = { newForm = null })

    if (showMenu) AlertDialog(
        onDismissRequest = { showMenu = false },
        title = { Text(s.name.ifBlank { "Mon compte" }) },
        text = { Text(s.email) },
        confirmButton = { TextButton({ showMenu = false; go("account") }) { Text("Mon compte") } },
        dismissButton = { TextButton({ showMenu = false; Alerts.cancel(ctx); vm.logout() }) { Text("Se déconnecter", color = Palette.Red) } },
    )
    if (showAlerts) AlertsDialog(snap, s.currency, nav) { showAlerts = false }
}

@Composable
private fun AlertsDialog(snap: Snapshot?, currency: String, nav: Nav, onClose: () -> Unit) {
    val rows = buildList {
        snap?.overdueInvoices?.forEach { add(Triple("Facture ${it.number} en retard — ${money(snap.remaining(it), currency)}", "billing:invoices", true)) }
        snap?.overdueTasks?.forEach { add(Triple("Tâche en retard : ${it.title}", "project:" + it.projectId, true)) }
        val today = LocalDate.now()
        snap?.invoices?.filter { snap.isOpen(it) && snap.remaining(it) > 0.005 && it.due != null && !it.due.isBefore(today) && !it.due.isAfter(today.plusDays(7)) }?.forEach { add(Triple("Facture ${it.number} à échéance le ${it.due!!.dayOfMonth}/${it.due.monthValue}", "billing:invoices", false)) }
        snap?.tasks?.filter { it.status != "done" && it.due != null && !it.due.isBefore(today) && !it.due.isAfter(today.plusDays(3)) }?.forEach { add(Triple("Tâche à faire bientôt : ${it.title}", "project:" + it.projectId, false)) }
    }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text("Alertes") },
        text = {
            if (rows.isEmpty()) Text("Rien à signaler. 🎉")
            else Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                rows.take(12).forEach { (t, r, bad) ->
                    Text(t, color = if (bad) Palette.Red else Palette.Ink, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color(0xFFF4F4F6)).clickable { onClose(); nav.go(r) }.padding(12.dp))
                }
            }
        },
        confirmButton = { TextButton(onClose) { Text("Fermer") } },
    )
}
