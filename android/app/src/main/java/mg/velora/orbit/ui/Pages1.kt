@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package mg.velora.orbit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.Timelapse
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.AppViewModel
import androidx.compose.material.icons.rounded.SystemUpdate
import kotlinx.coroutines.launch
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.Email
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.hhmm
import mg.velora.orbit.data.minutes
import mg.velora.orbit.data.money
import mg.velora.orbit.data.num
import mg.velora.orbit.data.str
import mg.velora.orbit.data.tr
import org.json.JSONObject
import java.time.LocalDate

fun op(name: String, vararg kv: Pair<String, Any?>): JSONObject = JSONObject().put("op", name).also { o -> kv.forEach { (k, v) -> o.put(k, v ?: JSONObject.NULL) } }
fun JSONObject.id(): String = getString("id")
fun JSONObject.d(k: String): LocalDate? = str(k)?.take(10)?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

/** Demande d'ouverture d'un formulaire (nouvelle fiche si [record] est nul). */
data class FormReq(val table: String, val record: JSONObject? = null, val presets: Map<String, String> = emptyMap())

@Composable
fun FormHost(vm: AppViewModel, snap: Snapshot, req: FormReq?, onClose: () -> Unit) {
    if (req != null) EntityFormDialog(vm, snap, req.table, req.record, req.presets, onClose)
}

@Composable
fun AddButton(label: String, onClick: () -> Unit) {
    Row(Modifier.clip(RoundedCornerShape(50)).background(Palette.Ink).clickable(onClickLabel = label, onClick = onClick).padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Rounded.Add, null, tint = Palette.OnInk, modifier = Modifier.size(18.dp))
        Text(label, color = Palette.OnInk, fontSize = 14.sp, modifier = Modifier.padding(start = 6.dp))
    }
}

@Composable
fun InfoRow(label: String, value: String?, onClick: (() -> Unit)? = null) {
    if (value.isNullOrBlank()) return
    Row(Modifier.fillMaxWidth().let { if (onClick != null) it.clickable(onClick = onClick) else it }.padding(vertical = 6.dp), verticalAlignment = Alignment.Top) {
        Text(label, fontSize = 13.sp, color = Palette.Muted, modifier = Modifier.width1(110))
        Text(value, fontSize = 15.sp, color = if (onClick != null) Palette.Blue else Palette.Ink, modifier = Modifier.weight(1f))
    }
}
private fun Modifier.width1(dp: Int) = this.then(Modifier.size(width = dp.dp, height = 20.dp))

@Composable
fun Stat(label: String, value: String, color: Color = Palette.Ink, modifier: Modifier = Modifier) {
    Column(modifier.clip(RoundedCornerShape(16.dp)).background(Palette.Soft).padding(12.dp)) {
        Text(label, fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        var size by remember(value) { mutableStateOf(17f) }
        Text(value, fontSize = size.sp, fontWeight = FontWeight.SemiBold, color = color, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis,
            onTextLayout = { if (it.hasVisualOverflow && size > 11f) size -= 1f })
    }
}

@Composable
fun SearchBox(value: String, onChange: (String) -> Unit, hint: String) {
    OField("", value, onChange, hint = hint)
}

@Composable
fun DeleteRow(label: String, what: String, onConfirm: () -> Unit) {
    var ask by remember { mutableStateOf(false) }
    SoftButton(label, danger = true) { ask = true }
    if (ask) ConfirmDialog("Supprimer ?", what, "Supprimer", { ask = false }) { ask = false; onConfirm() }
}

// ───────────────────────── Menu « Plus » ─────────────────────────

private data class PlusEntry(val route: String, val title: String, val sub: String, val icon: androidx.compose.ui.graphics.vector.ImageVector, val tint: Color)

@Composable
fun PlusScreen(vm: AppViewModel, nav: Nav) {
    val gestion = listOf(
        PlusEntry("clients", "Clients", "Fiches, contacts, historique", Icons.Rounded.People, Palette.Blue),
        PlusEntry("contacts", "Contacts", "Appeler, WhatsApp, e-mail", Icons.Rounded.Call, Palette.Green),
        PlusEntry("documents:contracts", "Contrats et devis", "Échéanciers, devis proforma", Icons.Rounded.Description, Palette.Pink),
        PlusEntry("billing:overview", "Facturation", "Factures, paiements, relances", Icons.Rounded.ReceiptLong, Palette.Green),
    )
    val argent = listOf(
        PlusEntry("finances:invoices", "Finances", "Dépenses et charges récurrentes", Icons.Rounded.AccountBalanceWallet, Palette.Orange),
        PlusEntry("savings", "Épargne et objectifs", "Mettre de l'argent de côté", Icons.Rounded.Savings, Palette.Green),
    )
    val outils = listOf(
        PlusEntry("search", "Recherche", "Dans tout Orbit", Icons.Rounded.Search, Palette.Blue),
        PlusEntry("account", "Mon compte", "Profil et mot de passe", Icons.Rounded.Person, Palette.Pink),
        PlusEntry("settings", "Entreprise", "Coordonnées, TVA, relances", Icons.Rounded.Business, Palette.Orange),
    )
    @Composable fun group(title: String, entries: List<PlusEntry>) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SectionLabel(title.uppercase())
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card)) {
                entries.forEachIndexed { i, e ->
                    Row(Modifier.fillMaxWidth().clickable { nav.go(e.route) }.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(48.dp).clip(RoundedCornerShape(16.dp)).background(when (i % 3) { 0 -> Palette.Sun; 1 -> Palette.Mint; else -> Palette.Peach }), contentAlignment = Alignment.Center) {
                            Icon(e.icon, null, tint = Palette.Ink, modifier = Modifier.size(24.dp))
                        }
                        Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                            Text(e.title, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Palette.Ink)
                            Text(e.sub, fontSize = 13.sp, color = Palette.Muted)
                        }
                        Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                    }
                    if (i < entries.lastIndex) Box(Modifier.padding(start = 72.dp).fillMaxWidth().height(1.dp).background(Palette.Line))
                }
            }
        }
    }
    SubPage("Plus", nav) {
        item { group("Gestion", gestion) }
        item { group("Argent", argent) }
        item { group("Outils et réglages", outils) }
        item { UpdateRow() }
    }
}

