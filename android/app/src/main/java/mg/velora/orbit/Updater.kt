package mg.velora.orbit

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** Mise à jour de l'application : lit `/update/version.json` sur le site, télécharge l'APK puis lance l'installation. */
object Updater {
    data class Info(val versionCode: Int, val versionName: String, val url: String, val notes: String)

    /** Dernière version publiée, ou null si rien n'est publié / pas de réseau. */
    suspend fun latest(): Info? = withContext(Dispatchers.IO) {
        runCatching {
            val c = URL(BuildConfig.WEB_URL + "/update/version.json?t=" + System.currentTimeMillis()).openConnection() as HttpURLConnection
            c.connectTimeout = 10000; c.readTimeout = 10000
            if (c.responseCode != 200) return@runCatching null
            val j = JSONObject(c.inputStream.bufferedReader().readText())
            val u = j.optString("url").ifBlank { "/update/Orbit.apk" }
            Info(j.getInt("versionCode"), j.optString("versionName"), if (u.startsWith("http")) u else BuildConfig.WEB_URL + u, j.optString("notes"))
        }.getOrNull()
    }

    data class Entry(val versionCode: Int, val versionName: String, val date: String, val notes: List<String>)

    /** Historique des versions publiées (la plus récente en premier). */
    suspend fun history(): List<Entry> = withContext(Dispatchers.IO) {
        runCatching {
            val c = URL(BuildConfig.WEB_URL + "/update/history.json?t=" + System.currentTimeMillis()).openConnection() as HttpURLConnection
            c.connectTimeout = 10000; c.readTimeout = 10000
            if (c.responseCode != 200) return@runCatching emptyList<Entry>()
            val a = org.json.JSONArray(c.inputStream.bufferedReader().readText())
            (0 until a.length()).map { k ->
                val o = a.getJSONObject(k); val n = o.optJSONArray("notes")
                Entry(o.getInt("versionCode"), o.optString("versionName"), o.optString("date"), (0 until (n?.length() ?: 0)).map { n!!.getString(it) })
            }
        }.getOrDefault(emptyList())
    }

    fun isNewer(i: Info) = i.versionCode > BuildConfig.VERSION_CODE

    /** Télécharge l'APK dans le cache ; `onProgress` reçoit un pourcentage (0–100). */
    suspend fun download(ctx: Context, i: Info, onProgress: (Int) -> Unit): File? = withContext(Dispatchers.IO) {
        runCatching {
            val dir = File(ctx.cacheDir, "update").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
            val out = File(dir, "Orbit-${i.versionName}.apk")
            val c = URL(i.url).openConnection() as HttpURLConnection
            c.connectTimeout = 15000; c.readTimeout = 30000
            if (c.responseCode != 200) return@runCatching null
            val total = c.contentLengthLong
            c.inputStream.use { ins -> out.outputStream().use { os ->
                val buf = ByteArray(64 * 1024); var done = 0L; var last = -1
                while (true) {
                    val n = ins.read(buf); if (n < 0) break
                    os.write(buf, 0, n); done += n
                    if (total > 0) { val p = (done * 100 / total).toInt(); if (p != last) { last = p; withContext(Dispatchers.Main) { onProgress(p) } } }
                }
            } }
            if (out.length() < 100_000) null else out
        }.getOrNull()
    }

    /** Autorisation « installer des applis inconnues » : sinon ouvre le réglage correspondant. */
    fun canInstall(ctx: Context) = ctx.packageManager.canRequestPackageInstalls()
    fun openInstallSettings(ctx: Context) {
        runCatching { ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    }

    fun install(ctx: Context, apk: File) {
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", apk)
        runCatching {
            ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }
}
