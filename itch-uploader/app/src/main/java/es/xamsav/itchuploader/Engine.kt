package es.xamsav.itchuploader

import android.content.Context
import android.net.ConnectivityManager
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException

class EngineException(val code: String, message: String) : Exception(message)

/** Ejecuta el motor de subida (engine/, en Go), empaquetado como libengine.so. */
object Engine {

    /**
     * Bloquea hasta que termina. [onEvent] recibe las líneas intermedias (etapas y progreso) y
     * [onStart] el proceso, para poder cancelarlo con destroy().
     */
    fun run(
        context: Context,
        request: JSONObject,
        onStart: (Process) -> Unit = {},
        onEvent: (JSONObject) -> Unit = {},
    ): JSONObject {
        request.put("server", BuildConfig.ITCH_SERVER)
        request.put("dns", JSONArray(dnsServers(context)))

        val binary = File(context.applicationInfo.nativeLibraryDir, "libengine.so")
        val process = ProcessBuilder(binary.path)
            .directory(context.cacheDir)
            .redirectErrorStream(true)
            .apply { environment()["TMPDIR"] = context.cacheDir.path }
            .start()
        onStart(process)

        var last: JSONObject? = null
        try {
            process.outputStream.use { it.write(request.toString().toByteArray()) }
            process.inputStream.bufferedReader().forEachLine { line ->
                val event = try {
                    JSONObject(line)
                } catch (_: JSONException) {
                    return@forEachLine // salida de diagnóstico
                }
                last = event
                onEvent(event)
            }
        } catch (_: IOException) {
            // el proceso se ha cerrado (cancelación): lo resuelve el código de abajo
        } finally {
            process.destroy()
        }

        val end = last
        return when (end?.optString("type")) {
            "result" -> end
            "error" -> throw EngineException(end.optString("code"), end.optString("message"))
            else -> throw EngineException("internal", "el motor de subida se ha cerrado (${process.waitFor()})")
        }
    }

    private fun dnsServers(context: Context): List<String> {
        val manager = context.getSystemService(ConnectivityManager::class.java)
        val servers = manager.getLinkProperties(manager.activeNetwork)
            ?.dnsServers.orEmpty().mapNotNull { it.hostAddress }
        return servers.ifEmpty { listOf("1.1.1.1", "8.8.8.8") }
    }
}

/** Texto para el usuario según el tipo de error. */
fun Context.describe(error: Throwable): String = when ((error as? EngineException)?.code) {
    "auth" -> getString(R.string.error_auth)
    "network" -> getString(R.string.error_network)
    "cancelled" -> getString(R.string.upload_cancelled)
    else -> getString(R.string.error_generic, error.message ?: error.javaClass.simpleName)
}
