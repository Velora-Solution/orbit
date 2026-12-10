package mg.velora.orbit.ui

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.core.content.FileProvider
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.asImageBitmap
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
import java.io.File

/** Génère un PDF (facture, devis ou contrat) directement sur le téléphone : aperçu dans l'application ou partage. */
object PdfMaker {
    private const val W = 595
    private const val H = 842
    private const val M = 40f

    fun fileFor(ctx: Context, vm: AppViewModel, snap: Snapshot, table: String, r: JSONObject): File {
        val meta = vm.meta ?: JSONObject()
        val cur = vm.session?.currency ?: "MGA"
        val owner = vm.session?.name.orEmpty()
        val pages = render(ctx, snap, table, r, meta, cur, owner, null).second
        return render(ctx, snap, table, r, meta, cur, owner, pages).first
    }

    fun share(ctx: Context, vm: AppViewModel, snap: Snapshot, table: String, r: JSONObject) {
        if (vm.meta == null) vm.loadMeta()
        share(ctx, fileFor(ctx, vm, snap, table, r))
    }

    fun share(ctx: Context, file: File) {
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", file)
        val send = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        ctx.startActivity(Intent.createChooser(send, "Partager le PDF").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    /** Rend chaque page du PDF en image (pour l'aperçu dans l'application). */
    fun pages(file: File, widthPx: Int = 1190): List<Bitmap> {
        val out = mutableListOf<Bitmap>()
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
            PdfRenderer(fd).use { pr ->
                for (i in 0 until pr.pageCount) pr.openPage(i).use { pg ->
                    val bmp = Bitmap.createBitmap(widthPx, widthPx * pg.height / pg.width, Bitmap.Config.ARGB_8888)
                    bmp.eraseColor(Color.WHITE)
                    pg.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    out += bmp
                }
            }
        }
        return out
    }

    // ───────────────────────── Mise en page ─────────────────────────

    private val INK = Color.rgb(27, 26, 22)
    private val MUTED = Color.rgb(112, 108, 98)
    private val LINE = Color.rgb(226, 222, 210)
    private val SOFT = Color.rgb(247, 245, 238)
    private val SUN = Color.rgb(250, 200, 99)
    private val GREEN = Color.rgb(46, 125, 50)
    private val RED = Color.rgb(196, 38, 44)

    private fun paint(size: Float, color: Int = INK, bold: Boolean = false) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        this.color = color; textSize = size; typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
    }

    private class Sink(val start: (Int) -> Canvas, val end: () -> Unit)

    private class Doc(val sink: Sink, val footer: String, val total: Int?) {
        var n = 0
        lateinit var c: Canvas
        var y = 0f
        val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 1f; color = LINE }
        init { next() }

        fun next() {
            if (n > 0) closePage()
            n++
            c = sink.start(n)
            fill.color = INK; c.drawRect(0f, 0f, W.toFloat(), 8f, fill)
            fill.color = SUN; c.drawRect(0f, 0f, 150f, 8f, fill)
            y = if (n == 1) 40f else 36f
        }
        private fun closePage() {
            val p = paint(8.5f, MUTED)
            c.drawLine(M, H - 38f, W - M, H - 38f, stroke)
            c.drawText(footer, M, H - 24f, p)
            val label = "Page $n" + (total?.let { " / $it" } ?: "")
            c.drawText(label, W - M - p.measureText(label), H - 24f, p)
            sink.end()
        }
        fun finish() = closePage()
        fun ensure(h: Float) { if (y + h > H - 56f) next() }

