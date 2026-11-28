package com.bhejafry.app.reminders

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.bhejafry.app.MainActivity
import com.bhejafry.app.R
import com.bhejafry.app.container
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.data.Dates
import java.time.LocalDateTime
import java.util.concurrent.TimeUnit

/** Schedules the reminder check (every ~30 min, survives reboots via WorkManager) and posts the notifications. */
class ReminderScheduler(private val context: Context) {
    private val prefs = context.getSharedPreferences("bf_reminders", Context.MODE_PRIVATE)

    fun schedule() {
        createChannel()
        val req = PeriodicWorkRequestBuilder<ReminderWorker>(30, TimeUnit.MINUTES).build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req)
    }

    fun canNotify(): Boolean {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false
        return NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    fun marks() = SentMarks(prefs.getString(K_DAILY, null), prefs.getString(K_STREAK, null), prefs.getString(K_WEEKLY, null))

    fun mark(kind: ReminderKind, value: String) {
        prefs.edit().putString(when (kind) { ReminderKind.DAILY -> K_DAILY; ReminderKind.STREAK -> K_STREAK; ReminderKind.WEEKLY -> K_WEEKLY }, value).apply()
    }

    /** Runs one check now. Returns what was shown (null = nothing due). */
    fun check(now: LocalDateTime = LocalDateTime.now()): ReminderKind? {
        val c = context.container
        val user = (c.session.state.value as? AuthState.LoggedIn)?.user
        val today = Dates.today()
        val state = ReminderState(
            loggedIn = user != null,
            prefs = user?.reminders ?: return null,
            // played today = any game finished today, online or offline (the cache tracks both)
            playedToday = c.cache.data.playedByDate[today].orEmpty().isNotEmpty(),
            streak = c.cache.data.user?.streak ?: user.streak,
            streakAtRisk = user.streakFreeze.atRisk,
        )
        val kind = ReminderLogic.decide(now, state, marks()) ?: return null
        val date = now.toLocalDate()
        mark(kind, if (kind == ReminderKind.WEEKLY) ReminderLogic.weekKey(date) else date.toString())
        if (kind == ReminderKind.STREAK) mark(ReminderKind.DAILY, date.toString())   // one nudge a day is plenty
        if (!canNotify()) return null
        show(kind, state, user.name.substringBefore(' '))
        return kind
    }

    private fun show(kind: ReminderKind, s: ReminderState, firstName: String) {
        val (title, text, open) = when (kind) {
            ReminderKind.DAILY -> Triple("Today's thali is ready 🍛", "Three quick games, about five minutes. Your bheja is hungry${if (firstName.isNotBlank()) ", $firstName" else ""}!", "home")
            ReminderKind.STREAK -> if (s.streakAtRisk)
                Triple("Your ${s.streak}-day streak needs you 🔥", "This week's streak freeze is used. One game tonight keeps it alive.", "home")
            else
                Triple("Keep your ${s.streak}-day streak going 🔥", "A quick game before bed? (Your streak freeze has your back if not.)", "home")
            ReminderKind.WEEKLY -> Triple("Your weekly report is ready 📊", "Minutes trained, skill changes and your best game, as a card you can share.", "weekly")
        }
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_OPEN, open)
        }
        val pi = PendingIntent.getActivity(context, kind.ordinal, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_bheja)
            .setColor(0xFFFF9200.toInt())
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .build()
        try { NotificationManagerCompat.from(context).notify(kind.ordinal + 100, n) } catch (_: SecurityException) { }
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT < 26) return
        val ch = NotificationChannel(CHANNEL, "Reminders", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "Daily thali, streak nudges and the weekly report"
        }
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
    }

    companion object {
        const val CHANNEL = "reminders"
        const val WORK = "bf-reminders"
        private const val K_DAILY = "sent_daily"
        private const val K_STREAK = "sent_streak"
        private const val K_WEEKLY = "sent_weekly"
    }
}

class ReminderWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        runCatching { applicationContext.container.reminders.check() }
        return Result.success()
    }
}
