package com.cucutech.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.cucutech.FamilyContact
import com.cucutech.Lang
import com.cucutech.Prefs
import com.cucutech.R
import com.cucutech.graph
import com.cucutech.pick
import com.cucutech.service.HelperCommand
import com.cucutech.service.HelperService
import com.cucutech.service.HelperSwitch
import com.cucutech.session.SessionRecord
import com.cucutech.skill.FieldConcepts
import com.cucutech.skill.SkillText
import com.cucutech.voice.Heard
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import java.util.Calendar

/**
 * Three screens, styled like the website (see [Cucu]):
 *  - Home (elder-facing, after setup): "What do you want to do?" (speak or type), Help button on/off,
 *    "Things I learned" (skills, DESIGN.md §20), call family, "My day", and "What you asked before".
 *  - My day ([CalendarScreen]): medicine, appointments and exercise reminders.
 *  - Setup wizard, done once by family on the elder's phone (DESIGN.md §10):
 *    language, permissions, restricted settings, accessibility, battery, family contact.
 */
class MainActivity : ComponentActivity() {
    private var resumeTick by mutableIntStateOf(0)
    private var onHome by mutableStateOf(false)
    private var onCalendar by mutableStateOf(false)

    override fun attachBaseContext(newBase: Context) {
        // Show setup in the language chosen for the elder.
        super.attachBaseContext(Prefs(newBase).lang.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Keep the current screen when the activity is re-created (e.g. after a language change).
        onHome = savedInstanceState?.getBoolean(KEY_ON_HOME) ?: graph.prefs.setupDone
        onCalendar = savedInstanceState?.getBoolean(KEY_ON_CALENDAR) ?: false
        enableEdgeToEdge()
        setContent {
            CucuTheme {
                if (onCalendar) {
                    CalendarScreen(onBack = { onCalendar = false; resumeTick++ })
                } else if (onHome) {
                    HomeScreen(resumeTick)
                } else {
                    // Back from setup returns to the home screen once setup has been finished.
                    BackHandler(enabled = graph.prefs.setupDone) { onHome = true }
                    SetupScreen(resumeTick)
                }
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean(KEY_ON_HOME, onHome)
        outState.putBoolean(KEY_ON_CALENDAR, onCalendar)
    }

    override fun onResume() {
        super.onResume()
        resumeTick++ // Re-check helper status after coming back from Settings.
    }

    @Composable
    private fun SetupScreen(tick: Int) {
        val prefs = graph.prefs
        var lang by remember { mutableStateOf(prefs.lang) }
        val helperOn = remember(tick) { HelperService.isEnabled(this) }
        val permsOk = remember(tick) { setupPermissions().all(::hasPerm) }
        val batteryOk = remember(tick) { getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName) }
        val permLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { resumeTick++ }

        Page {
            AppBar()
            Text(stringResource(R.string.setup_title), fontSize = 30.sp, lineHeight = 36.sp, fontWeight = FontWeight.Bold)
            Text(stringResource(R.string.setup_intro), fontSize = 22.sp, lineHeight = 30.sp, color = Cucu.TextMuted)

            StatusBanner(helperOn)

            StepCard(stringResource(R.string.setup_lang_title), stringResource(R.string.setup_lang_body), done = true) {
                Lang.entries.chunked(2).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        row.forEach { l ->
                            CucuButton(l.nativeName, if (l == lang) Kind.PRIMARY else Kind.GHOST, Modifier.weight(1f)) {
                                if (l != lang) { prefs.lang = l; lang = l; recreate() }
                            }
                        }
                    }
                }
            }

            StepCard(stringResource(R.string.setup_perm_title), stringResource(R.string.setup_perm_body), done = permsOk) {
                BigAction(stringResource(R.string.setup_perm_btn)) {
                    permLauncher.launch(setupPermissions())
                }
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                StepCard(stringResource(R.string.setup_restricted_title), stringResource(R.string.setup_restricted_body), done = helperOn) {
                    BigAction(stringResource(R.string.setup_restricted_btn)) { openAppInfo() }
                }
            }

            StepCard(stringResource(R.string.setup_a11y_title), stringResource(R.string.setup_a11y_body), done = helperOn) {
                BigAction(stringResource(R.string.setup_a11y_btn)) {
                    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                }
            }

            val isHonor = Build.MANUFACTURER.equals("HONOR", true) || Build.BRAND.equals("HONOR", true)
            StepCard(
                stringResource(R.string.setup_battery_title),
                stringResource(if (isHonor) R.string.setup_battery_body_honor else R.string.setup_battery_body_generic),
                done = batteryOk,
            ) {
                BigAction(stringResource(R.string.setup_battery_ignore_btn)) { requestIgnoreBattery() }
                CucuButton(stringResource(R.string.setup_battery_btn), Kind.GHOST, Modifier.fillMaxWidth(), fontSize = 22.sp) { openBrandAutostart() }
            }

            FamilyCard(prefs)

            MyDetailsCard()

            SkillsCard(tick)

            StepCard(stringResource(R.string.setup_doit_title), stringResource(R.string.setup_doit_body), done = true) {
                var doIt by remember { mutableStateOf(prefs.doItAllowed) }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Switch(checked = doIt, onCheckedChange = { doIt = it; prefs.doItAllowed = it }, colors = cucuSwitch())
                    Spacer(Modifier.width(12.dp))
                    Text(if (doIt) "✓" else "—", fontSize = 24.sp, color = Cucu.Primary, fontWeight = FontWeight.Bold)
                }
            }

            val ai = graph.llm
            Text(
                if (ai.available) stringResource(R.string.setup_ai_on, ai.name) else stringResource(R.string.setup_ai_off),
                fontSize = 18.sp,
                color = Cucu.TextMuted,
            )
            val canSwitch = remember(tick) { HelperSwitch.canSwitch(this@MainActivity) }
            StepCard(stringResource(R.string.setup_switch_title), stringResource(R.string.setup_switch_body), done = canSwitch) {}

            RecentSessions(tick)

            CucuButton(stringResource(R.string.setup_finish), Kind.PRIMARY, Modifier.fillMaxWidth(), minHeight = 72.dp, fontSize = 26.sp) {
                prefs.setupDone = true; onHome = true
            }
        }
    }

    // ---------------------------------------------------------------- home (elder)

    @Composable
    private fun HomeScreen(tick: Int) {
        val prefs = graph.prefs
        var bubbleOn by remember { mutableStateOf(prefs.bubbleOn) }
        var localTick by remember { mutableIntStateOf(0) }
        val helperOn = remember(tick, localTick) { HelperService.isEnabled(this) }
        val history = remember(tick) { graph.logger.askedBefore(10) }
        val cucu = remember(tick) { prefs.cucu }

        Page(spacing = 20) {
            AppBar()
            Text(stringResource(R.string.home_hello), fontSize = 30.sp, lineHeight = 36.sp, fontWeight = FontWeight.Bold)

            // Say or type what you want ("我要在 Gleneagles 预约"): the way into everything, skills included.
            AskCard()

            // One big switch: show or hide the floating Help button.
            val shown = helperOn && bubbleOn
            CucuCard(
                background = if (shown) Cucu.Primary else Cucu.Surface,
                border = if (shown) null else BorderStroke(1.5.dp, Cucu.BorderStrong),
                padding = 0.dp,
                modifier = Modifier.fillMaxWidth().heightIn(min = 96.dp).clickable {
                    if (shown) {
                        prefs.bubbleOn = false; bubbleOn = false
                    } else {
                        prefs.bubbleOn = true; bubbleOn = true
                        if (!helperOn) {
                            // Without the one-time grant, only Settings can switch the helper on.
                            if (!HelperSwitch.turnOn(this@MainActivity)) startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                            localTick++
                        }
                    }
                },
            ) {
                Row(Modifier.padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        val fg = if (shown) Cucu.OnPrimary else Cucu.Text
                        Text(stringResource(R.string.home_bubble_title), color = fg, fontSize = 28.sp, fontWeight = FontWeight.Bold)
                        Text(
                            stringResource(if (shown) R.string.home_bubble_on else R.string.home_bubble_off),
                            color = if (shown) Cucu.OnPrimary else Cucu.TextMuted, fontSize = 24.sp, lineHeight = 30.sp,
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    // The whole card is the touch target; the switch just shows the state.
                    Switch(
                        checked = shown, onCheckedChange = null, modifier = Modifier.scale(1.5f).padding(8.dp),
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Cucu.Primary, checkedTrackColor = Cucu.PrimarySoft, checkedBorderColor = Cucu.PrimarySoft,
                            uncheckedThumbColor = Cucu.TextMuted, uncheckedTrackColor = Cucu.BgDeep, uncheckedBorderColor = Cucu.BorderStrong,
                        ),
                    )
                }
            }

            if (!helperOn) {
                CucuCard(Modifier.fillMaxWidth(), background = Cucu.WarnBg, border = BorderStroke(1.dp, Cucu.WarnBorder)) {
                    Text(stringResource(R.string.home_helper_off), color = Cucu.WarnText, fontSize = 24.sp, lineHeight = 32.sp, fontWeight = FontWeight.SemiBold)
                    CucuButton(stringResource(R.string.home_helper_off_btn), Kind.PRIMARY, Modifier.fillMaxWidth()) {
                        if (!HelperSwitch.turnOn(this@MainActivity)) startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                        localTick++
                    }
                }
            }

            LearnedSkills(tick, canRun = helperOn)

            if (cucu != null) {
                ElderButton("📞  " + stringResource(R.string.home_call, cucu.name), Kind.HELP) { callFamily(cucu) }
            }

            // My day: the next thing to do today, and the way into the calendar.
            val next = remember(tick) { nextToday(this@MainActivity) }
            CucuCard(Modifier.fillMaxWidth().clickable { onCalendar = true }) {
                Text(stringResource(R.string.cal_title), fontSize = 28.sp, fontWeight = FontWeight.Bold)
                Text(
                    next?.let { (clock, r) -> stringResource(R.string.home_next, clock, r.title) } ?: stringResource(R.string.home_nothing_today),
                    fontSize = 24.sp, lineHeight = 32.sp, color = if (next != null) Cucu.Primary else Cucu.TextMuted, fontWeight = FontWeight.SemiBold,
                )
                CucuButton(stringResource(R.string.home_open_calendar), Kind.SECONDARY, Modifier.fillMaxWidth()) { onCalendar = true }
            }

            Text(stringResource(R.string.home_history_title), fontSize = 28.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp))
            if (history.isEmpty()) {
                Text(stringResource(R.string.home_history_empty), fontSize = 24.sp, lineHeight = 32.sp, color = Cucu.TextMuted)
            }
            history.forEach { r -> HistoryItem(r, canRepeat = helperOn) }

            CucuButton(stringResource(R.string.home_family_settings), Kind.GHOST, Modifier.fillMaxWidth().padding(top = 16.dp)) { onHome = false }
        }
    }

    /**
     * "What do you want to do?": tap and speak (or family types), then the helper takes over, exactly
     * as after Help me. Requests for something CucuTech learned run that skill; bookings and forms it
     * has not seen yet are offered to be learned (DESIGN.md §20).
     */
    @Composable
    private fun AskCard() {
        val scope = rememberCoroutineScope()
        var listening by remember { mutableStateOf(false) }
        var partial by remember { mutableStateOf<String?>(null) }
        var note by remember { mutableStateOf<String?>(null) }
        var typed by remember { mutableStateOf("") }
        val canSpeak = remember { graph.stt.isAvailable() }

        fun ask(text: String, others: List<String> = emptyList()) {
            if (text.isBlank()) return
            note = null
            typed = ""
            sendToHelper(HelperCommand.Ask(text.trim(), others))
        }
        val listen: () -> Unit = {
            scope.launch {
                listening = true
                partial = null
                note = null
                var last: String? = null
                // Never leave the elder waiting on a recognizer that does not stop by itself (D15).
                val heard = withTimeoutOrNull(12_000) { graph.stt.listen(graph.prefs.lang) { p -> last = p; partial = p } }
                    ?: last?.let { Heard(it) }
                listening = false
                if (heard == null || heard.best.isBlank()) note = getString(R.string.home_ask_not_heard)
                else ask(heard.best, heard.others)
            }
        }
        val mic = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (ok) listen() }

        CucuCard(Modifier.fillMaxWidth(), background = Cucu.PrimarySoft, border = BorderStroke(1.5.dp, Cucu.Primary)) {
            Text(stringResource(R.string.home_ask_title), fontSize = 30.sp, lineHeight = 36.sp, fontWeight = FontWeight.Bold)
            Text(stringResource(R.string.home_ask_example), fontSize = 24.sp, lineHeight = 32.sp, color = Cucu.TextMuted)
            if (canSpeak) {
                val label = if (listening) stringResource(R.string.home_ask_listening) else stringResource(R.string.home_ask_speak)
                CucuButton(label, Kind.PRIMARY, Modifier.fillMaxWidth(), enabled = !listening, minHeight = 88.dp, fontSize = 28.sp) {
                    if (hasPerm(Manifest.permission.RECORD_AUDIO)) listen() else mic.launch(Manifest.permission.RECORD_AUDIO)
                }
            }
            partial?.takeIf { listening }?.let {
                Text("“$it”", fontSize = 26.sp, lineHeight = 32.sp, color = Cucu.Primary, fontWeight = FontWeight.Bold)
            }
            note?.let { Text(it, fontSize = 24.sp, lineHeight = 32.sp, color = Cucu.WarnText, fontWeight = FontWeight.SemiBold) }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    typed, { typed = it },
                    placeholder = { Text(stringResource(R.string.home_ask_type), fontSize = 24.sp) },
                    singleLine = true, textStyle = TextStyle(fontSize = 24.sp), shape = fieldShape, colors = fieldColors(),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                    keyboardActions = KeyboardActions(onGo = { ask(typed) }),
                    modifier = Modifier.weight(1f).heightIn(min = 64.dp),
                )
                CucuButton(stringResource(R.string.home_ask_go), Kind.SECONDARY, enabled = typed.isNotBlank()) { ask(typed) }
            }
        }
    }

    /** "Things I learned": each skill with "Do it for me". Forgetting one is in Family settings. */
    @Composable
    private fun LearnedSkills(tick: Int, canRun: Boolean) {
        val skills = remember(tick) { graph.skills.all() }
        if (skills.isEmpty()) return
        Text(stringResource(R.string.home_skills_title), fontSize = 28.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp))
        skills.forEach { sk ->
            CucuCard(Modifier.fillMaxWidth()) {
                Text("“${sk.title}”", fontSize = 26.sp, fontWeight = FontWeight.Bold, lineHeight = 32.sp)
                Text(stringResource(R.string.home_skill_last, whenText(sk.lastUsedAt ?: sk.createdAt)), fontSize = 24.sp, color = Cucu.TextMuted)
                CucuButton(stringResource(R.string.home_skill_go), Kind.PRIMARY, Modifier.fillMaxWidth(), enabled = canRun) {
                    sendToHelper(HelperCommand.RunSkill(sk.id))
                }
            }
        }
    }

    @Composable
    private fun HistoryItem(r: SessionRecord, canRepeat: Boolean) {
        val title = r.goalText?.takeIf { it.isNotBlank() } ?: r.recipeId?.let { graph.recipes.byId(it)?.title?.pick(graph.prefs.lang) } ?: ""
        val status = stringResource(
            when (r.status) {
                "done" -> R.string.home_status_done
                "called_family" -> R.string.home_status_family
                else -> R.string.home_status_other
            },
        )
        CucuCard(Modifier.fillMaxWidth()) {
            Text("“$title”", fontSize = 26.sp, fontWeight = FontWeight.Bold, lineHeight = 32.sp)
            Text("${whenText(r.startedAt)} · $status", fontSize = 24.sp, color = Cucu.TextMuted)
            CucuButton(stringResource(R.string.home_again), Kind.SECONDARY, Modifier.fillMaxWidth(), enabled = canRepeat) {
                sendToHelper(HelperCommand.Again(r.goalText, r.recipeId))
            }
        }
    }

    @Composable
    private fun ElderButton(label: String, kind: Kind, enabled: Boolean = true, onClick: () -> Unit) {
        CucuButton(label, kind, Modifier.fillMaxWidth(), enabled = enabled, minHeight = 80.dp, fontSize = 28.sp, onClick = onClick)
    }

    /** Cream page, scrolls, keeps clear of the status and navigation bars. */
    @Composable
    private fun Page(spacing: Int = 16, content: @Composable () -> Unit) {
        Column(
            Modifier
                .fillMaxSize()
                .background(Cucu.Bg)
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(spacing.dp),
        ) { content() }
    }

    /** The site's app bar: logo and name in brand green. */
    @Composable
    private fun AppBar() {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Image(painterResource(R.drawable.cucu_logo), contentDescription = null, modifier = Modifier.size(44.dp))
            Text(stringResource(R.string.app_name), fontSize = 26.sp, fontWeight = FontWeight.Bold, color = Cucu.Primary)
        }
    }

    @Composable
    private fun cucuSwitch() = SwitchDefaults.colors(
        checkedThumbColor = Cucu.OnPrimary, checkedTrackColor = Cucu.Primary,
        uncheckedThumbColor = Cucu.TextMuted, uncheckedTrackColor = Cucu.BgDeep, uncheckedBorderColor = Cucu.BorderStrong,
    )

    /** "Today 15:05", "Yesterday 09:10", or "3 Nov 15:05", in the elder's language. */
    private fun whenText(time: Long): String {
        val clock = android.text.format.DateFormat.format("HH:mm", time).toString()
        val day = Calendar.getInstance().apply { timeInMillis = time }
        val today = Calendar.getInstance()
        fun sameDay(a: Calendar, b: Calendar) = a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR)
        if (sameDay(day, today)) return getString(R.string.time_today, clock)
        today.add(Calendar.DAY_OF_YEAR, -1)
        if (sameDay(day, today)) return getString(R.string.time_yesterday, clock)
        return android.text.format.DateFormat.format("d/M HH:mm", time).toString()
    }

    /**
     * Hands a request to the helper service. The app steps aside first (like pressing Home),
     * so the helper reads and guides the elder's real screen, not this one.
     */
    private fun sendToHelper(command: HelperCommand) {
        if (!HelperService.running) {
            if (!HelperSwitch.turnOn(this)) startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            resumeTick++
            return
        }
        moveTaskToBack(true)
        graph.commands.tryEmit(command)
    }

    private fun callFamily(c: FamilyContact) {
        val uri = Uri.parse("tel:" + c.phone.filter { it.isDigit() || it == '+' })
        val action = if (hasPerm(Manifest.permission.CALL_PHONE)) Intent.ACTION_CALL else Intent.ACTION_DIAL
        runCatching { startActivity(Intent(action, uri)) }
    }

    @Composable
    private fun StatusBanner(on: Boolean) {
        // The site's .check (all good) and .warn (needs attention) boxes.
        CucuCard(
            Modifier.fillMaxWidth(),
            background = if (on) Cucu.PrimarySoft else Cucu.WarnBg,
            border = BorderStroke(1.dp, if (on) Cucu.PrimarySoft else Cucu.WarnBorder),
            spacing = 6.dp,
        ) {
            Text(
                stringResource(if (on) R.string.setup_status_on else R.string.setup_status_off),
                color = if (on) Cucu.Primary else Cucu.WarnText, fontSize = 26.sp, lineHeight = 32.sp, fontWeight = FontWeight.Bold,
            )
            if (on) Text(stringResource(R.string.setup_try), color = Cucu.Text, fontSize = 20.sp, lineHeight = 28.sp)
        }
    }

    @Composable
    private fun StepCard(title: String, body: String, done: Boolean, content: @Composable () -> Unit) {
        CucuCard(Modifier.fillMaxWidth()) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(title, fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                if (done) CucuBadge(stringResource(R.string.setup_done_badge))
            }
            Text(body, fontSize = 20.sp, lineHeight = 28.sp, color = Cucu.TextMuted)
            content()
        }
    }

    @Composable
    private fun BigAction(label: String, onClick: () -> Unit) {
        CucuButton(label, Kind.SECONDARY, Modifier.fillMaxWidth(), fontSize = 22.sp, onClick = onClick)
    }

    @Composable
    private fun FamilyCard(prefs: Prefs) {
        val first = prefs.contacts.firstOrNull()
        var name by remember { mutableStateOf(first?.name ?: "") }
        var phone by remember { mutableStateOf(first?.phone ?: "") }
        var saved by remember { mutableStateOf(first != null) }
        StepCard(stringResource(R.string.setup_family_title), stringResource(R.string.setup_family_body), done = saved) {
            OutlinedTextField(
                name, { name = it; saved = false },
                label = { Text(stringResource(R.string.setup_family_name)) },
                singleLine = true, textStyle = fieldText, shape = fieldShape, colors = fieldColors(),
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                phone, { phone = it; saved = false },
                label = { Text(stringResource(R.string.setup_family_phone)) },
                singleLine = true, textStyle = fieldText, shape = fieldShape, colors = fieldColors(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                modifier = Modifier.fillMaxWidth(),
            )
            BigAction(stringResource(R.string.setup_save)) {
                if (name.isNotBlank() && phone.isNotBlank()) {
                    // The first contact is the one "Call family" phones when stuck.
                    prefs.contacts = listOf(FamilyContact(name.trim(), phone.trim())) + prefs.contacts.drop(1)
                    saved = true
                }
            }
        }
    }

    /**
     * "My details": family types the answers forms ask for once (name, IC, phone…). Used by
     * "Fill this form for me" and shown on skill cards; kept on this phone, never sent to the AI.
     */
    @Composable
    private fun MyDetailsCard() {
        val store = graph.skills
        val values = remember { mutableStateMapOf<String, String>().apply { putAll(store.myDetails()) } }
        var saved by remember { mutableStateOf(values.isNotEmpty()) }
        StepCard(stringResource(R.string.setup_details_title), stringResource(R.string.setup_details_body), done = saved) {
            FieldConcepts.DETAILS.forEach { c ->
                OutlinedTextField(
                    values[c].orEmpty(), { values[c] = it; saved = false },
                    label = { Text(stringResource(SkillText.conceptRes(c)!!)) },
                    singleLine = c != FieldConcepts.ADDRESS, textStyle = fieldText, shape = fieldShape, colors = fieldColors(),
                    keyboardOptions = KeyboardOptions(keyboardType = when (c) {
                        FieldConcepts.PHONE -> KeyboardType.Phone
                        FieldConcepts.EMAIL -> KeyboardType.Email
                        FieldConcepts.POSTCODE -> KeyboardType.Number
                        else -> KeyboardType.Text
                    }),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            BigAction(stringResource(R.string.setup_save)) {
                store.saveMyDetails(values.filterValues { it.isNotBlank() }.mapValues { it.value.trim() })
                saved = true
            }
        }
    }

    /** What CucuTech learned, with "Forget it" (asks first: it deletes the saved answers too). */
    @Composable
    private fun SkillsCard(tick: Int) {
        var changed by remember { mutableIntStateOf(0) }
        val skills = remember(tick, changed) { graph.skills.all() }
        StepCard(stringResource(R.string.setup_skills_title), stringResource(R.string.setup_skills_body), done = skills.isNotEmpty()) {
            if (skills.isEmpty()) Text(stringResource(R.string.setup_skills_empty), fontSize = 20.sp, lineHeight = 28.sp, color = Cucu.TextMuted)
            skills.forEach { sk ->
                var sure by remember(sk.id) { mutableStateOf(false) }
                Text(sk.title, fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.Bold)
                Text(stringResource(R.string.setup_skill_used, sk.timesUsed, sk.steps.size), fontSize = 18.sp, color = Cucu.TextMuted)
                if (!sure) {
                    CucuButton(stringResource(R.string.setup_skill_forget), Kind.GHOST, Modifier.fillMaxWidth(), fontSize = 22.sp) { sure = true }
                } else {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CucuButton(stringResource(R.string.setup_skill_forget_sure), Kind.DANGER, Modifier.weight(1f), fontSize = 20.sp) {
                            graph.skills.delete(sk.id); changed++
                        }
                        CucuButton(stringResource(R.string.btn_no), Kind.GHOST, Modifier.weight(1f), fontSize = 20.sp) { sure = false }
                    }
                }
            }
        }
    }

    private val fieldText = TextStyle(fontSize = 22.sp)
    private val fieldShape = RoundedCornerShape(14.dp)

    @Composable
    private fun fieldColors() = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = Cucu.Primary, unfocusedBorderColor = Cucu.BorderStrong,
        focusedLabelColor = Cucu.Primary, unfocusedLabelColor = Cucu.TextMuted,
        focusedContainerColor = Cucu.Surface, unfocusedContainerColor = Cucu.Surface, cursorColor = Cucu.Primary,
    )

    @Composable
    private fun RecentSessions(tick: Int) {
        val recent = remember(tick) { graph.logger.recent(8) }
        if (recent.isEmpty()) return
        CucuCard(Modifier.fillMaxWidth(), spacing = 6.dp) {
            Text(stringResource(R.string.setup_recent), fontSize = 22.sp, fontWeight = FontWeight.Bold)
            recent.forEach { r ->
                val time = android.text.format.DateFormat.format("d MMM HH:mm", r.startedAt)
                Text("$time · ${r.kind} · ${r.goalText ?: r.recipeId ?: ""} · ${r.status}", fontSize = 16.sp, color = Cucu.TextMuted)
            }
        }
    }

    // ---------------------------------------------------------------- intents

    private fun hasPerm(p: String) = checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

    /** Microphone and calls; on Android 13+ also notifications, so reminders can pop up. */
    private fun setupPermissions(): Array<String> = buildList {
        add(Manifest.permission.RECORD_AUDIO)
        add(Manifest.permission.CALL_PHONE)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) add(Manifest.permission.POST_NOTIFICATIONS)
    }.toTypedArray()

    private fun openAppInfo() {
        startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
    }

    @SuppressLint("BatteryLife") // Sideloaded helper for one family; Play policy does not apply (D9).
    private fun requestIgnoreBattery() {
        val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))
        runCatching { startActivity(i) }.onFailure { openAppInfo() }
    }

    /** Brand "auto-launch" pages. Values from dontkillmyapp.com: [verify] each on a real phone. */
    private fun openBrandAutostart() {
        val candidates = listOf(
            ComponentName("com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"), // Honor [verify]
            ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
            ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
            ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
            ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
        )
        for (c in candidates) {
            val ok = runCatching { startActivity(Intent().setComponent(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess
            if (ok) return
        }
        openAppInfo()
    }

    private companion object {
        const val KEY_ON_HOME = "onHome"
        const val KEY_ON_CALENDAR = "onCalendar"
    }
}
