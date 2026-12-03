package com.cucutech.reminder

import kotlinx.serialization.Serializable
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime

/**
 * One thing the elder has to do at a set time: take a medicine, go to an appointment, exercise.
 * Same JSON shape as the website's `web/src/lib/reminders.ts` (docs/DESIGN.md §18), so both can
 * later share one Firestore collection.
 */
@Serializable
data class Reminder(
    val id: String,
    /** medicine | appointment | exercise | other */
    val kind: String = KIND_OTHER,
    /** What it is, in the elder's words: "降血压药", "Dr Tan, Klinik Kesihatan", "散步". */
    val title: String,
    /** "HH:mm", 24-hour, phone's local time. */
    val time: String,
    /** daily | weekly | once */
    val repeat: String = REPEAT_DAILY,
    /** weekly only: 0 = Sunday … 6 = Saturday (same numbers as JavaScript's getDay()). */
    val days: List<Int> = emptyList(),
    /** once only: "yyyy-MM-dd". */
    val date: String? = null,
    /** "饭后吃 2 粒", "带 IC 和预约卡". */
    val note: String? = null,
    val createdAt: Long = 0,
) {
    companion object {
        const val KIND_MEDICINE = "medicine"
        const val KIND_APPOINTMENT = "appointment"
        const val KIND_EXERCISE = "exercise"
        const val KIND_OTHER = "other"
        val KINDS = listOf(KIND_MEDICINE, KIND_APPOINTMENT, KIND_EXERCISE, KIND_OTHER)

        const val REPEAT_DAILY = "daily"
        const val REPEAT_WEEKLY = "weekly"
        const val REPEAT_ONCE = "once"
    }
}

/** When reminders happen. Pure java.time, so it is unit-tested (ReminderScheduleTest). */
object Schedule {
    /** 0 = Sunday … 6 = Saturday. */
    fun dayNumber(d: LocalDate): Int = d.dayOfWeek.value % 7

    fun timeOf(r: Reminder): LocalTime? = runCatching { LocalTime.parse(r.time) }.getOrNull()

    fun dateOf(r: Reminder): LocalDate? = r.date?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

    fun occursOn(r: Reminder, d: LocalDate): Boolean = when (r.repeat) {
        Reminder.REPEAT_ONCE -> dateOf(r) == d
        Reminder.REPEAT_WEEKLY -> dayNumber(d) in r.days
        else -> true
    }

    /** The day's reminders, earliest first. */
    fun forDay(all: List<Reminder>, d: LocalDate): List<Reminder> =
        all.filter { occursOn(it, d) && timeOf(it) != null }.sortedBy { it.time }

    /** Appointments ring an hour early, so there is time to get ready and travel. Everything else rings on time. */
    fun leadMinutes(r: Reminder): Long = if (r.kind == Reminder.KIND_APPOINTMENT) 60 else 0

    /** When the alarm rings and when the thing itself happens. */
    data class Alarm(val ringAt: LocalDateTime, val eventAt: LocalDateTime)

    /** The next alarm for [r] after [after], or null if it never rings again (a past one-off, no weekdays picked). */
    fun nextAlarm(r: Reminder, after: LocalDateTime): Alarm? {
        val t = timeOf(r) ?: return null
        val lead = leadMinutes(r)
        if (r.repeat == Reminder.REPEAT_ONCE) {
            val event = dateOf(r)?.atTime(t) ?: return null
            return Alarm(event.minusMinutes(lead), event).takeIf { it.ringAt.isAfter(after) }
        }
        var d = after.toLocalDate()
        repeat(9) {
            if (occursOn(r, d)) {
                val event = d.atTime(t)
                if (event.minusMinutes(lead).isAfter(after)) return Alarm(event.minusMinutes(lead), event)
            }
            d = d.plusDays(1)
        }
        return null
    }

    /** One-off appointments from [from] for the next [days] days, soonest first ("Coming up"). */
    fun comingAppointments(all: List<Reminder>, from: LocalDate, days: Long = 60): List<Pair<LocalDate, Reminder>> =
        all.filter { it.kind == Reminder.KIND_APPOINTMENT && it.repeat == Reminder.REPEAT_ONCE }
            .mapNotNull { r -> dateOf(r)?.let { it to r } }
            .filter { (d, _) -> !d.isBefore(from) && !d.isAfter(from.plusDays(days)) }
            .sortedWith(compareBy({ it.first }, { it.second.time }))
}
