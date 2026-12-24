package io.github.foxfordkz_cyber.gymd

import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Test

class DaysTest {
    private val almaty = ZoneId.of("Asia/Almaty")
    private fun dates(now: String, zone: ZoneId) = lastDays(Instant.parse(now), zone).map { "${it.date}" }

    @Test
    fun `the day changes at midnight of the phone`() {
        // Almaty is five hours ahead of UTC.
        assertEquals(
            listOf("2026-12-22", "2026-12-23", "2026-12-24"),
            dates("2026-12-24T18:59:59.999Z", almaty),
        )
        assertEquals(
            listOf("2026-12-23", "2026-12-24", "2026-12-25"),
            dates("2026-12-24T19:00:00Z", almaty),
        )
    }

    @Test
    fun `the same moment is another day in another time zone`() {
        val now = "2026-12-31T20:30:00Z"
        assertEquals("2027-01-01", dates(now, almaty).last())
        assertEquals("2026-12-31", dates(now, ZoneId.of("Europe/Berlin")).last())
        assertEquals("2026-12-31", dates(now, ZoneId.of("America/New_York")).last())
    }

    @Test
    fun `a day runs from midnight to midnight on the wall clock and does not move with the zone`() {
        val day = Day(LocalDate.of(2026, 12, 31))
        assertEquals(LocalDateTime.of(2026, 12, 31, 0, 0), day.from)
        assertEquals(LocalDateTime.of(2027, 1, 1, 0, 0), day.to)
        // The day before is the same day after the flight: its number must not change on the way.
        val moment = Instant.parse("2026-12-31T20:30:00Z")
        assertEquals(lastDays(moment, almaty)[1], lastDays(moment, ZoneId.of("Europe/Berlin"))[2])
    }

    @Test
    fun `days without gaps when the clocks change and in a leap year`() {
        // The night of 29 March 2026 has 23 hours in Berlin, 25 October has 25.
        for (now in listOf("2026-03-29T12:00:00Z", "2026-10-25T12:00:00Z", "2028-03-01T12:00:00Z")) {
            val days = lastDays(Instant.parse(now), ZoneId.of("Europe/Berlin"))
            assertEquals(3, days.size)
            assertEquals(days[0].to, days[1].from)
            assertEquals(days[1].to, days[2].from)
        }
        assertEquals("2028-02-29", dates("2028-03-01T12:00:00Z", ZoneId.of("UTC"))[1])
    }
}
