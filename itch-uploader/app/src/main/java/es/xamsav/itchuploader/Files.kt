package es.xamsav.itchuploader

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File
import java.io.IOException

data class PickedFile(val uri: Uri, val name: String, val size: Long)

fun Context.queryFile(uri: Uri): PickedFile {
    var name: String? = null
    var size = -1L
    try {
        contentResolver.query(uri, null, null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val nameColumn = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeColumn = c.getColumnIndex(OpenableColumns.SIZE)
                if (nameColumn >= 0) name = c.getString(nameColumn)
                if (sizeColumn >= 0 && !c.isNull(sizeColumn)) size = c.getLong(sizeColumn)
            }
        }
    } catch (_: RuntimeException) {
        // algunos proveedores no admiten la consulta
    }
    return PickedFile(uri, safeName(name ?: uri.lastPathSegment), size)
}

/** El nombre lo decide otra app: nunca debe poder salirse de la carpeta de trabajo. */
fun safeName(name: String?): String {
    val base = name.orEmpty().substringAfterLast('/').substringAfterLast('\\').trim()
        .replace(Regex("[\\x00-\\x1f<>:\"|?*]"), "_")
    return if (base.isEmpty() || base == "." || base == "..") "archivo" else base
}

/**
 * Copia los archivos a la caché, porque el motor necesita rutas reales con acceso aleatorio.
 * Devuelve lo que hay que subir: el archivo si es uno solo, o la carpeta si son varios.
 */
fun Context.stage(uris: List<Uri>, isCancelled: () -> Boolean, onProgress: (Double) -> Unit): File {
    val dir = stagingDir()
    dir.deleteRecursively()
    if (!dir.mkdirs()) throw IOException("no se puede crear la carpeta temporal")

    val files = uris.map(::queryFile)
    val total = files.sumOf { maxOf(it.size, 0) }
    if (total > dir.usableSpace) throw IOException(getString(R.string.error_space))

    var copied = 0L
    val buffer = ByteArray(1 shl 20)
    val staged = files.map { file ->
        val target = uniqueFile(dir, file.name)
        val input = contentResolver.openInputStream(file.uri)
            ?: throw IOException(getString(R.string.error_open, file.name))
        input.use { source ->
            target.outputStream().use { sink ->
                while (true) {
                    if (isCancelled()) throw EngineException("cancelled", "cancelado")
                    val n = source.read(buffer)
                    if (n < 0) break
                    sink.write(buffer, 0, n)
                    copied += n
                    if (total > 0) onProgress(minOf(1.0, copied.toDouble() / total))
                }
            }
        }
        target
    }
    return staged.singleOrNull() ?: dir
}

fun Context.stagingDir() = File(cacheDir, "subida")

fun uniqueFile(dir: File, name: String): File {
    var file = File(dir, name)
    var i = 2
    while (file.exists()) {
        val dot = name.lastIndexOf('.').takeIf { it > 0 } ?: name.length
        file = File(dir, "${name.substring(0, dot)} (${i++})${name.substring(dot)}")
    }
    return file
}
