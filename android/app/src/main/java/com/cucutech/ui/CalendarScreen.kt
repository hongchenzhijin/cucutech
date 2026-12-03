package com.cucutech.ui

import android.Manifest
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Context
import android.os.Build
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.cucutech.Lang
import com.cucutech.R
import com.cucutech.graph
import com.cucutech.reminder.Reminder
import com.cucutech.reminder.ReminderNotifier
import com.cucutech.reminder.ReminderScheduler
import com.cucutech.reminder.ReminderStore
import com.cucutech.reminder.ReminderText
import com.cucutech.reminder.Schedule
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.time.format.TextStyle as DayStyle
import java.util.UUID

/**
 * "My day": what the elder has to do on one day (medicine, appointments, exercise), one day at a
 * time with big Earlier / Later buttons, plus the appointments coming up. A plain agenda instead of a
 * month grid: easier to read at 80, and nothing hidden behind swipes.
 */
@Composable
fun CalendarScreen(onBack: () -> Unit) {
    val ctx = LocalContext.current
    val store = remember { ReminderStore(ctx) }
    val lang = ctx.graph.prefs.lang
    var tick by remember { mutableIntStateOf(0) }
    val all = remember(tick) { store.all() }
    val today = LocalDate.now()
    var day by remember { mutableStateOf(today) }
    val done = remember(tick, day) { store.doneOn(day) }
    var editing by remember { mutableStateOf<Reminder?>(null) }
    var adding by remember { mutableStateOf(false) }
    var canNotify by remember { mutableStateOf(ReminderNotifier.canNotify(ctx)) }
    val notifyLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { canNotify = it }

    if (adding || editing != null) {
        val close = { adding = false; editing = null }
        BackHandler(onBack = close)
        ReminderEditor(
            initial = editing,
            defaultDate = day,
            onSave = { r ->
                store.save(r)
                ReminderScheduler.schedule(ctx, r)
                close(); tick++
                if (!canNotify && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) notifyLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            },
            onDelete = { id -> store.delete(id); ReminderScheduler.cancel(ctx, id); close(); tick++ },
            onCancel = close,
        )
        return
    }

    BackHandler(onBack = onBack)
    val items = Schedule.forDay(all, day)
    CalPage {
        CucuButton("← " + stringResource(R.string.home_title), Kind.GHOST) { onBack() }
        Text(stringResource(R.string.cal_title), fontSize = 30.sp, lineHeight = 36.sp, fontWeight = FontWeight.Bold)

        if (!canNotify && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            CucuCard(Modifier.fillMaxWidth(), background = Cucu.WarnBg, border = BorderStroke(1.dp, Cucu.WarnBorder)) {
                Text(stringResource(R.string.cal_notify_title), color = Cucu.WarnText, fontSize = 24.sp, lineHeight = 32.sp, fontWeight = FontWeight.SemiBold)
                CucuButton(stringResource(R.string.cal_notify_btn), Kind.PRIMARY, Modifier.fillMaxWidth()) {
                    notifyLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            }
        }

        // The day, then Earlier / Later. No swiping (no hidden gestures).
        CucuCard(Modifier.fillMaxWidth(), background = Cucu.SurfaceTint, border = BorderStroke(1.dp, Cucu.PrimarySoft), spacing = 8.dp) {
            Text(dayName(ctx, day, today, lang), fontSize = 30.sp, fontWeight = FontWeight.Bold, color = Cucu.Primary)
            Text(day.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(lang.locale)), fontSize = 24.sp, color = Cucu.TextMuted)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                CucuButton(stringResource(R.string.cal_prev), Kind.GHOST, Modifier.weight(1f)) { day = day.minusDays(1) }
                CucuButton(stringResource(R.string.cal_next), Kind.GHOST, Modifier.weight(1f)) { day = day.plusDays(1) }
            }
            if (day != today) CucuButton(stringResource(R.string.cal_back_today), Kind.SECONDARY, Modifier.fillMaxWidth()) { day = today }
        }

        if (items.isEmpty()) {
            Text(stringResource(R.string.cal_empty), fontSize = 24.sp, lineHeight = 32.sp, color = Cucu.TextMuted)
        } else {
            CucuButton(stringResource(R.string.cal_read), Kind.HELP, Modifier.fillMaxWidth()) {
                ctx.graph.speaker.say(daySpeech(ctx, day, today, lang, items, done), lang)
            }
            items.forEach { r ->
                ReminderCard(
                    r, done = r.id in done, canTick = !day.isAfter(today),
                    onToggle = { store.setDone(r.id, day, r.id !in done); tick++ },
                    onEdit = { editing = r },
                )
            }
        }

        CucuButton(stringResource(R.string.cal_add), Kind.PRIMARY, Modifier.fillMaxWidth(), minHeight = 80.dp, fontSize = 28.sp) { adding = true }

        val coming = Schedule.comingAppointments(all, today).filter { it.first != day }.take(5)
        if (coming.isNotEmpty()) {
            Text(stringResource(R.string.cal_coming), fontSize = 28.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp))
            coming.forEach { (d, r) ->
                CucuCard(Modifier.fillMaxWidth().clickable { day = d }, spacing = 4.dp) {
                    Text("🩺  ${dayName(ctx, d, today, lang)} · ${clockWithPeriod(ctx, r.time)}", fontSize = 24.sp, color = Cucu.Primary, fontWeight = FontWeight.SemiBold)
                    Text(r.title, fontSize = 26.sp, fontWeight = FontWeight.Bold, lineHeight = 32.sp)
                }
            }
        }
        Text(stringResource(R.string.cal_local_note), fontSize = 24.sp, lineHeight = 32.sp, color = Cucu.TextMuted)
    }
}

