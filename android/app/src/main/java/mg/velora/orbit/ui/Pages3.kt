@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package mg.velora.orbit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.height
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.History
import kotlinx.coroutines.launch
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.foundation.horizontalScroll
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.geometry.Offset
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.AppViewModel
import mg.velora.orbit.data.EXPENSE_CATEGORIES
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import mg.velora.orbit.data.num
import mg.velora.orbit.data.str
import mg.velora.orbit.data.tr
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.temporal.ChronoUnit

// ───────────────────────── Finances ─────────────────────────

@Composable
fun FinancesScreen(vm: AppViewModel, snap: Snapshot, tab: String, nav: Nav) {
    var form by remember { mutableStateOf<FormReq?>(null) }
    var batch by remember { mutableStateOf(false) }
    val cur = vm.session!!.currency
    val year = LocalDate.now().year
    var period by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf("year") }
    val today = LocalDate.now()
    val weekStart = today.minusDays((today.dayOfWeek.value - 1).toLong())
    fun inPeriod(d: String?): Boolean {
        val x = d?.take(10)?.let { runCatching { LocalDate.parse(it) }.getOrNull() } ?: return false
        return when (period) { "week" -> !x.isBefore(weekStart) && !x.isAfter(weekStart.plusDays(6)); "month" -> x.year == today.year && x.monthValue == today.monthValue; else -> x.year == year }
    }
    val periodLabel = when (period) { "week" -> "cette semaine"; "month" -> "ce mois"; else -> "$year" }
    val revenue = snap.rows("payments").filter { inPeriod(it.str("paid_on")) }.sumOf { it.num("amount") }
    val spent = snap.rows("expenses").filter { inPeriod(it.str("spent_on")) }.sumOf { it.num("amount") }
    val outstanding = snap.invoices.sumOf { snap.remaining(it) }
    SubPage("Finances", nav, actions = {
        when (tab) {
            "expenses", "categories" -> AddButton("Dépenses") { batch = true }
            "recurring" -> AddButton("Charge") { form = FormReq("recurring_charges") }
            else -> AddButton("Facture") { form = FormReq("invoices") }
        }
    }) {
        item { TabRow(listOf("invoices" to "Factures", "expenses" to "Dépenses", "recurring" to "Récurrentes", "categories" to "Catégories"), tab) { nav.go("finances:$it") } }
        item { FilterDropdown("Période", listOf("week" to "Cette semaine", "month" to "Ce mois", "year" to "Cette année ($year)"), period) { period = it } }
        item { HeroCard("Résultat net $periodLabel", money(revenue - spent, cur), listOf(Metric("À encaisser", money(outstanding, cur)))) }
        item {
            val mx = maxOf(revenue, spent, 1.0)
            StatPair(
                Stat2("Encaissé", money(revenue, cur), (revenue / mx).toFloat(), Palette.Green, Palette.Mint, Icons.Rounded.ArrowDownward),
                Stat2("Dépenses", money(spent, cur), (spent / mx).toFloat(), Palette.Orange, Palette.Peach, Icons.Rounded.ArrowUpward),
            )
        }
        if (tab == "expenses" || tab == "categories") item {
            val yearExp = snap.rows("expenses").filter { inPeriod(it.str("spent_on")) }
            val byCat = yearExp.groupBy { it.str("category") ?: "Autre" }.map { (k, v) -> k to v.sumOf { it.num("amount") } }.sortedByDescending { it.second }
            SpendRateCard("Répartition des dépenses", byCat)
        }
        if (tab == "expenses" || tab == "categories") item {
            val yearExp = snap.rows("expenses").filter { inPeriod(it.str("spent_on")) }
            val byCat = yearExp.groupBy { it.str("category") ?: "Autre" }.map { (k, v) -> k to v.sumOf { it.num("amount") } }.sortedByDescending { it.second }
            DonutCard("Dépenses $periodLabel", money(byCat.sumOf { it.second }, cur), byCat)
        }
        when (tab) {
            "expenses" -> {
                val list = snap.rows("expenses").sortedByDescending { it.str("spent_on") }
                if (list.isEmpty()) item { EmptyNote("Aucune dépense enregistrée.") }
                if (list.isNotEmpty()) item { GroupCard { list.forEachIndexed { idx, e ->
                    var del by remember { mutableStateOf(false) }
                    Row(Modifier.fillMaxWidth().clickable(onClickLabel = "Modifier") { form = FormReq("expenses", e) }.padding(start = 14.dp, end = 6.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(e.str("description")?.takeIf { it.isNotBlank() } ?: (e.str("category") ?: "Dépense"), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text(listOfNotNull(e.str("spent_on")?.let { frDate(it) }, e.str("category")?.takeIf { it != e.str("description") }, e.str("vendor")?.takeIf { it.isNotBlank() }, snap.row("projects", e.str("project_id"))?.str("name")).joinToString(" · "), fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Text(money(e.num("amount"), cur), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, modifier = Modifier.padding(horizontal = 8.dp))
                        MoreMenu(MenuAction("Supprimer la dépense", true) { del = true })
                    }
                    if (del) ConfirmDialog("Supprimer cette dépense ?", e.str("description").orEmpty(), "Supprimer", { del = false }) { del = false; vm.act(op("delete", "entity" to "expenses", "id" to e.id()), "Dépense supprimée.") }
                    if (idx < list.lastIndex) GroupDivider(start = 14.dp)
                } } }
            }
            "recurring" -> {
                val list = snap.rows("recurring_charges")
                val activeList = list.filter { it.optBoolean("active", true) }
                val monthly = activeList.sumOf { r -> val a = r.num("amount"); when (r.str("frequency")) { "weekly" -> a * 4.345; "quarterly" -> a / 3; "yearly", "annual" -> a / 12; else -> a } }
                if (list.isNotEmpty()) item { HeroCard("Charges mensuelles", money(monthly, cur), listOf(Metric("Actives", activeList.size.toString()), Metric("Par an", money(monthly * 12, cur)))) }
                if (list.isEmpty()) item { EmptyNote("Aucune charge récurrente. Ajoutez vos abonnements, loyers, salaires ou licences : une dépense est créée à chaque échéance.") }
                items(list, key = { it.id() }) { r ->
                    var del by remember { mutableStateOf(false) }
                    val active = r.optBoolean("active", true)
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card).padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(verticalAlignment = Alignment.Top) {
                            Column(Modifier.weight(1f)) { Text(r.str("description").orEmpty(), fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink); Text(listOfNotNull(r.str("category"), r.str("vendor")?.takeIf { it.isNotBlank() }).joinToString(" · "), fontSize = 12.sp, color = Palette.Muted) }
                            r.str("frequency")?.takeIf { it.isNotBlank() }?.let { Tag(tr(it), Palette.Blue) }
                        }
                        Text(money(r.num("amount"), cur), fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = if (active) Palette.Ink else Palette.Muted)
                        Text(if (!active) "En pause" else (r.str("start_date")?.let { "Depuis le " + frDate(it) } ?: "Active") + (r.str("end_date")?.takeIf { it.isNotBlank() }?.let { " · jusqu'au " + frDate(it) } ?: ""), fontSize = 12.sp, color = Palette.Muted)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            SoftButton(if (active) "Mettre en pause" else "Réactiver") { vm.act(op("save", "entity" to "recurring_charges", "id" to r.id(), "values" to JSONObject().put("active", !active)), if (active) "Charge mise en pause." else "Charge réactivée.") }
                            SoftButton("Modifier") { form = FormReq("recurring_charges", r) }
                            MoreMenu(MenuAction("Supprimer la charge", true) { del = true })
                        }
                    }
                    if (del) ConfirmDialog("Supprimer cette charge ?", r.str("description").orEmpty(), "Supprimer", { del = false }) { del = false; vm.act(op("delete", "entity" to "recurring_charges", "id" to r.id()), "Charge supprimée.") }
                }
            }
            "categories" -> {
                val all = (EXPENSE_CATEGORIES + snap.rows("expenses").mapNotNull { it.str("category") } + snap.rows("recurring_charges").mapNotNull { it.str("category") }).distinct()
                item { Text("Choisissez « Nouvelle catégorie… » dans un formulaire de dépense pour en créer une.", fontSize = 13.sp, color = Palette.Muted) }
                item { GroupCard { all.forEachIndexed { idx, c ->
                    val n = snap.rows("expenses").filter { it.str("category") == c }
                    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) { Text(c, fontSize = 15.sp, color = Palette.Ink); Text(if (n.size > 1) "${n.size} dépenses" else "${n.size} dépense", fontSize = 12.sp, color = Palette.Muted) }
                        Text(money(n.sumOf { it.num("amount") }, cur), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = if (n.isEmpty()) Palette.Muted else Palette.Ink)
                    }
                    if (idx < all.lastIndex) GroupDivider(start = 14.dp)
                } } }
            }
            else -> {
                val list = snap.rows("invoices").sortedByDescending { it.str("created_at") }
                if (list.isEmpty()) item { EmptyNote("Aucune facture pour le moment.") }
                items(list, key = { it.id() }) { InvoiceCard(vm, snap, it) { f -> form = f } }
            }
        }
    }
    FormHost(vm, snap, form) { form = null }
    if (batch) ExpenseBatchDialog(vm, snap) { batch = false }
}

