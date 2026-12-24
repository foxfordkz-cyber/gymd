package io.github.foxfordkz_cyber.gymd

import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.LocaleList
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.TextView
import androidx.test.core.app.ActivityScenario
import androidx.work.testing.WorkManagerTestInitHelper
import java.io.File
import java.time.LocalDate
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlertDialog
import org.robolectric.shadows.ShadowLooper
import org.robolectric.shadows.ShadowToast

/** The whole app without a phone: Health Connect and the lock are made up, the server is local. */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "ru-rRU-w390dp-h844dp-xhdpi")
class ScreenTest {
    private val server = MockWebServer()
    private val health = FakeHealth(steps = mapOf(LocalDate.now() to 6432))
    private var code = 200

    @Before
    fun start() {
        WorkManagerTestInitHelper.initializeTestWorkManager(app)
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest) = MockResponse().setResponseCode(code)
        }
        Parts.health = { health }
        Parts.memory = { memory() }
        Parts.site = "http://${server.hostName}:${server.port}"
    }

    @After
    fun close() = server.shutdown()

    private fun MainActivity.said(id: Int) = findViewById<TextView>(id).let {
        if (it.visibility == View.VISIBLE) it.text.toString().replace('\u00a0', ' ').replace('\u202f', ' ') else null
    }

    /** Waits until the round is over. Its network part runs on another thread. */
    private fun ActivityScenario<MainActivity>.settled(check: (MainActivity) -> Unit) {
        val end = System.nanoTime() + 10_000_000_000
        var busy = true
        while (busy && System.nanoTime() < end) {
            ShadowLooper.idleMainLooper()
            onActivity { busy = it.said(R.id.title) == it.getString(R.string.look_title) }
            Thread.sleep(20)
        }
        ShadowLooper.idleMainLooper()
        onActivity(check)
    }

    @Test
    fun `the link connects the phone, sends once and says so`() {
        // The address of the button in Gymd, read by Android itself. tests/stepsApp.mjs has the other half.
        val address = "https://${BuildConfig.HOST}/steps-app#key=$KEY"
        val intent = Intent.parseUri(
            "intent" + address.removePrefix("https") + "#Intent;scheme=https;package=${app.packageName};" +
                "S.browser_fallback_url=https%3A%2F%2F${BuildConfig.HOST}%2Fsteps-app%23key%3D$KEY;end",
            Intent.URI_INTENT_SCHEME,
        ).addCategory(Intent.CATEGORY_BROWSABLE)
        assertEquals(address, intent.dataString)
        val found = app.packageManager.queryIntentActivities(intent, 0).single()
        assertEquals(MainActivity::class.java.name, found.activityInfo.name)

        ActivityScenario.launch<MainActivity>(intent).use { scenario ->
            scenario.settled {
                assertEquals("Шаги приходят", it.said(R.id.title))
                assertEquals("6 432", it.said(R.id.count))
                assertEquals(View.VISIBLE, it.findViewById<View>(R.id.background).visibility)
                // The key does not stay in the activity.
                assertNull(it.intent.data)
            }
        }
        assertEquals(KEY, memory().key)
        assertEquals(1, server.requestCount)
        assertEquals("Bearer $KEY", server.takeRequest().getHeader("Authorization"))
    }

    @Test
    fun `only this one address of the site belongs to the app`() {
        fun handled(address: String) = app.packageManager
            .queryIntentActivities(link(null).setData(android.net.Uri.parse(address)), 0).isNotEmpty()
        val host = BuildConfig.HOST
        assertTrue(handled("https://$host/steps-app#key=$KEY"))
        for (other in listOf("https://$host/", "http://$host/steps-app", "https://$host/steps-app/x", "https://example.com/steps-app"))
            assertFalse(other, handled(other))
    }

    @Test
    fun `the first link asks Health Connect at once, and only for the steps`() {
        health.allowed = emptySet()
        ActivityScenario.launch<MainActivity>(link(KEY)).use { scenario ->
            scenario.settled { assertEquals("Разреши читать шаги", it.said(R.id.title)) }
            scenario.onActivity {
                val asked = shadowOf(it).lastRequestedPermission
                assertEquals(listOf(READ_STEPS), asked.requestedPermissions.toList())
            }
        }
        assertEquals(0, server.requestCount)
    }

    @Test
    fun `a link with another key asks first`() {
        memory().connect(KEY)
        ActivityScenario.launch<MainActivity>(link(OTHER)).use { scenario ->
            scenario.settled {}
            val question = ShadowAlertDialog.getLatestAlertDialog()
            assertTrue(question.isShowing)
            assertEquals(KEY, memory().key)
            question.getButton(android.app.AlertDialog.BUTTON_NEGATIVE).performClick()
            ShadowLooper.idleMainLooper()
            assertEquals(KEY, memory().key)
        }
        ActivityScenario.launch<MainActivity>(link(OTHER)).use { scenario ->
            scenario.settled {}
            ShadowAlertDialog.getLatestAlertDialog()
                .getButton(android.app.AlertDialog.BUTTON_POSITIVE).performClick()
            ShadowLooper.idleMainLooper()
            assertEquals(OTHER, memory().key)
        }
    }

    @Test
    fun `an old link from the list of recent apps and a broken one change nothing`() {
        memory().connect(OTHER)
        val old = link(KEY).addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)
        ActivityScenario.launch<MainActivity>(old).use { it.settled {} }
        assertEquals(OTHER, memory().key)
        ActivityScenario.launch<MainActivity>(link(KEY + "0")).use { it.settled {} }
        assertEquals(app.getString(R.string.broken_link), ShadowToast.getTextOfLatestToast())
        assertEquals(OTHER, memory().key)
    }

    @Test
    fun `a revoked key is named in plain words`() {
        memory().connect(KEY)
        code = 401
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            scenario.settled {
                assertEquals("Gymd не узнаёт этот телефон", it.said(R.id.title))
                assertEquals("Открыть Gymd", it.said(R.id.press))
                it.findViewById<Button>(R.id.press).performClick()
                assertEquals("https://${BuildConfig.HOST}/", shadowOf(it).nextStartedActivity.dataString)
            }
        }
        assertNull(memory().key)
    }

    @Test
    fun `without Health Connect or a source of steps the button leads to what is missing`() {
        memory().connect(KEY)
        health.state = HealthConnectIs.Missing
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            scenario.settled {
                assertEquals("Установить Health Connect", it.said(R.id.press))
                it.findViewById<Button>(R.id.press).performClick()
                val store = shadowOf(it).nextStartedActivity.dataString
                assertEquals("market://details?id=com.google.android.apps.healthdata", store)
            }
        }
        health.state = HealthConnectIs.Here
        health.countsItself = false
        health.steps = emptyMap()
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            scenario.settled {
                assertEquals("Шагов пока нет", it.said(R.id.title))
                assertEquals("Установить Google Health", it.said(R.id.press))
            }
        }
        assertEquals("Samsung Health", sourceFor("samsung").name)
    }

    @Test
    fun `nothing of the app goes into a backup`() {
        assertEquals(0, app.applicationInfo.flags and ApplicationInfo.FLAG_ALLOW_BACKUP)
    }

    @Test
    fun `the first language of the phone decides between Russian and Kazakh`() {
        fun title(languages: String): String {
            val phone = Configuration(app.resources.configuration)
            phone.setLocales(LocaleList.forLanguageTags(languages))
            return app.createConfigurationContext(phone).getString(R.string.sent_title)
        }
        assertEquals("Шаги приходят", title("ru-KZ,kk-KZ"))
        assertEquals("Қадам келіп жатыр", title("kk-KZ,ru-KZ"))
        assertEquals("Шаги приходят", title("en-US,kk-KZ"))
        assertEquals("Шаги приходят", title("de-DE"))
    }

    /** Pictures for the pull request, and nothing may be cut off on the narrowest phone. */
    @Test
    fun `every face in both languages at 320 and 390 dp`() {
        val folder = File("build/screens").apply { mkdirs() }
        val faces: Map<String, () -> Unit> = mapOf(
            "1-not-connected" to {},
            "2-allow" to { memory().connect(KEY); health.allowed = emptySet() },
            "3-arrived" to { memory().connect(KEY) },
            "4-by-itself" to { memory().connect(KEY); health.allowed = setOf(READ_STEPS, IN_BACKGROUND) },
            "5-refused" to { memory().connect(KEY); code = 401 },
            "6-no-health-connect" to { memory().connect(KEY); health.state = HealthConnectIs.Missing },
            "7-no-source" to { memory().connect(KEY); health.steps = emptyMap(); health.countsItself = false },
            "8-rejected" to { memory().connect(KEY); code = 413 },
        )
        for (language in listOf("ru-rRU", "kk-rKZ")) for (wide in listOf(320, 390)) for ((name, prepare) in faces) {
            RuntimeEnvironment.setQualifiers("$language-w${wide}dp-h844dp-xhdpi")
            app.getSharedPreferences("gymd", 0).edit().clear().commit()
            code = 200
            health.state = HealthConnectIs.Here
            health.countsItself = true
            health.allowed = setOf(READ_STEPS)
            health.steps = mapOf(LocalDate.now() to 6432)
            prepare()
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                scenario.settled { activity ->
                    val screen = activity.findViewById<ViewGroup>(android.R.id.content)
                    whole(screen, "$name $language $wide")
                    val picture = Bitmap.createBitmap(screen.width, screen.height, Bitmap.Config.ARGB_8888)
                    val canvas = Canvas(picture)
                    // The colour behind the screen belongs to the window and not to its content.
                    activity.window.decorView.background.apply { setBounds(0, 0, screen.width, screen.height) }.draw(canvas)
                    screen.draw(canvas)
                    File(folder, "$name-${language.take(2)}-$wide.png").outputStream().use {
                        picture.compress(Bitmap.CompressFormat.PNG, 100, it)
                    }
                }
            }
        }
        assertEquals(faces.size * 4, folder.listFiles()?.size)
    }

    private fun whole(view: View, where: String) {
        if (view.visibility != View.VISIBLE) return
        if (view is ViewGroup) return (0 until view.childCount).forEach { whole(view.getChildAt(it), where) }
        if (view !is TextView) return
        val room = view.width - view.totalPaddingLeft - view.totalPaddingRight
        for (line in 0 until view.layout.lineCount) {
            // Without the space at the end of a line: nobody sees that one hang over.
            assertTrue("$where: ${view.text}", view.layout.getLineMax(line) <= room + 1)
            // A word that does not fit is torn in the middle.
            val end = view.layout.getLineEnd(line)
            val torn = end < view.text.length && view.text[end - 1].isLetter() && view.text[end].isLetter()
            assertFalse("$where is torn: ${view.text}", torn)
        }
        if (view is Button) assertTrue("$where: ${view.text}", view.height >= 48 * view.resources.displayMetrics.density)
        assertTrue("$where is cut: ${view.text}", view.height >= view.layout.height)
    }
}
