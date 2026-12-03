package com.cucutech.session

import android.Manifest
import android.content.Intent
import android.graphics.Rect
import android.net.Uri
import androidx.annotation.StringRes
import com.cucutech.AppGraph
import com.cucutech.Lang
import com.cucutech.R
import com.cucutech.overlay.BtnStyle
import com.cucutech.overlay.Highlight
import com.cucutech.overlay.OverlayAction
import com.cucutech.overlay.Panel
import com.cucutech.overlay.PanelButton
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot
import com.cucutech.safety.ScamSignals
import com.cucutech.safety.Safety
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.withTimeoutOrNull

/** Things that happen on the real screen, forwarded by the accessibility service. */
sealed interface ScreenEvent {
    data class Clicked(
        val pkg: String?,
        val bounds: Rect?,
        val viewId: String?,
        val label: String?,
        val long: Boolean,
        // The pressed node itself, so skill learning can find the same button next time.
        val text: String? = null,
        val desc: String? = null,
        val edit: Boolean = false,
        val password: Boolean = false,
    ) : ScreenEvent
    data class Changed(val pkg: String?) : ScreenEvent
    data class Scrolled(val pkg: String?) : ScreenEvent
    /** Something was typed in a box (never sent for password boxes). The words are read from the screen, not the event. */
    data class Typed(val pkg: String?) : ScreenEvent
    /** A box or button got the cursor. */
    data class Focused(val pkg: String?, val edit: Boolean) : ScreenEvent
}

/** What a task needs from the accessibility service. An interface so tasks stay testable. */
interface HelperHost {
    val lang: Lang
    val performer: ActionPerformer
    val screenWidth: Int
    val screenHeight: Int
    fun str(@StringRes id: Int, vararg args: Any): String
    /** Reads the screen. Only called while a task the elder started is running. */
    fun snapshot(): ScreenSnapshot?
    /**
     * A small JPEG of the screen (our own panels hidden), or null on Android 10 and older,
     * on protected screens, or outside a task. Only called while a task the elder started is running.
     */
    suspend fun screenshot(): ByteArray?
    fun currentPackage(): String?
    fun show(panel: Panel, highlight: Highlight? = null)
    fun startActivitySafely(intent: Intent): Boolean
    fun launchApp(pkg: String): Boolean
    fun firstInstalled(pkgs: List<String>): String?
    fun hasPermission(permission: String): Boolean
    /** The phone's home-screen apps: presses there are not part of a learned skill. */
    fun launcherPackages(): Set<String>
}

/**
 * Base for anything that runs after the elder presses the floating button:
 * the help session and each daily tool. Gives them shared, elder-friendly helpers.
 */
abstract class HelperTask(protected val host: HelperHost, protected val graph: AppGraph, kind: String) {
    val events = Channel<ScreenEvent>(Channel.UNLIMITED)
    val actions = Channel<OverlayAction>(Channel.UNLIMITED)
    protected val record = SessionRecord(kind = kind, lang = host.lang.code)
    protected val lang: Lang get() = host.lang

    /**
     * A task to start as soon as this one ends, e.g. the help session hands over to learning or
     * repeating a skill once it knows that is what the elder wants. Not started after Stop.
     */
    var next: HelperTask? = null
        protected set

    /** Called by the accessibility service for every screen event while this task runs (main thread). */
    fun deliver(e: ScreenEvent) {
        observe(e)
        events.trySend(e)
    }

    /**
     * Sees every event as it happens, even while the task is busy (skill learning records presses
     * here, also those made during a step the AI guides). Must be quick: it runs on the main thread.
     */
    protected open fun observe(e: ScreenEvent) {}

    /** Runs the task. Cancelling the coroutine (Stop) ends it at once. */
    suspend fun run() {
        try {
            execute()
        } finally {
            graph.speaker.stop()
            graph.logger.save(record)
        }
    }

    protected abstract suspend fun execute()

    protected fun s(@StringRes id: Int, vararg args: Any) = host.str(id, *args)

    protected fun say(text: String) = graph.speaker.say(text, lang)
    protected suspend fun sayAndWait(text: String) = graph.speaker.sayAndWait(text, lang)

    protected fun stopButton() = PanelButton(s(R.string.btn_stop), OverlayAction.Stop, BtnStyle.NEUTRAL)
    protected fun callButton() = PanelButton(s(R.string.btn_call), OverlayAction.CallFamily, BtnStyle.CALL)

    protected fun showThinking(text: String = s(R.string.thinking)) =
        host.show(Panel.Thinking(text, s(R.string.btn_stop)))

    protected fun showMessage(emoji: String, text: String, buttons: List<PanelButton>, danger: Boolean = false) =
        host.show(Panel.Message(emoji, text, buttons, danger))