// ───────────────────────── Clients ─────────────────────────

@Composable
fun ClientsScreen(vm: AppViewModel, snap: Snapshot, nav: Nav) {
    var q by rememberSaveable { mutableStateOf("") }
    var form by remember { mutableStateOf<FormReq?>(null) }
    val cur = vm.session!!.currency
    val list = snap.rows("clients").filter { q.isBlank() || it.str("name").orEmpty().contains(q, true) || it.str("company").orEmpty().contains(q, true) || it.str("email").orEmpty().contains(q, true) }
    fun restOf(c: JSONObject) = snap.invoices.filter { it.clientId == c.id() && it.status != "cancelled" }.sumOf { snap.remaining(it) }
    val owing = list.filter { restOf(it) > 0.005 }.sortedByDescending { restOf(it) }
    val others = list.filter { restOf(it) <= 0.005 }
    val totalDue = owing.sumOf { restOf(it) }
    @Composable fun rows(clients: List<JSONObject>) {
        GroupCard {
            clients.forEachIndexed { i, c ->
                val rest = restOf(c)
                val n = snap.projects.count { it.clientId == c.id() }
                Row(Modifier.fillMaxWidth().clickable { nav.go("client:" + c.id()) }.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Avatar(c.str("name").orEmpty(), size = 46.dp)
                    Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                        Text(c.str("name").orEmpty(), fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(listOfNotNull(c.str("company")?.takeIf { it.isNotBlank() }, if (n == 0) "Aucun projet" else if (n > 1) "$n projets" else "1 projet").joinToString(" · "), fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    if (rest > 0.005) Column(horizontalAlignment = Alignment.End, modifier = Modifier.padding(end = 4.dp)) {
                        Text(money(rest, cur), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1)
                        Text("à payer", fontSize = 12.sp, color = Palette.Orange)
                    }
                    Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                }
                if (i < clients.lastIndex) GroupDivider(start = 74.dp)
            }
        }
    }
    SubPage("Clients", nav, actions = { AddButton("Client") { form = FormReq("clients") } }) {
        item { SearchPill(q, { q = it }, "Rechercher un client") }
        if (snap.rows("clients").isNotEmpty()) item {
            HeroCard("Restant à encaisser", money(snap.invoices.filter { it.status != "cancelled" }.sumOf { snap.remaining(it) }, cur), listOf(Metric("Clients", snap.rows("clients").size.toString()), Metric("À relancer", owing.size.toString(), if (owing.isNotEmpty()) Palette.Orange else null)))
        }
        if (list.isEmpty()) item { EmptyNote(if (q.isBlank()) "Aucun client pour le moment. Ajoutez le premier !" else "Aucun client ne correspond.") }
        if (owing.isNotEmpty()) { item { SectionLabel("À encaisser · " + owing.size) }; item { rows(owing) } }
        if (others.isNotEmpty()) { item { SectionLabel(if (owing.isEmpty()) "Tous les clients · " + others.size else "Autres clients · " + others.size) }; item { rows(others) } }
    }
    FormHost(vm, snap, form) { form = null }
}

@Composable
fun ClientDetail(vm: AppViewModel, snap: Snapshot, id: String, nav: Nav) {
    val c = snap.row("clients", id)
    val ctx = LocalContext.current
    var form by remember { mutableStateOf<FormReq?>(null) }
    val cur = vm.session!!.currency
    if (c == null) { SubPage("Client", nav) { item { EmptyNote("Cette fiche n'existe plus.") } }; return }
    val invs = snap.rows("invoices").filter { it.str("client_id") == id }
    val live = invs.filter { it.str("status") != "cancelled" }
    val billed = live.sumOf { it.num("amount") }
    val rest = snap.invoices.filter { it.clientId == id }.sumOf { snap.remaining(it) }
    val ps = snap.projects.filter { it.clientId == id }
    val ks = snap.rows("contracts").filter { it.str("client_id") == id }
    var delClient by remember { mutableStateOf(false) }
    SubPage("Client", nav, actions = { Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { CircleButton(Icons.Rounded.Edit, "Modifier", { form = FormReq("clients", c) }); MoreMenu(MenuAction("Supprimer le client", true) { delClient = true }) } }) {
        item {
            GradientCard(Palette.Today, radius = 30.dp) { Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Avatar(c.str("name").orEmpty(), size = 64.dp)
                    Column(Modifier.weight(1f).padding(start = 14.dp)) {
                        Text(c.str("name").orEmpty(), fontSize = 22.sp, lineHeight = 26.sp, fontWeight = FontWeight.ExtraBold, color = Palette.TodayInk, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        c.str("company")?.takeIf { it.isNotBlank() }?.let { Text(it, fontSize = 14.sp, color = Palette.TodayInk.copy(alpha = 0.7f), maxLines = 1, overflow = TextOverflow.Ellipsis) }
                    }
                }
                val phone = c.str("phone")?.takeIf { it.isNotBlank() }
                val mail = c.str("email")?.takeIf { it.isNotBlank() }
                if (phone != null || mail != null) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (phone != null) SoftButton("Appeler") { dial(ctx, phone) }
                    if (phone != null) SoftButton("WhatsApp") { whatsapp(ctx, waNumber(phone), "Bonjour ${c.str("name")},") }
                    if (mail != null) SoftButton("E-mail") { mailTo(ctx, mail) }
                }
            } }
        }
        item {
            WhiteCard { Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                InfoRow("E-mail", c.str("email")) { mailTo(ctx, c.str("email").orEmpty()) }
                InfoRow("Téléphone", c.str("phone")) { dial(ctx, c.str("phone").orEmpty()) }
                InfoRow("Adresse", c.str("address"))
                InfoRow("Notes", c.str("notes"))
            } }
        }
        item { HeroCard("Facturé", money(billed, cur), listOf(Metric("Encaissé", money(billed - rest, cur), Palette.Green), Metric("Reste", money(rest, cur), if (rest > 0.005) Palette.Red else null))) }
        item {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { SectionLabel("Projets · " + ps.size) }
                Text("＋ Projet", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Palette.Orange, modifier = Modifier.clip(RoundedCornerShape(50)).clickable { form = FormReq("projects", null, mapOf("client_id" to id)) }.padding(horizontal = 12.dp, vertical = 8.dp))
            }
        }
        if (ps.isEmpty()) item { EmptyNote("Aucun projet pour ce client.") } else item {
            GroupCard { ps.forEachIndexed { i, pr ->
                val prog = snap.progress(pr)
                Row(Modifier.fillMaxWidth().clickable { nav.go("project:" + pr.id) }.padding(horizontal = 14.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(pr.name, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Box(Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(50)).background(Palette.Soft2)) { Box(Modifier.fillMaxWidth(prog.coerceIn(0f, 1f)).fillMaxHeight().clip(RoundedCornerShape(50)).background(Palette.Blue)) }
                    }
                    Text("${(prog * 100).toInt()} %", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.Muted, modifier = Modifier.padding(horizontal = 10.dp))
                    Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                }
                if (i < ps.lastIndex) GroupDivider(start = 14.dp)
            } }
        }
        item { SectionLabel("Factures · " + invs.size) }
        if (invs.isEmpty()) item { EmptyNote("Aucune facture.") } else item {
            val sorted = invs.sortedByDescending { it.str("created_at") }
            GroupCard { sorted.forEachIndexed { i, inv ->
                Row(Modifier.fillMaxWidth().clickable { nav.go("billing:invoices") }.padding(horizontal = 14.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(inv.str("number").orEmpty(), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
                        Text("Échéance " + (inv.str("due_date")?.let { frDate(it) } ?: "—"), fontSize = 12.sp, color = Palette.Muted)
                    }
                    Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) { Text(money(inv.num("amount"), cur), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1); Tag(tr(inv.str("status")), statusColor(inv.str("status"))) }
                }
                if (i < sorted.lastIndex) GroupDivider(start = 14.dp)
            } }
        }
        if (ks.isNotEmpty()) {
            item { SectionLabel("Contrats · " + ks.size) }
            item { GroupCard { ks.forEachIndexed { i, k ->
                Row(Modifier.fillMaxWidth().clickable { nav.go("documents:contracts") }.padding(horizontal = 14.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(k.str("title").orEmpty(), fontSize = 15.sp, color = Palette.Ink, modifier = Modifier.weight(1f).padding(end = 8.dp), maxLines = 2, overflow = TextOverflow.Ellipsis); Tag(tr(k.str("status")), statusColor(k.str("status")))
                }
                if (i < ks.lastIndex) GroupDivider(start = 14.dp)
            } } }
        }
    }
    if (delClient) ConfirmDialog("Supprimer ce client ?", "« ${c.str("name")} » sera supprimé. Ses projets et factures resteront, sans client associé.", "Supprimer", { delClient = false }) { delClient = false; vm.act(op("delete", "entity" to "clients", "id" to id), "Client supprimé.") { nav.back() } }
    FormHost(vm, snap, form) { form = null }
}