@Composable
private fun ReminderCard(r: Reminder, done: Boolean, canTick: Boolean, onToggle: () -> Unit, onEdit: () -> Unit) {
    val ctx = LocalContext.current
    CucuCard(Modifier.fillMaxWidth(), background = if (done) Cucu.SurfaceTint else Cucu.Surface) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Text(ReminderText.emoji(r.kind), fontSize = 40.sp)
            Column(Modifier.weight(1f)) {
                Text(clockWithPeriod(ctx, r.time), fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Cucu.Primary)
                Text(r.title, fontSize = 26.sp, lineHeight = 32.sp, fontWeight = FontWeight.Bold)
            }
        }
        r.note?.takeIf { it.isNotBlank() }?.let { Text(it, fontSize = 24.sp, lineHeight = 32.sp, color = Cucu.Text) }
        Text(repeatText(ctx, r), fontSize = 24.sp, color = Cucu.TextMuted)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (canTick) {
                CucuButton(
                    stringResource(if (done) R.string.cal_done else R.string.cal_mark_done),
                    if (done) Kind.SECONDARY else Kind.PRIMARY, Modifier.weight(1f),
                ) { onToggle() }
            }
            CucuButton(stringResource(R.string.cal_edit), Kind.GHOST, if (canTick) Modifier else Modifier.weight(1f)) { onEdit() }
        }
    }
}

/**
 * Add or change a reminder, one question per screen: what kind → what → when → how often → a note.
 * Same order as the website (web/src/pages/CalendarPage.tsx).
 */