    /** Waits for the elder to press one of [accepted] on our overlay. */
    protected suspend fun awaitAction(vararg accepted: OverlayAction): OverlayAction {
        while (true) {
            val a = actions.receive()
            if (accepted.isEmpty() || accepted.any { it == a } || (a is OverlayAction.Call && accepted.any { it is OverlayAction.Call })) return a
        }
    }

    protected fun drain() {
        while (events.tryReceive().isSuccess) { /* discard */ }
        while (actions.tryReceive().isSuccess) { /* discard */ }
    }

    /** Waits for the screen to change, then for it to go quiet (pages load, animations end). */
    protected suspend fun settle(waitForChangeMs: Long = 1500, quietMs: Long = 400, maxMs: Long = 3000) {
        withTimeoutOrNull(waitForChangeMs) {
            while (true) { if (events.receive() !is ScreenEvent.Clicked) break }
        }
        withTimeoutOrNull(maxMs) {
            while (withTimeoutOrNull(quietMs) { events.receive() } != null) { /* still changing */ }
        }
    }

    protected suspend fun awaitPackage(pkg: String, timeoutMs: Long = 6000): Boolean =
        withTimeoutOrNull(timeoutMs) {
            while (host.currentPackage() != pkg) delay(300)
            true
        } ?: false

    /** Shows "Shall I call your family?" with [reason], and calls if they say yes. */
    protected suspend fun offerFamily(emoji: String, reason: String) {
        showMessage(emoji, reason, listOf(callButton(), stopButton()))
        say(reason)
        if (awaitAction(OverlayAction.CallFamily, OverlayAction.Stop) == OverlayAction.CallFamily) callFamily()
    }

    /**
     * "Call cucu". For now this phones the first family contact. The Firestore help request
     * with a screen snapshot and remote pointer (DESIGN.md §8) is added with Firebase.
     */
    protected suspend fun callFamily(index: Int = 0) {
        val contact = graph.prefs.contacts.getOrNull(index)
        if (contact == null) {
            val text = s(R.string.no_contact)
            showMessage("📵", text, listOf(PanelButton(s(R.string.btn_ok), OverlayAction.Stop)))
            sayAndWait(text)
            awaitAction(OverlayAction.Stop)
            return
        }
        record.status = "called_family"
        record.steps += "call ${contact.name}"
        val text = s(R.string.calling, contact.name)
        showMessage("📞", text, emptyList())
        sayAndWait(text)
        val uri = Uri.parse("tel:" + contact.phone.filter { it.isDigit() || it == '+' })
        val action = if (host.hasPermission(Manifest.permission.CALL_PHONE)) Intent.ACTION_CALL else Intent.ACTION_DIAL
        host.startActivitySafely(Intent(action, uri))
        delay(800)
    }