// ───────────────────────── Projet ─────────────────────────

@Composable
fun ProjectDetail(vm: AppViewModel, snap: Snapshot, id: String, nav: Nav) {
    val p = snap.row("projects", id)
    var form by remember { mutableStateOf<FormReq?>(null) }
    val cur = vm.session!!.currency
    if (p == null) { SubPage("Projet", nav) { item { EmptyNote("Ce projet n'existe plus.") } }; return }
    val proj = snap.projects.first { it.id == id }
    val tasks = snap.rows("tasks").filter { it.str("project_id") == id }.sortedWith(compareBy({ it.str("status") == "done" }, { it.str("due_date") ?: "9" }))
    val today = LocalDate.now()
    val spent = snap.rows("expenses").filter { it.str("project_id") == id }.sumOf { it.num("amount") }
    val billed = snap.rows("invoices").filter { it.str("project_id") == id && it.str("status") != "cancelled" }.sumOf { it.num("amount") }
    val budget = p.num("budget")
    var delProject by remember { mutableStateOf(false) }
    SubPage(p.str("name").orEmpty(), nav, actions = { Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { CircleButton(Icons.Rounded.Edit, "Modifier le projet", { form = FormReq("projects", p) }); MoreMenu(MenuAction("Supprimer le projet", true) { delProject = true }) } }) {
        item {
            GradientCard(Palette.Finance, radius = 30.dp) { Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { Tag(tr(p.str("status")), statusColor(p.str("status"))); p.str("client_id")?.let { cid -> Tag(snap.clientName(cid), Palette.Blue) } }
                SegmentedProgress(snap.progress(proj), "${tasks.count { it.str("status") != "done" }} restante${if (tasks.count { it.str("status") != "done" } > 1) "s" else ""}")
                InfoRow("Client", snap.clientName(p.str("client_id")).takeIf { it != "—" }) { p.str("client_id")?.let { nav.go("client:$it") } }
                InfoRow("Début", p.str("start_date")?.let { frDate(it) })
                InfoRow("Échéance", p.str("deadline")?.let { frDate(it) })
                InfoRow("Description", p.str("description"))
            } }
        }
        item { HeroCard("Budget", money(budget, cur), listOf(Metric("Facturé", money(billed, cur)), Metric("Dépenses", money(spent, cur), Palette.Red.takeIf { spent > budget && budget > 0 }))) }
        item { SectionHeader("Tâches", "＋ Tâche") { form = FormReq("tasks", null, mapOf("project_id" to id)) } }
        if (tasks.isEmpty()) item { EmptyNote("Ajoutez des tâches : l'avancement du projet se calcule automatiquement.") }
        items(tasks, key = { it.id() }) { t ->
            val st = t.str("status") ?: "todo"
            val late = st != "done" && t.d("due_date")?.isBefore(today) == true
            var delTask by remember { mutableStateOf(false) }
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Palette.Card).padding(start = 6.dp, end = 4.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(48.dp).clip(CircleShape).clickable(onClickLabel = "Changer le statut") {
                    val next = when (st) { "todo" -> "doing"; "doing" -> "done"; else -> "todo" }
                    vm.act(op("taskStatus", "id" to t.id(), "status" to next))
                }, contentAlignment = Alignment.Center) {
                    Icon(when (st) { "done" -> Icons.Rounded.CheckCircle; "doing" -> Icons.Rounded.Timelapse; else -> Icons.Rounded.RadioButtonUnchecked }, tr(st), tint = if (st == "done") Palette.Blue else if (st == "doing") Palette.Orange else Palette.Muted, modifier = Modifier.size(26.dp))
                }
                Column(Modifier.weight(1f).clickable { form = FormReq("tasks", t) }.padding(vertical = 6.dp)) {
                    Text(t.str("title").orEmpty(), fontSize = 15.sp, color = if (st == "done") Palette.Muted else Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(listOfNotNull(tr(st), t.str("due_date")?.let { "échéance " + frDate(it) + (minutes(t.str("start_time"))?.let { m -> " " + hhmm(m) } ?: "") }, "priorité haute".takeIf { t.str("priority") == "high" }).joinToString(" · "), fontSize = 12.sp, color = if (late) Palette.Red else Palette.Muted)
                }
                MoreMenu(MenuAction("Supprimer la tâche", true) { delTask = true }, modifier = Modifier.padding(end = 2.dp))
            }
            if (delTask) ConfirmDialog("Supprimer cette tâche ?", t.str("title").orEmpty(), "Supprimer", { delTask = false }) { delTask = false; vm.act(op("delete", "entity" to "tasks", "id" to t.id()), "Tâche supprimée.") }
        }
        val invs = snap.rows("invoices").filter { it.str("project_id") == id }
        if (invs.isNotEmpty()) { item { SectionHeader("Factures du projet") }; items(invs, key = { it.id() }) { i ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Palette.Card).clickable { nav.go("billing:invoices") }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(i.str("number").orEmpty(), fontSize = 15.sp, color = Palette.Ink, modifier = Modifier.weight(1f)); Text(money(i.num("amount"), cur), fontSize = 14.sp, color = Palette.Ink, modifier = Modifier.padding(end = 8.dp)); Tag(tr(i.str("status")), statusColor(i.str("status")))
            } } }
        item {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (p.str("status") != "done") SoftButton("Marquer terminé") { vm.act(op("projectDone", "id" to id), "Projet terminé.") }
                SoftButton("＋ Facture") { form = FormReq("invoices", null, mapOf("project_id" to id, "client_id" to p.str("client_id").orEmpty())) }
                SoftButton("＋ Dépense") { form = FormReq("expenses", null, mapOf("project_id" to id)) }
            }
        }
    }
    if (delProject) ConfirmDialog("Supprimer ce projet ?", "« ${p.str("name")} » et ses tâches seront supprimés définitivement.", "Supprimer", { delProject = false }) { delProject = false; vm.act(op("delete", "entity" to "projects", "id" to id), "Projet supprimé.") { nav.back() } }
    FormHost(vm, snap, form) { form = null }
}