private class Art(var desc: String = "", var cat: String = "Autre", var amount: String = "")

/** Plusieurs articles d'un même achat (même date, projet et fournisseur). */
@Composable
fun ExpenseBatchDialog(vm: AppViewModel, snap: Snapshot, onClose: () -> Unit) {
    var date by remember { mutableStateOf(LocalDate.now().toString()) }
    var project by remember { mutableStateOf("") }
    var vendor by remember { mutableStateOf("") }
    val rows = remember { mutableStateListOf(Art()) }
    var error by remember { mutableStateOf<String?>(null) }
    val cats = (EXPENSE_CATEGORIES + snap.rows("expenses").mapNotNull { it.str("category") }).distinct()
    FullDialog("Nouvelles dépenses", onClose, footer = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { error?.let { Text(it, color = Palette.Red, fontSize = 14.sp) }
        PrimaryButton(if (vm.acting) "Enregistrement…" else "Enregistrer", !vm.acting) {
            val arr = JSONArray(); rows.forEach { arr.put(JSONObject().put("description", it.desc).put("category", it.cat).put("amount", it.amount.replace(",", ".").toDoubleOrNull() ?: 0.0)) }
            val common = JSONObject().put("spent_on", date).put("vendor", vendor.ifBlank { JSONObject.NULL }).put("project_id", project.ifBlank { JSONObject.NULL })
            vm.act(op("expenses", "common" to common, "rows" to arr), "Dépenses enregistrées.", fail = { error = it }) { onClose() }
        } } }) {
        DateField("Date", date, { date = it })
        OField("Fournisseur (facultatif)", vendor, { vendor = it })
        Picker("Projet", snap.row("projects", project)?.str("name").orEmpty(), snap.rows("projects").map { it.id() to it.str("name").orEmpty() }, { project = it }, allowNone = true)
        rows.forEachIndexed { i, a ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Bg).padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                var d by remember(a) { mutableStateOf(a.desc) }; var m by remember(a) { mutableStateOf(a.amount) }; var c by remember(a) { mutableStateOf(a.cat) }
                OField("Article ${i + 1}", d, { d = it; a.desc = it })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Picker("Catégorie", c, cats.map { it to it }, { c = it; a.cat = it }, Modifier.weight(1f))
                    MoneyField("Montant", m, { m = it; a.amount = it }, Modifier.weight(1f))
                }
                if (rows.size > 1) SoftButton("Retirer", danger = true) { rows.removeAt(i) }
            }
        }
        SoftButton("＋ Ajouter un article") { rows += Art() }
    }
}

