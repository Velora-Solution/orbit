package mg.velora.orbit.ui

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.LocalShipping
import androidx.compose.material.icons.rounded.TaskAlt
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.Alerts
import mg.velora.orbit.AppViewModel
import mg.velora.orbit.data.Snapshot

private val GROUPS = listOf("En retard", "Aujourd'hui", "Cette semaine", "À venir")

@Composable
fun NotificationsScreen(vm: AppViewModel, snap: Snapshot, nav: Nav) {
    val ctx = LocalContext.current
    val cur = vm.session?.currency ?: "MGA"
    val all = remember(snap) { Alerts.items(snap, cur) }
    var kind by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf("all") }
    val items = all.filter { kind == "all" || it.kind == kind }
    var on by remember { mutableStateOf(Alerts.enabled(ctx)) }
    var allowed by remember { mutableStateOf(Alerts.canNotify(ctx)) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { allowed = Alerts.canNotify(ctx); Alerts.schedule(ctx) }
    val late = items.count { it.group == 0 }

    SubPage("Notifications", nav) {
        item {
            GradientCard(if (on && allowed) Palette.Finance else Palette.Assistant, radius = 30.dp) { Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(48.dp).clip(RoundedCornerShape(16.dp)).background(Palette.Card), contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.CheckCircle, null, tint = if (on && allowed) Palette.FinanceInk else Palette.Muted, modifier = Modifier.size(24.dp))
                    }
                    Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                        Text(if (on && allowed) "Alertes activées" else if (on) "Autorisation requise" else "Alertes désactivées", fontSize = 17.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
                        Text(if (on && allowed) "Vérification automatique toutes les 6 heures." else if (on) "Android bloque les notifications d'Orbit." else "Vous ne recevrez plus d'alerte sur le téléphone.", fontSize = 13.sp, color = Palette.Muted)
                    }
                    androidx.compose.material3.Switch(on, { on = it; Alerts.setEnabled(ctx, it); if (it && !allowed && Build.VERSION.SDK_INT >= 33) ask.launch(Manifest.permission.POST_NOTIFICATIONS) })
                }
                if (on && !allowed && Build.VERSION.SDK_INT >= 33) SoftButton("Autoriser les notifications") { ask.launch(Manifest.permission.POST_NOTIFICATIONS) }
                SoftButton("Envoyer une notification test") {
                    val sum = Alerts.summary(snap, cur)
                    Alerts.notify(ctx, sum?.first ?: "Orbit", sum?.second ?: "Tout est à jour : aucune alerte pour le moment. ✅", "notifications")
                    vm.toast = "Notification envoyée"
                }
            } }
        }
        if (all.isEmpty()) {
            item { WhiteCard { Column(Modifier.fillMaxWidth().padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(Icons.Rounded.TaskAlt, null, tint = Palette.Green, modifier = Modifier.size(40.dp))
                Text("Tout est à jour", fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
                Text("Aucune facture ni tâche à surveiller dans les 14 prochains jours.", fontSize = 13.sp, color = Palette.Muted)
            } } }
        } else {
            item {
                val tot = items.size.coerceAtLeast(1).toFloat()
                StatPair(
                    Stat2("En retard", "$late", late / tot, Palette.Red, Palette.Peach, Icons.Rounded.Description),
                    Stat2("À surveiller", "${items.size - late}", (items.size - late) / tot, Palette.Green, Palette.Mint, Icons.Rounded.TaskAlt))
            }
            item {
                val counts = mapOf("all" to all.size, "invoice" to all.count { it.kind == "invoice" }, "task" to all.count { it.kind == "task" }, "delivery" to all.count { it.kind == "delivery" }, "spending" to all.count { it.kind == "spending" })
                FilterDropdown("Afficher", listOf("all" to "Toutes les alertes", "invoice" to "Factures", "task" to "Tâches", "delivery" to "Livraisons", "spending" to "Dépenses"), kind, counts) { kind = it }
            }
            if (items.isEmpty()) item { EmptyNote("Aucune alerte de ce type.") }
            GROUPS.forEachIndexed { g, label ->
                val rows = items.filter { it.group == g }
                if (rows.isNotEmpty()) {
                    item { SectionLabel((label + " · " + rows.size).uppercase()) }
                    item { GroupCard { rows.forEachIndexed { i, a -> NotificationRow(a) { nav.go(a.route) }; if (i < rows.lastIndex) GroupDivider(start = 66.dp) } } }
                }
            }
        }
    }
}

@Composable
private fun NotificationRow(a: mg.velora.orbit.AlertItem, onClick: () -> Unit) {
    val (icon, tint) = when (a.kind) { "invoice" -> Icons.Rounded.Description to Palette.Blue; "delivery" -> Icons.Rounded.LocalShipping to Palette.Green; "spending" -> Icons.Rounded.AccountBalanceWallet to Palette.Orange; else -> Icons.Rounded.TaskAlt to Palette.Pink }
    val color = if (a.group == 0) Palette.Red else tint
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        val bg = if (a.group == 0) Palette.Peach else when (a.kind) { "invoice" -> Palette.Sun; "delivery" -> Palette.Mint; "spending" -> Palette.Peach; else -> Palette.Peach }
        Box(Modifier.size(46.dp).clip(RoundedCornerShape(16.dp)).background(bg), contentAlignment = Alignment.Center) { Icon(icon, null, tint = Palette.Ink, modifier = Modifier.size(22.dp)) }
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
            Text(a.title, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(a.detail, fontSize = 13.sp, color = Palette.Muted, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted)
    }
}
