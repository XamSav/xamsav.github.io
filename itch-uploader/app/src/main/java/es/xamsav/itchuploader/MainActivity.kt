package es.xamsav.itchuploader

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.format.Formatter
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject
import kotlin.concurrent.thread

data class Game(val id: Long, val title: String, val url: String) {
    override fun toString() = title

    /** https://usuario.itch.io/juego -> usuario/juego. Sirve también para juegos de otros en los que colaboras. */
    val target: String
        get() {
            val uri = Uri.parse(url)
            val host = uri.host.orEmpty()
            val slug = uri.pathSegments.firstOrNull()
            return if (host.endsWith(".itch.io") && slug != null) "${host.removeSuffix(".itch.io")}/$slug"
            else id.toString()
        }
}

class MainActivity : Activity() {

    private lateinit var keys: KeyStorage
    private var files = listOf<PickedFile>()
    private var games = listOf<Game>()
    private var channelsRequest = 0

    private val scroll by lazy { findViewById<ScrollView>(R.id.scroll) }
    private val login by lazy { findViewById<View>(R.id.login) }
    private val form by lazy { findViewById<View>(R.id.form) }
    private val keyField by lazy { findViewById<EditText>(R.id.key) }
    private val connect by lazy { findViewById<Button>(R.id.connect) }
    private val account by lazy { findViewById<TextView>(R.id.account) }
    private val gameList by lazy { findViewById<Spinner>(R.id.games) }
    private val fileText by lazy { findViewById<TextView>(R.id.files) }
    private val channelField by lazy { findViewById<EditText>(R.id.channel) }
    private val presets by lazy { findViewById<LinearLayout>(R.id.presets) }
    private val existing by lazy { findViewById<TextView>(R.id.existing) }
    private val versionField by lazy { findViewById<EditText>(R.id.version) }
    private val hidden by lazy { findViewById<CheckBox>(R.id.hidden) }
    private val upload by lazy { findViewById<Button>(R.id.upload) }
    private val cancel by lazy { findViewById<Button>(R.id.cancel) }
    private val bar by lazy { findViewById<ProgressBar>(R.id.progress) }
    private val status by lazy { findViewById<TextView>(R.id.status) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.main)
        keys = KeyStorage(this)

