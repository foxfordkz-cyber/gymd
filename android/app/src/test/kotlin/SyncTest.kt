package io.github.foxfordkz_cyber.gymd

import androidx.work.ListenableWorker.Result
import androidx.work.WorkInfo
import androidx.work.WorkManager
import androidx.work.testing.TestListenableWorkerBuilder
import androidx.work.testing.WorkManagerTestInitHelper
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import javax.crypto.KeyGenerator
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class SyncTest {
    private val server = MockWebServer()
    private val health = FakeHealth()
    private val memory = memory()
    private val today = LocalDate.of(2026, 12, 24)
    private val noon = Instant.parse("2026-12-24T07:00:00Z")
    private val almaty = ZoneId.of("Asia/Almaty")

    @Before
    fun start() {
        WorkManagerTestInitHelper.initializeTestWorkManager(app)
        Parts.health = { health }
        Parts.memory = { memory() }
        Parts.site = "http://${server.hostName}:${server.port}"
    }

    @After
    fun close() = server.shutdown()

    private fun round(now: Instant = noon, zone: ZoneId = almaty) =
        runBlocking { Parts.sync(app).round(now, zone) }

    private fun answer(code: Int) = server.enqueue(MockResponse().setResponseCode(code))
    private fun sent() = server.takeRequest().body.readUtf8()

    @Test
    fun `an empty day is left out and a day with zero steps is not`() {
        memory.connect(KEY)
        health.steps = mapOf(today.minusDays(2) to 0, today to 6432)
        answer(200)
        assertEquals(Round(Outcome.Sent, 6432, 200), round())
        assertEquals(
            """{"days":[{"date":"2026-12-22","count":0},{"date":"2026-12-24","count":6432}]}""",
            sent(),
        )
        assertEquals(lastDays(noon, almaty), health.asked)
    }

    @Test
    fun `just after midnight the finished day is sent and today is unknown, not zero`() {
        memory.connect(KEY)
        health.steps = mapOf(today to 9100)
        answer(200)
        assertEquals(Round(Outcome.Sent, null, 200), round(Instant.parse("2026-12-24T19:00:01Z")))
        assertEquals("""{"days":[{"date":"2026-12-24","count":9100}]}""", sent())
    }

    @Test
    fun `nothing recorded at all sends nothing`() {
        memory.connect(KEY)
        assertEquals(Round(Outcome.Empty), round())
        assertEquals(0, server.requestCount)
    }

    @Test
    fun `an impossible number does not hold back the other days`() {
        memory.connect(KEY)
        health.steps = mapOf(today.minusDays(1) to 200_001, today to 200_000)
        answer(200)
        round()
        assertEquals("""{"days":[{"date":"2026-12-24","count":200000}]}""", sent())
    }

    @Test
    fun `without a key, a permission or Health Connect nothing is sent`() {
        health.steps = mapOf(today to 1)
        assertEquals(Outcome.NoKey, round().outcome)
        memory.connect(KEY)
        health.allowed = emptySet()
        assertEquals(Outcome.NotAllowed, round().outcome)
        health.allowed = setOf(READ_STEPS)
        health.breaks = SecurityException()
        assertEquals(Outcome.NotAllowed, round().outcome)
        health.breaks = IllegalStateException("Rate limited")
        assertEquals(Outcome.Unread, round().outcome)
        health.state = HealthConnectIs.Missing
        assertEquals(Outcome.NoHealth, round().outcome)
        health.state = HealthConnectIs.Impossible
        assertEquals(Outcome.Impossible, round().outcome)
        assertEquals(0, server.requestCount)
    }

    @Test
    fun `401 forgets the key and later rounds stay silent until a new key comes`() {
        memory.connect(KEY)
        health.steps = mapOf(today to 1)
        answer(401)
        assertEquals(Outcome.Refused, round().outcome)
        assertNull(memory.key)
        assertEquals(Outcome.Refused, round().outcome)
        assertEquals(1, server.requestCount)
        memory.connect(OTHER)
        assertFalse(memory.refused)
        answer(200)
        assertEquals(Outcome.Sent, round().outcome)
    }

    @Test
    fun `a late refusal of the old key does not throw out the new one`() {
        memory.connect(OTHER)
        memory.refuse(KEY)
        assertEquals(OTHER, memory.key)
        assertFalse(memory.refused)
    }

    @Test
    fun `the key is not readable in the file and useless without the lock of the phone`() {
        memory.connect(KEY)
        assertEquals(KEY, memory().key)
        val file = app.getSharedPreferences("gymd", 0).all.toString()
        assertFalse(file.contains("gymd_steps_"))
        assertFalse(file.contains(KEY.takeLast(16)))
        val stranger = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
        assertNull(Memory(app) { stranger }.key)
    }

    @Test
    fun `a broken lock is replaced when the person connects again`() {
        val broken = Memory(app) { fresh -> if (fresh) lock else throw java.security.InvalidKeyException() }
        broken.connect(KEY)
        assertEquals(KEY, memory().key)
        assertNull(broken.key)
    }

    // The hourly work

    private fun work(attempt: Int = 0) = runBlocking {
        TestListenableWorkerBuilder<SendWorker>(app).setRunAttemptCount(attempt).build().doWork()
    }

    private fun planned() = WorkManager.getInstance(app).getWorkInfosForUniqueWork("steps").get()

    @Test
    fun `the work tries again after 429, 500 and no network, and waits an hour after five times`() {
        memory.connect(KEY)
        health.steps = mapOf(LocalDate.now() to 1)
        for (code in listOf(429, 500)) {
            answer(code)
            assertEquals("$code", Result.retry(), work())
            answer(code)
            assertEquals("$code", Result.success(), work(attempt = 5))
        }
        Parts.site = "https://gymd.invalid"
        assertEquals(Result.retry(), work())
    }

    @Test
    fun `the work does not repeat what cannot succeed`() {
        memory.connect(KEY)
        health.steps = mapOf(LocalDate.now() to 1)
        for (code in listOf(200, 400, 413)) {
            answer(code)
            assertEquals("$code", Result.success(), work())
        }
    }

    @Test
    fun `after 401 the hourly work is taken off the plan`() {
        // The test scheduler runs a new work at once. Without a key it ends before it asks anybody.
        SendWorker.start(app)
        val info = planned().single()
        assertFalse(info.state.isFinished)
        assertEquals(3_600_000L, info.periodicityInfo?.repeatIntervalMillis)
        // Starting twice keeps one work.
        SendWorker.start(app)
        assertEquals(info.id, planned().single().id)
        memory.connect(KEY)
        health.steps = mapOf(LocalDate.now() to 1)
        answer(401)
        assertEquals(Result.failure(), work())
        assertTrue(planned().all { it.state == WorkInfo.State.CANCELLED })
    }
}
