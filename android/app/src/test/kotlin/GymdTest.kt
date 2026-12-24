package io.github.foxfordkz_cyber.gymd

import java.time.LocalDate
import java.util.concurrent.TimeUnit
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.SocketPolicy
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Against a real HTTP server on this machine. */
class GymdTest {
    private val server = MockWebServer()
    private val gymd = Gymd("http://${server.hostName}:${server.port}")
    private val days = listOf(Total(LocalDate.of(2026, 12, 23), 0), Total(LocalDate.of(2026, 12, 24), 6432))

    @After
    fun close() = server.shutdown()

    @Test
    fun `sends the dates and totals and nothing else`() {
        server.enqueue(MockResponse().setBody("""{"ok":true}"""))
        assertEquals(Outcome.Sent, gymd.send(KEY, days).outcome)
        val request = server.takeRequest()
        assertEquals("POST /api/steps/device HTTP/1.1", request.requestLine)
        assertEquals("Bearer $KEY", request.getHeader("Authorization"))
        assertEquals("application/json", request.getHeader("Content-Type"))
        assertNull(request.getHeader("Cookie"))
        assertEquals(
            """{"days":[{"date":"2026-12-23","count":0},{"date":"2026-12-24","count":6432}]}""",
            request.body.readUtf8(),
        )
    }

    @Test
    fun `every answer of the server has its own meaning`() {
        val expected = mapOf(
            200 to Outcome.Sent,
            400 to Outcome.Rejected,
            401 to Outcome.Refused,
            403 to Outcome.Rejected,
            413 to Outcome.Rejected,
            429 to Outcome.Busy,
            500 to Outcome.Down,
            503 to Outcome.Down,
        )
        for ((code, outcome) in expected) {
            server.enqueue(MockResponse().setResponseCode(code).setBody("""{"error":"…"}"""))
            assertEquals("$code", Reply(code), gymd.send(KEY, days))
            assertEquals("$code", outcome, Reply(code).outcome)
        }
    }

    @Test
    fun `the key does not follow a redirect`() {
        val elsewhere = MockWebServer()
        for (code in listOf(301, 302, 307, 308)) {
            server.enqueue(MockResponse().setResponseCode(code).setHeader("Location", elsewhere.url("/")))
            assertEquals(Outcome.Down, gymd.send(KEY, days).outcome)
        }
        assertNull(elsewhere.takeRequest(200, TimeUnit.MILLISECONDS))
        elsewhere.shutdown()
    }

    @Test
    fun `no network, no such site and a lost connection are the same`() {
        assertEquals(Outcome.Offline, Gymd("https://gymd.invalid").send(KEY, days).outcome)
        server.enqueue(MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST))
        assertEquals(Outcome.Offline, gymd.send(KEY, days).outcome)
        server.shutdown()
        assertEquals(Outcome.Offline, gymd.send(KEY, days).outcome)
    }

    @Test
    fun `only a whole key is taken from a link`() {
        assertEquals(KEY, keyIn("key=$KEY"))
        val wrong = listOf(null, "", "key=", KEY, "key=${KEY}0", "key=$KEY&site=evil", "key=" + KEY.uppercase())
        for (fragment in wrong) assertNull(fragment, keyIn(fragment))
    }
}
