@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package mg.velora.orbit.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material3.Icon
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.TrendingUp
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.AppViewModel
import mg.velora.orbit.data.PAYMENT_METHODS
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import mg.velora.orbit.data.num
import mg.velora.orbit.data.str
import mg.velora.orbit.data.tr
import org.json.JSONObject
import java.time.LocalDate
import java.time.YearMonth
import kotlin.math.max

data class Tranche(val label: String, val amount: Double, val due: String?)

/** Échéancier d'un contrat : celui saisi, sinon déduit de l'acompte (à la signature) et du solde (à la livraison). */
fun tranchesOf(c: JSONObject): List<Tranche> {
    val own = mutableListOf<Tranche>()
    c.optJSONArray("schedule")?.let { a -> for (i in 0 until a.length()) a.optJSONObject(i)?.let { t -> if (t.num("amount") > 0) own += Tranche(t.str("label")?.trim().orEmpty().ifBlank { "Paiement" }, t.num("amount"), t.str("due_date")?.take(10)) } }
    if (own.isNotEmpty()) return own
    val total = c.num("total_amount"); val dep = c.num("deposit_amount")
    if (total <= 0) return emptyList()
    if (dep <= 0 || dep >= total) return listOf(Tranche("Paiement total", total, c.str("delivery_date")?.take(10)))
    return listOf(Tranche("Acompte", dep, (c.str("signed_date") ?: c.str("start_date"))?.take(10)), Tranche("Solde", total - dep, c.str("delivery_date")?.take(10)))
}

fun paidOf(snap: Snapshot, invoiceId: String) = snap.rows("payments").filter { it.str("invoice_id") == invoiceId }.sumOf { it.num("amount") }
fun remainingOf(snap: Snapshot, inv: JSONObject) = if (inv.str("status") == "paid" || inv.str("status") == "cancelled") 0.0 else max(0.0, inv.num("amount") - paidOf(snap, inv.id()))
fun isOpenInv(inv: JSONObject) = inv.str("status") != "paid" && inv.str("status") != "cancelled"

fun trancheInvoice(snap: Snapshot, contractId: String, index: Int): JSONObject? {
    val own = snap.rows("invoices").filter { it.str("contract_id") == contractId && it.str("status") != "cancelled" }
    own.firstOrNull { !it.isNull("schedule_index") && it.optInt("schedule_index", -1) == index }?.let { return it }
    return own.filter { it.isNull("schedule_index") }.firstOrNull { if (index == 0) it.str("kind") == "deposit" || it.str("kind") == "full" else it.str("kind") == "balance" }
}

// ───────────────────────── Dialogues de paiement ─────────────────────────

@Composable
fun PaymentDialog(vm: AppViewModel, inv: JSONObject, snap: Snapshot, refund: Boolean, onClose: () -> Unit) {
    val cur = vm.session!!.currency
    val max = if (refund) paidOf(snap, inv.id()) else remainingOf(snap, inv)
    var amount by remember { mutableStateOf(if (max == Math.floor(max)) max.toLong().toString() else max.toString()) }
    var date by remember { mutableStateOf(LocalDate.now().toString()) }
    var method by remember { mutableStateOf(if (refund) "autre" else "mvola") }
    var ref by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    FullDialog(
        (if (refund) "Rembourser · " else "Paiement · ") + inv.str("number").orEmpty(), onClose,
        footer = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { error?.let { Text(it, color = Palette.Red, fontSize = 14.sp) }
            PrimaryButton(if (vm.acting) "Enregistrement…" else if (refund) "Enregistrer le remboursement" else "Enregistrer le paiement", !vm.acting) {
                val a = amount.replace(",", ".").replace(" ", "").toDoubleOrNull()
                if (a == null || a <= 0) { error = "Saisissez un montant supérieur à zéro."; return@PrimaryButton }
                val p = JSONObject().put("amount", a).put("paid_on", date).put("method", method).put("reference", ref).put("note", note)
                vm.act(op(if (refund) "refund" else "payment", "invoiceId" to inv.id(), "payment" to p), if (refund) "Remboursement enregistré." else "Paiement enregistré.", fail = { error = it }) { onClose() }
            } } },
    ) {
        DialogHint(if (refund) "Déjà reçu : ${money(max, cur)}" else "Facture ${money(inv.num("amount"), cur)} · reste à payer ${money(max, cur)}")
        MoneyField("Montant", amount, { amount = it })
        DateField("Date", date, { date = it })
        Picker("Moyen de paiement", PAYMENT_METHODS.firstOrNull { it.first == method }?.second.orEmpty(), PAYMENT_METHODS, { method = it })
        OField("Référence (facultatif)", ref, { ref = it })
        OField("Note (facultatif)", note, { note = it })
    }
}

