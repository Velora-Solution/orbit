package mg.velora.orbit

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.launch
import mg.velora.orbit.data.Api
import mg.velora.orbit.data.AppException
import mg.velora.orbit.data.Repository
import mg.velora.orbit.data.Session
import mg.velora.orbit.data.SessionStore
import mg.velora.orbit.data.Snapshot
import mg.velora.orbit.data.str
import org.json.JSONObject

data class ChatMessage(val fromUser: Boolean, val text: String)

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val store = SessionStore(app)

    var session by mutableStateOf(store.load())
        private set
    var snapshot by mutableStateOf<Snapshot?>(null)
        private set
    var loading by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var busy by mutableStateOf(false)
        private set

    val chat = mutableStateListOf<ChatMessage>()
    var suggestions by mutableStateOf(DEFAULT_SUGGESTIONS)
        private set
    var thinking by mutableStateOf(false)
        private set
    private var pending: JSONObject? = null
    private var context: JSONObject? = null

    init {
        if (session != null) refresh()
    }

    /** Renouvelle le jeton s'il expire dans moins d'une minute ; déconnecte si le renouvellement échoue. */
    private suspend fun fresh(): Session {
        val s = session ?: throw AppException("Non connecté", unauthorized = true)
        if (s.expiresAt - System.currentTimeMillis() / 1000 > 60) return s
        val next = Api.refresh(s)
        store.save(next)
        session = next
        return next
    }

    private fun handle(e: Throwable): String {
        if (e is AppException) {
            if (e.unauthorized) logout()
            return e.message ?: "Erreur"
        }
        return "Une erreur est survenue. Réessayez."
    }

    fun login(email: String, password: String) {
        if (busy) return
        busy = true
        error = null
        viewModelScope.launch {
            try {
                val s = Api.signIn(email, password)
                store.save(s)
                session = s
                chat.clear()
                refresh()
            } catch (e: Throwable) {
                error = handle(e)
            } finally {
                busy = false
            }
        }
    }

    fun refresh() {
        if (loading) return
        loading = true
        viewModelScope.launch {
            try {
                val s = fresh()
                snapshot = Repository.load(s)
                error = null
            } catch (e: Throwable) {
                error = handle(e)
            } finally {
                loading = false
            }
        }
    }

    fun dismissError() { error = null }

    /** Message bref affiché en bas de l'écran (succès ou erreur d'une action). */
    var toast by mutableStateOf<String?>(null)
    var acting by mutableStateOf(false)
        private set
    fun clearToast() { toast = null }

    /** Exécute une écriture côté serveur, recharge les données, puis appelle [done] ; en cas d'échec, [fail] reçoit le message. */
    fun act(body: JSONObject, success: String? = null, fail: (String) -> Unit = { toast = it }, done: (JSONObject) -> Unit = {}) {
        if (acting) return
        acting = true
        viewModelScope.launch {
            try {
                val s = fresh()
                val r = Api.mobile(s, body)
                snapshot = Repository.load(s)
                if (success != null) toast = success
                done(r)
            } catch (e: Throwable) {
                fail(handle(e))
            } finally {
                acting = false
            }
        }
    }

    /** Met à jour le profil ou les paramètres de l'entreprise (métadonnées du compte). */
    fun saveMeta(data: JSONObject, success: String, done: () -> Unit = {}) {
        if (acting) return
        acting = true
        viewModelScope.launch {
            try {
                val s = fresh()
                val u = Api.updateUser(s, data = data)
                val meta = u.optJSONObject("user_metadata") ?: JSONObject()
                this@AppViewModel.meta = meta
                val next = s.copy(
                    name = meta.str("full_name").orEmpty().ifBlank { s.email.substringBefore("@") },
                    avatarUrl = meta.str("avatar_url") ?: s.avatarUrl,
                    currency = meta.str("currency").orEmpty().ifBlank { s.currency },
                )
                store.save(next); session = next
                toast = success
                done()
            } catch (e: Throwable) { toast = handle(e) } finally { acting = false }
        }
    }

    fun changePassword(password: String, done: () -> Unit) {
        if (acting) return
        acting = true
        viewModelScope.launch {
            try { Api.updateUser(fresh(), password = password); toast = "Mot de passe modifié."; done() }
            catch (e: Throwable) { toast = handle(e) } finally { acting = false }
        }
    }

    /** Photo de profil ou logo : réduit l'image, l'envoie, puis enregistre son adresse dans le compte. */
    fun uploadImage(kind: String, uri: android.net.Uri) {
        if (acting) return
        acting = true
        viewModelScope.launch {
            try {
                val s = fresh()
                val max = if (kind == "avatar") 512 else 900
                val (bytes, ct, ext) = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                    val app = getApplication<Application>()
                    val src = app.contentResolver.openInputStream(uri)?.use { android.graphics.BitmapFactory.decodeStream(it) } ?: throw AppException("Image illisible.")
                    val k = minOf(1f, max.toFloat() / maxOf(src.width, src.height))
                    val bmp = if (k < 1f) android.graphics.Bitmap.createScaledBitmap(src, (src.width * k).toInt(), (src.height * k).toInt(), true) else src
                    val png = kind == "logo" && app.contentResolver.getType(uri) == "image/png"
                    val out = java.io.ByteArrayOutputStream()
                    bmp.compress(if (png) android.graphics.Bitmap.CompressFormat.PNG else android.graphics.Bitmap.CompressFormat.JPEG, 90, out)
                    Triple(out.toByteArray(), if (png) "image/png" else "image/jpeg", if (png) "png" else "jpg")
                }
                val url = Api.uploadImage(s, bytes, "$kind-${System.currentTimeMillis()}.$ext", ct)
                val key = if (kind == "avatar") "avatar_url" else "business_logo"
                val u = Api.updateUser(s, data = JSONObject().put(key, url))
                meta = u.optJSONObject("user_metadata")
                if (kind == "avatar") { val next = s.copy(avatarUrl = url); store.save(next); session = next }
                toast = "Image enregistrée."
            } catch (e: Throwable) { toast = handle(e) } finally { acting = false }
        }
    }

    /** Charge les métadonnées complètes du compte (paramètres de l'entreprise). */
    var meta by mutableStateOf<JSONObject?>(null)
        private set
    fun loadMeta() {
        viewModelScope.launch { try { meta = Api.userMeta(fresh()) } catch (e: Throwable) { handle(e) } }
    }

    fun logout() {
        mg.velora.orbit.ui.AppLock.clear(getApplication())
        store.clear()
        session = null
        snapshot = null
        meta = null
        chat.clear()
        pending = null
        context = null
        suggestions = DEFAULT_SUGGESTIONS
    }

    fun ask(message: String) {
        val text = message.trim()
        if (text.isEmpty() || thinking) return
        chat += ChatMessage(true, text)
        thinking = true
        viewModelScope.launch {
            try {
                val s = fresh()
                val r = Api.assistant(s, text, pending, context)
                chat += ChatMessage(false, r.optString("text", "…"))
                pending = r.optJSONObject("pending")
                context = r.optJSONObject("context")
                val sg = r.optJSONArray("suggestions")
                suggestions = if (sg == null) emptyList() else List(sg.length()) { sg.optString(it) }.filter { it.isNotBlank() }
                // Une action confirmée (création, paiement…) modifie les données : on recharge discrètement.
                if (r.has("pending") && r.isNull("pending")) refresh()
            } catch (e: Throwable) {
                chat += ChatMessage(false, handle(e))
            } finally {
                thinking = false
            }
        }
    }

    companion object {
        val DEFAULT_SUGGESTIONS = listOf(
            "Fais un résumé de ma situation",
            "Quelles factures sont impayées ?",
            "Où en sont mes projets ?",
            "Analyse mes dépenses du mois",
        )
    }
}
