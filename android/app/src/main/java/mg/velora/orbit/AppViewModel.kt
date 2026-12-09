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

    fun logout() {
        store.clear()
        session = null
        snapshot = null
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