@Composable
fun CancelDialog(vm: AppViewModel, inv: JSONObject, snap: Snapshot, onClose: () -> Unit) {
    val cur = vm.session!!.currency
    val got = paidOf(snap, inv.id())
    var refund by remember { mutableStateOf(got > 0.005) }
    var method by remember { mutableStateOf("autre") }
    var reason by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    FullDialog("Annuler · " + inv.str("number").orEmpty(), onClose,
        footer = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { error?.let { Text(it, color = Palette.Red, fontSize = 14.sp) }
            PrimaryButton(if (vm.acting) "…" else "Annuler la facture", !vm.acting, danger = true) {
                vm.act(op("cancelInvoice", "invoiceId" to inv.id(), "options" to JSONObject().put("refund", refund).put("method", method).put("reason", reason)), "Facture annulée.", fail = { error = it }) { onClose() }
            } } },
    ) {
        DialogHint("La facture reste dans l'historique mais ne compte plus dans vos totaux.")
        if (got > 0.005) {
            SwitchRow("Rembourser le client : ${money(got, cur)} déjà reçus", refund) { refund = it }
            if (refund) Picker("Moyen de remboursement", PAYMENT_METHODS.firstOrNull { it.first == method }?.second.orEmpty(), PAYMENT_METHODS, { method = it })
        }
        OField("Motif (facultatif)", reason, { reason = it })
    }
}

/** Carte d'une facture avec toutes ses actions (payer, rembourser, annuler/réactiver, modifier, supprimer, PDF). */
@Composable
fun InvoiceCard(vm: AppViewModel, snap: Snapshot, inv: JSONObject, onForm: (FormReq) -> Unit) {
    val cur = vm.session!!.currency
    val ctx = LocalContext.current
    var dialog by remember { mutableStateOf<String?>(null) }
    val got = paidOf(snap, inv.id())
    val rest = remainingOf(snap, inv)
    val late = isOpenInv(inv) && inv.str("due_date")?.take(10)?.let { it < LocalDate.now().toString() } == true
    val st = inv.str("status") ?: "unpaid"
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Palette.Card).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text(inv.str("number").orEmpty() + "  ·  " + tr(inv.str("kind")), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
                Text(snap.clientName(inv.str("client_id")), fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            if (late) Tag("En retard", Palette.Red) else Tag(tr(st), statusColor(st))
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom) {
            Text("Échéance " + (inv.str("due_date")?.let { frDate(it) } ?: "—"), fontSize = 13.sp, color = if (late) Palette.Red else Palette.Muted, maxLines = 1, softWrap = false, modifier = Modifier.padding(end = 8.dp))
            Spacer(Modifier.weight(1f))
            Column(horizontalAlignment = Alignment.End) {
                Text(money(inv.num("amount"), cur), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
                if (got > 0.005) Text(if (rest > 0.005) "reste ${money(rest, cur)}" else "payé ${money(got, cur)}", fontSize = 12.sp, color = Palette.Muted)
            }
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (isOpenInv(inv)) Box(Modifier.heightIn(min = 40.dp).clip(RoundedCornerShape(50)).background(Palette.Ink).clickable { dialog = "pay" }.padding(horizontal = 20.dp, vertical = 9.dp), contentAlignment = Alignment.Center) { Text("Payer", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Palette.OnInk) }
            PreviewButton(vm, snap, "invoices", inv)
            SendButton(vm, snap, "invoices", inv)
            SoftButton("Modifier") { onForm(FormReq("invoices", inv)) }
            if (st == "cancelled") SoftButton("Réactiver") { vm.act(op("restoreInvoice", "invoiceId" to inv.id()), "Facture réactivée.") }
            MoreMenu(*listOfNotNull(
                if (got > 0.005 && st != "cancelled") MenuAction("Rembourser", false) { dialog = "refund" } else null,
                if (st != "cancelled") MenuAction("Annuler la facture", true) { dialog = "cancel" } else null,
                MenuAction("Supprimer la facture", true) { dialog = "delete" },
            ).toTypedArray())
        }
    }
    when (dialog) {
        "pay" -> PaymentDialog(vm, inv, snap, false) { dialog = null }
        "refund" -> PaymentDialog(vm, inv, snap, true) { dialog = null }
        "cancel" -> CancelDialog(vm, inv, snap) { dialog = null }
        "delete" -> ConfirmDialog("Supprimer cette facture ?", "${inv.str("number")} et ses paiements seront supprimés définitivement.", "Supprimer", { dialog = null }) { dialog = null; vm.act(op("delete", "entity" to "invoices", "id" to inv.id()), "Facture supprimée.") }
    }
}