@Composable
private fun ReminderEditor(initial: Reminder?, defaultDate: LocalDate, onSave: (Reminder) -> Unit, onDelete: (String) -> Unit, onCancel: () -> Unit) {
    val ctx = LocalContext.current
    val lang = ctx.graph.prefs.lang
    var step by remember { mutableIntStateOf(if (initial == null) 0 else 1) }
    var kind by remember { mutableStateOf(initial?.kind ?: Reminder.KIND_MEDICINE) }
    var title by remember { mutableStateOf(initial?.title ?: "") }
    var time by remember { mutableStateOf(initial?.time ?: "08:00") }
    var often by remember { mutableStateOf(initial?.repeat ?: Reminder.REPEAT_DAILY) }
    var days by remember { mutableStateOf(initial?.days?.toSet() ?: setOf(Schedule.dayNumber(defaultDate))) }
    var date by remember { mutableStateOf(initial?.date?.let { runCatching { LocalDate.parse(it) }.getOrNull() } ?: defaultDate) }
    var note by remember { mutableStateOf(initial?.note ?: "") }
    var confirmDelete by remember { mutableStateOf(false) }
    val total = 5

    fun save() = onSave(
        Reminder(
            id = initial?.id ?: UUID.randomUUID().toString(),
            kind = kind,
            title = title.trim(),
            time = time,
            repeat = often,
            days = if (often == Reminder.REPEAT_WEEKLY) days.sorted() else emptyList(),
            date = if (often == Reminder.REPEAT_ONCE) date.toString() else null,
            note = note.trim().ifBlank { null },
            createdAt = initial?.createdAt ?: System.currentTimeMillis(),
        ),
    )
    val canGoOn = when (step) {
        1 -> title.isNotBlank()
        3 -> often != Reminder.REPEAT_WEEKLY || days.isNotEmpty()
        else -> true
    }

    CalPage {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            CucuButton(stringResource(R.string.ed_cancel), Kind.GHOST) { onCancel() }
            Spacer(Modifier.weight(1f))
            CucuBadge(stringResource(R.string.ed_step, step + 1, total), fontSize = 24.sp)
        }

        when (step) {
            0 -> {
                Question(stringResource(R.string.ed_kind_q))
                Reminder.KINDS.forEach { k ->
                    CucuButton(kindLabel(ctx, k), if (k == kind) Kind.PRIMARY else Kind.GHOST, Modifier.fillMaxWidth(), minHeight = 80.dp, fontSize = 28.sp) {
                        if (k != kind) {
                            kind = k
                            // Appointments are usually one day; medicine and exercise every day.
                            often = if (k == Reminder.KIND_APPOINTMENT) Reminder.REPEAT_ONCE else Reminder.REPEAT_DAILY
                        }
                        step = 1
                    }
                }
            }
            1 -> {
                Question(stringResource(R.string.ed_title_q))
                OutlinedTextField(
                    title, { title = it.take(60) },
                    placeholder = { Text(stringResource(R.string.ed_title_ph), fontSize = 24.sp) },
                    singleLine = true, textStyle = TextStyle(fontSize = 26.sp), shape = RoundedCornerShape(14.dp), colors = fieldColors(),
                    modifier = Modifier.fillMaxWidth(),
                )
                suggestions(kind).forEach { s ->
                    CucuButton(s, Kind.SECONDARY, Modifier.fillMaxWidth()) { title = s }
                }
            }
            2 -> {
                Question(stringResource(R.string.ed_time_q))
                Text(clockWithPeriod(ctx, time), fontSize = 40.sp, fontWeight = FontWeight.Bold, color = Cucu.Primary, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center)
                if (kind == Reminder.KIND_APPOINTMENT) Text(stringResource(R.string.ed_time_appt_note), fontSize = 24.sp, lineHeight = 32.sp, color = Cucu.TextMuted)
                PRESET_TIMES.chunked(2).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        row.forEach { t ->
                            CucuButton(clockWithPeriod(ctx, t), if (t == time) Kind.PRIMARY else Kind.GHOST, Modifier.weight(1f)) { time = t }
                        }
                    }
                }
                CucuButton(stringResource(R.string.ed_time_other), Kind.SECONDARY, Modifier.fillMaxWidth()) {
                    val now = runCatching { LocalTime.parse(time) }.getOrDefault(LocalTime.of(8, 0))
                    TimePickerDialog(ctx, { _, h, m -> time = "%02d:%02d".format(h, m) }, now.hour, now.minute, true).show()
                }
            }
            3 -> {
                Question(stringResource(R.string.ed_repeat_q))
                listOf(
                    Reminder.REPEAT_DAILY to R.string.ed_repeat_daily,
                    Reminder.REPEAT_WEEKLY to R.string.ed_repeat_weekly,
                    Reminder.REPEAT_ONCE to R.string.ed_repeat_once,
                ).forEach { (value, label) ->
                    CucuButton(stringResource(label), if (often == value) Kind.PRIMARY else Kind.GHOST, Modifier.fillMaxWidth(), minHeight = 72.dp) { often = value }
                }
                if (often == Reminder.REPEAT_WEEKLY) {
                    // Monday first, as on Malaysian calendars. Numbers: 0 = Sunday … 6 = Saturday.
                    listOf(1, 2, 3, 4, 5, 6, 0).chunked(4).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            row.forEach { d ->
                                val on = d in days
                                CucuButton(
                                    (if (on) "✓ " else "") + weekdayShort(d, lang), if (on) Kind.PRIMARY else Kind.GHOST, Modifier.weight(1f),
                                ) { days = if (on) days - d else days + d }
                            }
                            repeat(4 - row.size) { Spacer(Modifier.weight(1f)) }
                        }
                    }
                }
                if (often == Reminder.REPEAT_ONCE) {
                    Text(date.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.FULL).withLocale(lang.locale)), fontSize = 26.sp, fontWeight = FontWeight.Bold, color = Cucu.Primary)
                    CucuButton(stringResource(R.string.ed_pick_date), Kind.SECONDARY, Modifier.fillMaxWidth()) {
                        DatePickerDialog(ctx, { _, y, m, d -> date = LocalDate.of(y, m + 1, d) }, date.year, date.monthValue - 1, date.dayOfMonth).show()
                    }
                }
            }
            else -> {
                Question(stringResource(R.string.ed_note_q))
                OutlinedTextField(
                    note, { note = it.take(120) },
                    placeholder = { Text(stringResource(R.string.ed_note_ph), fontSize = 24.sp) },
                    textStyle = TextStyle(fontSize = 26.sp), shape = RoundedCornerShape(14.dp), colors = fieldColors(),
                    minLines = 2, modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
            if (step > 0) CucuButton(stringResource(R.string.ed_back), Kind.GHOST, Modifier.width(140.dp)) { step-- }
            if (step in 1 until total - 1) {
                CucuButton(stringResource(R.string.ed_next), Kind.PRIMARY, Modifier.weight(1f), enabled = canGoOn) { step++ }
            } else if (step == total - 1) {
                CucuButton(stringResource(R.string.ed_save), Kind.PRIMARY, Modifier.weight(1f), minHeight = 72.dp) { save() }
            }
        }
        // Changing an old reminder: Save is reachable from every step once the name is there.
        if (initial != null && step in 1 until total - 1 && canGoOn) {
            CucuButton(stringResource(R.string.ed_save), Kind.SECONDARY, Modifier.fillMaxWidth()) { save() }
        }
        if (initial != null) {
            CucuButton(stringResource(R.string.ed_delete), Kind.DANGER, Modifier.fillMaxWidth().padding(top = 16.dp)) { confirmDelete = true }
        }
    }

    if (confirmDelete && initial != null) {
        // Deleting always asks first (CLAUDE.md rule 4), with what will go.
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            text = { Text(stringResource(R.string.ed_delete_q, initial.title), fontSize = 26.sp, lineHeight = 34.sp, fontWeight = FontWeight.Bold) },
            confirmButton = { CucuButton(stringResource(R.string.btn_yes_delete), Kind.DANGER) { confirmDelete = false; onDelete(initial.id) } },
            dismissButton = { CucuButton(stringResource(R.string.btn_no), Kind.GHOST) { confirmDelete = false } },
            containerColor = Cucu.Surface,
        )
    }
}