// ───────────────────────── Recherche ─────────────────────────

@Composable
fun SearchScreen(vm: AppViewModel, snap: Snapshot, nav: Nav) {
    var q by rememberSaveable { mutableStateOf("") }
    fun hit(vararg s: String?) = q.length >= 2 && s.any { it != null && it.contains(q, true) }
    val cur = vm.session!!.currency
    val clients = snap.rows("clients").filter { hit(it.str("name"), it.str("company"), it.str("email"), it.str("phone")) }
    val projects = snap.rows("projects").filter { hit(it.str("name"), it.str("description")) }
    val tasks = snap.rows("tasks").filter { hit(it.str("title")) }
    val invoices = snap.rows("invoices").filter { hit(it.str("number"), snap.clientName(it.str("client_id"))) }
    val contracts = snap.rows("contracts").filter { hit(it.str("title"), it.str("reference")) }
    val quotes = snap.rows("quotes").filter { hit(it.str("number"), it.str("description")) }
    val expenses = snap.rows("expenses").filter { hit(it.str("description"), it.str("vendor"), it.str("category")) }
    fun LazyListScope.group(title: String, rows: List<JSONObject>, label: (JSONObject) -> String, sub: (JSONObject) -> String, route: (JSONObject) -> String) {
        if (rows.isEmpty()) return
        item { SectionLabel(title + " · " + rows.size) }
        item {
            val shown = rows.take(8)
            GroupCard { shown.forEachIndexed { i, r ->
                Row(Modifier.fillMaxWidth().clickable { nav.go(route(r)) }.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(label(r), fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(sub(r), fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                }
                if (i < shown.lastIndex) GroupDivider(start = 14.dp)
            } }
        }
    }
    SubPage("Recherche", nav) {
        item { SearchPill(q, { q = it }, "Client, projet, facture, tâche…") }
        if (q.length < 2) {
            item { SectionLabel("Parcourir") }
            item {
                val cats = listOf(
                    Triple("Clients", "clients", "clients"), Triple("Projets", "projects", "projects"), Triple("Factures", "invoices", "billing:invoices"),
                    Triple("Contrats", "contracts", "documents:contracts"), Triple("Devis", "quotes", "documents:quotes"), Triple("Dépenses", "expenses", "finances:expenses"),
                )
                GroupCard { cats.forEachIndexed { i, (label, table, route) ->
                    Row(Modifier.fillMaxWidth().clickable { nav.go(route) }.padding(horizontal = 16.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(label, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, modifier = Modifier.weight(1f))
                        Text("${snap.rows(table).size}", fontSize = 14.sp, color = Palette.Muted, modifier = Modifier.padding(end = 8.dp))
                        Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                    }
                    if (i < cats.lastIndex) GroupDivider(start = 16.dp)
                } }
            }
            item { Text("Tapez au moins 2 lettres pour chercher dans tout Orbit.", fontSize = 13.sp, color = Palette.Muted, modifier = Modifier.padding(horizontal = 6.dp)) }
        }
        else if (listOf(clients, projects, tasks, invoices, contracts, quotes, expenses).all { it.isEmpty() }) item { EmptyNote("Aucun résultat pour « $q ».") }
        group("Clients", clients, { it.str("name").orEmpty() }, { it.str("company").orEmpty().ifBlank { it.str("email").orEmpty() } }, { "client:" + it.id() })
        group("Projets", projects, { it.str("name").orEmpty() }, { tr(it.str("status")) + " · " + snap.clientName(it.str("client_id")) }, { "project:" + it.id() })
        group("Tâches", tasks, { it.str("title").orEmpty() }, { tr(it.str("status")) }, { "project:" + it.str("project_id") })
        group("Factures", invoices, { it.str("number").orEmpty() }, { snap.clientName(it.str("client_id")) + " · " + money(it.num("amount"), cur) + " · " + tr(it.str("status")) }, { "billing:invoices" })
        group("Contrats", contracts, { it.str("title").orEmpty() }, { tr(it.str("status")) + " · " + snap.clientName(it.str("client_id")) }, { "documents:contracts" })
        group("Devis", quotes, { it.str("number").orEmpty() }, { tr(it.str("status")) + " · " + snap.clientName(it.str("client_id")) }, { "documents:quotes" })
        group("Dépenses", expenses, { it.str("description").orEmpty() }, { money(it.num("amount"), cur) + " · " + it.str("category").orEmpty() }, { "finances:expenses" })
    }
}

// ───────────────────────── Compte et entreprise ─────────────────────────

@Composable
fun AccountScreen(vm: AppViewModel, nav: Nav) {
    val s = vm.session!!
    val meta = vm.meta
    var name by remember(meta) { mutableStateOf(meta?.str("full_name") ?: s.name) }
    var phone by remember(meta) { mutableStateOf(meta?.str("phone").orEmpty()) }
    var job by remember(meta) { mutableStateOf(meta?.str("job_title").orEmpty()) }
    var pwd by remember { mutableStateOf("") }
    var pwd2 by remember { mutableStateOf("") }
    var pwdError by remember { mutableStateOf<String?>(null) }
    androidx.compose.runtime.LaunchedEffect(Unit) { vm.loadMeta() }
    SubPage("Mon compte", nav) {
        item {
            GradientCard(Palette.Today, radius = 30.dp) { Column(Modifier.fillMaxWidth().padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Avatar(name.ifBlank { s.email }, s.avatarUrl, size = 84.dp, ring = true)
                Text(name.ifBlank { "Mon profil" }, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = Palette.TodayInk, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(s.email, fontSize = 14.sp, color = Palette.TodayInk.copy(alpha = 0.7f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                ImagePickButton(vm, "avatar", "Changer la photo")
            } }
        }
        item { SectionLabel("Profil") }
        item { WhiteCard { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            OField("Nom complet", name, { name = it })
            OField("Téléphone", phone, { phone = it }, keyboard = KeyboardType.Phone)
            OField("Fonction", job, { job = it })
            PrimaryButton(if (vm.acting) "Enregistrement…" else "Enregistrer le profil", !vm.acting) { vm.saveMeta(JSONObject().put("full_name", name.trim()).put("phone", phone.trim()).put("job_title", job.trim()), "Profil enregistré.") }
        } } }
        item { SectionLabel("Préférences") }
        item { WhiteCard { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Apparence", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
            AppearanceSelector()
        } } }
        item {
            GroupCard {
                Row(Modifier.fillMaxWidth().clickable { nav.go("notifications") }.padding(horizontal = 16.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) { Text("Notifications", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink); Text("Alertes sur le téléphone, test, liste des échéances", fontSize = 13.sp, color = Palette.Muted) }
                    Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                }
            }
        }
        item { SectionLabel("Sécurité") }
        item { val c = androidx.compose.ui.platform.LocalContext.current; WhiteCard { LockSettingsCard(c) { vm.toast = it } } }
        item { WhiteCard { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Changer le mot de passe", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
            OField("Nouveau mot de passe (8 caractères minimum)", pwd, { pwd = it; pwdError = null })
            OField("Confirmer", pwd2, { pwd2 = it; pwdError = null })
            pwdError?.let { Text(it, color = Palette.Red, fontSize = 14.sp) }
            PrimaryButton("Modifier le mot de passe", !vm.acting && pwd.isNotEmpty()) {
                if (pwd.length < 8) pwdError = "Le mot de passe doit contenir au moins 8 caractères."
                else if (pwd != pwd2) pwdError = "Les deux mots de passe ne correspondent pas."
                else vm.changePassword(pwd) { pwd = ""; pwd2 = "" }
            }
        } } }
    }
}

@Composable
fun SettingsScreen(vm: AppViewModel, nav: Nav) {
    val meta = vm.meta
    androidx.compose.runtime.LaunchedEffect(Unit) { vm.loadMeta() }
    if (meta == null) { SubPage("Entreprise", nav) { item { LoadingState(true, null) {} } }; return }
    fun m(k: String) = meta.str(k).orEmpty()
    var cur by remember(meta) { mutableStateOf(m("currency").ifBlank { "MGA" }) }
    val f = remember(meta) { mutableStateOf(listOf("business_name", "business_address", "business_contact", "business_email", "business_phone", "business_nif", "business_stat", "business_bank", "business_footer", "default_tax", "payment_days", "relance_before", "relance_after").associateWith { k -> m(k).ifBlank { when (k) { "payment_days" -> "30"; "relance_before" -> "3"; "relance_after" -> "3,7,15"; else -> "" } } }) }
    var relOn by remember(meta) { mutableStateOf(m("relance_on") != "0") }
    var relAuto by remember(meta) { mutableStateOf(m("relance_auto") == "1") }
    fun v(k: String) = f.value.getValue(k)
    fun set(k: String, x: String) { f.value = f.value + (k to x) }
    SubPage("Entreprise", nav) {
        item {
            GradientCard(Palette.Finance, radius = 30.dp) { Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(52.dp).clip(RoundedCornerShape(18.dp)).background(Palette.Card), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Business, null, tint = Palette.FinanceInk, modifier = Modifier.size(26.dp)) }
                Column(Modifier.weight(1f).padding(start = 14.dp)) {
                    Text(v("business_name").ifBlank { "Mon entreprise" }, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = Palette.FinanceInk, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("Devise $cur · TVA ${v("default_tax").ifBlank { "0" }} %", fontSize = 13.sp, color = Palette.FinanceInk.copy(alpha = 0.75f))
                }
            } }
        }
        item { SectionLabel("IDENTITÉ · SUR VOS DOCUMENTS") }
        item { WhiteCard { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            ImagePickButton(vm, "logo", if (m("business_logo").isBlank()) "Ajouter le logo" else "Changer le logo")
            OField("Nom de l'entreprise", v("business_name"), { set("business_name", it) })
            OField("Adresse", v("business_address"), { set("business_address", it) })
            OField("Contact (nom)", v("business_contact"), { set("business_contact", it) })
            OField("E-mail", v("business_email"), { set("business_email", it) }, keyboard = KeyboardType.Email)
            OField("Téléphone", v("business_phone"), { set("business_phone", it) }, keyboard = KeyboardType.Phone)
        } } }
        item { SectionLabel("MENTIONS LÉGALES ET PAIEMENT") }
        item { WhiteCard { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            OField("NIF", v("business_nif"), { set("business_nif", it) })
            OField("STAT", v("business_stat"), { set("business_stat", it) })
            OField("Coordonnées bancaires / Mobile Money", v("business_bank"), { set("business_bank", it) }, multiline = true)
            OField("Pied de page des documents", v("business_footer"), { set("business_footer", it) }, multiline = true)
        } } }
        item { SectionLabel("FACTURATION") }
        item { WhiteCard { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Picker("Devise", listOf("MGA" to "Ariary (Ar)", "EUR" to "Euro (€)", "USD" to "Dollar US ($)").firstOrNull { it.first == cur }?.second ?: cur, listOf("MGA" to "Ariary (Ar)", "EUR" to "Euro (€)", "USD" to "Dollar US ($)"), { cur = it })
            OField("TVA par défaut (%)", v("default_tax"), { set("default_tax", it) }, keyboard = KeyboardType.Decimal)
            OField("Délai de paiement (jours)", v("payment_days"), { set("payment_days", it) }, keyboard = KeyboardType.Number)
        } } }
        item { SectionLabel("RELANCES DE PAIEMENT") }
        item { WhiteCard { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            SwitchRow("Préparer des relances pour les factures impayées", relOn) { relOn = it }
            SwitchRow("Envoyer automatiquement par e-mail", relAuto) { relAuto = it }
            OField("Jours avant l'échéance (0 = aucun)", v("relance_before"), { set("relance_before", it) }, keyboard = KeyboardType.Number)
            OField("Jours après l'échéance (ex. 3,7,15)", v("relance_after"), { set("relance_after", it) })
        } } }
        item {
            PrimaryButton(if (vm.acting) "Enregistrement…" else "Enregistrer", !vm.acting) {
                val steps = v("relance_after").split(Regex("[,\\s;]+")).mapNotNull { it.toIntOrNull() }.filter { it in 1..365 }.distinct().sorted().take(6).joinToString(",")
                val d = JSONObject().put("currency", cur)
                listOf("business_name", "business_address", "business_contact", "business_email", "business_phone", "business_nif", "business_stat", "business_bank", "business_footer").forEach { d.put(it, v(it).trim()) }
                d.put("default_tax", v("default_tax").replace(",", ".").toDoubleOrNull()?.takeIf { it >= 0 } ?: 0.0)
                d.put("payment_days", v("payment_days").toIntOrNull()?.takeIf { it >= 0 } ?: 30)
                d.put("relance_on", if (relOn) "1" else "0").put("relance_auto", if (relAuto) "1" else "0")
                d.put("relance_before", (v("relance_before").toIntOrNull() ?: 0).coerceIn(0, 60).toString()).put("relance_after", steps)
                vm.saveMeta(d, "Paramètres enregistrés.") { vm.refresh() }
            }
        }
    }
}