// ───────────────────────── Épargne ─────────────────────────

@Composable
fun SavingsScreen(vm: AppViewModel, snap: Snapshot, nav: Nav) {
    var form by remember { mutableStateOf<FormReq?>(null) }
    var entryFor by remember { mutableStateOf<Pair<JSONObject, Boolean>?>(null) }
    val cur = vm.session!!.currency
    val today = LocalDate.now()
    val goals = snap.rows("savings_goals")
    val entries = snap.rows("savings_entries")
    fun saved(g: JSONObject) = entries.filter { it.str("goal_id") == g.id() }.sumOf { it.num("amount") }
    val totalSaved = goals.sumOf { saved(it) }
    SubPage("Épargne", nav, actions = { AddButton("Objectif") { form = FormReq("savings_goals") } }) {
        item { HeroCard("Total épargné", money(totalSaved, cur), listOf(Metric("Objectifs", "${goals.size}"), Metric("Objectif cumulé", money(goals.sumOf { it.num("target_amount") }, cur)))) }
        if (goals.isEmpty()) item { EmptyNote("Aucun objectif. Créez-en un (voiture, fonds d'urgence, terrain, vacances…) puis déposez-y de l'argent au fil des mois.") }
        if (goals.isNotEmpty()) item { SectionLabel("MES OBJECTIFS · ${goals.size}") }
        items(goals, key = { it.id() }) { g ->
            val s = saved(g); val target = g.num("target_amount"); val reached = target > 0 && s >= target - 0.005
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Palette.Card).clickable { nav.go("saving:" + g.id()) }.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(Modifier.size(48.dp).clip(RoundedCornerShape(16.dp)).background(Palette.Sun), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Savings, null, tint = Palette.TodayInk, modifier = Modifier.size(26.dp)) }
                    Column(Modifier.weight(1f)) {
                        Text(g.str("name").orEmpty(), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(money(s, cur), fontSize = 17.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink, maxLines = 1)
                    }
                    if (reached) Tag("Atteint ✓", Palette.Green)
                    RoundAction(Icons.Rounded.Add, "Déposer") { entryFor = g to true }
                    if (s > 0.005) RoundAction(Icons.Rounded.Remove, "Retirer") { entryFor = g to false }
                }
                if (target > 0) Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.weight(1f).height(8.dp).clip(RoundedCornerShape(50)).background(Palette.Soft2)) { Box(Modifier.fillMaxWidth((s / target).toFloat().coerceIn(0f, 1f)).fillMaxHeight().clip(RoundedCornerShape(50)).background(Palette.Green)) }
                    Text("${(s / target * 100).toInt().coerceAtMost(100)} %  ·  ${money(target, cur)}", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Palette.Muted, modifier = Modifier.padding(start = 10.dp), maxLines = 1)
                }
            }
        }
    }
    FormHost(vm, snap, form) { form = null }
    entryFor?.let { (g, deposit) -> SavingsEntryDialog(vm, g, deposit) { entryFor = null } }
}