private val PRESET_TIMES = listOf("07:00", "08:00", "12:00", "13:00", "18:00", "21:00")

@Composable
private fun Question(text: String) {
    Text(text, fontSize = 30.sp, lineHeight = 38.sp, fontWeight = FontWeight.Bold)
}

@Composable
private fun suggestions(kind: String): List<String> = stringArrayResource(
    when (kind) {
        Reminder.KIND_MEDICINE -> R.array.sug_medicine
        Reminder.KIND_APPOINTMENT -> R.array.sug_appointment
        Reminder.KIND_EXERCISE -> R.array.sug_exercise
        else -> R.array.sug_other
    },
).toList()

@Composable
private fun CalPage(content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxSize().background(Cucu.Bg).safeDrawingPadding().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) { content() }
}

@Composable
private fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = Cucu.Primary, unfocusedBorderColor = Cucu.BorderStrong,
    focusedContainerColor = Cucu.Surface, unfocusedContainerColor = Cucu.Surface, cursorColor = Cucu.Primary,
)

private fun kindLabel(ctx: Context, kind: String) = ctx.getString(
    when (kind) {
        Reminder.KIND_MEDICINE -> R.string.kind_medicine
        Reminder.KIND_APPOINTMENT -> R.string.kind_appointment
        Reminder.KIND_EXERCISE -> R.string.kind_exercise
        else -> R.string.kind_other
    },
)

