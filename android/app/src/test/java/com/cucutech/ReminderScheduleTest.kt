package com.cucutech

import com.cucutech.reminder.Reminder
import com.cucutech.reminder.Schedule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime

class ReminderScheduleTest {
    // Sunday 29 Nov 2026.
    private val sunday = LocalDate.of(2026, 11, 29)

    @Test fun dailyRingsTodayIfNotPassedElseTomorrow() {
        val pill = Reminder("a", Reminder.KIND_MEDICINE, "降血压药", "08:00")
        assertEquals(sunday.atTime(8, 0), Schedule.nextAlarm(pill, sunday.atTime(7, 0))?.ringAt)
        assertEquals(sunday.plusDays(1).atTime(8, 0), Schedule.nextAlarm(pill, sunday.atTime(8, 0))?.ringAt)
    }

    @Test fun weeklyUsesSundayZeroNumbers() {
        assertEquals(0, Schedule.dayNumber(sunday))
        val walk = Reminder("b", Reminder.KIND_EXERCISE, "散步", "18:00", Reminder.REPEAT_WEEKLY, days = listOf(1, 3)) // Mon, Wed
        assertFalse(Schedule.occursOn(walk, sunday))
        assertEquals(sunday.plusDays(1).atTime(18, 0), Schedule.nextAlarm(walk, sunday.atTime(12, 0))?.ringAt)
        assertEquals(sunday.plusDays(3).atTime(18, 0), Schedule.nextAlarm(walk, sunday.plusDays(1).atTime(19, 0))?.ringAt)
        assertNull(Schedule.nextAlarm(walk.copy(days = emptyList()), sunday.atTime(12, 0)))
    }

    @Test fun appointmentsRingAnHourEarlyAndOnlyOnce() {
        val doc = Reminder("c", Reminder.KIND_APPOINTMENT, "Dr Tan", "10:30", Reminder.REPEAT_ONCE, date = "2026-12-14")
        val alarm = Schedule.nextAlarm(doc, sunday.atTime(9, 0))!!
        assertEquals(LocalDateTime.of(2026, 12, 14, 9, 30), alarm.ringAt)
        assertEquals(LocalDateTime.of(2026, 12, 14, 10, 30), alarm.eventAt)
        assertNull(Schedule.nextAlarm(doc, LocalDateTime.of(2026, 12, 14, 9, 31)))
        assertTrue(Schedule.occursOn(doc, LocalDate.of(2026, 12, 14)))
    }

    @Test fun dayListIsSortedAndComingAppointmentsAreFound() {
        val all = listOf(
            Reminder("1", title = "Night pill", time = "21:00"),
            Reminder("2", title = "Morning pill", time = "07:00"),
            Reminder("3", Reminder.KIND_APPOINTMENT, "Dentist", "09:00", Reminder.REPEAT_ONCE, date = "2026-12-02"),
            Reminder("4", Reminder.KIND_APPOINTMENT, "Old one", "09:00", Reminder.REPEAT_ONCE, date = "2026-11-01"),
            Reminder("5", title = "Broken", time = "25:99"),
        )
        assertEquals(listOf("2", "1"), Schedule.forDay(all, sunday).map { it.id })
        assertEquals(listOf("3"), Schedule.comingAppointments(all, sunday).map { it.second.id })
    }
}
