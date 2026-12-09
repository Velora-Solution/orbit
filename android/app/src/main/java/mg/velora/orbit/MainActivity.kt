package mg.velora.orbit

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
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
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import mg.velora.orbit.ui.Avatar
import mg.velora.orbit.ui.BottomBar
import mg.velora.orbit.ui.CalendarScreen
import mg.velora.orbit.ui.ChatScreen
import mg.velora.orbit.ui.CircleButton
import mg.velora.orbit.ui.EmptyNote
import mg.velora.orbit.ui.HomeScreen
import mg.velora.orbit.ui.LoginScreen
import mg.velora.orbit.ui.OrbitTheme
import mg.velora.orbit.ui.Palette
import mg.velora.orbit.ui.ProjectsScreen
import java.time.LocalDate

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { OrbitTheme { Root(vm) } }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Root(vm: AppViewModel) {
    if (vm.session == null) { LoginScreen(vm); return }

    var tab by rememberSaveable { mutableIntStateOf(0) }
    var showAlerts by remember { mutableStateOf(false) }
    var showMenu by remember { mutableStateOf(false) }
    BackHandler(enabled = tab != 0) { tab = 0 }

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
            CircleButton(Icons.Rounded.Search, "Rechercher un projet", { tab = 2 })
            Box(Modifier.padding(start = 10.dp)) {
                CircleButton(Icons.Rounded.Notifications, "Alertes", { showAlerts = true }, badge = snap != null && (snap.overdueInvoices.isNotEmpty() || snap.overdueTasks.isNotEmpty()))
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
                    when (tab) {
                        0 -> HomeScreen(vm, snap, onChat = { tab = 3 }, onProjects = { tab = 2 }) { TopBar() }
                        1 -> CalendarScreen(snap, s.currency) { month, prev, next ->
                            Column(Modifier.padding(horizontal = 16.dp)) {
                                TopBar()
                                Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                                    CircleButton(Icons.Rounded.ChevronLeft, "Mois précédent", prev)
                                    Text(month, fontSize = 18.sp, fontWeight = FontWeight.Medium, color = Palette.Ink, modifier = Modifier.padding(horizontal = 18.dp))
                                    CircleButton(Icons.Rounded.ChevronRight, "Mois suivant", next)
                                }
                            }
                        }
                        2 -> ProjectsScreen(snap, false) { TopBar("Projets") }
                        else -> ChatScreen(vm) { TopBar("Assistant") }
                    }
                }
            }
        }
        BottomBar(
            listOf(Icons.Rounded.Home to "Accueil", Icons.Rounded.CalendarMonth to "Calendrier", Icons.Rounded.MenuBook to "Projets", Icons.Rounded.ChatBubbleOutline to "Assistant"),
            tab, { tab = it },
            Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.navigationBars).padding(bottom = 14.dp),
        )
    }

    if (showMenu) AlertDialog(
        onDismissRequest = { showMenu = false },
        title = { Text(s.name.ifBlank { "Mon compte" }) },
        text = { Text(s.email) },
        confirmButton = { TextButton({ showMenu = false; vm.logout() }) { Text("Se déconnecter") } },
        dismissButton = { TextButton({ showMenu = false }) { Text("Fermer") } },
    )
    if (showAlerts) AlertsDialog(snap, s.currency) { showAlerts = false }
}

@Composable
private fun AlertsDialog(snap: Snapshot?, currency: String, onClose: () -> Unit) {
    val today = LocalDate.now()
    val lines = buildList {
        snap?.overdueInvoices?.forEach { add("Facture ${it.number} en retard — ${money(snap.remaining(it), currency)}") }
        snap?.overdueTasks?.forEach { add("Tâche en retard : ${it.title}") }
    }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text("Alertes") },
        text = { Text(if (lines.isEmpty()) "Rien à signaler au ${today.dayOfMonth}/${today.monthValue}. 🎉" else lines.take(12).joinToString("\n\n")) },
        confirmButton = { TextButton(onClose) { Text("OK") } },
    )
}
