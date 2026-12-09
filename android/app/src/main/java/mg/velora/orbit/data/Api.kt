package mg.velora.orbit.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import mg.velora.orbit.BuildConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** Erreur lisible par l'utilisateur (déjà en français). */
class AppException(message: String, val unauthorized: Boolean = false) : Exception(message)

data class Session(
    val access: String,
    val refresh: String,
    val expiresAt: Long,
    val userId: String,
    val email: String,
    val name: String,
    val avatarUrl: String,
    val currency: String,
)

/** Mémorise la session sur l'appareil (stockage privé de l'application). */
class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("orbit_session", Context.MODE_PRIVATE)

    fun load(): Session? {
        val access = prefs.getString("access", null) ?: return null
        return Session(
            access = access,
            refresh = prefs.getString("refresh", "") ?: "",
            expiresAt = prefs.getLong("expiresAt", 0),
            userId = prefs.getString("userId", "") ?: "",
            email = prefs.getString("email", "") ?: "",
            name = prefs.getString("name", "") ?: "",
            avatarUrl = prefs.getString("avatarUrl", "") ?: "",
            currency = prefs.getString("currency", "MGA") ?: "MGA",
        )
    }

    fun save(s: Session) {
        prefs.edit()
            .putString("access", s.access).putString("refresh", s.refresh).putLong("expiresAt", s.expiresAt)
            .putString("userId", s.userId).putString("email", s.email).putString("name", s.name)
            .putString("avatarUrl", s.avatarUrl).putString("currency", s.currency)
            .apply()
    }

    fun clear() = prefs.edit().clear().apply()
}

object Api {
    private const val TIMEOUT = 20_000

    private data class Reply(val code: Int, val body: String)

