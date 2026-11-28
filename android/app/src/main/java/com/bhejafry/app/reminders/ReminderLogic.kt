package com.bhejafry.app.reminders

import com.bhejafry.app.data.Reminders
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.temporal.TemporalAdjusters

enum class ReminderKind { DAILY, STREAK, WEEKLY }

/** What has already been sent (so each reminder fires at most once per day / week). */
data class SentMarks(val daily: String? = null, val streak: String? = null, val weekly: String? = null)

data class ReminderState(
    val loggedIn: Boolean,
    val prefs: Reminders,
    val playedToday: Boolean,
    val streak: Int,
    /** This week's freeze is used: missing today would end the streak. */
    val streakAtRisk: Boolean,
)

/**
 * Pure decision logic (unit-testable): which reminder, if any, to show right now.
 * The worker runs about every 30 minutes, so each reminder fires within a window rather than at an exact minute.
 */
object ReminderLogic {
    val STREAK_TIME: LocalTime = LocalTime.of(19, 30)
    val WEEKLY_TIME: LocalTime = LocalTime.of(18, 0)
    private const val DAILY_WINDOW_HOURS = 6L

    fun parse(t: String, fallback: LocalTime): LocalTime = runCatching { LocalTime.parse(t) }.getOrDefault(fallback)

    fun inQuiet(now: LocalTime, start: LocalTime, end: LocalTime): Boolean = when {
        start == end -> false
        start < end -> now >= start && now < end
        else -> now >= start || now < end          // wraps midnight, e.g. 22:00–08:00
    }

    /** A reminder set inside quiet hours waits until quiet hours end. */
    fun effectiveDailyTime(p: Reminders): LocalTime {
        val t = parse(p.time, LocalTime.of(9, 0))
        val qs = parse(p.quietStart, LocalTime.of(22, 0))
        val qe = parse(p.quietEnd, LocalTime.of(8, 0))
        return if (inQuiet(t, qs, qe)) qe else t
    }

    /** Evening nudge at 19:30, or an hour before quiet hours start if they begin earlier in the evening. */
    fun streakTime(p: Reminders): LocalTime {
        val qs = parse(p.quietStart, LocalTime.of(22, 0))
        return if (qs >= LocalTime.of(16, 0) && qs <= STREAK_TIME.plusMinutes(59)) qs.minusHours(1) else STREAK_TIME
    }

    fun weekKey(d: LocalDate): String = d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).toString()

    fun decide(now: LocalDateTime, s: ReminderState, sent: SentMarks): ReminderKind? {
        if (!s.loggedIn) return null
        val p = s.prefs
        val time = now.toLocalTime()
        val today = now.toLocalDate().toString()
        if (inQuiet(time, parse(p.quietStart, LocalTime.of(22, 0)), parse(p.quietEnd, LocalTime.of(8, 0)))) return null

        // weekly report: Sunday evening
        if (p.weekly && now.dayOfWeek == DayOfWeek.SUNDAY && time >= WEEKLY_TIME && sent.weekly != weekKey(now.toLocalDate())) {
            return ReminderKind.WEEKLY
        }
        if (s.playedToday) return null
        // streak nudge: evening, only if there is a streak to protect
        if (p.streak && s.streak > 0 && time >= streakTime(p) && sent.streak != today) return ReminderKind.STREAK
        // daily thali reminder
        val at = effectiveDailyTime(p)
        if (p.daily && time >= at && time < at.plusHours(DAILY_WINDOW_HOURS).let { if (it < at) LocalTime.MAX else it } && sent.daily != today) {
            return ReminderKind.DAILY
        }
        return null
    }
}