/** Bouton « Changer l'image » (galerie) pour la photo de profil ou le logo. */
@Composable
fun ImagePickButton(vm: AppViewModel, kind: String, label: String) {
    val pick = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.GetContent()) { uri -> if (uri != null) vm.uploadImage(kind, uri) }
    SoftButton(label) { pick.launch("image/*") }
}

@Composable
fun SwitchRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(label, fontSize = 15.sp, color = Palette.Ink, modifier = Modifier.weight(1f).padding(end = 12.dp))
        androidx.compose.material3.Switch(checked, onChange)
    }
}

/** Ligne « Mise à jour » : vérifie la dernière version publiée, la télécharge et lance l'installation. */
@Composable
private fun UpdateRow() {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    var busy by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
    var status by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf("Version ${mg.velora.orbit.BuildConfig.VERSION_NAME} · toucher pour vérifier") }
    fun run() {
        if (busy) return
        busy = true; status = "Recherche d'une nouvelle version…"
        scope.launch {
            val i = mg.velora.orbit.Updater.latest()
            if (i == null) { status = "Impossible de vérifier. Réessayez plus tard."; busy = false; return@launch }
            if (!mg.velora.orbit.Updater.isNewer(i)) { status = "Vous avez la dernière version (${mg.velora.orbit.BuildConfig.VERSION_NAME})."; busy = false; return@launch }
            if (!mg.velora.orbit.Updater.canInstall(ctx)) { status = "Autorisez Orbit à installer des applications, puis touchez à nouveau."; mg.velora.orbit.Updater.openInstallSettings(ctx); busy = false; return@launch }
            status = "Téléchargement de la version ${i.versionName}… 0 %"
            val f = mg.velora.orbit.Updater.download(ctx, i) { status = "Téléchargement de la version ${i.versionName}… $it %" }
            if (f == null) status = "Téléchargement impossible. Réessayez." else { status = "Installation de la version ${i.versionName}…"; mg.velora.orbit.Updater.install(ctx, f) }
            busy = false
        }
    }
    var history by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf<List<mg.velora.orbit.Updater.Entry>>(emptyList()) }
    var showAll by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
    androidx.compose.runtime.LaunchedEffect(Unit) { history = mg.velora.orbit.Updater.history() }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SectionLabel("APPLICATION")
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card).clickable(enabled = !busy) { run() }.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(48.dp).clip(RoundedCornerShape(16.dp)).background(Palette.Mint), contentAlignment = Alignment.Center) {
                if (busy) androidx.compose.material3.CircularProgressIndicator(Modifier.size(22.dp), color = Palette.Ink, strokeWidth = 2.5.dp) else Icon(Icons.Rounded.SystemUpdate, null, tint = Palette.Ink, modifier = Modifier.size(24.dp))
            }
            Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                Text("Mise à jour", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Palette.Ink)
                Text(status, fontSize = 13.sp, color = Palette.Muted)
            }
        }
        if (history.isNotEmpty()) {
            SectionLabel("HISTORIQUE DES MISES À JOUR")
            val shown = if (showAll) history else history.take(3)
            GroupCard {
                shown.forEachIndexed { i, h ->
                    val current = h.versionCode == mg.velora.orbit.BuildConfig.VERSION_CODE
                    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("Version ${h.versionName}", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, modifier = Modifier.weight(1f))
                            if (current) Tag("Installée", Palette.Green) else if (h.versionCode > mg.velora.orbit.BuildConfig.VERSION_CODE) Tag("Nouvelle", Palette.Orange)
                        }
                        if (h.date.isNotBlank()) Text(frDate(h.date), fontSize = 12.sp, color = Palette.Muted)
                        h.notes.forEach { Text("•  $it", fontSize = 13.sp, color = Palette.Ink, lineHeight = 18.sp) }
                    }
                    if (i < shown.lastIndex) GroupDivider(start = 16.dp)
                }
            }
            if (history.size > 3) Text(if (showAll) "Réduire" else "Voir tout l'historique (${history.size})", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink,
                modifier = Modifier.clip(RoundedCornerShape(50)).clickable { showAll = !showAll }.padding(horizontal = 8.dp, vertical = 8.dp))
        }
    }
}

