package io.github.foxfordkz_cyber.gymd

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI

private val KEY = Regex("key=(gymd_steps_[0-9a-f]{64})")

/** The key from what stands behind the # of `https://<site>/steps-app#key=…`. */
fun keyIn(fragment: String?): String? = fragment?.let { KEY.matchEntire(it)?.groupValues?.get(1) }

/** What the server answered, `code` 0 when it was not reached. */
data class Reply(val code: Int) {
    val outcome
        get() = when (code) {
            200 -> Outcome.Sent
            401 -> Outcome.Refused
            429 -> Outcome.Busy
            0 -> Outcome.Offline
            in 400..499 -> Outcome.Rejected
            // Also a redirect: the key is never sent on to another address.
            else -> Outcome.Down
        }
}

/** `POST /api/steps/device` of docs/api.md. */
class Gymd(private val site: String) {
    fun send(key: String, totals: List<Total>): Reply {
        val days = totals.joinToString(",") { """{"date":"${it.date}","count":${it.count}}""" }
        return try {
            val connection = URI("$site/api/steps/device").toURL().openConnection() as HttpURLConnection
            try {
                connection.requestMethod = "POST"
                connection.instanceFollowRedirects = false
                connection.useCaches = false
                connection.connectTimeout = 15_000
                connection.readTimeout = 15_000
                connection.doOutput = true
                connection.setRequestProperty("Authorization", "Bearer $key")
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write("""{"days":[$days]}""".toByteArray()) }
                Reply(connection.responseCode)
            } finally {
                connection.disconnect()
            }
        } catch (_: IOException) {
            Reply(0)
        }
    }
}