    private fun call(method: String, url: String, headers: Map<String, String>, body: String? = null): Reply {
        val conn = URL(url).openConnection() as HttpURLConnection
        try {
            conn.requestMethod = method
            conn.connectTimeout = TIMEOUT
            conn.readTimeout = 60_000
            conn.setRequestProperty("Accept", "application/json")
            headers.forEach { (k, v) -> conn.setRequestProperty(k, v) }
            if (body != null) {
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json")
                conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            return Reply(code, text)
        } catch (e: IOException) {
            throw AppException("Pas de connexion à internet. Vérifiez votre réseau puis réessayez.")
        } finally {
            conn.disconnect()
        }
    }

    private fun apiKeyHeaders(token: String? = null) = buildMap {
        put("apikey", BuildConfig.SUPABASE_KEY)
        if (token != null) put("Authorization", "Bearer $token")
    }

    private fun parseSession(json: JSONObject, fallback: Session? = null): Session {
        val user = json.optJSONObject("user")
        val meta = user?.optJSONObject("user_metadata")
        val email = user?.str("email") ?: fallback?.email ?: ""
        val name = meta?.str("full_name").orEmpty().ifBlank { fallback?.name.orEmpty() }.ifBlank { email.substringBefore("@") }
        return Session(
            access = json.getString("access_token"),
            refresh = json.optString("refresh_token", fallback?.refresh ?: ""),
            expiresAt = System.currentTimeMillis() / 1000 + json.optLong("expires_in", 3600),
            userId = user?.str("id") ?: fallback?.userId ?: "",
            email = email,
            name = name,
            avatarUrl = meta?.str("avatar_url") ?: fallback?.avatarUrl ?: "",
            currency = meta?.str("currency").orEmpty().ifBlank { fallback?.currency ?: "MGA" },
        )
    }

    private fun frenchAuthError(body: String): String {
        val j = runCatching { JSONObject(body) }.getOrNull()
        val code = j?.optString("error_code").orEmpty()
        val msg = (j?.optString("msg").orEmpty() + " " + j?.optString("error_description").orEmpty()).lowercase()
        return when {
            code == "invalid_credentials" || "invalid login" in msg -> "E-mail ou mot de passe incorrect."
            code == "email_not_confirmed" || "not confirmed" in msg -> "Adresse e-mail non confirmée. Ouvrez le lien reçu par e-mail."
            code == "over_request_rate_limit" || "rate limit" in msg -> "Trop de tentatives. Patientez quelques minutes."
            else -> "Connexion impossible. Réessayez dans un instant."
        }
    }

    suspend fun signIn(email: String, password: String): Session = withContext(Dispatchers.IO) {
        val body = JSONObject().put("email", email.trim()).put("password", password).toString()
        val r = call("POST", "${BuildConfig.SUPABASE_URL}/auth/v1/token?grant_type=password", apiKeyHeaders(), body)
        if (r.code !in 200..299) throw AppException(frenchAuthError(r.body))
        parseSession(JSONObject(r.body))
    }

    suspend fun refresh(s: Session): Session = withContext(Dispatchers.IO) {
        val body = JSONObject().put("refresh_token", s.refresh).toString()
        val r = call("POST", "${BuildConfig.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token", apiKeyHeaders(), body)
        if (r.code !in 200..299) throw AppException("Votre session a expiré. Reconnectez-vous.", unauthorized = true)
        parseSession(JSONObject(r.body), s)
    }

    /** Lecture d'une table via l'API REST ; la sécurité par ligne (RLS) limite les données au compte connecté. */
    suspend fun table(name: String, select: String, s: Session, extra: String = ""): JSONArray = withContext(Dispatchers.IO) {
        val url = "${BuildConfig.SUPABASE_URL}/rest/v1/$name?select=${URLEncoder.encode(select, "UTF-8")}$extra"
        val r = call("GET", url, apiKeyHeaders(s.access) + ("Range" to "0-4999"))
        if (r.code == 401) throw AppException("Votre session a expiré. Reconnectez-vous.", unauthorized = true)
        if (r.code !in 200..299) throw AppException("Impossible de charger « $name » (code ${r.code}).")
        JSONArray(r.body)
    }

    /** Assistant intégré d'Orbit (même moteur que sur le site, sans service externe). */
    suspend fun assistant(s: Session, message: String, pending: JSONObject?, context: JSONObject?): JSONObject = withContext(Dispatchers.IO) {
        val body = JSONObject().put("message", message)
        if (pending != null) body.put("pending", pending)
        if (context != null) body.put("context", context)
        val r = call("POST", "${BuildConfig.WEB_URL}/api/assistant", apiKeyHeaders(s.access), body.toString())
        if (r.code == 401) throw AppException("Votre session a expiré. Reconnectez-vous.", unauthorized = true)
        val json = runCatching { JSONObject(r.body) }.getOrNull()
        if (r.code !in 200..299 || json == null) throw AppException(json?.optString("error").orEmpty().ifBlank { "L'assistant est indisponible pour le moment." })
        json
    }

    /** Opérations d'écriture : même logique métier que le site (numérotation, statut des factures, échéancier…). */
    suspend fun mobile(s: Session, body: JSONObject): JSONObject = withContext(Dispatchers.IO) {
        val r = call("POST", "${BuildConfig.WEB_URL}/api/mobile", apiKeyHeaders(s.access), body.toString())
        if (r.code == 401) throw AppException("Votre session a expiré. Reconnectez-vous.", unauthorized = true)
        val json = runCatching { JSONObject(r.body) }.getOrNull()
        if (r.code !in 200..299) throw AppException(json?.optString("error").orEmpty().ifBlank { "L'opération a échoué (code ${r.code})." })
        json ?: JSONObject()
    }

    /** Profil, paramètres de l'entreprise, mot de passe : API d'authentification de Supabase. */
    suspend fun updateUser(s: Session, data: JSONObject? = null, password: String? = null): JSONObject = withContext(Dispatchers.IO) {
        val body = JSONObject()
        if (data != null) body.put("data", data)
        if (password != null) body.put("password", password)
        val r = call("PUT", "${BuildConfig.SUPABASE_URL}/auth/v1/user", apiKeyHeaders(s.access), body.toString())
        if (r.code == 401) throw AppException("Votre session a expiré. Reconnectez-vous.", unauthorized = true)
        val json = runCatching { JSONObject(r.body) }.getOrNull() ?: JSONObject()
        if (r.code !in 200..299) {
            val msg = (json.optString("msg") + json.optString("message")).lowercase()
            throw AppException(if ("same" in msg || "different" in msg) "Choisissez un mot de passe différent de l'ancien." else "Enregistrement impossible. Réessayez.")
        }
        json
    }

    suspend fun userMeta(s: Session): JSONObject = withContext(Dispatchers.IO) {
        val r = call("GET", "${BuildConfig.SUPABASE_URL}/auth/v1/user", apiKeyHeaders(s.access))
        if (r.code == 401) throw AppException("Votre session a expiré. Reconnectez-vous.", unauthorized = true)
        JSONObject(r.body).optJSONObject("user_metadata") ?: JSONObject()
    }

    /** Envoie une image dans le stockage « branding » (même dossier que sur le site) et renvoie son URL publique. */
    suspend fun uploadImage(s: Session, bytes: ByteArray, name: String, contentType: String): String = withContext(Dispatchers.IO) {
        val path = "${s.userId}/$name"
        val conn = URL("${BuildConfig.SUPABASE_URL}/storage/v1/object/branding/$path").openConnection() as HttpURLConnection
        try {
            conn.requestMethod = "POST"; conn.connectTimeout = TIMEOUT; conn.readTimeout = 60_000; conn.doOutput = true
            conn.setRequestProperty("apikey", BuildConfig.SUPABASE_KEY); conn.setRequestProperty("Authorization", "Bearer ${s.access}")
            conn.setRequestProperty("Content-Type", contentType); conn.setRequestProperty("x-upsert", "false")
            conn.outputStream.use { it.write(bytes) }
            if (conn.responseCode !in 200..299) throw AppException("Envoi de l'image impossible (code ${conn.responseCode}).")
        } catch (e: IOException) { throw AppException("Pas de connexion à internet. Vérifiez votre réseau puis réessayez.") } finally { conn.disconnect() }
        "${BuildConfig.SUPABASE_URL}/storage/v1/object/public/branding/$path"
    }
}
