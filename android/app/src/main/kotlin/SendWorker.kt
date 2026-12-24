package io.github.foxfordkz_cyber.gymd

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

enum class Next { InAnHour, Again, Never }

/** After 1, 2, 4, 8 and 16 minutes the next hour is near anyway. */
private const val MOST = 5

fun next(outcome: Outcome, attempt: Int): Next = when (outcome) {
    Outcome.Refused -> Next.Never
    Outcome.Busy, Outcome.Down, Outcome.Offline, Outcome.Unread ->
        if (attempt < MOST) Next.Again else Next.InAnHour
    else -> Next.InAnHour
}

class SendWorker(context: Context, parameters: WorkerParameters) : CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        val round = Parts.sync(applicationContext).round()
        return when (next(round.outcome, runAttemptCount)) {
            Next.InAnHour -> Result.success()
            Next.Again -> Result.retry()
            Next.Never -> {
                stop(applicationContext)
                Result.failure()
            }
        }
    }

    companion object {
        private const val NAME = "steps"

        // Without the condition "only with a network": it needs the permission ACCESS_NETWORK_STATE. An
        // hour without a network ends at once and is tried again like any other failure.
        fun start(context: Context) {
            val work = PeriodicWorkRequestBuilder<SendWorker>(1, TimeUnit.HOURS)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, work)
        }

        fun stop(context: Context) {
            WorkManager.getInstance(context).cancelUniqueWork(NAME)
        }
    }
}