// ───────────────────────── Contrats et devis ─────────────────────────

@Composable
fun DocumentsScreen(vm: AppViewModel, snap: Snapshot, tab: String, nav: Nav) {
    var form by remember { mutableStateOf<FormReq?>(null) }
    val cur = vm.session!!.currency
    val ctx = LocalContext.current
    val isQ = tab == "quotes"
    SubPage("Contrats et devis", nav, actions = { AddButton(if (isQ) "Devis" else "Contrat") { form = FormReq(if (isQ) "quotes" else "contracts") } }) {
        item { TabRow(listOf("contracts" to "Contrats", "quotes" to "Devis"), tab) { nav.go("documents:$it") } }
        if (!isQ) {
            val ks = snap.rows("contracts").sortedByDescending { it.str("created_at") }
            if (ks.isEmpty()) item { EmptyNote("Aucun contrat. Créez-en un avec son échéancier de paiement.") }
            items(ks, key = { it.id() }) { k ->
                val tr = tranchesOf(k)
                val invs = snap.rows("invoices")
                var del by remember { mutableStateOf(false) }
                var payFor by remember { mutableStateOf<JSONObject?>(null) }
                val receivedAll = tr.indices.sumOf { i -> trancheInvoice(snap, k.id(), i)?.let { paidOf(snap, it.id()) } ?: 0.0 }
                WhiteCard(radius = 30.dp) { Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.Top) {
                        Column(Modifier.weight(1f)) {
                            Text(k.str("title").orEmpty(), fontSize = 18.sp, lineHeight = 22.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text(listOfNotNull(snap.clientName(k.str("client_id")).takeIf { it != "—" }, k.str("reference")).joinToString(" · "), fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Tag(tr(k.str("status")), statusColor(k.str("status")))
                    }
                    k.str("description")?.takeIf { it.isNotBlank() }?.let { Text(it, fontSize = 13.sp, color = Palette.Muted, maxLines = 3, overflow = TextOverflow.Ellipsis) }
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Mint).padding(vertical = 14.dp, horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        listOf(Triple("Total", money(k.num("total_amount"), cur), Palette.Ink), Triple("Reçu", money(receivedAll, cur), Palette.Green), Triple("Livraison", k.str("delivery_date")?.let { frDate(it) } ?: "—", Palette.Ink)).forEach { (l, v, c) ->
                            Column(Modifier.weight(1f)) {
                                Text(l, fontSize = 12.sp, color = Palette.Muted)
                                var sz by remember(v) { mutableStateOf(15f) }
                                Text(v, fontSize = sz.sp, fontWeight = FontWeight.SemiBold, color = c, maxLines = 1, softWrap = false, onTextLayout = { if (it.hasVisualOverflow && sz > 10f) sz -= 1f })
                            }
                        }
                    }
                    if (tr.isNotEmpty()) {
                        SectionLabel("Échéancier")
                        GroupCard {
                            tr.forEachIndexed { i, t ->
                                val inv = trancheInvoice(snap, k.id(), i)
                                val got = inv?.let { paidOf(snap, it.id()) } ?: 0.0
                                val rest = inv?.let { remainingOf(snap, it) } ?: t.amount
                                val label = when { inv == null -> "À facturer"; rest <= 0.005 -> "Payée"; got > 0.005 -> "Partielle"; else -> "Facturée" }
                                val col = when (label) { "Payée" -> Palette.Green; "À facturer" -> Palette.Muted; "Partielle" -> Palette.Blue; else -> Palette.Orange }
                                Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                        Text(t.label, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                        Text(money(t.amount, cur) + (t.due?.let { " · " + frDate(it) } ?: ""), fontSize = 12.sp, color = Palette.Muted, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                        Box(Modifier.padding(top = 2.dp)) { Tag(label, col) }
                                    }
                                    Box(Modifier.padding(start = 8.dp)) {
                                        if (inv == null) SoftButton("Facturer") { vm.act(op("tranche", "contractId" to k.id(), "index" to i), "Facture créée.") }
                                        else if (rest > 0.005) SoftButton("Payer") { payFor = inv }
                                    }
                                }
                                if (i < tr.lastIndex) GroupDivider(start = 14.dp)
                            }
                        }
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        PreviewButton(vm, snap, "contracts", k)
                        SendButton(vm, snap, "contracts", k)
                        SoftButton("Modifier") { form = FormReq("contracts", k) }
                        MoreMenu(MenuAction("Supprimer le contrat", true) { del = true })
                    }
                } }
                payFor?.let { PaymentDialog(vm, it, snap, false) { payFor = null } }
                if (del) ConfirmDialog("Supprimer ce contrat ?", "« ${k.str("title")} » sera supprimé. Les factures déjà créées sont conservées.", "Supprimer", { del = false }) { del = false; vm.act(op("delete", "entity" to "contracts", "id" to k.id()), "Contrat supprimé.") }
            }
        } else {
            val qs = snap.rows("quotes").sortedByDescending { it.str("created_at") }
            if (qs.isEmpty()) item { EmptyNote("Aucun devis. Créez un devis proforma puis transformez-le en facture en un clic.") }
            items(qs, key = { it.id() }) { q ->
                var del by remember { mutableStateOf(false) }
                val items = q.optJSONArray("items")
                var sub = 0.0
                if (items != null) for (i in 0 until items.length()) items.optJSONObject(i)?.let { sub += it.num("qty") * it.num("price") }
                val total = sub * (1 + q.num("tax_rate") / 100)
                WhiteCard(radius = 30.dp) { Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.Top) {
                        Column(Modifier.weight(1f)) {
                            Text(q.str("number").orEmpty(), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
                            Text(snap.clientName(q.str("client_id")), fontSize = 13.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Tag(tr(q.str("status")), statusColor(q.str("status")))
                    }
                    q.str("description")?.takeIf { it.isNotBlank() }?.let { Text(it, fontSize = 13.sp, color = Palette.Muted, maxLines = 3, overflow = TextOverflow.Ellipsis) }
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Sun).padding(vertical = 14.dp, horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) { Text("Valable jusqu'au", fontSize = 12.sp, color = Palette.Muted); Text(q.str("valid_until")?.let { frDate(it) } ?: "—", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink) }
                        Column(horizontalAlignment = Alignment.End) { Text("Total", fontSize = 12.sp, color = Palette.Muted); Text(money(total, cur), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink, maxLines = 1) }
                    }
                    PrimaryButton("Transformer en facture") { vm.act(op("quoteToInvoice", "quoteId" to q.id()), "Facture créée à partir du devis.") { nav.go("billing:invoices") } }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        PreviewButton(vm, snap, "quotes", q)
                        SendButton(vm, snap, "quotes", q)
                        SoftButton("Modifier") { form = FormReq("quotes", q) }
                        MoreMenu(MenuAction("Supprimer le devis", true) { del = true })
                    }
                } }
                if (del) ConfirmDialog("Supprimer ce devis ?", "${q.str("number")} sera supprimé.", "Supprimer", { del = false }) { del = false; vm.act(op("delete", "entity" to "quotes", "id" to q.id()), "Devis supprimé.") }
            }
        }
    }
    FormHost(vm, snap, form) { form = null }
}

