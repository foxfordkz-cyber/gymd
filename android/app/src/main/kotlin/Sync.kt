package io.github.foxfordkz_cyber.gymd

import android.content.Context
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

enum class Outcome {
    /** Health Connect has to be installed, or this phone cannot have it. */
    NoHealth, Impossible,

    /** No key yet, or the server does not take it any more. */
    NoKey, Refused,

    /** Reading is not allowed, failed, or there was nothing to read. */
    NotAllowed, Unread, Empty,

    Sent, Rejected, Busy, Down, Offline,
}

/** `today` is null when nothing is known about today, `code` is the answer of the server. */
data class Round(val outcome: Outcome, val today: Long? = null, val code: Int = 0)

/** Reads three days and sends their totals. The screen and the hourly work use the same way. */
class Sync(private val memory: Memory, private val health: Health, private val gymd: Gymd) {
    suspend fun round(now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): Round {
        when (health.state) {
            HealthConnectIs.Missing -> return Round(Outcome.NoHealth)
            HealthConnectIs.Impossible -> return Round(Outcome.Impossible)
            HealthConnectIs.Here -> {}
        }
        val key = memory.key ?: return Round(if (memory.refused) Outcome.Refused else Outcome.NoKey)

        val days = lastDays(now, zone)
        val totals = try {
            if (READ_STEPS !in health.granted()) return Round(Outcome.NotAllowed)
            days.mapNotNull { day -> health.steps(day)?.let { Total(day.date, it) } }
        } catch (e: CancellationException) {
            throw e
        } catch (_: SecurityException) {
            return Round(Outcome.NotAllowed)
        } catch (_: Exception) {
            // Health Connect restarts, updates itself or limits the number of questions.
            return Round(Outcome.Unread)
        }
        val today = totals.find { it.date == days.last().date }?.count
        // One impossible day would make the server refuse the other two as well.
        val sound = totals.filter { it.count in 0..200_000 }
        if (sound.isEmpty()) return Round(Outcome.Empty, today)

        val reply = withContext(Dispatchers.IO) { gymd.send(key, sound) }
        if (reply.outcome == Outcome.Refused) memory.refuse(key)
        return Round(reply.outcome, today, reply.code)
    }
}

/** The parts that a test replaces. */
object Parts {
    var health: (Context) -> Health = ::PhoneHealth
    var memory: (Context) -> Memory = { Memory(it) }
    var site = "https://" + BuildConfig.HOST

    fun sync(context: Context) = Sync(memory(context), health(context), Gymd(site))
}
