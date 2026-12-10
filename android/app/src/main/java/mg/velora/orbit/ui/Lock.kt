package mg.velora.orbit.ui

import android.content.Context
import android.util.Base64
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Backspace
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay
import java.security.MessageDigest
import java.security.SecureRandom

/** Code de verrouillage à 4 chiffres : stocké uniquement sous forme d'empreinte salée, avec limitation des essais. */
object AppLock {
    private const val PREFS = "orbit_lock"
    const val MAX_TRIES = 5
    private fun p(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private fun hash(salt: String, pin: String) = MessageDigest.getInstance("SHA-256").digest((salt + ":" + pin).toByteArray()).joinToString("") { "%02x".format(it) }

    fun hasPin(ctx: Context) = p(ctx).getString("hash", null) != null

    fun setPin(ctx: Context, pin: String) {
        val salt = Base64.encodeToString(ByteArray(16).also { SecureRandom().nextBytes(it) }, Base64.NO_WRAP)
        p(ctx).edit().putString("salt", salt).putString("hash", hash(salt, pin)).putInt("fails", 0).putLong("until", 0).apply()
    }

    fun clear(ctx: Context) { p(ctx).edit().clear().apply() }

    /** Secondes d'attente restantes après trop d'essais ratés (0 si le code peut être saisi). */
    fun waitSeconds(ctx: Context): Int = ((p(ctx).getLong("until", 0) - System.currentTimeMillis()) / 1000).toInt().coerceAtLeast(0).let { if (it == 0 && p(ctx).getLong("until", 0) > System.currentTimeMillis()) 1 else it }

    fun triesLeft(ctx: Context) = (MAX_TRIES - p(ctx).getInt("fails", 0)).coerceAtLeast(0)

    /** Vérifie le code ; trop d'erreurs bloquent la saisie un moment (1 min, puis 5 min…). */
    fun check(ctx: Context, pin: String): Boolean {
        val sp = p(ctx)
        if (waitSeconds(ctx) > 0) return false
        val ok = sp.getString("hash", null) == hash(sp.getString("salt", "").orEmpty(), pin)
        if (ok) { sp.edit().putInt("fails", 0).putLong("until", 0).putInt("rounds", 0).apply(); return true }
        val fails = sp.getInt("fails", 0) + 1
        if (fails >= MAX_TRIES) {
            val rounds = sp.getInt("rounds", 0) + 1
            val wait = if (rounds <= 1) 60_000L else 300_000L
            sp.edit().putInt("fails", 0).putInt("rounds", rounds).putLong("until", System.currentTimeMillis() + wait).apply()
        } else sp.edit().putInt("fails", fails).apply()
        return false
    }
}

@Composable
private fun PinDots(filled: Int, error: Boolean) {
    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
        repeat(4) { i ->
            Box(Modifier.size(18.dp).clip(CircleShape).background(if (error) Palette.Red else if (i < filled) Palette.Ink else Palette.Muted.copy(alpha = 0.35f)))
        }
    }
}

