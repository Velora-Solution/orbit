package mg.velora.orbit.ui

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import androidx.core.content.FileProvider
import mg.velora.orbit.AppViewModel
import mg.velora.orbit.data.PAYMENT_METHODS
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import mg.velora.orbit.data.num
import mg.velora.orbit.data.str
import mg.velora.orbit.data.tr
import org.json.JSONObject
import java.io.File

/** Génère un PDF (facture, devis ou contrat) directement sur le téléphone, puis le partage. */
object PdfMaker {
    private const val W = 595
    private const val H = 842
    private const val M = 40f

    fun share(ctx: Context, vm: AppViewModel, snap: Snapshot, table: String, r: JSONObject) {
        val meta = vm.meta
        if (meta == null) { vm.loadMeta() }
        val cur = vm.session?.currency ?: "MGA"
        val file = build(ctx, snap, table, r, meta ?: JSONObject(), cur, vm.session?.name.orEmpty())
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", file)
        val send = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        ctx.startActivity(Intent.createChooser(send, "Partager le PDF").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    private class Page(val doc: PdfDocument) {
        var n = 0
        lateinit var page: PdfDocument.Page
        var y = M
        val ink = Paint().apply { color = Color.rgb(15, 15, 18); textSize = 11f; isAntiAlias = true }
        val muted = Paint(ink).apply { color = Color.rgb(120, 120, 130); textSize = 10f }
        val bold = Paint(ink).apply { typeface = Typeface.DEFAULT_BOLD }
        val big = Paint(ink).apply { typeface = Typeface.DEFAULT_BOLD; textSize = 22f }
        val line = Paint().apply { color = Color.rgb(225, 225, 230); strokeWidth = 1f }
        init { next() }
        fun next() { if (n > 0) doc.finishPage(page); n++; page = doc.startPage(PdfDocument.PageInfo.Builder(W, H, n).create()); y = M }
        fun ensure(h: Float) { if (y + h > H - M) next() }
        fun text(s: String, x: Float, p: Paint = ink) { page.canvas.drawText(s, x, y, p) }
        fun right(s: String, xr: Float, p: Paint = ink) { page.canvas.drawText(s, xr - p.measureText(s), y, p) }
        fun wrap(s: String, x: Float, width: Float, p: Paint = ink, lh: Float = 15f) {
            for (para in s.split("\n")) {
                var cur = ""
                for (w in para.split(" ")) {
                    val t = if (cur.isEmpty()) w else "$cur $w"
                    if (p.measureText(t) > width && cur.isNotEmpty()) { ensure(lh); y += lh; text(cur, x, p); cur = w } else cur = t
                }
                ensure(lh); y += lh; text(cur, x, p)
            }
        }
        fun rule() { ensure(10f); y += 6; page.canvas.drawLine(M, y, W - M, y, line); y += 4 }
        fun finish() { doc.finishPage(page) }
    }

    private fun build(ctx: Context, snap: Snapshot, table: String, r: JSONObject, meta: JSONObject, cur: String, owner: String): File {
        val doc = PdfDocument()
        val p = Page(doc)
        val right = W - M
        val kindLabel = when (table) { "invoices" -> "FACTURE"; "quotes" -> "DEVIS PROFORMA"; else -> "CONTRAT" }
        val number = r.str("number") ?: r.str("reference") ?: r.str("title").orEmpty()
        val biz = meta.str("business_name").orEmpty().ifBlank { owner }
        // En-tête
        p.y += 14; p.text(biz, M, p.big); p.right(kindLabel, right, p.bold)
        p.y += 16; p.right(number, right, p.ink)
        listOf(meta.str("business_address"), meta.str("business_contact"), meta.str("business_email"), meta.str("business_phone"),
            listOfNotNull(meta.str("business_nif")?.takeIf { it.isNotBlank() }?.let { "NIF $it" }, meta.str("business_stat")?.takeIf { it.isNotBlank() }?.let { "STAT $it" }).joinToString("  ")).filter { !it.isNullOrBlank() }.forEach { p.y += 13; p.text(it!!, M, p.muted) }
        r.str("issue_date")?.let { p.y += 0; p.right("Émis le " + frDate(it), right, p.muted) }
        r.str("due_date")?.let { p.y += 13; p.right("Échéance " + frDate(it), right, p.muted) }
        r.str("valid_until")?.let { p.y += 13; p.right("Valable jusqu'au " + frDate(it), right, p.muted) }
        p.rule()
        // Client
        val client = snap.row("clients", r.str("client_id"))
        p.y += 16; p.text("Client", M, p.muted)
        p.y += 15; p.text(client?.str("name") ?: "—", M, p.bold)
        listOf(client?.str("company"), client?.str("address"), client?.str("email"), client?.str("phone")).filter { !it.isNullOrBlank() }.forEach { p.y += 13; p.text(it!!, M, p.muted) }
        if (table == "contracts") { p.y += 22; p.text(r.str("title").orEmpty(), M, p.bold); r.str("reference")?.takeIf { it.isNotBlank() }?.let { p.y += 13; p.text("Réf. $it", M, p.muted) } }
        r.str("description")?.takeIf { it.isNotBlank() }?.let { p.y += 8; p.wrap(it, M, W - 2 * M) }
        p.y += 14
        val rt = right
        when (table) {
            "contracts" -> {
                p.rule(); p.y += 14; p.text("Échéancier de paiement", M, p.bold)
                tranchesOf(r).forEach { t -> p.ensure(18f); p.y += 16; p.text(t.label + (t.due?.let { "  ·  " + frDate(it) } ?: ""), M); p.right(money(t.amount, cur), rt) }
                p.rule(); p.y += 16; p.text("Total", M, p.bold); p.right(money(r.num("total_amount"), cur), rt, p.bold)
                listOf("Signature" to r.str("signed_date"), "Début" to r.str("start_date"), "Livraison" to r.str("delivery_date")).forEach { (l, d) -> if (!d.isNullOrBlank()) { p.y += 14; p.text("$l : ${frDate(d)}", M, p.muted) } }
                r.str("terms")?.takeIf { it.isNotBlank() }?.let { p.y += 18; p.text("Conditions générales", M, p.bold); p.y += 2; p.wrap(it, M, W - 2 * M) }
                p.y += 40; p.ensure(60f); p.text("Le prestataire", M, p.muted); p.text("Le client", W / 2f + 40, p.muted)
            }
            else -> {
                p.y += 6; p.text("Désignation", M, p.muted); p.text("Qté", 340f, p.muted); p.text("P.U.", 400f, p.muted); p.right("Total", rt, p.muted)
                p.rule()
                var sub = 0.0
                val items = r.optJSONArray("items")
                var any = false
                if (items != null) for (i in 0 until items.length()) items.optJSONObject(i)?.let { it ->
                    any = true; val tot = it.num("qty") * it.num("price"); sub += tot
                    p.ensure(18f); p.y += 16; p.text(it.str("description").orEmpty().take(52), M); p.text(trim(it.num("qty")), 340f); p.text(money(it.num("price"), cur), 380f); p.right(money(tot, cur), rt)
                }
                val rate = r.num("tax_rate")
                if (!any) { p.y += 16; p.text(r.str("notes")?.lineSequence()?.firstOrNull() ?: "Prestation", M); sub = r.num("amount") / (1 + rate / 100) ; p.right(money(r.num("amount"), cur), rt) }
                p.rule()
                val tax = sub * rate / 100
                if (rate > 0) { p.y += 15; p.text("Sous-total", 340f, p.muted); p.right(money(sub, cur), rt); p.y += 15; p.text("TVA ${trim(rate)} %", 340f, p.muted); p.right(money(tax, cur), rt) }
                p.y += 18; p.text("Total TTC", 340f, p.bold); p.right(money(sub + tax, cur), rt, p.bold)
                if (table == "invoices") {
                    val pays = snap.rows("payments").filter { it.str("invoice_id") == r.id() }
                    pays.forEach { pm -> p.ensure(16f); p.y += 15; p.text("Reçu le ${frDate(pm.str("paid_on").orEmpty())} (${PAYMENT_METHODS.firstOrNull { it.first == pm.str("method") }?.second ?: pm.str("method")})", 340f, p.muted); p.right(money(pm.num("amount"), cur), rt, p.muted) }
                    val rest = remainingOf(snap, r)
                    p.y += 18; p.text(if (r.str("status") == "cancelled") "Facture annulée" else "Reste à payer", 340f, p.bold); p.right(money(rest, cur), rt, p.bold)
                }
                r.str("notes")?.takeIf { it.isNotBlank() && any }?.let { p.y += 22; p.text("Notes et conditions", M, p.bold); p.y += 2; p.wrap(it, M, W - 2 * M) }
            }
        }
        meta.str("business_bank")?.takeIf { it.isNotBlank() && table != "contracts" }?.let { p.y += 26; p.ensure(40f); p.text("Modalités de paiement", M, p.bold); p.y += 2; p.wrap(it, M, W - 2 * M, p.muted) }
        meta.str("business_footer")?.takeIf { it.isNotBlank() }?.let { p.y += 20; p.ensure(30f); p.wrap(it, M, W - 2 * M, p.muted) }
        p.finish()
        val dir = File(ctx.cacheDir, "pdf").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
        val out = File(dir, "${kindLabel.lowercase().replace(" ", "-")}-${number.replace(Regex("[^A-Za-z0-9._-]"), "_")}.pdf")
        out.outputStream().use { doc.writeTo(it) }
        doc.close()
        return out
    }

    private fun trim(d: Double) = if (d == Math.floor(d)) d.toLong().toString() else d.toString()
}