        fun rect(x: Float, yy: Float, w: Float, h: Float, color: Int, r: Float = 8f) { fill.color = color; c.drawRoundRect(RectF(x, yy, x + w, yy + h), r, r, fill) }
        fun text(s: String, x: Float, p: Paint) = c.drawText(s, x, y, p)
        fun textAt(s: String, x: Float, yy: Float, p: Paint) = c.drawText(s, x, yy, p)
        fun right(s: String, xr: Float, p: Paint, yy: Float = y) = c.drawText(s, xr - p.measureText(s), yy, p)
        fun fit(s: String, p: Paint, w: Float): String {
            if (p.measureText(s) <= w) return s
            var t = s; while (t.isNotEmpty() && p.measureText("$t…") > w) t = t.dropLast(1); return "$t…"
        }
        fun lines(s: String, p: Paint, w: Float): List<String> {
            val out = mutableListOf<String>()
            for (para in s.split("\n")) {
                var cur = ""
                for (word in para.split(" ")) {
                    val t = if (cur.isEmpty()) word else "$cur $word"
                    if (p.measureText(t) > w && cur.isNotEmpty()) { out += cur; cur = word } else cur = t
                }
                out += cur
            }
            return out
        }
        /** Paragraphe multi-lignes qui peut déborder sur la page suivante. */
        fun paragraph(s: String, x: Float, w: Float, p: Paint, lh: Float = 14f) {
            for (l in lines(s, p, w)) { ensure(lh); text(l, x, p); y += lh }
        }
    }

    /** Rendu en images (sans fichier) : sert à vérifier la mise en page. */
    internal fun previewBitmaps(snap: Snapshot, table: String, r: JSONObject, meta: JSONObject, cur: String, owner: String): List<Bitmap> {
        fun pass(total: Int?): Pair<List<Bitmap>, Int> {
            val out = mutableListOf<Bitmap>()
            render(null, snap, table, r, meta, cur, owner, total, out)
            return out to out.size
        }
        return pass(pass(null).second).first
    }

    private fun render(ctx: Context?, snap: Snapshot, table: String, r: JSONObject, meta: JSONObject, cur: String, owner: String, totalPages: Int?, bitmaps: MutableList<Bitmap>? = null): Pair<File, Int> {
        val kindLabel = when (table) { "invoices" -> "FACTURE"; "quotes" -> "DEVIS"; else -> "CONTRAT" }
        val number = r.str("number") ?: r.str("reference")?.takeIf { it.isNotBlank() } ?: r.str("title").orEmpty()
        val biz = meta.str("business_name").orEmpty().ifBlank { owner.ifBlank { "Orbit" } }
        val ids = listOfNotNull(meta.str("business_nif")?.takeIf { it.isNotBlank() }?.let { "NIF $it" }, meta.str("business_stat")?.takeIf { it.isNotBlank() }?.let { "STAT $it" })
        val footer = (listOf(biz) + ids).joinToString("  ·  ")
        val doc = PdfDocument()
        var cur0: PdfDocument.Page? = null
        val sink = if (bitmaps != null) {
            var bmp: Bitmap? = null
            Sink({ _ -> bmp = Bitmap.createBitmap(W * 2, H * 2, Bitmap.Config.ARGB_8888).also { it.eraseColor(Color.WHITE); bitmaps.add(it) }; Canvas(bmp!!).also { it.scale(2f, 2f) } }, { })
        } else Sink({ n -> cur0 = doc.startPage(PdfDocument.PageInfo.Builder(W, H, n).create()); cur0!!.canvas }, { doc.finishPage(cur0) })
        val d = Doc(sink, footer, totalPages)
        val xr = W - M
        val client = snap.row("clients", r.str("client_id"))

        // ── En-tête : émetteur à gauche, type et numéro à droite
        val nameP = paint(20f, INK, true); val small = paint(9.5f, MUTED)
        d.y += 18; d.text(d.fit(biz, nameP, 300f), M, nameP)
        val top = d.y
        var ly = top + 15
        listOf(meta.str("business_address"), meta.str("business_contact"), meta.str("business_email"), meta.str("business_phone"), ids.joinToString("   "))
            .filter { !it.isNullOrBlank() }.forEach { d.textAt(d.fit(it!!, small, 290f), M, ly, small); ly += 13 }
        val kindP = paint(26f, INK, true)
        d.right(kindLabel, xr, kindP, top - 2)
        d.right(number, xr, paint(12f, INK, true), top + 18)
        var ry = top + 36
        val datesP = paint(9.5f, MUTED)
        listOf("Émise le" to r.str("issue_date"), "Échéance" to r.str("due_date"), "Valable jusqu'au" to r.str("valid_until"), "Signé le" to r.str("signed_date"))
            .filter { !it.second.isNullOrBlank() && !(table == "contracts" && it.first == "Échéance") }.forEach { (l, v) -> d.right("$l ${frDate(v!!)}", xr, datesP, ry); ry += 13 }
        d.y = maxOf(ly, ry) + 14

        // ── Parties
        val half = (W - 2 * M - 14f) / 2
        val label = paint(8f, MUTED, true); val bold = paint(11.5f, INK, true); val body = paint(9.5f, MUTED)
        fun party(x: Float, title: String, name: String, extra: List<String?>) {
            val rows = extra.filter { !it.isNullOrBlank() }
            val h = 22f + 16f + rows.size * 13f + 10f
            d.rect(x, d.y, half, h, SOFT)
            d.textAt(title, x + 12, d.y + 17, label)
            d.textAt(d.fit(name, bold, half - 24), x + 12, d.y + 34, bold)
            rows.forEachIndexed { i, s -> d.textAt(d.fit(s!!, body, half - 24), x + 12, d.y + 48 + i * 13f, body) }
        }
        val clientRows = listOf(client?.str("company"), client?.str("address"), client?.str("email"), client?.str("phone"))
        val partyH = 22f + 16f + maxOf(clientRows.count { !it.isNullOrBlank() }, if (table == "contracts") 4 else 3) * 13f + 10f
        if (table == "contracts") {
            party(M, "LE PRESTATAIRE", biz, listOf(meta.str("business_address"), meta.str("business_email"), meta.str("business_phone"), ids.joinToString("  ")))
        } else {
            val st = r.str("status") ?: "unpaid"
            val statusLabel = when { table == "quotes" -> tr(st); else -> tr(st) }
            val rows = mutableListOf<String?>("Statut : $statusLabel")
            r.str("due_date")?.takeIf { it.isNotBlank() }?.let { rows += "Échéance : ${frDate(it)}" }
            if (table == "quotes") r.str("valid_until")?.takeIf { it.isNotBlank() }?.let { rows += "Valable jusqu'au : ${frDate(it)}" }
            snap.row("projects", r.str("project_id"))?.str("name")?.let { rows += "Projet : $it" }
            party(M, if (table == "invoices") "DÉTAILS DE LA FACTURE" else "DÉTAILS DU DEVIS", number, rows)
        }
        party(M + half + 14, if (table == "contracts") "LE CLIENT" else "FACTURÉ À".let { if (table == "quotes") "DESTINATAIRE" else it }, client?.str("name") ?: "—", clientRows)
        d.y += partyH + 22

        when (table) {
            "contracts" -> contract(d, r, cur, xr, snap)
            else -> invoiceLike(d, snap, table, r, cur, xr)
        }

        if (table != "contracts") {
            meta.str("business_bank")?.takeIf { it.isNotBlank() }?.let {
                d.ensure(70f); d.y += 10
                val lines = d.lines(it, body, W - 2 * M - 24)
                val h = 30f + lines.size * 13f
                d.ensure(h + 6)
                d.rect(M, d.y, W - 2 * M, h, SOFT)
                d.textAt("MODALITÉS DE PAIEMENT", M + 12, d.y + 17, label)
                lines.forEachIndexed { i, s -> d.textAt(s, M + 12, d.y + 32 + i * 13f, paint(9.5f, INK)) }
                d.y += h + 8
            }
        }
        meta.str("business_footer")?.takeIf { it.isNotBlank() }?.let { d.y += 12; d.paragraph(it, M, W - 2 * M, paint(9f, MUTED), 12f) }
        d.finish()

        if (ctx == null) { doc.close(); return File("") to d.n }
        val dir = File(ctx.cacheDir, "pdf").apply { mkdirs(); if (totalPages != null) listFiles()?.forEach { it.delete() } }
        val out = File(dir, "${kindLabel.lowercase()}-${number.replace(Regex("[^A-Za-z0-9._-]"), "_")}.pdf")
        out.outputStream().use { doc.writeTo(it) }
        val count = d.n
        doc.close()
        return out to count
    }

    private fun invoiceLike(d: Doc, snap: Snapshot, table: String, r: JSONObject, cur: String, xr: Float) {
        val head = paint(8.5f, Color.WHITE, true); val ink = paint(10.5f); val muted = paint(9.5f, MUTED)
        val cQty = 350f; val cPu = 420f
        // En-tête du tableau
        d.rect(M, d.y, W - 2 * M, 24f, INK, 6f)
        d.textAt("DÉSIGNATION", M + 12, d.y + 16, head); d.textAt("QTÉ", cQty, d.y + 16, head); d.textAt("P.U.", cPu, d.y + 16, head); d.right("TOTAL", xr - 12, head, d.y + 16)
        d.y += 24f
        var sub = 0.0
        val items = r.optJSONArray("items")
        var any = false
        var k = 0
        if (items != null) for (i in 0 until items.length()) items.optJSONObject(i)?.let { it ->
            any = true
            val qty = it.num("qty"); val price = it.num("price"); val tot = qty * price; sub += tot
            val desc = d.lines(it.str("description").orEmpty().ifBlank { "Prestation" }, ink, cQty - M - 24)
            val h = maxOf(26f, 12f + desc.size * 13f)
            d.ensure(h)
            if (k % 2 == 1) d.rect(M, d.y, W - 2 * M, h, SOFT, 0f)
            desc.forEachIndexed { j, s -> d.textAt(s, M + 12, d.y + 17 + j * 13f, ink) }
            d.textAt(trim(qty), cQty, d.y + 17, ink); d.textAt(money(price, cur), cPu, d.y + 17, ink); d.right(money(tot, cur), xr - 12, ink, d.y + 17)
            d.y += h; k++
        }
        val rate = r.num("tax_rate")
        if (!any) {
            val desc = d.lines(r.str("notes")?.lineSequence()?.firstOrNull { it.isNotBlank() } ?: "Prestation", ink, cQty - M - 24)
            val h = maxOf(26f, 12f + desc.size * 13f)
            d.ensure(h)
            desc.forEachIndexed { j, s -> d.textAt(s, M + 12, d.y + 17 + j * 13f, ink) }
            sub = r.num("amount") / (1 + rate / 100)
            d.right(money(r.num("amount"), cur), xr - 12, ink, d.y + 17)
            d.y += h
        }
        d.c.drawLine(M, d.y, xr, d.y, d.stroke)
        // Totaux
        val tax = sub * rate / 100
        val total = sub + tax
        val bx = 330f; val bw = xr - bx
        d.ensure(120f); d.y += 14
        fun row(l: String, v: String, p: Paint = muted, vp: Paint = ink) { d.textAt(l, bx + 12, d.y + 11, p); d.right(v, xr - 12, vp, d.y + 11); d.y += 19 }
        if (rate > 0) { row("Sous-total", money(sub, cur)); row("TVA ${trim(rate)} %", money(tax, cur)) }
        d.rect(bx, d.y, bw, 32f, SUN, 8f)
        d.textAt("TOTAL TTC", bx + 12, d.y + 21, paint(10f, INK, true)); d.right(money(total, cur), xr - 12, paint(14f, INK, true), d.y + 22)
        d.y += 32f + 10f
        if (table == "invoices") {
            val pays = snap.rows("payments").filter { it.str("invoice_id") == r.id() }
            pays.forEach { pm ->
                d.ensure(20f)
                val m = PAYMENT_METHODS.firstOrNull { it.first == pm.str("method") }?.second ?: pm.str("method").orEmpty()
                row("Reçu le ${frDate(pm.str("paid_on").orEmpty())} · $m", "– " + money(pm.num("amount"), cur), paint(9f, MUTED), paint(10f, GREEN))
            }
            val rest = remainingOf(snap, r)
            val st = r.str("status")
            d.ensure(40f)
            if (st == "cancelled") { d.textAt("FACTURE ANNULÉE", bx + 12, d.y + 14, paint(11f, RED, true)); d.y += 24 }
            else { row("Reste à payer", money(rest, cur), paint(11f, INK, true), paint(12f, if (rest > 0.005) RED else GREEN, true)); }
            // Tampon
            val stamp = when { st == "cancelled" -> "ANNULÉE" to RED; rest <= 0.005 && st == "paid" -> "PAYÉE" to GREEN; else -> null }
            stamp?.let { (txt, col) ->
                val p = paint(30f, col, true).apply { style = Paint.Style.FILL; alpha = 150 }
                d.c.save(); d.c.rotate(-14f, M + 90f, d.y - 40f)
                val w = p.measureText(txt)
                val bp = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 3f; color = col; alpha = 150 }
                d.c.drawRoundRect(RectF(M + 90f - w / 2 - 12, d.y - 40f - 30f, M + 90f + w / 2 + 12, d.y - 40f + 14f), 8f, 8f, bp)
                d.c.drawText(txt, M + 90f - w / 2, d.y - 40f, p)
                d.c.restore()
            }
        }
        r.str("notes")?.takeIf { it.isNotBlank() && any }?.let {
            d.y += 10; d.ensure(40f)
            d.text("NOTES ET CONDITIONS", M, paint(8f, MUTED, true)); d.y += 14
            d.paragraph(it, M, W - 2 * M, paint(9.5f, INK), 13f)
        }
    }

    private fun contract(d: Doc, r: JSONObject, cur: String, xr: Float, snap: Snapshot) {
        val label = paint(8f, MUTED, true)
        d.text("OBJET DU CONTRAT", M, label); d.y += 18
        d.text(d.fit(r.str("title").orEmpty(), paint(15f, INK, true), W - 2 * M), M, paint(15f, INK, true)); d.y += 16
        r.str("reference")?.takeIf { it.isNotBlank() }?.let { d.text("Réf. $it", M, paint(9.5f, MUTED)); d.y += 14 }
        r.str("description")?.takeIf { it.isNotBlank() }?.let { d.y += 4; d.paragraph(it, M, W - 2 * M, paint(10.5f, INK), 15f) }
        // Dates clés
        val dates = listOf("Signature" to r.str("signed_date"), "Début" to r.str("start_date"), "Livraison" to r.str("delivery_date")).filter { !it.second.isNullOrBlank() }
        if (dates.isNotEmpty()) {
            d.y += 10; d.ensure(54f)
            val cw = (W - 2 * M - 8f * (dates.size - 1)) / dates.size
            dates.forEachIndexed { i, (l, v) ->
                val x = M + i * (cw + 8f)
                d.rect(x, d.y, cw, 42f, SOFT)
                d.textAt(l.uppercase(), x + 12, d.y + 16, label); d.textAt(frDate(v!!), x + 12, d.y + 32, paint(11f, INK, true))
            }
            d.y += 42f + 8f
        }
        // Échéancier
        val tr = tranchesOf(r)
        d.y += 14; d.ensure(70f)
        d.text("CONDITIONS FINANCIÈRES", M, label); d.y += 10
        val head = paint(8.5f, Color.WHITE, true); val ink = paint(10.5f)
        d.rect(M, d.y, W - 2 * M, 24f, INK, 6f)
        d.textAt("N°", M + 12, d.y + 16, head); d.textAt("LIBELLÉ", M + 40, d.y + 16, head); d.textAt("ÉCHÉANCE", 380f, d.y + 16, head); d.right("MONTANT", xr - 12, head, d.y + 16)
        d.y += 24f
        tr.forEachIndexed { i, t ->
            d.ensure(26f)
            if (i % 2 == 1) d.rect(M, d.y, W - 2 * M, 26f, SOFT, 0f)
            d.textAt("${i + 1}", M + 12, d.y + 17, ink); d.textAt(d.fit(t.label, ink, 320f - M), M + 40, d.y + 17, ink)
            d.textAt(t.due?.let { frDate(it) } ?: "—", 380f, d.y + 17, ink); d.right(money(t.amount, cur), xr - 12, ink, d.y + 17)
            d.y += 26f
        }
        d.ensure(40f); d.c.drawLine(M, d.y, xr, d.y, d.stroke); d.y += 8
        d.rect(330f, d.y, xr - 330f, 32f, SUN, 8f)
        d.textAt("TOTAL", 342f, d.y + 21, paint(10f, INK, true)); d.right(money(r.num("total_amount"), cur), xr - 12, paint(14f, INK, true), d.y + 22)
        d.y += 32f + 14f
        r.str("terms")?.takeIf { it.isNotBlank() }?.let {
            d.ensure(50f); d.y += 6
            d.text("CONDITIONS GÉNÉRALES", M, label); d.y += 14
            d.paragraph(it, M, W - 2 * M, paint(9.5f, INK), 13f)
        }
        // Signatures
        d.y += 22; d.ensure(120f)
        val half = (W - 2 * M - 14f) / 2
        val sig = paint(9f, MUTED)
        listOf(M to "Le prestataire", M + half + 14 to "Le client").forEach { (x, who) ->
            d.rect(x, d.y, half, 100f, SOFT)
            d.textAt(who.uppercase(), x + 12, d.y + 17, label)
            d.textAt("Lu et approuvé, bon pour accord", x + 12, d.y + 31, sig)
            d.textAt("Date : ____ / ____ / ________", x + 12, d.y + 88, sig)
        }
        d.y += 108f
    }

    private fun trim(x: Double) = if (x == Math.floor(x)) x.toLong().toString() else x.toString()
}

