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
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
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
import mg.velora.orbit.ui.AvatarSheet
import mg.velora.orbit.ui.NotificationsScreen
import mg.velora.orbit.ui.SavingDetail
import mg.velora.orbit.ui.Avatar
import mg.velora.orbit.ui.BillingScreen
import mg.velora.orbit.ui.BottomBar
import mg.velora.orbit.ui.LoadingState
import mg.velora.orbit.ui.CalendarScreen
import mg.velora.orbit.ui.ChatScreen
import mg.velora.orbit.ui.CircleButton
import mg.velora.orbit.ui.ClientDetail
import mg.velora.orbit.ui.ClientsScreen
import mg.velora.orbit.ui.ContactsScreen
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
    private var locked by mutableStateOf(false)
    private var leftAt = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        Palette.load(this)
        Alerts.createChannel(this)
        pendingRoute = intent?.getStringExtra(Alerts.EXTRA_ROUTE)
        locked = mg.velora.orbit.ui.AppLock.hasPin(this)
        setContent {
            OrbitTheme {
                val dark = Palette.dark
                androidx.compose.runtime.DisposableEffect(dark) {
                    val bar = android.graphics.Color.TRANSPARENT
                    enableEdgeToEdge(
                        statusBarStyle = if (dark) androidx.activity.SystemBarStyle.dark(bar) else androidx.activity.SystemBarStyle.light(bar, bar),
                        navigationBarStyle = if (dark) androidx.activity.SystemBarStyle.dark(bar) else androidx.activity.SystemBarStyle.light(bar, bar),
                    )
                    window.decorView.setBackgroundColor(if (dark) 0xFF0A0A0B.toInt() else 0xFFF4F4F6.toInt())
                    onDispose { }
                }
                Root(vm, pendingRoute, locked, { locked = false }) { pendingRoute = null }
            }
        }
    }

    override fun onStop() { super.onStop(); leftAt = android.os.SystemClock.elapsedRealtime() }

    override fun onStart() {
        super.onStart()
        // Retour dans l'application après plus de 30 s : le code est redemandé.
        if (leftAt > 0 && android.os.SystemClock.elapsedRealtime() - leftAt > 30_000 && mg.velora.orbit.ui.AppLock.hasPin(this)) locked = true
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
private fun Root(vm: AppViewModel, incoming: String?, locked: Boolean, onUnlock: () -> Unit, consumed: () -> Unit) {
    val ctx = LocalContext.current
    if (vm.session == null) { LoginScreen(vm); return }
    if (locked && mg.velora.orbit.ui.AppLock.hasPin(ctx)) { mg.velora.orbit.ui.LockScreen(ctx, onUnlock) { vm.logout(); onUnlock() }; return }

    val stack = rememberSaveable(saver = listSaver(save = { it.toList() }, restore = { it.toMutableStateList() })) { mutableStateListOf("home") }
    val route = stack.last()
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
        if (r in TAB_ROUTES || r == "plus") { stack.clear(); stack += "home"; if (r != "home") stack += r } else {
            // Page déjà ouverte plus bas dans la pile : on y revient en fermant tout ce qui est au-dessus, sans empiler de doublon.
            val at = stack.lastIndexOf(r)
            if (at >= 0) { while (stack.size > at + 1) stack.removeAt(stack.lastIndex) } else stack += r
        }
    }
    val nav = Nav(go = ::go, back = { if (stack.size > 1) stack.removeAt(stack.lastIndex) }, web = { openWeb(ctx, it) })
    BackHandler(enabled = stack.size > 1) { nav.back() }

    val snap = vm.snapshot
    val s = vm.session!!
    val alertCount = remember(snap) { snap?.let { Alerts.items(it, s.currency).count { a -> a.group <= 1 } } ?: 0 }

    @Composable
    fun TopBar(title: String? = null) {
        if (title == null) {
            // En-tête d'accueil de la maquette : menu à gauche, « Hello, Prénom » centré, profil à droite.
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                CircleButton(Icons.Rounded.Menu, "Menu", { showMenu = true })
                Column(Modifier.weight(1f).padding(horizontal = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Bonjour, " + s.name.substringBefore(" ").ifBlank { "vous" }, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 1)
                    Text("@" + (vm.meta?.optString("business_name", "").orEmpty().ifBlank { s.email.substringBefore("@") }).lowercase().replace(" ", ""), fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                }
                CircleButton(Icons.Rounded.Notifications, "Notifications", { go("notifications") }, badge = alertCount > 0)
            }
            return
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.clip(RoundedCornerShape(50)).clickable(onClickLabel = "Compte") { showMenu = true }) {
                Avatar(s.name.ifBlank { s.email }, s.avatarUrl, size = 46.dp, ring = true)
            }
            Text(title, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink, modifier = Modifier.padding(start = 12.dp))
            Box(Modifier.weight(1f))
            CircleButton(Icons.Rounded.Search, "Rechercher", { go("search") })
            Box(Modifier.padding(start = 10.dp)) {
                CircleButton(Icons.Rounded.Notifications, "Notifications", { go("notifications") }, badge = alertCount > 0)
            }
        }
    }

    Box(Modifier.fillMaxSize().background(Palette.Bg)) {
        Box(Modifier.fillMaxSize().statusBarsPadding()) {
            if (snap == null) {
                Column(Modifier.fillMaxSize().padding(16.dp)) {
                    TopBar()
                    LoadingState(vm.loading, vm.error) { vm.refresh() }
                }
            } else {
                PullToRefreshBox(isRefreshing = vm.loading, onRefresh = { vm.refresh() }, modifier = Modifier.fillMaxSize()) {
                    val base = route.substringBefore(":")
                    val arg = route.substringAfter(":", "")
                    when (base) {
                        "home" -> HomeScreen(vm, snap, nav) { TopBar() }
                        "calendar" -> CalendarScreen(snap, s.currency, nav) { month, prev, next ->
                            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.clip(RoundedCornerShape(50)).clickable(onClickLabel = "Compte") { showMenu = true }) { Avatar(s.name.ifBlank { s.email }, s.avatarUrl, size = 46.dp, ring = true) }
                                Row(Modifier.padding(start = 12.dp).clip(RoundedCornerShape(50)).background(Palette.Soft).padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Rounded.ChevronLeft, "Mois précédent", tint = Palette.Ink, modifier = Modifier.size(36.dp).clip(CircleShape).clickable(onClick = prev).padding(6.dp))
                                    Text(month, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Palette.Ink)
                                    Icon(Icons.Rounded.ChevronRight, "Mois suivant", tint = Palette.Ink, modifier = Modifier.size(36.dp).clip(CircleShape).clickable(onClick = next).padding(6.dp))
                                }
                                Box(Modifier.weight(1f))
                                CircleButton(Icons.Rounded.Search, "Rechercher", { go("search") })
                                Box(Modifier.padding(start = 10.dp)) { CircleButton(Icons.Rounded.Notifications, "Notifications", { go("notifications") }, badge = alertCount > 0) }
                            }
                        }
                        "projects" -> ProjectsScreen(vm, snap, nav, onNew = { newForm = "projects" }) { TopBar("Projets") }
                        "chat" -> ChatScreen(vm, nav) { TopBar("Assistant") }
                        "plus" -> PlusScreen(vm, nav)
                        "clients" -> ClientsScreen(vm, snap, nav)
                        "contacts" -> ContactsScreen(snap, nav)
                        "client" -> ClientDetail(vm, snap, arg, nav)
                        "project" -> ProjectDetail(vm, snap, arg, nav)
                        "documents" -> DocumentsScreen(vm, snap, arg.ifBlank { "contracts" }, nav)
                        "billing" -> BillingScreen(vm, snap, arg.ifBlank { "overview" }, nav)
                        "finances" -> FinancesScreen(vm, snap, arg.ifBlank { "invoices" }, nav)
                        "savings" -> SavingsScreen(vm, snap, nav)
                        "saving" -> SavingDetail(vm, snap, arg, nav)
                        "search" -> SearchScreen(vm, snap, nav)
                        "account" -> AccountScreen(vm, nav)
                        "settings" -> SettingsScreen(vm, nav)
                        "notifications" -> NotificationsScreen(vm, snap, nav)
                        else -> PlusScreen(vm, nav)
                    }
                }
            }
        }
        SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.navigationBars).padding(bottom = 88.dp))
        BottomBar(
            listOf(Icons.Rounded.Home to "Accueil", Icons.Rounded.CalendarMonth to "Calendrier", Icons.Rounded.FolderOpen to "Projets", Icons.Rounded.AutoAwesome to "Assistant", Icons.Rounded.GridView to "Plus"),
            tabIndex(route), { i -> go(if (i < 4) TAB_ROUTES[i] else "plus") },
            Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.navigationBars).padding(bottom = 14.dp),
        )
    }

    if (snap != null && newForm != null) EntityFormDialog(vm, snap, newForm!!, null, emptyMap(), onClose = { newForm = null })

    if (showMenu) AvatarSheet(
        s, vm.meta?.let { m -> m.optString("business_name", "") }.orEmpty(), alertCount, "1.10.2",
        onGo = { showMenu = false; go(it) },
        onWeb = { showMenu = false; openWeb(ctx, "/") },
        onLogout = { showMenu = false; Alerts.cancel(ctx); vm.logout() },
        onClose = { showMenu = false },
    )
}

