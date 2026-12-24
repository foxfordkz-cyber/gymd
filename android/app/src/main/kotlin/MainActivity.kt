package io.github.foxfordkz_cyber.gymd

import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import java.text.NumberFormat
import java.util.Locale
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

/** The usual goal of Gymd, `stepGoal` in src/Steps.jsx. The app cannot read the goal of the person. */
private const val FLAG = 8000

class MainActivity : ComponentActivity() {
    private val memory by lazy { Parts.memory(this) }
    private val health by lazy { Parts.health(this) }

    /** The link was just opened: the question of Health Connect follows without another tap. */
    private var askNow = false

    /** Android stops showing the question after two refusals. From then on the button opens the settings. */
    private var saidNo = false
    private var running: Job? = null

    // onResume follows and looks again.
    private val question =
        registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
            saidNo = it.isEmpty()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.main)
        // The layout file can say this only from Android 12 on.
        (findViewById<View>(R.id.road).parent as View).clipToOutline = true
        findViewById<TextView>(R.id.flag).text = getString(R.string.flag, number(FLAG))
        findViewById<TextView>(R.id.leaves).text = getString(R.string.leaves, BuildConfig.HOST)
        findViewById<Button>(R.id.background_press).setOnClickListener { ask(IN_BACKGROUND) }
        show(Face(R.string.look_title), null)
        // The list of recent apps starts the app with its old link, whose key may be long replaced.
        val old = intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        if (savedInstanceState == null && !old) take(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        take(intent)
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    /** Any app and any page can open this screen with a key, so a second diary needs a yes. */
    private fun take(intent: Intent) {
        val fragment = intent.data?.fragment
        intent.data = null
        setIntent(intent)
        if (fragment == null) return
        val key = keyIn(fragment)
        val known = memory.key
        when {
            key == null -> Toast.makeText(this, R.string.broken_link, Toast.LENGTH_LONG).show()
            known == null || known == key -> connect(key)
            else -> AlertDialog.Builder(this)
                .setTitle(R.string.other_title)
                .setMessage(R.string.other_text)
                .setPositiveButton(R.string.other_yes) { _, _ ->
                    connect(key)
                    refresh()
                }
                .setNegativeButton(R.string.other_no, null)
                .show()
        }
    }

    private fun connect(key: String) {
        memory.connect(key)
        askNow = true
    }

    private fun refresh() {
        running?.cancel()
        running = lifecycleScope.launch {
            val round = Sync(memory, health, Gymd(Parts.site)).round()
            show(faceOf(round, health.countsItself, Build.MANUFACTURER), round.today)
            background(round.outcome)
            if (round.outcome == Outcome.NotAllowed && askNow) ask(READ_STEPS)
            if (round.outcome != Outcome.NoHealth) askNow = false
        }
    }

    private fun show(face: Face, today: Long?) {
        findViewById<TextView>(R.id.count).text = today?.let(::number) ?: getString(R.string.none)
        findViewById<RoadView>(R.id.road).part = (today ?: 0) / FLAG.toFloat()
        findViewById<TextView>(R.id.title).setText(face.title)
        findViewById<TextView>(R.id.text).fill(face.text, face.word)
        val button = findViewById<Button>(R.id.press)
        button.fill(face.label, face.word)
        button.setOnClickListener { face.press?.let(::press) }
    }

    /** Reading in the background is offered as soon as the steps may be read, and never before. */
    private suspend fun background(outcome: Outcome) {
        val card = findViewById<View>(R.id.background)
        val working = outcome !in setOf(
            Outcome.NoHealth, Outcome.Impossible, Outcome.NoKey, Outcome.Refused, Outcome.NotAllowed,
        )
        val possible = working && health.background
        val allowed = possible && try {
            IN_BACKGROUND in health.granted()
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            return
        }
        if (allowed) SendWorker.start(this) else SendWorker.stop(this)
        card.visibility = if (possible && !allowed) View.VISIBLE else View.GONE
        if (outcome != Outcome.Sent || possible && !allowed) return
        findViewById<TextView>(R.id.text)
            .fill(if (allowed) R.string.background_on else R.string.background_none, null)
    }

    private fun press(press: Press) {
        when (press) {
            Press.OpenGymd -> open("https://${BuildConfig.HOST}/")
            Press.InstallHealth -> install("com.google.android.apps.healthdata")
            Press.InstallSource -> install(sourceFor(Build.MANUFACTURER).id)
            Press.Allow -> ask(READ_STEPS)
            Press.Again -> refresh()
        }
    }

    private fun ask(permission: String) {
        if (!saidNo) return question.launch(setOf(permission))
        val settings =
            if (Build.VERSION.SDK_INT >= 34)
                Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS")
                    .putExtra(Intent.EXTRA_PACKAGE_NAME, packageName)
            else Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
        // The next press asks again, in case the settings have changed something.
        saidNo = false
        start(settings)
    }

    private fun install(id: String) {
        if (!open("market://details?id=$id")) open("https://play.google.com/store/apps/details?id=$id")
    }

    private fun open(address: String) = start(Intent(Intent.ACTION_VIEW, Uri.parse(address)))

    private fun start(intent: Intent): Boolean = try {
        startActivity(intent)
        true
    } catch (_: ActivityNotFoundException) {
        false
    }

    private fun TextView.fill(text: Int?, word: Any?) {
        visibility = if (text == null) View.GONE else View.VISIBLE
        if (text != null) this.text = if (word == null) getString(text) else getString(text, word)
    }

    /** In the language of the texts, not of the phone: an English phone reads this app in Russian. */
    private fun number(n: Number): String {
        val kazakh = resources.configuration.locales[0].language == "kk"
        return NumberFormat.getIntegerInstance(Locale.forLanguageTag(if (kazakh) "kk" else "ru")).format(n)
    }
}
