package mg.velora.orbit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.data.Session

/** Choix du thème : Automatique (système), Clair ou Sombre. */
@Composable
fun AppearanceSelector() {
    val ctx = LocalContext.current
    val opts = listOf("system" to "Auto", "light" to "Clair", "dark" to "Sombre")
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Palette.Soft2).padding(4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        opts.forEach { (k, label) ->
            val on = Palette.mode == k
            Box(Modifier.weight(1f).height(40.dp).clip(RoundedCornerShape(12.dp)).background(if (on) Palette.Card else androidx.compose.ui.graphics.Color.Transparent).clickable { Palette.setMode(ctx, k) }, contentAlignment = Alignment.Center) {
                Text(label, fontSize = 14.sp, fontWeight = if (on) FontWeight.SemiBold else FontWeight.Normal, color = if (on) Palette.Ink else Palette.Muted)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AvatarSheet(s: Session, company: String, alertCount: Int, version: String, onGo: (String) -> Unit, onWeb: () -> Unit, onLogout: () -> Unit, onClose: () -> Unit) {
    ModalBottomSheet(
        onDismissRequest = onClose, containerColor = Palette.Bg, contentColor = Palette.Ink,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
        dragHandle = { Box(Modifier.padding(top = 12.dp, bottom = 6.dp).size(width = 40.dp, height = 4.dp).clip(RoundedCornerShape(50)).background(Palette.Line)) },
    ) { AvatarSheetContent(s, company, alertCount, version, onGo, onWeb, onLogout) }
}

@Composable
fun AvatarSheetContent(s: Session, company: String, alertCount: Int, version: String, onGo: (String) -> Unit, onWeb: () -> Unit, onLogout: () -> Unit) {
    var askLogout by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 16.dp).padding(bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card).clickable { onGo("account") }.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Avatar(s.name.ifBlank { s.email }, s.avatarUrl, size = 64.dp, ring = true)
            Column(Modifier.weight(1f).padding(start = 14.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(s.name.ifBlank { "Mon compte" }, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(s.email, fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (company.isNotBlank()) Box(Modifier.padding(top = 4.dp)) { Tag(company, Palette.Blue) }
            }
            Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted)
        }
        GroupCard {
            SheetRow(Icons.Rounded.Business, Palette.Orange, "Entreprise", "Coordonnées, TVA, relances") { onGo("settings") }
            GroupDivider(70.dp)
            SheetRow(Icons.Rounded.Notifications, Palette.Pink, "Notifications", if (alertCount > 0) "$alertCount à traiter" else "Tout est à jour", badge = alertCount) { onGo("notifications") }
            GroupDivider(70.dp)
            SheetRow(Icons.Rounded.Language, Palette.Blue, "Ouvrir le site", "Version bureau dans le navigateur") { onWeb() }
        }
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Palette.Card).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Apparence", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
            AppearanceSelector()
        }
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Palette.Red.copy(alpha = 0.1f)).clickable { askLogout = true }.padding(horizontal = 16.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
            Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = Palette.Red, modifier = Modifier.size(20.dp))
            Text("Se déconnecter", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Red, modifier = Modifier.padding(start = 10.dp))
        }
        Text("Orbit $version", fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.fillMaxWidth(), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    }
    if (askLogout) ConfirmDialog("Se déconnecter ?", "Vous devrez saisir à nouveau votre e-mail et votre mot de passe.", "Se déconnecter", { askLogout = false }, icon = Icons.AutoMirrored.Rounded.Logout) { askLogout = false; onLogout() }
}

@Composable
private fun SheetRow(icon: ImageVector, tint: androidx.compose.ui.graphics.Color, title: String, sub: String, badge: Int = 0, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(tint.copy(alpha = 0.14f)), contentAlignment = Alignment.Center) { Icon(icon, null, tint = tint, modifier = Modifier.size(22.dp)) }
        Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
            Text(title, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
            Text(sub, fontSize = 13.sp, color = Palette.Muted)
        }
        if (badge > 0) Box(Modifier.padding(end = 6.dp).clip(CircleShape).background(Palette.Red).padding(horizontal = 8.dp, vertical = 2.dp)) { Text("$badge", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = androidx.compose.ui.graphics.Color.White) }
        Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
    }
}
