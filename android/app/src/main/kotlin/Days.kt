package io.github.foxfordkz_cyber.gymd

import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

/**
 * One day by the clock on the wall, from midnight to midnight.
 *
 * Health Connect keeps the local time of every record, so a walk stays on the day on which it was walked,
 * even when the phone is in another time zone by now.
 */
data class Day(val date: LocalDate) {
    val from: LocalDateTime get() = date.atStartOfDay()
    val to: LocalDateTime get() = date.plusDays(1).atStartOfDay()
}

/** Today and the two days before, the oldest first. */
fun lastDays(now: Instant, zone: ZoneId): List<Day> {
    val today = now.atZone(zone).toLocalDate()
    return listOf(today.minusDays(2), today.minusDays(1), today).map(::Day)
}

data class Total(val date: LocalDate, val count: Long)