    /**
     * "Read to me": explains what is on screen out loud (words + screenshot, so pictures and
     * videos are understood too), with Say again. [question] is what the elder asked about the
     * screen ("这张图是什么意思"), so the answer starts there; null = describe the whole screen.
     */
    protected suspend fun readScreenAloud(question: String? = null) {
        host.show(Panel.None) // Our own panel must not be in the screenshot.
        val snap = host.snapshot()
        if (snap == null || Safety.isBlockedScreen(snap)) {
            offerFamily("🔒", s(R.string.blocked)); return
        }
        val raw = readableText(snap, withDescriptions = true)
        // Taken before any panel of ours appears. Never for screens showing a password box or a code.
        val shot = if (graph.llm.available && !Safety.hasSecrets(snap)) host.screenshot() else null
        record.steps += if (shot != null) "screenshot ${shot.size / 1024} KB" else "words only"

        var speech = raw
        if (graph.llm.available && (raw.isNotBlank() || shot != null)) {
            showThinking(s(R.string.read_preparing))
            speech = try {
                withTimeout(40_000) { graph.llm.describeScreen(raw, snap.pkg, shot, lang, question) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                raw
            }
        }
        if (speech.isBlank()) {
            val t = s(R.string.read_nothing)
            showMessage("🔊", t, listOf(stopButton())); sayAndWait(t); return
        }
        record.status = "done"
        while (true) {
            showMessage("🔊", speech, listOf(
                PanelButton(s(R.string.btn_say_again), OverlayAction.SayAgain, BtnStyle.PRIMARY),
                stopButton(),
            ))
            sayAndWait(speech)
            if (awaitAction(OverlayAction.SayAgain, OverlayAction.Stop) != OverlayAction.SayAgain) return
        }
    }

    /** "Is this a scam?": checks the message on screen. Without AI it can warn, but never says "safe". */
    protected suspend fun checkScamOnScreen() {
        val snap = host.snapshot()
        if (snap == null || Safety.isBlockedScreen(snap)) { offerFamily("🔒", s(R.string.blocked)); return }
        val text = readableText(snap)
        if (text.isBlank()) {
            val t = s(R.string.read_nothing)
            showMessage("🛡️", t, listOf(stopButton())); sayAndWait(t); return
        }
        showThinking(s(R.string.scam_checking))
        val hits = ScamSignals.count(text)

        val ai = if (graph.llm.available) try {
            withTimeout(25_000) { graph.llm.checkScam(text, lang) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            null
        } else null

        // Our own word check can only make the answer more careful, never less.
        val verdict = when {
            ai?.verdict == "scam" -> "scam"
            ai?.verdict == "suspicious" || hits >= 2 -> "suspicious"
            ai?.verdict == "safe" && hits == 0 -> "safe"
            ai?.verdict == "safe" -> "suspicious"
            hits >= 1 -> "suspicious"
            else -> "unknown"
        }
        record.status = "done"
        record.steps += "verdict:$verdict hits:$hits ai:${ai?.verdict}"

        val (emoji, headline) = when (verdict) {
            "scam" -> "🚫" to s(R.string.scam_scam)
            "suspicious" -> "⚠️" to s(R.string.scam_suspicious)
            "safe" -> "✅" to s(R.string.scam_safe)
            else -> "🤔" to s(R.string.scam_unknown)
        }
        val reason = ai?.reason?.takeIf { it.isNotBlank() && verdict != "unknown" }
        val text2 = if (reason != null) "$headline\n\n$reason" else headline
        showMessage(emoji, text2, listOf(
            PanelButton(s(R.string.scam_ask_family), OverlayAction.CallFamily, BtnStyle.CALL),
            PanelButton(s(R.string.btn_ok), OverlayAction.Stop),
        ), danger = verdict == "scam")
        sayAndWait(text2)
        if (awaitAction(OverlayAction.CallFamily, OverlayAction.Stop) == OverlayAction.CallFamily) callFamily()
    }

    /** "I pressed wrong": go back one step at a time, calmly. Never undoes a sent message or a delete. */
    protected suspend fun goBackCalmly() {
        val start = s(R.string.wrong_start)
        showThinking(start)
        sayAndWait(start)
        while (true) {
            record.steps += "back"
            host.performer.back()
            settle()
            val ask = s(R.string.wrong_done)
            showMessage("🙂", ask, listOf(
                PanelButton(s(R.string.btn_ok_now), OverlayAction.Yes, BtnStyle.PRIMARY),
                PanelButton(s(R.string.btn_back_more), OverlayAction.BackMore),
                callButton(),
            ))
            say(ask)
            when (awaitAction(OverlayAction.Yes, OverlayAction.BackMore, OverlayAction.CallFamily)) {
                OverlayAction.Yes -> { record.status = "done"; sayAndWait(s(R.string.its_okay)); return }
                OverlayAction.CallFamily -> { callFamily(); return }
                else -> Unit
            }
        }
    }

    /**
     * "Call family". With [name] ("阿明"), calls the family member whose name matches;
     * otherwise shows big buttons with each family member's name.
     */
    protected suspend fun callFamilyByName(name: String?) {
        val contacts = graph.prefs.contacts
        if (contacts.isEmpty()) { callFamily(); return }
        val wanted = name?.trim()?.lowercase()?.takeIf { it.isNotEmpty() }
        val matches = if (wanted == null) emptyList() else contacts.withIndex().filter { (_, c) -> QuickIntent.sameName(c.name, wanted) }
        if (matches.size == 1 || contacts.size == 1) {
            callFamily(matches.singleOrNull()?.index ?: 0)
            return
        }
        val ask = s(R.string.call_choose)
        showMessage("📞", ask, contacts.mapIndexed { i, c ->
            PanelButton("📞  ${c.name}", OverlayAction.Call(i), BtnStyle.CALL)
        } + stopButton())
        say(ask)
        val a = awaitAction(OverlayAction.Call(0), OverlayAction.Stop)
        if (a is OverlayAction.Call) callFamily(a.index)
    }

    /**
     * Visible text on screen in reading order (top to bottom, left to right), secrets removed.
     * With [withDescriptions], nodes without text give their content description instead:
     * apps like YouTube and Facebook put video titles, channels and post text only there.
     */
    protected fun readableText(snap: ScreenSnapshot, withDescriptions: Boolean = false): String {
        val seen = HashSet<String>()
        return snap.nodes
            .filter { !com.cucutech.safety.Safety.isSecretField(it) }
            .sortedWith(compareBy<ScreenNode>({ it.bounds[1] / 24 }, { it.bounds[0] }))
            .mapNotNull { n -> n.text?.trim()?.ifBlank { null } ?: if (withDescriptions) n.desc?.trim() else null }
            .filter { it.length > 1 && seen.add(it) }
            .joinToString("\n")
            .take(3000)
    }
}