@Composable
private fun Modifier.androidClick(onClick: () -> Unit): Modifier = this.then(Modifier.clickable { onClick() })

@Composable
fun SavingsEntryDialog(vm: AppViewModel, goal: JSONObject, deposit: Boolean, onClose: () -> Unit) {
    var amount by remember { mutableStateOf("") }
    var date by remember { mutableStateOf(LocalDate.now().toString()) }
    var note by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    FullDialog((if (deposit) "Déposer · " else "Retirer · ") + goal.str("name").orEmpty(), onClose, footer = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { error?.let { Text(it, color = Palette.Red, fontSize = 14.sp) }
        PrimaryButton(if (vm.acting) "…" else "Enregistrer", !vm.acting) {
            val a = amount.replace(",", ".").replace(" ", "").toDoubleOrNull()
            if (a == null || a <= 0) { error = "Saisissez un montant supérieur à zéro."; return@PrimaryButton }
            vm.act(op("savingsEntry", "goalId" to goal.id(), "amount" to (if (deposit) a else -a), "date" to date, "note" to note), if (deposit) "Dépôt enregistré." else "Retrait enregistré.", fail = { error = it }) { onClose() }
        } } }) {
        MoneyField("Montant", amount, { amount = it })
        DateField("Date", date, { date = it })
        OField("Note (facultatif)", note, { note = it })
    }
}


