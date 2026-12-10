package mg.velora.orbit.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import mg.velora.orbit.BuildConfig

/** Navigation interne : les routes sont des chaînes (« client:ID », « billing:invoices »…). */
class Nav(val go: (String) -> Unit, val back: () -> Unit, val web: (String) -> Unit) {
    /** Ouvre un lien du site (ex. /projects/ID) dans l'application, ou dans le navigateur s'il n'a pas d'équivalent. */
    fun open(path: String) {
        val r = routeFor(path)
        if (r != null) go(r) else web(path)
    }
}

fun routeFor(path: String): String? {
    val clean = path.trim()
    val p = clean.substringBefore("?").trimEnd('/')
    val q = clean.substringAfter("?", "")
    fun param(k: String) = q.split("&").firstOrNull { it.startsWith("$k=") }?.substringAfter("=")
    return when {
        p == "" || p == "/" -> "home"
        p == "/projects" -> "projects"
        p.startsWith("/projects/") -> "project:" + p.removePrefix("/projects/")
        p == "/clients" -> "clients"
        p.startsWith("/clients/") -> "client:" + p.removePrefix("/clients/")
        p == "/documents" -> "documents:" + (param("tab") ?: "contracts")
        p == "/billing" -> "billing:" + (param("tab") ?: "overview")
        p == "/finances" -> "finances:" + (param("tab")?.takeIf { it == "expenses" || it == "recurring" } ?: "invoices")
        p == "/savings" -> "savings"
        p == "/assistant" -> "chat"
        p == "/search" -> "search"
        p == "/settings" -> "settings"
        p == "/account" -> "account"
        else -> null
    }
}

fun openWeb(ctx: Context, path: String) {
    val url = if (path.startsWith("http")) path else BuildConfig.WEB_URL + path
    runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
}

fun dial(ctx: Context, phone: String) { runCatching { ctx.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }
fun mailTo(ctx: Context, email: String, subject: String = "", body: String = "") {
    val u = Uri.parse("mailto:$email?subject=${Uri.encode(subject)}&body=${Uri.encode(body)}")
    runCatching { ctx.startActivity(Intent(Intent.ACTION_SENDTO, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
}
fun whatsapp(ctx: Context, number: String, text: String) {
    runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$number?text=${Uri.encode(text)}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
}
/** Numéro au format international pour wa.me (Madagascar par défaut : 0xx → 261xx). */
fun waNumber(phone: String?): String {
    val d = (phone ?: "").replace(Regex("[^\\d+]"), "")
    return when {
        d.isEmpty() -> ""
        d.startsWith("+") -> d.drop(1)
        d.startsWith("00") -> d.drop(2)
        d.startsWith("0") -> "261" + d.drop(1)
        else -> d
    }
}

/** Page secondaire : barre de titre avec retour, puis contenu défilant. */
@Composable
fun SubPage(title: String, nav: Nav, actions: @Composable () -> Unit = {}, listState: androidx.compose.foundation.lazy.LazyListState = androidx.compose.foundation.lazy.rememberLazyListState(), content: LazyListScope.() -> Unit) {
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            CircleButton(Icons.AutoMirrored.Rounded.ArrowBack, "Retour", nav.back)
            Text(title, fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, maxLines = 2, textAlign = androidx.compose.ui.text.style.TextAlign.Center, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis, modifier = Modifier.weight(1f).padding(horizontal = 12.dp))
            actions()
        }
        LazyColumn(Modifier.fillMaxSize(), state = listState, contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 130.dp), verticalArrangement = Arrangement.spacedBy(12.dp), content = content)
    }
}