@Composable
fun TabRow(tabs: List<Pair<String, String>>, current: String, onPick: (String) -> Unit) {
    // Pastilles pastel (jaune, vert, pêche, gris) comme sur la maquette ; l'active est pleine et en gras.
    val pastel = listOf(Palette.Sun, Palette.Mint, Palette.Peach, Palette.Soft2)
    val scroll = rememberScrollState()
    Row(Modifier.fillMaxWidth().horizontalScroll(scroll), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        tabs.forEachIndexed { i, (k, l) ->
            val sel = k == current
            val c = pastel[i % pastel.size]
            Text(l, fontSize = 13.sp, fontWeight = if (sel) FontWeight.Bold else FontWeight.SemiBold, color = if (sel) Palette.Ink else Palette.Ink.copy(alpha = 0.82f), maxLines = 1, softWrap = false,
                modifier = Modifier.clip(RoundedCornerShape(50)).background(if (sel) c else c.copy(alpha = 0.55f)).clickable { onPick(k) }.padding(horizontal = 14.dp, vertical = 11.dp))
        }
    }
}

// ───────────────────────── Facturation ─────────────────────────

private fun relanceText(step: String, offset: Int, client: String, number: String, remaining: Double, total: Double, due: String?, cur: String, sender: String, business: String, payment: String): Pair<String, String> {
    val dueTxt = due?.let { frDate(it) } ?: "—"
    val amount = money(remaining, cur)
    val partial = if (total - remaining > 0.005) " (solde restant sur ${money(total, cur)})" else ""
    val late = if (step.startsWith("after")) step.removePrefix("after").toIntOrNull() ?: 0 else 0
    val subject: String; val intro: String
    when {
        step == "before" -> { subject = "Rappel : facture $number à échéance le $dueTxt"; intro = "Je me permets de vous rappeler que la facture $number, d’un montant de $amount$partial, arrive à échéance le $dueTxt." }
        step == "due" -> { subject = "Facture $number — échéance aujourd’hui"; intro = "Pour rappel, la facture $number, d’un montant de $amount$partial, arrive à échéance aujourd’hui ($dueTxt)." }
        late < 10 -> { subject = "Facture $number — règlement en attente"; intro = "Sauf erreur de ma part, la facture $number de $amount$partial, échue le $dueTxt, n’a pas encore été réglée." }
        else -> { subject = "Dernier rappel — facture $number impayée"; intro = "Malgré mes précédents rappels, la facture $number de $amount$partial, échue le $dueTxt ($late jours de retard), reste impayée. Je vous remercie de bien vouloir la régler dans les plus brefs délais." }
    }
    val how = if (payment.isNotBlank()) "\n\nModalités de paiement :\n${payment.trim()}" else ""
    val body = "Bonjour $client,\n\n$intro${if (step == "before") "" else " Si le paiement a déjà été effectué, merci de ne pas tenir compte de ce message et de m’en communiquer la référence."}$how\n\nCordialement,\n$sender${if (business.isNotBlank() && business != sender) "\n$business" else ""}"
    return subject to body
}