// ────────────────────────────── Contacts ──────────────────────────────

/** Annuaire de tous les clients : appeler, écrire sur WhatsApp ou envoyer un e-mail en un geste. */
@Composable
fun ContactsScreen(snap: Snapshot, nav: Nav) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    var q by rememberSaveable { mutableStateOf("") }
    val all = snap.rows("clients")
    val list = all.filter { q.isBlank() || listOf("name", "company", "email", "phone").any { k -> it.str(k).orEmpty().contains(q, true) } }
        .sortedBy { it.str("name").orEmpty().lowercase() }
    val groups = list.groupBy { it.str("name").orEmpty().trim().take(1).uppercase().ifBlank { "#" } }
    SubPage("Contacts", nav) {
        item { OField("Rechercher", q, { q = it }, hint = "Nom, société, e-mail ou téléphone") }
        if (all.isEmpty()) item { EmptyNote("Aucun client pour l'instant. Ajoutez-en depuis la page Clients.") }
        else if (list.isEmpty()) item { EmptyNote("Aucun contact ne correspond à « $q ».") }
        groups.forEach { (letter, rows) ->
            item(key = "h$letter") { SectionLabel(letter) }
            item(key = "g$letter") {
                GroupCard {
                    rows.forEachIndexed { i, c ->
                        val phone = c.str("phone").orEmpty().trim(); val email = c.str("email").orEmpty().trim()
                        Row(Modifier.fillMaxWidth().clickable(onClickLabel = "Ouvrir la fiche") { nav.go("client:" + c.id()) }.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Avatar(c.str("name").orEmpty(), size = 46.dp)
                            Column(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(c.str("name").orEmpty(), fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                c.str("company")?.takeIf { it.isNotBlank() }?.let { Text(it, fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                                Text(listOf(phone, email).filter { it.isNotBlank() }.joinToString(" · ").ifBlank { "Aucun contact renseigné" }, fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Icon(Icons.Rounded.ChevronRight, null, tint = Palette.Muted, modifier = Modifier.size(22.dp))
                        }
                        if (phone.isNotBlank() || email.isNotBlank()) Row(Modifier.padding(start = 72.dp, end = 14.dp, bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (phone.isNotBlank()) ContactAction(Icons.Rounded.Call, "Appeler", Palette.Mint) { dial(ctx, phone) }
                            if (phone.isNotBlank()) ContactAction(Icons.Rounded.Chat, "WhatsApp", Palette.Sun) { whatsapp(ctx, waNumber(phone), "") }
                            if (email.isNotBlank()) ContactAction(Icons.Rounded.Email, "E-mail", Palette.Peach) { mailTo(ctx, email) }
                        }
                        if (i < rows.lastIndex) GroupDivider(start = 74.dp)
                    }
                }
            }
        }
    }
}

@Composable
private fun ContactAction(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, bg: Color, onClick: () -> Unit) {
    Box(Modifier.size(40.dp).clip(CircleShape).background(bg).clickable(onClickLabel = label, onClick = onClick), contentAlignment = Alignment.Center) {
        Icon(icon, label, tint = Palette.Ink, modifier = Modifier.size(20.dp))
    }
}
