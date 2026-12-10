package mg.velora.orbit.ui

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Share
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.core.content.FileProvider
import mg.velora.orbit.AppViewModel
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.money
import mg.velora.orbit.data.num
import mg.velora.orbit.data.str
import org.json.JSONObject
import java.io.File

/** Message d'accompagnement du document envoyé au client. */
private fun messageFor(vm: AppViewModel, snap: Snapshot, table: String, r: JSONObject): Pair<String, String> {
    val cur = vm.session?.currency ?: "MGA"
    val client = snap.row("clients", r.str("client_id"))?.str("name")?.takeIf { it.isNotBlank() }
    val biz = vm.meta?.str("business_name")?.takeIf { it.isNotBlank() } ?: vm.session?.name.orEmpty().ifBlank { "Orbit" }
    val hello = if (client != null) "Bonjour $client," else "Bonjour,"
    return when (table) {
        "invoices" -> {
            val due = r.str("due_date")?.takeIf { it.isNotBlank() }?.let { " Échéance : ${frDate(it)}." } ?: ""
            "Facture ${r.str("number").orEmpty()} – $biz" to "$hello\n\nVeuillez trouver ci-joint la facture ${r.str("number").orEmpty()} d'un montant de ${money(r.num("amount"), cur)}.$due\n\nCordialement,\n$biz"
        }
        "quotes" -> "Devis ${r.str("number").orEmpty()} – $biz" to "$hello\n\nVeuillez trouver ci-joint notre devis ${r.str("number").orEmpty()} d'un montant de ${money(r.num("amount"), cur)}.\n\nNous restons à votre disposition.\n\nCordialement,\n$biz"
        else -> "Contrat « ${r.str("title").orEmpty()} » – $biz" to "$hello\n\nVeuillez trouver ci-joint le contrat « ${r.str("title").orEmpty()} » (${money(r.num("total_amount"), cur)}).\nMerci de nous le retourner signé.\n\nCordialement,\n$biz"
    }
}

private fun uriOf(ctx: Context, f: File) = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)

private fun sendWhatsApp(ctx: Context, file: File, phone: String, text: String) {
    val base = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uriOf(ctx, file)).putExtra(Intent.EXTRA_TEXT, text)
        .putExtra("jid", mg.velora.orbit.ui.waNumber(phone) + "@s.whatsapp.net").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    for (pkg in listOf("com.whatsapp", "com.whatsapp.w4b")) {
        try { ctx.startActivity(Intent(base).setPackage(pkg)); return } catch (_: ActivityNotFoundException) { }
    }
    // WhatsApp absent : lien wa.me avec le texte seul.
    whatsapp(ctx, waNumber(phone), text)
}

private fun sendEmail(ctx: Context, file: File, to: String, subject: String, text: String) {
    val i = Intent(Intent.ACTION_SEND).setType("message/rfc822").putExtra(Intent.EXTRA_EMAIL, arrayOf(to)).putExtra(Intent.EXTRA_SUBJECT, subject)
        .putExtra(Intent.EXTRA_TEXT, text).putExtra(Intent.EXTRA_STREAM, uriOf(ctx, file)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    ctx.startActivity(Intent.createChooser(i, "Envoyer par e-mail").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

private fun sendOther(ctx: Context, file: File, subject: String, text: String) {
    val i = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_SUBJECT, subject).putExtra(Intent.EXTRA_TEXT, text)
        .putExtra(Intent.EXTRA_STREAM, uriOf(ctx, file)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    ctx.startActivity(Intent.createChooser(i, "Envoyer").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

/** Bouton « Envoyer » : WhatsApp, e-mail ou n'importe quelle application, avec le PDF et un message prêt à l'emploi. */
@Composable
fun SendButton(vm: AppViewModel, snap: Snapshot, table: String, record: JSONObject) {
    var open by remember { mutableStateOf(false) }
    SoftButton("Envoyer") { if (vm.meta == null) vm.loadMeta(); open = true }
    if (!open) return
    val ctx = LocalContext.current
    val client = snap.row("clients", record.str("client_id"))
    val phone = client?.str("phone").orEmpty().trim()
    val email = client?.str("email").orEmpty().trim()
    fun go(action: (File, String, String) -> Unit) {
        val (subject, text) = messageFor(vm, snap, table, record)
        val f = runCatching { PdfMaker.fileFor(ctx, vm, snap, table, record) }.getOrNull()
        open = false
        if (f != null) runCatching { action(f, subject, text) }
    }
    @Composable fun option(icon: ImageVector, title: String, sub: String, enabled: Boolean, onClick: () -> Unit) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Palette.Soft).clickable(enabled = enabled, onClick = onClick).padding(12.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(if (enabled) Palette.Mint else Palette.Soft2), contentAlignment = Alignment.Center) { Icon(icon, null, tint = if (enabled) Palette.Ink else Palette.Muted, modifier = Modifier.size(22.dp)) }
            Column(Modifier.weight(1f)) {
                Text(title, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = if (enabled) Palette.Ink else Palette.Muted)
                Text(sub, fontSize = 12.sp, color = Palette.Muted, maxLines = 1)
            }
        }
    }
    Dialog(onDismissRequest = { open = false }) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(32.dp)).background(Palette.Card).padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Envoyer à " + (client?.str("name") ?: "un contact"), fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
            Text("Le PDF est joint avec un message prêt à l'emploi.", fontSize = 13.sp, color = Palette.Muted)
            option(Icons.Rounded.Chat, "WhatsApp", if (phone.isNotBlank()) phone else "Aucun numéro enregistré", phone.isNotBlank()) { go { f, _, t -> sendWhatsApp(ctx, f, phone, t) } }
            option(Icons.Rounded.Email, "E-mail", if (email.isNotBlank()) email else "Aucune adresse enregistrée", email.isNotBlank()) { go { f, s, t -> sendEmail(ctx, f, email, s, t) } }
            option(Icons.Rounded.Share, "Autre application", "SMS, Telegram, Drive…", true) { go { f, s, t -> sendOther(ctx, f, s, t) } }
            SoftButton("Annuler") { open = false }
        }
    }
}