@Composable
private fun PinPad(onDigit: (Char) -> Unit, onBack: () -> Unit, enabled: Boolean = true) {
    val rows = listOf("123", "456", "789", " 0<")
    Column(verticalArrangement = Arrangement.spacedBy(14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        rows.forEach { r ->
            Row(horizontalArrangement = Arrangement.spacedBy(22.dp)) {
                r.forEach { ch ->
                    Box(
                        Modifier.size(76.dp).clip(CircleShape).background(if (ch == ' ') androidx.compose.ui.graphics.Color.Transparent else Palette.Card)
                            .clickable(enabled = enabled && ch != ' ') { if (ch == '<') onBack() else onDigit(ch) },
                        contentAlignment = Alignment.Center,
                    ) {
                        when (ch) {
                            ' ' -> {}
                            '<' -> Icon(Icons.AutoMirrored.Rounded.Backspace, "Effacer", tint = Palette.Ink, modifier = Modifier.size(26.dp))
                            else -> Text("$ch", fontSize = 28.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
                        }
                    }
                }
            }
        }
    }
}

/** Écran de déverrouillage affiché à l'ouverture de l'application. */
@Composable
fun LockScreen(ctx: Context, onUnlock: () -> Unit, onForgot: () -> Unit) {
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var wait by remember { mutableStateOf(AppLock.waitSeconds(ctx)) }
    var forgot by remember { mutableStateOf(false) }
    LaunchedEffect(wait) { if (wait > 0) { delay(1000); wait = AppLock.waitSeconds(ctx); if (wait == 0) error = null } }
    Column(Modifier.fillMaxSize().background(Palette.Bg).systemBarsPadding().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Spacer(Modifier.height(36.dp))
        Box(Modifier.size(64.dp).clip(RoundedCornerShape(22.dp)).background(Palette.Sun), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Lock, null, tint = Palette.Ink, modifier = Modifier.size(30.dp)) }
        Spacer(Modifier.height(18.dp))
        Text("Entrez votre code", fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
        Text(if (wait > 0) "Trop d'essais. Réessayez dans $wait s." else error ?: "Code à 4 chiffres", fontSize = 14.sp, color = if (error != null || wait > 0) Palette.Red else Palette.Muted, modifier = Modifier.padding(top = 6.dp, bottom = 26.dp))
        PinDots(pin.length, error != null)
        Spacer(Modifier.weight(1f))
        PinPad(enabled = wait == 0, onBack = { pin = pin.dropLast(1); error = null }, onDigit = { d ->
            if (pin.length < 4) {
                pin += d
                if (pin.length == 4) {
                    if (AppLock.check(ctx, pin)) onUnlock() else {
                        val left = AppLock.triesLeft(ctx)
                        wait = AppLock.waitSeconds(ctx)
                        error = if (wait > 0) null else "Code incorrect · $left essai${if (left > 1) "s" else ""} restant${if (left > 1) "s" else ""}"
                        pin = ""
                    }
                }
            }
        })
        Spacer(Modifier.height(18.dp))
        Text("Code oublié ?", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, modifier = Modifier.clip(RoundedCornerShape(50)).clickable { forgot = true }.padding(horizontal = 16.dp, vertical = 10.dp))
    }
    if (forgot) ConfirmDialog(
        "Code oublié ?",
        "Vous allez être déconnecté et le code sera supprimé. Reconnectez-vous avec votre e-mail et votre mot de passe, puis définissez un nouveau code dans Mon compte. Vos données ne sont pas effacées.",
        "Se déconnecter", { forgot = false }, icon = Icons.Rounded.Lock,
    ) { forgot = false; onForgot() }
}

enum class PinMode { SET, CHANGE, REMOVE }

/** Création, modification ou suppression du code (paramètres du compte). */
@Composable
fun PinSetupDialog(ctx: Context, mode: PinMode, onDone: (String) -> Unit, onClose: () -> Unit) {
    // Étapes : 0 = code actuel, 1 = nouveau code, 2 = confirmation.
    var step by remember { mutableStateOf(if (mode == PinMode.SET) 1 else 0) }
    var pin by remember { mutableStateOf("") }
    var first by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    val title = when (step) { 0 -> "Code actuel"; 1 -> if (mode == PinMode.CHANGE) "Nouveau code" else "Choisissez un code"; else -> "Confirmez le code" }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        Column(Modifier.fillMaxSize().background(Palette.Bg).systemBarsPadding().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) { CircleButton(Icons.Rounded.Close, "Fermer", onClose) }
            Spacer(Modifier.height(8.dp))
            Text(title, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = Palette.Ink)
            Text(error ?: when (mode) { PinMode.REMOVE -> "Saisissez votre code pour le désactiver"; else -> "4 chiffres, demandés à chaque ouverture" }, fontSize = 14.sp, color = if (error != null) Palette.Red else Palette.Muted, modifier = Modifier.padding(top = 6.dp, bottom = 26.dp))
            PinDots(pin.length, error != null)
            Spacer(Modifier.weight(1f))
            PinPad(onBack = { pin = pin.dropLast(1); error = null }, onDigit = { d ->
                if (pin.length < 4) {
                    pin += d
                    if (pin.length == 4) {
                        when (step) {
                            0 -> if (AppLock.check(ctx, pin)) {
                                if (mode == PinMode.REMOVE) { AppLock.clear(ctx); onDone("Code désactivé.") } else { step = 1; pin = ""; error = null }
                            } else { error = if (AppLock.waitSeconds(ctx) > 0) "Trop d'essais. Réessayez dans ${AppLock.waitSeconds(ctx)} s." else "Code incorrect"; pin = "" }
                            1 -> { first = pin; pin = ""; step = 2; error = null }
                            else -> if (pin == first) { AppLock.setPin(ctx, pin); onDone(if (mode == PinMode.SET) "Code activé." else "Code modifié.") } else { error = "Les deux codes ne correspondent pas"; pin = ""; first = ""; step = 1 }
                        }
                    }
                }
            })
            Spacer(Modifier.height(24.dp))
        }
    }
}

/** Carte « Code de verrouillage » des paramètres du compte. */
@Composable
fun LockSettingsCard(ctx: Context, toast: (String) -> Unit) {
    var has by remember { mutableStateOf(AppLock.hasPin(ctx)) }
    var mode by remember { mutableStateOf<PinMode?>(null) }
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Code de verrouillage", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink)
        Text(if (has) "Un code à 4 chiffres est demandé à chaque ouverture de l'application." else "Protégez vos données : un code à 4 chiffres sera demandé à chaque ouverture.", fontSize = 13.sp, color = Palette.Muted)
        if (!has) PrimaryButton("Activer un code à 4 chiffres") { mode = PinMode.SET }
        else {
            PrimaryButton("Modifier le code") { mode = PinMode.CHANGE }
            SoftButton("Désactiver le code") { mode = PinMode.REMOVE }
        }
    }
    mode?.let { m -> PinSetupDialog(ctx, m, { msg -> has = AppLock.hasPin(ctx); mode = null; toast(msg) }) { mode = null } }
}