        findViewById<View>(R.id.get_key).setOnClickListener { open("https://itch.io/user/settings/api-keys") }
        connect.setOnClickListener { connect() }
        findViewById<View>(R.id.refresh).setOnClickListener { keys.load()?.let { loadGames(it, false) } }
        findViewById<View>(R.id.logout).setOnClickListener { confirmLogout() }
        findViewById<View>(R.id.new_game).setOnClickListener { open("https://itch.io/game/new") }
        findViewById<View>(R.id.edit_game).setOnClickListener {
            selectedGame()?.let { open("https://itch.io/game/edit/${it.id}") }
        }
        findViewById<View>(R.id.pick).setOnClickListener { pick() }
        upload.setOnClickListener { upload() }
        cancel.setOnClickListener { startService(UploadService.cancelIntent(this)) }
        gameList.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) = loadChannels()
            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }
        for ((label, channel) in listOf(
            "Web" to "html5", "Android" to "android", "Windows" to "windows", "Linux" to "linux", "Mac" to "mac",
        )) {
            val chip = Button(this, null, android.R.attr.buttonStyleSmall)
            chip.text = label
            chip.setOnClickListener { channelField.setText(channel) }
            presets.addView(chip)
        }

        if (savedInstanceState != null) {
            @Suppress("DEPRECATION")
            val saved = savedInstanceState.getParcelableArrayList<Uri>(STATE_FILES).orEmpty()
            setFiles(saved)
        } else {
            receiveShared(intent)
        }

        val key = keys.load()
        showAccount(key != null)
        if (key != null) loadGames(key, false)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receiveShared(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putParcelableArrayList(STATE_FILES, ArrayList(files.map { it.uri }))
    }

    override fun onStart() {
        super.onStart()
        UploadService.listener = ::showState
        showState(UploadService.state)
    }

    override fun onStop() {
        UploadService.listener = null
        super.onStop()
    }

    // --- Cuenta y juegos

    private fun connect() {
        val key = keyField.text.toString().trim()
        if (key.isEmpty()) keyField.error = getString(R.string.key_missing) else loadGames(key, true)
    }

    private fun loadGames(key: String, save: Boolean) {
        connect.isEnabled = false
        status.text = getString(R.string.connecting)
        background({
            Engine.run(this, JSONObject().put("cmd", "games").put("key", key))
        }, { result ->
            if (save) {
                keys.save(key)
                keyField.text.clear()
                hideKeyboard()
            }
            val list = result.getJSONArray("games")
            val previous = selectedGame()?.id
            games = (0 until list.length()).map { list.getJSONObject(it) }
                .map { Game(it.getLong("id"), it.optString("title"), it.optString("url")) }
            gameList.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, games).apply {
                setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
            }
            games.indexOfFirst { it.id == previous }.takeIf { it >= 0 }?.let(gameList::setSelection)
            account.text = getString(R.string.connected_as, result.optString("username"))
            showAccount(true)
            showState(UploadService.state)
            if (games.isEmpty()) status.text = getString(R.string.no_games)
        }, { error ->
            connect.isEnabled = true
            showState(UploadService.state)
            status.text = describe(error)
        })
    }

    private fun loadChannels() {
        val game = selectedGame() ?: return
        val key = keys.load() ?: return
        val request = ++channelsRequest
        existing.visibility = View.GONE
        background({
            Engine.run(this, JSONObject().put("cmd", "channels").put("key", key).put("target", game.target))
        }, { result ->
            val list = result.getJSONArray("channels")
            if (request == channelsRequest && list.length() > 0) {
                existing.visibility = View.VISIBLE
                existing.text = getString(
                    R.string.existing_channels,
                    (0 until list.length()).map { list.getJSONObject(it) }.joinToString { c ->
                        val version = c.optString("version")
                        c.getString("name") + if (version.isEmpty()) "" else " ($version)"
                    }
                )
            }
        }, { /* solo es una ayuda: si falla, se puede subir igual */ })
    }

    private fun confirmLogout() {
        AlertDialog.Builder(this)
            .setMessage(R.string.logout_confirm)
            .setPositiveButton(R.string.logout) { _, _ ->
                keys.clear()
                games = emptyList()
                gameList.adapter = null
                showAccount(false)
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun showAccount(connected: Boolean) {
        login.visibility = if (connected) View.GONE else View.VISIBLE
        form.visibility = if (connected) View.VISIBLE else View.GONE
        connect.isEnabled = true
    }

    private fun selectedGame(): Game? = games.getOrNull(gameList.selectedItemPosition)

    // --- Archivos

    private fun pick() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        try {
            startActivityForResult(intent, REQUEST_PICK)
        } catch (_: ActivityNotFoundException) {
            toast(getString(R.string.no_picker))
        }
    }

    @Deprecated("Sin AndroidX no hay alternativa")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_PICK && resultCode == RESULT_OK && data != null) setFiles(data.uris())
    }

    private fun receiveShared(intent: Intent) {
        if (intent.action == Intent.ACTION_SEND || intent.action == Intent.ACTION_SEND_MULTIPLE) {
            setFiles(intent.uris())
        }
    }

    private fun Intent.uris(): List<Uri> {
        val clip = clipData
        val found: List<Uri> = if (clip != null && clip.itemCount > 0) {
            (0 until clip.itemCount).mapNotNull { clip.getItemAt(it).uri }
        } else {
            @Suppress("DEPRECATION")
            when (action) {
                Intent.ACTION_SEND -> listOfNotNull(getParcelableExtra<Uri>(Intent.EXTRA_STREAM))
                Intent.ACTION_SEND_MULTIPLE -> getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty()
                else -> listOfNotNull(data)
            }
        }
        // Solo content://: con file:// otra app podría hacernos subir nuestros propios datos privados.
        return found.filter { it.scheme == "content" }
    }

    private fun setFiles(uris: List<Uri>) {
        if (uris.isEmpty()) return
        background({ uris.map(::queryFile) }, { picked ->
            files = picked
            fileText.text = picked.joinToString("\n") {
                if (it.size < 0) it.name else "${it.name} (${Formatter.formatShortFileSize(this, it.size)})"
            }
            if (channelField.text.isEmpty() && picked.size == 1) {
                val name = picked[0].name.lowercase()
                if (name.endsWith(".apk") || name.endsWith(".aab")) channelField.setText("android")
                if (name.endsWith(".exe")) channelField.setText("windows")
            }
        }, { status.text = describe(it) })
    }

    // --- Subida

    private fun upload() {
        val game = selectedGame() ?: return toast(getString(R.string.game_missing))
        if (files.isEmpty()) return toast(getString(R.string.files_missing))
        val channel = channelField.text.toString().trim().lowercase()
        if (!channel.matches(Regex("[a-z0-9][a-z0-9_.-]*"))) {
            channelField.error = getString(R.string.channel_invalid)
            channelField.requestFocus()
            return
        }
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            // si se deniega, la subida funciona igual pero sin notificación
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 0)
        }
        hideKeyboard()
        UploadService.start(
            this, files.map { it.uri }, game.target, channel,
            versionField.text.toString().trim(), hidden.isChecked,
        )
    }

    private fun showState(state: UploadState) {
        val running = state as? UploadState.Running
        val changed = running == null != upload.isEnabled
        upload.isEnabled = running == null
        cancel.visibility = if (running != null) View.VISIBLE else View.GONE
        bar.visibility = cancel.visibility
        when (state) {
            UploadState.Idle -> status.text = ""
            is UploadState.Running -> {
                bar.isIndeterminate = state.progress == null
                bar.progress = ((state.progress ?: 0.0) * 100).toInt()
                status.text = if (state.progress == null) state.text else "${state.text} ${bar.progress} %"
            }
            is UploadState.Finished -> {
                val web = state.success && Regex("html|web").containsMatchIn(state.channel)
                status.text = if (web) state.text + "\n\n" + getString(R.string.web_hint) else state.text
            }
        }
        if (changed) scroll.post { scroll.fullScroll(View.FOCUS_DOWN) }
    }

    // --- Utilidades

    private fun <T> background(work: () -> T, done: (T) -> Unit, failed: (Exception) -> Unit) {
        thread {
            val result = try {
                Result.success(work())
            } catch (e: Exception) {
                Result.failure(e)
            }
            runOnUiThread {
                if (!isDestroyed) result.fold(done) { failed(it as Exception) }
            }
        }
    }

    private fun hideKeyboard() {
        currentFocus?.let {
            getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(it.windowToken, 0)
        }
    }

    private fun open(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: ActivityNotFoundException) {
            toast(url)
        }
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()

    private companion object {
        const val REQUEST_PICK = 1
        const val STATE_FILES = "archivos"
    }
}
