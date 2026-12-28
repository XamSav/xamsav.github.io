package es.xamsav.itchuploader

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import org.json.JSONObject
import kotlin.concurrent.thread

sealed interface UploadState {
    data object Idle : UploadState
    /** [progress] entre 0 y 1, o null si no se puede medir. */
    data class Running(val text: String, val progress: Double?) : UploadState
    data class Finished(val success: Boolean, val text: String, val channel: String) : UploadState
}

/** Sube en primer plano, para que Android no corte la subida al salir de la app. */
class UploadService : Service() {

    @Volatile private var cancelled = false
    @Volatile private var process: Process? = null
    private var worker: Thread? = null
    private val main = Handler(Looper.getMainLooper())
    private lateinit var notifications: NotificationManager

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        notifications = getSystemService(NotificationManager::class.java)
        notifications.createNotificationChannel(
            NotificationChannel(CHANNEL, getString(R.string.notification_channel), NotificationManager.IMPORTANCE_LOW)
        )
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_CANCEL) {
            cancel()
            if (worker == null) stopSelf()
            return START_NOT_STICKY
        }
        val starting = UploadState.Running(getString(R.string.stage_copy), null)
        val notification = progressNotification(starting)
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(ID_PROGRESS, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        } else {
            startForeground(ID_PROGRESS, notification)
        }
        if (worker != null) return START_NOT_STICKY
        if (intent == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        state = starting
        notifications.cancel(ID_DONE)
        worker = thread(name = "subida") { upload(intent) }
        return START_NOT_STICKY
    }

    /** Android 15 limita a unas horas al día este tipo de servicio. */
    override fun onTimeout(startId: Int, fgsType: Int) {
        cancel()
        stopForeground(STOP_FOREGROUND_REMOVE)
    }

    private fun cancel() {
        cancelled = true
        process?.destroy() // SIGTERM: el motor avisa a itch.io y termina
    }

    private fun upload(intent: Intent) {
        val channel = intent.getStringExtra(EXTRA_CHANNEL).orEmpty()
        val wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "itch-uploader:subida")
        val result = try {
            wakeLock.acquire(6 * 60 * 60 * 1000L)
            val clip = intent.clipData ?: throw IllegalStateException("sin archivos")
            val uris = (0 until clip.itemCount).map { clip.getItemAt(it).uri }
            val source = stage(uris, { cancelled }) { show(getString(R.string.stage_copy), it) }
            val key = KeyStorage(this).load() ?: throw EngineException("auth", "sin clave")

            val request = JSONObject()
                .put("cmd", "push")
                .put("key", key)
                .put("src", source.path)
                .put("target", intent.getStringExtra(EXTRA_TARGET))
                .put("channel", channel)
                .put("version", intent.getStringExtra(EXTRA_VERSION))
                .put("hidden", intent.getBooleanExtra(EXTRA_HIDDEN, false))
            Engine.run(this, request, onStart = {
                process = it
                if (cancelled) it.destroy()
            }, onEvent = ::onEvent)
            UploadState.Finished(true, getString(R.string.upload_done), channel)
        } catch (e: Exception) {
            val text = if (cancelled) getString(R.string.upload_cancelled) else describe(e)
            UploadState.Finished(false, text, channel)
        } finally {
            stagingDir().deleteRecursively()
            if (wakeLock.isHeld) wakeLock.release()
        }
        main.post { finish(result) }
    }

    private fun onEvent(event: JSONObject) {
        when (event.optString("type")) {
            "stage" -> show(
                getString(
                    when (event.optString("stage")) {
                        "scan" -> R.string.stage_scan
                        "create" -> R.string.stage_create
                        "previous" -> R.string.stage_previous
                        "finalize" -> R.string.stage_finalize
                        else -> R.string.stage_upload
                    }
                ), null
            )
            "progress" -> show(getString(R.string.stage_upload), event.optDouble("progress", 0.0))
        }
    }

    private var lastPercent = -1
    private var lastText = ""

    private fun show(text: String, progress: Double?) {
        val percent = progress?.let { (it * 100).toInt() } ?: -1
        if (percent == lastPercent && text == lastText) return
        lastPercent = percent
        lastText = text
        val running = UploadState.Running(text, progress)
        main.post {
            if (state is UploadState.Running) {
                state = running
                notifications.notify(ID_PROGRESS, progressNotification(running))
            }
        }
    }

    private fun finish(result: UploadState.Finished) {
        state = result
        stopForeground(STOP_FOREGROUND_REMOVE)
        if (!cancelled) {
            val title = if (result.success) R.string.notification_done else R.string.notification_failed
            notifications.notify(
                ID_DONE,
                Notification.Builder(this, CHANNEL)
                    .setSmallIcon(R.drawable.ic_upload)
                    .setContentTitle(getString(title))
                    .setContentText(result.text)
                    .setStyle(Notification.BigTextStyle().bigText(result.text))
                    .setContentIntent(openApp())
                    .setAutoCancel(true)
                    .build()
            )
        }
        stopSelf()
    }

    private fun progressNotification(running: UploadState.Running): Notification {
        val cancel = PendingIntent.getService(
            this, 1, cancelIntent(this), PendingIntent.FLAG_IMMUTABLE
        )
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_upload)
            .setContentTitle(getString(R.string.notification_uploading))
            .setContentText(running.text)
            .setProgress(100, ((running.progress ?: 0.0) * 100).toInt(), running.progress == null)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openApp())
            .addAction(Notification.Action.Builder(null, getString(R.string.cancel), cancel).build())
            .build()
    }

    private fun openApp() = PendingIntent.getActivity(
        this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE
    )

    companion object {
        private const val CHANNEL = "subidas"
        private const val ID_PROGRESS = 1
        private const val ID_DONE = 2
        private const val ACTION_CANCEL = "cancelar"
        private const val EXTRA_TARGET = "target"
        private const val EXTRA_CHANNEL = "channel"
        private const val EXTRA_VERSION = "version"
        private const val EXTRA_HIDDEN = "hidden"

        /** Solo se toca desde el hilo principal. */
        var state: UploadState = UploadState.Idle
            set(value) {
                field = value
                listener?.invoke(value)
            }
        var listener: ((UploadState) -> Unit)? = null

        fun start(
            context: Context, uris: List<Uri>,
            target: String, channel: String, version: String, hidden: Boolean,
        ) {
            val clip = ClipData.newRawUri(null, uris.first())
            uris.drop(1).forEach { clip.addItem(ClipData.Item(it)) }
            val intent = Intent(context, UploadService::class.java)
                .putExtra(EXTRA_TARGET, target)
                .putExtra(EXTRA_CHANNEL, channel)
                .putExtra(EXTRA_VERSION, version)
                .putExtra(EXTRA_HIDDEN, hidden)
                // el permiso de lectura pasa al servicio y dura lo que dure él
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            intent.clipData = clip
            context.startForegroundService(intent)
        }

        fun cancelIntent(context: Context): Intent =
            Intent(context, UploadService::class.java).setAction(ACTION_CANCEL)
    }
}