/** 0 = Sunday … 6 = Saturday → "周一", "Isn", "Mon". */
private fun weekdayShort(d: Int, lang: Lang): String =
    DayOfWeek.of(if (d == 0) 7 else d).getDisplayName(DayStyle.SHORT, lang.locale)

/** "Today", "Tomorrow", "Yesterday", else the weekday ("星期三"). */
fun dayName(ctx: Context, d: LocalDate, today: LocalDate, lang: Lang): String = when (d) {
    today -> ctx.getString(R.string.cal_today)
    today.plusDays(1) -> ctx.getString(R.string.cal_tomorrow)
    today.minusDays(1) -> ctx.getString(R.string.cal_yesterday)
    else -> d.dayOfWeek.getDisplayName(DayStyle.FULL, lang.locale)
}

/** "早上 8:00", "Night 21:00": elders read 21:00 more easily with the part of the day next to it. */
fun clockWithPeriod(ctx: Context, time: String): String {
    val t = runCatching { LocalTime.parse(time) }.getOrNull() ?: return time
    val period = ctx.getString(
        when (t.hour) {
            in 5..11 -> R.string.period_morning
            in 12..13 -> R.string.period_noon
            in 14..17 -> R.string.period_afternoon
            in 18..19 -> R.string.period_evening
            else -> R.string.period_night
        },
    )
    return ctx.getString(R.string.clock_with_period, period, "${t.hour}:%02d".format(t.minute))
}

private fun repeatText(ctx: Context, r: Reminder): String = when (r.repeat) {
    Reminder.REPEAT_ONCE -> ctx.getString(R.string.cal_once)
    Reminder.REPEAT_WEEKLY -> {
        val lang = ctx.graph.prefs.lang
        val names = listOf(1, 2, 3, 4, 5, 6, 0).filter { it in r.days }.joinToString(", ") { weekdayShort(it, lang) }
        ctx.getString(R.string.cal_some_days, names)
    }
    else -> ctx.getString(R.string.cal_every_day)
}

/** "Today: morning 8:00, blood pressure pill (done). Noon 12:00, walk." */
private fun daySpeech(ctx: Context, day: LocalDate, today: LocalDate, lang: Lang, items: List<Reminder>, done: Set<String>): String {
    val parts = items.joinToString(" ") { r ->
        val doneMark = if (r.id in done) ctx.getString(R.string.cal_said_done) else ""
        ctx.getString(R.string.cal_said_item, clockWithPeriod(ctx, r.time), r.title) + doneMark
    }
    return ctx.getString(R.string.cal_said_intro, dayName(ctx, day, today, lang)) + " " + parts
}

/** For the home screen: the next thing still to do today, or null. */
fun nextToday(ctx: Context): Pair<String, Reminder>? {
    val store = ReminderStore(ctx)
    val today = LocalDate.now()
    val now = LocalTime.now()
    val done = store.doneOn(today)
    val r = Schedule.forDay(store.all(), today).firstOrNull { it.id !in done && (Schedule.timeOf(it)?.isAfter(now.minusMinutes(30)) ?: false) }
        ?: return null
    return clockWithPeriod(ctx, r.time) to r
}
