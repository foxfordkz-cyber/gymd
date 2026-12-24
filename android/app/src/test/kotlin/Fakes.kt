package io.github.foxfordkz_cyber.gymd

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import java.time.LocalDate
import javax.crypto.KeyGenerator

const val KEY = "gymd_steps_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
const val OTHER = "gymd_steps_ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"

val app: Context get() = ApplicationProvider.getApplicationContext()

/** The Android Keystore exists only on a phone. */
val lock = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()!!
fun memory() = Memory(app) { lock }

class FakeHealth(
    var steps: Map<LocalDate, Long> = emptyMap(),
    var allowed: Set<String> = setOf(READ_STEPS),
    override var state: HealthConnectIs = HealthConnectIs.Here,
    override var countsItself: Boolean = true,
    override var background: Boolean = true,
    var breaks: Exception? = null,
) : Health {
    val asked = mutableListOf<Day>()
    override suspend fun granted() = allowed
    override suspend fun steps(day: Day): Long? {
        breaks?.let { throw it }
        asked += day
        return steps[day.date]
    }
}

fun link(key: String?) = Intent(
    Intent.ACTION_VIEW,
    Uri.parse("https://${BuildConfig.HOST}/steps-app" + if (key == null) "" else "#key=$key"),
).setPackage(app.packageName).addCategory(Intent.CATEGORY_BROWSABLE)