/** Détail d'un objectif d'épargne : grande illustration, montant, actions rondes et historique (comme « Car Saving »). */
@Composable
fun SavingDetail(vm: AppViewModel, snap: Snapshot, id: String, nav: Nav) {
    val g = snap.row("savings_goals", id)
    if (g == null) { SubPage("Épargne", nav) { item { EmptyNote("Objectif introuvable.") } }; return }
    var form by remember { mutableStateOf<FormReq?>(null) }
    var entryFor by remember { mutableStateOf<Boolean?>(null) }
    var del by remember { mutableStateOf(false) }
    val cur = vm.session!!.currency
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val today = LocalDate.now()
    val mine = snap.rows("savings_entries").filter { it.str("goal_id") == id }.sortedByDescending { it.str("entry_on") }
    val s = mine.sumOf { it.num("amount") }
    val target = g.num("target_amount")
    val reached = target > 0 && s >= target - 0.005
    val date = g.str("target_date")?.take(10)?.let { runCatching { LocalDate.parse(it) }.getOrNull() }
    val months = date?.let { if (it.isBefore(today)) null else maxOf(1L, ChronoUnit.MONTHS.between(today, it) + 1) }
    val perMonth = if (target > 0 && !reached && months != null) Math.ceil((target - s) / months) else null
    val listState = androidx.compose.foundation.lazy.rememberLazyListState()
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    val note = g.str("note")?.isNotBlank() == true
    val histIndex = 2 + (if (perMonth != null) 1 else 0) + (if (note) 1 else 0)
    SubPage(g.str("name").orEmpty(), nav, actions = { MoreMenu(MenuAction("Supprimer l'objectif", true) { del = true }) }, listState = listState) {
        item {
            Column(Modifier.fillMaxWidth().padding(top = 6.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.fillMaxWidth().height(200.dp), contentAlignment = Alignment.Center) {
                    val isCar = Regex("voiture|auto|car\\b|véhicule|vehicule|4x4|pick-?up|taxi", RegexOption.IGNORE_CASE).containsMatchIn(g.str("name").orEmpty())
                    androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
                        val r = size.height * 0.46f; val c = Offset(size.width / 2, size.height * 0.5f)
                        drawCircle(Brush.verticalGradient(listOf(Color(0xFFFFC95E).copy(alpha = if (Palette.dark) 0.7f else 1f), Color(0xFFFF9A52).copy(alpha = if (Palette.dark) 0.7f else 1f)), startY = c.y - r, endY = c.y + r), r, c)
                        for (k in 0 until 5) { val y = c.y + r * (0.05f + k * 0.2f); drawRect(Palette.Bg, Offset(c.x - r, y), androidx.compose.ui.geometry.Size(r * 2, 3.dp.toPx() + k * 1.5.dp.toPx())) }
                        if (isCar) {
                            val orange = Color(0xFFE5531D); val ink = Color(0xFF1C1A16); val glass = Color(0xFFFFE9C7)
                            val w = r * 2.3f; val x0 = c.x - w / 2; val base = c.y + r * 0.42f
                            // cabine
                            val cab = androidx.compose.ui.graphics.Path().apply {
                                moveTo(x0 + w * 0.22f, base - w * 0.2f); lineTo(x0 + w * 0.32f, base - w * 0.42f); lineTo(x0 + w * 0.66f, base - w * 0.42f); lineTo(x0 + w * 0.8f, base - w * 0.2f); close()
                            }
                            drawPath(cab, orange)
                            val win = androidx.compose.ui.graphics.Path().apply {
                                moveTo(x0 + w * 0.28f, base - w * 0.22f); lineTo(x0 + w * 0.35f, base - w * 0.375f); lineTo(x0 + w * 0.47f, base - w * 0.375f); lineTo(x0 + w * 0.47f, base - w * 0.22f); close()
                                moveTo(x0 + w * 0.51f, base - w * 0.22f); lineTo(x0 + w * 0.51f, base - w * 0.375f); lineTo(x0 + w * 0.63f, base - w * 0.375f); lineTo(x0 + w * 0.73f, base - w * 0.22f); close()
                            }
                            drawPath(win, glass)
                            // carrosserie
                            drawRoundRect(orange, Offset(x0, base - w * 0.22f), androidx.compose.ui.geometry.Size(w, w * 0.2f), androidx.compose.ui.geometry.CornerRadius(w * 0.07f))
                            drawRoundRect(glass, Offset(x0 + w * 0.9f, base - w * 0.17f), androidx.compose.ui.geometry.Size(w * 0.07f, w * 0.045f), androidx.compose.ui.geometry.CornerRadius(w * 0.02f))
                            // roues
                            listOf(0.26f, 0.76f).forEach { f ->
                                val cx = x0 + w * f; val cy = base - w * 0.02f
                                drawCircle(ink, w * 0.095f, Offset(cx, cy)); drawCircle(Color(0xFFD0CBBE), w * 0.04f, Offset(cx, cy))
                            }
                        }
                    }
                    if (!isCar) Icon(Icons.Rounded.Savings, null, tint = Color(0xFFE5531D), modifier = Modifier.size(132.dp))
                }
                Text(g.str("name").orEmpty(), fontSize = 28.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                Text(money(s, cur), fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, modifier = Modifier.clip(RoundedCornerShape(16.dp)).background(Palette.Peach).padding(horizontal = 20.dp, vertical = 10.dp))
                if (target > 0) Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.weight(1f).height(10.dp).clip(RoundedCornerShape(50)).background(Palette.Soft2)) { Box(Modifier.fillMaxWidth((s / target).toFloat().coerceIn(0f, 1f)).fillMaxHeight().clip(RoundedCornerShape(50)).background(Palette.Green)) }
                    Text("${(s / target * 100).toInt().coerceAtMost(100)} %", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Palette.Muted, modifier = Modifier.padding(start = 10.dp))
                }
                Text(listOfNotNull(if (target > 0) "Objectif " + money(target, cur) else "Épargne libre", date?.let { "avant le " + frDate(it.toString()) }).joinToString(" · "), fontSize = 13.sp, color = if (date != null && date.isBefore(today) && !reached) Palette.Red else Palette.Muted)
            }
        }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                listOf(Triple(Icons.Rounded.Add, "Déposer", 0), Triple(Icons.Rounded.Remove, "Retirer", 1), Triple(Icons.Rounded.History, "Historique", 4), Triple(Icons.Rounded.Share, "Partager", 3), Triple(Icons.Rounded.Edit, "Modifier", 2)).forEach { (ic, label, k) ->
                    Column(Modifier.clip(RoundedCornerShape(18.dp)).clickable { when (k) { 0 -> entryFor = true; 1 -> if (s > 0.005) entryFor = false; 4 -> scope.launch { listState.animateScrollToItem(histIndex) }; 3 -> shareText(ctx, g.str("name").orEmpty() + " : " + money(s, cur) + (if (target > 0) " sur " + money(target, cur) + " (" + (s / target * 100).toInt().coerceAtMost(100) + " %)" else "") + (date?.let { ", avant le " + frDate(it.toString()) } ?: "")); else -> form = FormReq("savings_goals", g) } }.padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(ic, label, tint = Palette.Ink, modifier = Modifier.size(28.dp))
                        Text(label, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Palette.Ink)
                    }
                }
            }
        }
        if (perMonth != null) item { Text("À épargner : ${money(perMonth, cur)} / mois pour tenir la date", fontSize = 13.sp, color = Palette.Muted, modifier = Modifier.padding(horizontal = 6.dp)) }
        g.str("note")?.takeIf { it.isNotBlank() }?.let { n -> item { Text(n, fontSize = 13.sp, color = Palette.Muted, modifier = Modifier.padding(horizontal = 6.dp)) } }
        item { SectionLabel("HISTORIQUE · ${mine.size}") }
        if (mine.isEmpty()) item { EmptyNote("Aucun mouvement. Déposez un premier montant.") }
        items(mine, key = { it.id() }) { e ->
            var delE by remember { mutableStateOf(false) }
            val pos = e.num("amount") > 0
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Palette.Card).padding(start = 12.dp, end = 6.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(if (pos) Palette.Mint else Palette.Peach), contentAlignment = Alignment.Center) { Icon(if (pos) Icons.Rounded.ArrowDownward else Icons.Rounded.ArrowUpward, null, tint = if (pos) Palette.FinanceInk else Palette.Red, modifier = Modifier.size(22.dp)) }
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(if (pos) "Dépôt" else "Retrait", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
                    Text((if (pos) "+" else "") + money(e.num("amount"), cur), fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 1)
                }
                Text(e.str("entry_on")?.let { frDate(it) }.orEmpty(), fontSize = 12.sp, color = Palette.Muted, maxLines = 1, modifier = Modifier.padding(end = 6.dp))
                MoreMenu(MenuAction("Supprimer ce mouvement", true) { delE = true })
            }
            if (delE) ConfirmDialog("Supprimer ce mouvement ?", money(e.num("amount"), cur), "Supprimer", { delE = false }) { delE = false; vm.act(op("deleteSavingsEntry", "id" to e.id()), "Mouvement supprimé.") }
        }
    }
    FormHost(vm, snap, form) { form = null }
    entryFor?.let { dep -> SavingsEntryDialog(vm, g, dep) { entryFor = null } }
    if (del) ConfirmDialog("Supprimer cet objectif ?", "« ${g.str("name")} » et ses dépôts seront supprimés.", "Supprimer", { del = false }) { del = false; vm.act(op("delete", "entity" to "savings_goals", "id" to g.id()), "Objectif supprimé.") { nav.back() } }
}

private fun shareText(ctx: android.content.Context, text: String) {
    ctx.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT, text), "Partager"))
}