// ───────────────────────── Aperçu dans l'application ─────────────────────────

/** Bouton « Aperçu » : génère le PDF puis l'affiche en plein écran, avec partage. */
@androidx.compose.runtime.Composable
fun PreviewButton(vm: AppViewModel, snap: Snapshot, table: String, record: JSONObject) {
    var open by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
    SoftButton("Aperçu") { if (vm.meta == null) vm.loadMeta(); open = true }
    if (open) PdfPreviewDialog(vm, snap, table, record) { open = false }
}

@androidx.compose.runtime.Composable
private fun PdfPreviewDialog(vm: AppViewModel, snap: Snapshot, table: String, record: JSONObject, onClose: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    var file by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf<File?>(null) }
    var pages by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf<List<Bitmap>>(emptyList()) }
    var failed by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
    // Génération hors du thread principal ; on régénère quand les infos de l'entreprise arrivent.
    androidx.compose.runtime.LaunchedEffect(vm.meta) {
        val res = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) {
            runCatching { val f = PdfMaker.fileFor(ctx, vm, snap, table, record); f to PdfMaker.pages(f) }.getOrNull()
        }
        if (res == null) failed = true else { file = res.first; pages = res.second }
    }
    androidx.compose.ui.window.Dialog(onDismissRequest = onClose, properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        androidx.compose.foundation.layout.Column(androidx.compose.ui.Modifier.fillMaxSize().background(Palette.Bg).statusBarsPadding().navigationBarsPadding()) {
            androidx.compose.foundation.layout.Row(androidx.compose.ui.Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                androidx.compose.material3.Text("Aperçu", fontSize = 18.sp, fontWeight = androidx.compose.ui.text.font.FontWeight.ExtraBold, color = Palette.Ink, modifier = androidx.compose.ui.Modifier.weight(1f))
                SoftButton("Partager") { file?.let { PdfMaker.share(ctx, it) } }
                androidx.compose.foundation.layout.Spacer(androidx.compose.ui.Modifier.width(8.dp))
                SoftButton("Fermer") { onClose() }
            }
            if (pages.isEmpty()) {
                androidx.compose.material3.Text(if (failed) "Impossible de générer l'aperçu." else "Préparation du document…", color = Palette.Muted, fontSize = 14.sp, modifier = androidx.compose.ui.Modifier.padding(24.dp))
            } else {
                androidx.compose.foundation.lazy.LazyColumn(androidx.compose.ui.Modifier.fillMaxSize(), contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp), verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(14.dp)) {
                    items(pages.size) { i ->
                        androidx.compose.foundation.Image(
                            pages[i].asImageBitmap(), "Page ${i + 1}", contentScale = androidx.compose.ui.layout.ContentScale.FillWidth,
                            modifier = androidx.compose.ui.Modifier.fillMaxWidth().shadow(4.dp, androidx.compose.foundation.shape.RoundedCornerShape(6.dp)).clip(androidx.compose.foundation.shape.RoundedCornerShape(6.dp)).background(androidx.compose.ui.graphics.Color.White),
                        )
                    }
                }
            }
        }
    }
}
