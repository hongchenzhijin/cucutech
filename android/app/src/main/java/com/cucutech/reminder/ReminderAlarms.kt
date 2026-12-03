package com.cucutech.reminder

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import com.cucutech.R
import com.cucutech.graph
import com.cucutech.ui.MainActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * Real phone alarms for reminders. AlarmManager (Android's alarm clock service) wakes the phone at
 * the right minute even when the app is closed; [ReminderReceiver] then shows a notification, speaks
 * the reminder, opens a big card on the lock screen ([ReminderActivity]) and books the next alarm.
 */
object ReminderScheduler {
    const val ACTION_FIRE = "com.cucutech.reminder.FIRE"
    const val ACTION_DONE = "com.cucutech.reminder.DONE"
    const val ACTION_SNOOZE = "com.cucutech.reminder.SNOOZE"
    const val EXTRA_ID = "id"
    /** When the thing itself happens (epoch ms); for appointments an hour after the alarm. */
    const val EXTRA_EVENT = "event"
    const val SNOOZE_MINUTES = 10L
    private const val TAG = "ReminderScheduler"

    /** After a reboot, a time change, an app update, or opening the app. Cheap: a handful of alarms. */
    fun rescheduleAll(ctx: Context) {
        ReminderStore(ctx).all().forEach { schedule(ctx, it) }
    }

    fun schedule(ctx: Context, r: Reminder, after: LocalDateTime = LocalDateTime.now()) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val next = Schedule.nextAlarm(r, after)
        if (next == null) {
            am.cancel(firePending(ctx, r.id, snooze = false, eventMillis = 0))
            return
        }
        set(ctx, am, next.ringAt.millis(), firePending(ctx, r.id, snooze = false, eventMillis = next.eventAt.millis()))
    }

    fun cancel(ctx: Context, id: String) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        am.cancel(firePending(ctx, id, snooze = false, eventMillis = 0))
        am.cancel(firePending(ctx, id, snooze = true, eventMillis = 0))
        ReminderNotifier.cancel(ctx, id)
    }

    /** "Remind me in 10 minutes". */
    fun snooze(ctx: Context, id: String, eventMillis: Long) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val at = System.currentTimeMillis() + SNOOZE_MINUTES * 60_000
        set(ctx, am, at, firePending(ctx, id, snooze = true, eventMillis = eventMillis))
    }

    /**
     * setAlarmClock is the alarm type phones treat like the elder's own alarm clock: exact, and not
     * delayed by battery saving (Honor's is strict). Without the exact-alarm permission it falls
     * back to an alarm that may be a few minutes late.
     */
    private fun set(ctx: Context, am: AlarmManager, at: Long, pi: PendingIntent) {
        val exactOk = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
        try {
            if (exactOk) {
                val show = PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
                am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pi)
                return
            }
        } catch (e: SecurityException) {
            Log.w(TAG, "Exact alarm not allowed; using an inexact one", e)
        }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }

    private fun firePending(ctx: Context, id: String, snooze: Boolean, eventMillis: Long): PendingIntent {
        // The data URI makes each reminder's alarm a separate PendingIntent (extras do not count).
        val i = Intent(ctx, ReminderReceiver::class.java)
            .setAction(ACTION_FIRE)
            .setData(Uri.parse("cucutech://reminder/${Uri.encode(id)}" + if (snooze) "/snooze" else ""))
            .putExtra(EXTRA_ID, id)
            .putExtra(EXTRA_EVENT, eventMillis)
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    fun buttonPending(ctx: Context, action: String, id: String, eventMillis: Long): PendingIntent {
        val i = Intent(ctx, ReminderReceiver::class.java)
            .setAction(action)
            .setData(Uri.parse("cucutech://reminder/${Uri.encode(id)}/$action"))
            .putExtra(EXTRA_ID, id)
            .putExtra(EXTRA_EVENT, eventMillis)
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
}

fun LocalDateTime.millis(): Long = atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
fun Long.toLocalDateTime(): LocalDateTime = LocalDateTime.ofInstant(Instant.ofEpochMilli(this), ZoneId.systemDefault())

/** Receives our alarms and the notification's buttons, and re-books alarms after a reboot or time change. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val id = intent.getStringExtra(ReminderScheduler.EXTRA_ID)
        val event = intent.getLongExtra(ReminderScheduler.EXTRA_EVENT, 0L).takeIf { it > 0 } ?: System.currentTimeMillis()
        when (intent.action) {
            ReminderScheduler.ACTION_FIRE -> if (id != null) fire(ctx, id, event)
            ReminderScheduler.ACTION_DONE -> if (id != null) {
                ReminderStore(ctx).setDone(id, event.toLocalDateTime().toLocalDate(), true)
                ReminderNotifier.cancel(ctx, id)
            }
            ReminderScheduler.ACTION_SNOOZE -> if (id != null) {
                ReminderScheduler.snooze(ctx, id, event)
                ReminderNotifier.cancel(ctx, id)
            }
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_MY_PACKAGE_REPLACED -> ReminderScheduler.rescheduleAll(ctx)
        }
    }

    private fun fire(ctx: Context, id: String, eventMillis: Long) {
        val store = ReminderStore(ctx)
        val r = store.get(id) ?: return // Deleted since.
        // Book the next one first, whatever happens below. A minute ahead, so an alarm that fires a moment
        // early never books itself again for the same time.
        ReminderScheduler.schedule(ctx, r, after = LocalDateTime.now().plusMinutes(1))
        val eventAt = eventMillis.toLocalDateTime()
        if (id in store.doneOn(eventAt.toLocalDate())) return // Already ticked "Done" today.
        ReminderNotifier.show(ctx, r, eventMillis)

        // Say it out loud too: a notification sound alone is easy to miss at 80.
        val graph = ctx.graph
        val text = ReminderText.say(graph.prefs.lang.wrap(ctx), r, eventAt)
        val pending = goAsync()
        CoroutineScope(Dispatchers.Main).launch {
            try {
                delay(1500) // Let the notification sound play first.
                graph.speaker.say(text, graph.prefs.lang)
                delay(7000) // Keep the process alive while the voice starts.
            } finally {
                pending.finish()
            }
        }
    }
}

/** The words of a reminder, in the elder's language. [ctx] must already be in that language. */
object ReminderText {
    fun clock(t: LocalDateTime): String = t.format(DateTimeFormatter.ofPattern("H:mm"))

    fun emoji(kind: String) = when (kind) {
        Reminder.KIND_MEDICINE -> "💊"
        Reminder.KIND_APPOINTMENT -> "🩺"
        Reminder.KIND_EXERCISE -> "🚶"
        else -> "🔔"
    }

    /** "8:00 了，该吃药了：降血压药。饭后吃。" */
    fun say(ctx: Context, r: Reminder, eventAt: LocalDateTime): String {
        val c = clock(eventAt)
        val main = when (r.kind) {
            Reminder.KIND_MEDICINE -> ctx.getString(R.string.rem_say_medicine, c, r.title)
            Reminder.KIND_APPOINTMENT -> ctx.getString(R.string.rem_say_appointment, c, r.title)
            Reminder.KIND_EXERCISE -> ctx.getString(R.string.rem_say_exercise, c, r.title)
            else -> ctx.getString(R.string.rem_say_other, c, r.title)
        }
        return r.note?.takeIf { it.isNotBlank() }?.let { "$main $it" } ?: main
    }
}

object ReminderNotifier {
    private const val CHANNEL = "reminders"

    fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val l = ctx.graph.prefs.lang.wrap(ctx)
        val ch = NotificationChannel(CHANNEL, l.getString(R.string.rem_channel), NotificationManager.IMPORTANCE_HIGH).apply {
            description = l.getString(R.string.rem_channel_desc)
            enableVibration(true)
            lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(ch)
    }

    fun canNotify(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    fun show(ctx: Context, r: Reminder, eventMillis: Long) {
        ensureChannel(ctx)
        val l = ctx.graph.prefs.lang.wrap(ctx)
        val eventAt = eventMillis.toLocalDateTime()
        val text = ReminderText.say(l, r, eventAt)
        val title = "${ReminderText.emoji(r.kind)}  ${ReminderText.clock(eventAt)}  ${r.title}"
        val n = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_notify)
            .setColor(0xFF1D5B3F.toInt())
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(activityPending(ctx, r.id, eventMillis, speak = true))
            // Locked phone: the big reminder card opens by itself. In use: shown as a banner instead.
            // [verify] Android 14+ may refuse full-screen for sideloaded apps; it then stays a banner.
            .setFullScreenIntent(activityPending(ctx, r.id, eventMillis, speak = false), true)
            .addAction(0, l.getString(R.string.rem_btn_done), ReminderScheduler.buttonPending(ctx, ReminderScheduler.ACTION_DONE, r.id, eventMillis))
            .addAction(0, l.getString(R.string.rem_btn_later), ReminderScheduler.buttonPending(ctx, ReminderScheduler.ACTION_SNOOZE, r.id, eventMillis))
            .build()
        if (!canNotify(ctx)) return
        try {
            ctx.getSystemService(NotificationManager::class.java)?.notify(notificationId(r.id), n)
        } catch (e: SecurityException) {
            Log.w("ReminderNotifier", "Notifications not allowed", e)
        }
    }

    fun cancel(ctx: Context, id: String) {
        ctx.getSystemService(NotificationManager::class.java)?.cancel(notificationId(id))
    }

    private fun activityPending(ctx: Context, id: String, eventMillis: Long, speak: Boolean): PendingIntent {
        val i = ReminderActivity.intent(ctx, id, eventMillis, speak)
            .setData(Uri.parse("cucutech://reminder/${Uri.encode(id)}/open/$speak"))
        return PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    private fun notificationId(id: String) = 4000 + (id.hashCode() and 0xFFFF)
}