private fun stepLabel(step: String, offset: Int) = when { step == "before" -> "Rappel avant échéance (J$offset)"; step == "due" -> "Échéance aujourd’hui"; else -> "Relance J+${step.removePrefix("after").toIntOrNull() ?: offset}" }

@Composable
fun BillingScreen(vm: AppViewModel, snap: Snapshot, tab: String, nav: Nav) {
    var form by remember { mutableStateOf<FormReq?>(null) }
    var filter by rememberSaveable { mutableStateOf("all") }
    val cur = vm.session!!.currency
    val ctx = LocalContext.current
    androidx.compose.runtime.LaunchedEffect(tab) { if (tab == "relances" && vm.meta == null) vm.loadMeta() }
    val today = LocalDate.now()
    val year = today.year
    val invs = snap.rows("invoices")
    val live = invs.filter { it.str("status") != "cancelled" }
    val open = live.filter { remainingOf(snap, it) > 0.005 }
    val late = open.filter { it.str("due_date")?.take(10)?.let { d -> d < today.toString() } == true }
    val payments = snap.rows("payments")
    val receivedYear = payments.filter { it.str("paid_on")?.startsWith("$year") == true }.sumOf { it.num("amount") }
    val invoicedYear = live.filter { (it.str("issue_date") ?: it.str("created_at"))?.startsWith("$year") == true }.sumOf { it.num("amount") }
    val expensesYear = snap.rows("expenses").filter { it.str("spent_on")?.startsWith("$year") == true }.sumOf { it.num("amount") }
    val toInvoice = snap.rows("contracts").filter { it.str("status") != "cancelled" }.sumOf { k -> tranchesOf(k).withIndex().sumOf { (i, t) -> if (trancheInvoice(snap, k.id(), i) == null) t.amount else 0.0 } }
    SubPage("Facturation", nav, actions = { AddButton("Facture") { form = FormReq("invoices") } }) {
        item { TabRow(listOf("overview" to "Aperçu", "invoices" to "Factures", "payments" to "Paiements", "relances" to "Relances"), tab) { nav.go("billing:$it") } }
        when (tab) {
            "invoices" -> {
                val counts = mapOf(
                    "all" to invs.size, "open" to live.count { remainingOf(snap, it) > 0.005 }, "late" to late.size,
                    "paid" to invs.count { it.str("status") == "paid" }, "cancelled" to invs.count { it.str("status") == "cancelled" },
                )
                item { FilterDropdown("Afficher", listOf("all" to "Toutes les factures", "open" to "Ouvertes", "late" to "En retard", "paid" to "Payées", "cancelled" to "Annulées"), filter, counts) { filter = it } }
                val list = invs.filter { when (filter) { "open" -> remainingOf(snap, it) > 0.005 && it.str("status") != "cancelled"; "late" -> it in late; "paid" -> it.str("status") == "paid"; "cancelled" -> it.str("status") == "cancelled"; else -> true } }.sortedByDescending { it.str("created_at") }
                if (list.isEmpty()) item { EmptyNote("Aucune facture correspondante.") }
                items(list, key = { it.id() }) { InvoiceCard(vm, snap, it) { f -> form = f } }
            }
            "payments" -> {
                val list = payments.sortedByDescending { it.str("paid_on") }
                if (list.isEmpty()) item { EmptyNote("Aucun paiement enregistré. Utilisez « Payer » sur une facture.") }
                if (list.isNotEmpty()) item { GroupCard { list.forEachIndexed { idx, p ->
                    var del by remember { mutableStateOf(false) }
                    val inv = snap.row("invoices", p.str("invoice_id"))
                    Row(Modifier.fillMaxWidth().padding(start = 14.dp, end = 6.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text((inv?.str("number") ?: "—") + " · " + snap.clientName(inv?.str("client_id")), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text(frDate(p.str("paid_on").orEmpty()) + " · " + (PAYMENT_METHODS.firstOrNull { it.first == p.str("method") }?.second ?: when (p.str("method")) { "cash" -> "Espèces"; "mobile_money" -> "Mobile money"; "bank", "transfer" -> "Virement bancaire"; "check" -> "Chèque"; else -> p.str("method").orEmpty().replaceFirstChar { c -> c.uppercase() } }) + (p.str("note")?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: ""), fontSize = 12.sp, color = Palette.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Text(money(p.num("amount"), cur), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = if (p.num("amount") < 0) Palette.Red else Palette.Green, maxLines = 1, modifier = Modifier.padding(horizontal = 8.dp))
                        MoreMenu(MenuAction("Supprimer le paiement", true) { del = true })
                    }
                    if (del) ConfirmDialog("Supprimer ce paiement ?", "Le statut de la facture sera recalculé.", "Supprimer", { del = false }) { del = false; vm.act(op("deletePayment", "id" to p.id()), "Paiement supprimé.") }
                    if (idx < list.lastIndex) GroupDivider(start = 14.dp)
                } } }
            }
            "relances" -> {
                val meta = vm.meta
                val s = vm.session!!
                val reminders = snap.rows("reminders")
                val pending = reminders.filter { it.isNull("sent_at") && it.isNull("dismissed_at") && snap.row("invoices", it.str("invoice_id"))?.let { i -> remainingOf(snap, i) > 0.005 } == true }
                item { SectionHeader("À envoyer (${pending.size})") }
                if (pending.isEmpty()) item { EmptyNote("Aucune relance à envoyer. Orbit les prépare avant l'échéance, le jour J et après le retard.") }
                items(pending, key = { it.id() }) { r ->
                    val inv = snap.row("invoices", r.str("invoice_id"))!!
                    val cl = snap.row("clients", inv.str("client_id"))
                    val (subj, body) = relanceText(r.str("step").orEmpty(), r.optInt("offset_days"), cl?.str("name") ?: "Madame, Monsieur", inv.str("number").orEmpty(), remainingOf(snap, inv), inv.num("amount"), inv.str("due_date"), cur, s.name, meta?.str("business_name").orEmpty(), meta?.str("business_bank").orEmpty())
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Palette.Card).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text((cl?.str("name") ?: "Client") + " — " + inv.str("number"), fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
                        Text(stepLabel(r.str("step").orEmpty(), r.optInt("offset_days")) + " · échéance " + (inv.str("due_date")?.let { frDate(it) } ?: "—") + " · " + money(remainingOf(snap, inv), cur), fontSize = 13.sp, color = Palette.Muted)
                        Text(body, fontSize = 13.sp, color = Palette.Ink, maxLines = 5, overflow = TextOverflow.Ellipsis, modifier = Modifier.clip(RoundedCornerShape(12.dp)).background(Palette.Soft).padding(10.dp))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (!cl?.str("email").isNullOrBlank()) SoftButton("E-mail") { mailTo(ctx, cl!!.str("email").orEmpty(), subj, body); vm.act(op("relance", "id" to r.id(), "action" to "sent", "channel" to "email")) }
                            if (!cl?.str("phone").isNullOrBlank()) SoftButton("WhatsApp") { whatsapp(ctx, waNumber(cl!!.str("phone")), body); vm.act(op("relance", "id" to r.id(), "action" to "sent", "channel" to "whatsapp")) }
                            SoftButton("Marquer envoyée") { vm.act(op("relance", "id" to r.id(), "action" to "sent", "channel" to "autre"), "Relance marquée envoyée.") }
                            SoftButton("Ignorer", danger = true) { vm.act(op("relance", "id" to r.id(), "action" to "dismissed"), "Relance ignorée.") }
                        }
                    }
                }
                val done = reminders.filter { !it.isNull("sent_at") }.sortedByDescending { it.str("sent_at") }.take(15)
                if (done.isNotEmpty()) { item { SectionHeader("Historique des relances envoyées") }
                    items(done, key = { "d" + it.id() }) { r ->
                        val inv = snap.row("invoices", r.str("invoice_id"))
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Palette.Card).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) { Text((inv?.str("number") ?: "—") + " · " + snap.clientName(inv?.str("client_id")), fontSize = 14.sp, color = Palette.Ink); Text(stepLabel(r.str("step").orEmpty(), r.optInt("offset_days")) + " · " + (r.str("channel") ?: ""), fontSize = 12.sp, color = Palette.Muted) }
                            Text(frDate(r.str("sent_at").orEmpty()), fontSize = 12.sp, color = Palette.Muted)
                        }
                    } }
            }
            else -> {
                item {
                    HeroCard("Reste à encaisser", money(open.sumOf { remainingOf(snap, it) }, cur), metrics = listOf(
                        Metric("En retard", money(late.sumOf { remainingOf(snap, it) }, cur), if (late.isNotEmpty()) Palette.Red else null),
                        Metric("Encaissé $year", money(receivedYear, cur), Palette.Green),
                        Metric("Facturé $year", money(invoicedYear, cur)),
                    ))
                }
                item {
                    val net = receivedYear - expensesYear
                    StatPair(
                        Stat2("Net $year", money(net, cur), if (receivedYear > 0) (net / receivedYear).toFloat().coerceIn(0f, 1f) else 0f, if (net < 0) Palette.Red else Palette.Green, Palette.Mint, androidx.compose.material.icons.Icons.Rounded.TrendingUp),
                        Stat2("À facturer", money(toInvoice, cur), (toInvoice / maxOf(toInvoice + invoicedYear, 1.0)).toFloat(), Palette.Orange, Palette.Peach, androidx.compose.material.icons.Icons.Rounded.Schedule),
                    )
                }
                item { SectionHeader("Paiements à recevoir") }
                val exp = open.sortedBy { it.str("due_date") ?: "9999" }
                if (exp.isEmpty()) item { EmptyNote("Rien à encaisser pour le moment 🎉") }
                else item {
                    val shown = exp.take(12)
                    GroupCard { shown.forEachIndexed { idx, i ->
                        var pay by remember { mutableStateOf(false) }
                        val isLate = i in late
                        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(i.str("number").orEmpty() + " · " + snap.clientName(i.str("client_id")), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                Text((if (isLate) "En retard · " else "Échéance ") + (i.str("due_date")?.let { frDate(it) } ?: "—"), fontSize = 12.sp, color = if (isLate) Palette.Red else Palette.Muted)
                            }
                            Text(money(remainingOf(snap, i), cur), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = if (isLate) Palette.Red else Palette.Ink, maxLines = 1, modifier = Modifier.padding(horizontal = 8.dp))
                            SoftButton("Payer") { pay = true }
                        }
                        if (pay) PaymentDialog(vm, i, snap, false) { pay = false }
                        if (idx < shown.lastIndex) GroupDivider(start = 14.dp)
                    } }
                }
                item { SectionHeader("6 derniers mois") }
                item {
                    val months = (5 downTo 0).map { YearMonth.now().minusMonths(it.toLong()) }
                    val inv6 = months.map { m -> live.filter { (it.str("issue_date") ?: it.str("created_at"))?.startsWith(m.toString()) == true }.sumOf { it.num("amount") } }
                    val rec6 = months.map { m -> payments.filter { it.str("paid_on")?.startsWith(m.toString()) == true }.sumOf { it.num("amount") } }
                    val mx = max(1.0, (inv6 + rec6).max())
                    WhiteCard { Column(Modifier.padding(16.dp)) {
                        Row(Modifier.fillMaxWidth().height(120.dp), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.Bottom) {
                            months.indices.forEach { k -> Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                                Box(Modifier.size(width = 12.dp, height = (110 * inv6[k] / mx).dp.coerceAtLeast(if (inv6[k] > 0) 3.dp else 0.dp)).clip(RoundedCornerShape(4.dp)).background(Color(0xFFBFD9FF)))
                                Box(Modifier.size(width = 12.dp, height = (110 * rec6[k] / mx).dp.coerceAtLeast(if (rec6[k] > 0) 3.dp else 0.dp)).clip(RoundedCornerShape(4.dp)).background(Palette.Blue))
                            } }
                        }
                        Row(Modifier.fillMaxWidth().padding(top = 6.dp), horizontalArrangement = Arrangement.SpaceEvenly) { months.forEach { m -> Text(m.month.getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.FRENCH).replace(".", ""), fontSize = 12.sp, color = Palette.Muted) } }
                        Text("Clair : facturé · Foncé : encaissé", fontSize = 12.sp, color = Palette.Muted, modifier = Modifier.padding(top = 6.dp))
                    } }
                }
            }
        }
    }
    FormHost(vm, snap, form) { form = null }
}


/** Filtre en liste déroulante : le choix courant et son nombre sont affichés, les autres options s'ouvrent dans un menu. */
@Composable
fun FilterDropdown(label: String, options: List<Pair<String, String>>, current: String, counts: Map<String, Int> = emptyMap(), onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    val cur = options.firstOrNull { it.first == current } ?: options.first()
    Box {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Card).clickable { open = true }.padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(label, fontSize = 11.sp, color = Palette.Muted)
                Text(cur.second + (counts[cur.first]?.let { "  ·  $it" } ?: ""), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, maxLines = 1)
            }
            Icon(Icons.Rounded.KeyboardArrowDown, null, tint = Palette.Muted, modifier = Modifier.size(24.dp))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }, containerColor = Palette.Card) {
            options.forEach { (k, l) ->
                DropdownMenuItem(
                    text = { Text(l, color = Palette.Ink, fontWeight = if (k == current) FontWeight.Bold else FontWeight.Normal) },
                    trailingIcon = { counts[k]?.let { Text("$it", color = Palette.Muted, fontSize = 13.sp) } },
                    onClick = { onPick(k); open = false },
                )
            }
        }
    }
}
