package com.cucutech.session

import android.app.SearchManager
import android.content.Intent
import android.graphics.Rect
import android.net.Uri
import android.os.SystemClock
import android.util.Log
import com.cucutech.AppGraph
import com.cucutech.R
import com.cucutech.ai.GoalKind
import com.cucutech.ai.PlanRequest
import com.cucutech.overlay.BtnStyle
import com.cucutech.overlay.Choice
import com.cucutech.overlay.Gesture
import com.cucutech.overlay.Highlight
import com.cucutech.overlay.OverlayAction
import com.cucutech.overlay.Panel
import com.cucutech.overlay.PanelButton
import com.cucutech.pick
import com.cucutech.recipe.Recipe
import com.cucutech.recipe.RecipeStep
import com.cucutech.recipe.TargetMatcher
import com.cucutech.recipe.TargetSpec
import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot
import com.cucutech.service.HelperCommand
import com.cucutech.voice.Heard
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.selects.select
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Base for tasks that guide the elder one step at a time on the real screen: the help session,
 * and learning or repeating a skill (skill/). Holds the shared pieces: show one instruction and
 * wait (or press it for them), check it worked, confirm deletes and spending, run the AI planner,
 * and say how it ended. Moved here unchanged from HelpSession (29 Nov) so skills can reuse them.
 */
abstract class GuidedTask(host: HelperHost, graph: AppGraph, kind: String) : HelperTask(host, graph, kind) {

    /** True while learning or repeating a skill: the planner never sees what was typed in boxes. */
    protected open val hideTypedText: Boolean = false

    /** How a whole session (or a planner run) ended. */
    protected sealed interface Outcome {
        data class Done(val say: String?) : Outcome
        data object Escalate : Outcome
        data object NotSure : Outcome
        data object Blocked : Outcome
        data object NotInstalled : Outcome
        data object AiError : Outcome
        data object Cancelled : Outcome
        /** The planner did its steps and hands back to the recipe. */
        data object Progressed : Outcome
        /** Finished with nothing more to say (e.g. the elder is now reading Google's results). */
        data object Ended : Outcome
    }

    /** What happened while one instruction was on screen. */
    protected sealed interface StepResult {
        data class UserDid(val label: String?) : StepResult
        data object DoIt : StepResult
        data object Escalate : StepResult
        /** The screen changed and the target is gone: work out the step again. */
        data object Replan : StepResult
        data object NoTarget : StepResult
    }

    protected data class StepUi(
        val say: String,
        val gesture: Gesture,
        val canDoIt: Boolean,
        val needsDone: Boolean = false,
        val ring: Boolean = true,
        val acceptAnyClick: Boolean = false,
        val acceptScroll: Boolean = false,
        /** What the screen shows once the step worked. Seeing it appear counts as the elder doing the step. */
        val expect: TargetSpec? = null,
        /** A ring drawn at a fixed place (an advert's ✕ found on a screenshot has no node to follow). */
        val fixedRing: Rect? = null,
    )

    // ---------------------------------------------------------------- AI PLANNER

    protected suspend fun runPlanner(goal: String, hint: String?, maxSteps: Int): Outcome {
        val history = ArrayList<String>()
        val memory = StepMemory()
        var doneWhen: String? = null
        var invalid = 0
        var warnings = 0
        var steps = 0
        while (steps < maxSteps) {
            val snap = host.snapshot() ?: return Outcome.NotSure
            if (Safety.isBlockedScreen(snap)) return Outcome.Blocked
            showThinking()

            val plan = try {
                withTimeout(40_000) { graph.llm.planStep(PlanRequest(goal, lang, if (hideTypedText) snap.toJsonHidingTyped() else snap.toJson(), history, hint, doneWhen)) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "Planner call failed", e)
                return Outcome.AiError
            }
            // The finish line is fixed on the first answer, so the AI cannot keep moving it.
            if (doneWhen == null) doneWhen = plan.doneWhen?.takeIf { it.isNotBlank() }
            Log.i(TAG, "plan: ${plan.action} target=${plan.target} conf=${plan.confidence} why=${plan.why} | done_when=$doneWhen")

            when (val v = PlanValidator.validate(plan, snap)) {
                is PlanValidator.Verdict.Finished -> return Outcome.Done(v.say.ifBlank { null })
                PlanValidator.Verdict.NotSure -> return Outcome.NotSure
                PlanValidator.Verdict.Blocked -> return Outcome.Blocked
                is PlanValidator.Verdict.Invalid -> {
                    record.steps += "ai-invalid:${v.reason}"
                    history += "Your last answer was rejected (${v.reason}). Choose again."
                    if (++invalid >= 2) return Outcome.NotSure
                }
                is PlanValidator.Verdict.Ok -> {
                    val label = v.node?.let { snap.labelOf(it.id) } ?: plan.app
                    val what = "${plan.action}${label?.let { " \"$it\"" } ?: ""}${plan.text?.let { " text \"$it\"" } ?: ""}"

                    // Loop guard: the AI does not get to press the same thing over and over.
                    when (memory.check(plan.action, label, plan.text)) {
                        StepMemory.Check.WARN -> {
                            record.steps += "ai-repeat:${plan.action}"
                            Log.i(TAG, "repeat blocked: $what")
                            history += "You chose $what again, but it was already done. Do not repeat it. " +
                                "If the screen matches done_when, answer done; otherwise choose a different step."
                            if (++warnings >= 3) return askIfDone()
                            continue
                        }
                        StepMemory.Check.ASK_ELDER -> return askIfDone()
                        StepMemory.Check.NEW -> {}
                    }

                    steps++
                    record.steps += "ai:${plan.action}"
                    stepNote = null
                    val before = fingerprint(snap)
                    when (val r = executePlan(v, snap)) {
                        StepResult.Escalate -> return Outcome.Escalate
                        null -> return Outcome.Cancelled
                        else -> {
                            memory.record(plan.action, label, plan.text)
                            val after = host.snapshot()?.let { fingerprint(it) }
                            val changed = if (after != null && after == before) "the screen did NOT change" else "the screen changed"
                            history += "$what — ${r.javaClass.simpleName} — $changed${stepNote?.let { "; $it" } ?: ""}"
                        }
                    }
                }
            }
        }
        return if (hint != null) Outcome.Progressed else Outcome.NotSure
    }

    /** Extra facts about the last step for the AI (e.g. "Enter could not be pressed"). */
    protected var stepNote: String? = null

    protected fun fingerprint(snap: ScreenSnapshot) = StepMemory.fingerprint(snap.pkg, snap.nodes.map { it.label })

    /** The AI keeps wanting to repeat itself: probably finished. Ask the elder instead of guessing. */
    protected suspend fun askIfDone(): Outcome {
        val text = s(R.string.ask_is_done)
        showMessage("🙂", text, yesNoButtons() + callButton())
        say(text)
        return when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> Outcome.Done(null)
            OverlayAction.CallFamily -> Outcome.Escalate
            else -> Outcome.NotSure
        }
    }

    /** Runs one validated planner step. Returns null if the elder said No to a confirmation. */
    protected suspend fun executePlan(v: PlanValidator.Verdict.Ok, snap: ScreenSnapshot): StepResult? {
        val p = v.plan
        val doIt = graph.prefs.doItAllowed
        when (p.action) {
            "back", "home" -> {
                showThinking(p.say); say(p.say)
                if (p.action == "back") host.performer.back() else host.performer.home()
                settle()
                return StepResult.UserDid(null)
            }
            "open_app" -> {
                val app = p.app ?: return StepResult.NoTarget
                showThinking(p.say); say(p.say)
                if (!host.launchApp(app)) return StepResult.NoTarget
                awaitPackage(app); settle()
                return StepResult.UserDid(null)
            }
            "wait_user" -> return interactive(
                StepUi(p.say, Gesture.NONE, canDoIt = false, needsDone = true, ring = false, acceptAnyClick = true), null,
            ).also { if (it is StepResult.UserDid) settle() }
            "scroll_down", "scroll_up" -> {
                val forward = p.action == "scroll_down"
                val ui = StepUi(p.say, if (forward) Gesture.SWIPE_UP else Gesture.SWIPE_DOWN, canDoIt = doIt, ring = false, acceptScroll = true)
                val r = interactive(ui, null)
                if (r == StepResult.DoIt) {
                    record.usedDoIt = true
                    val live = p.target?.let { snap.liveNode(it) }
                    host.performer.scroll(live, forward, host.screenWidth, host.screenHeight)
                }
                settle()
                return r
            }
            "type_text" -> {
                val node = v.node ?: return StepResult.NoTarget
                val text = p.text ?: return StepResult.NoTarget
                showMessage("✍️", s(R.string.confirm_type, text), yesNoButtons())
                say(s(R.string.confirm_type, text))
                if (awaitAction(OverlayAction.Yes, OverlayAction.No) != OverlayAction.Yes) return null
                record.usedDoIt = true
                val live = snap.liveNode(node.id)
                val typed = live != null && host.performer.setText(live, text)
                if (!typed) {
                    stepNote = "typing did not work in that box"
                } else if (p.submit) {
                    delay(300)
                    if (!host.performer.pressEnter(live)) {
                        stepNote = "the text is typed but Enter could not be pressed: tap the search button or a matching suggestion"
                    }
                }
                settle()
                return StepResult.UserDid(null)
            }
            else -> { // tap, long_press
                val node = v.node ?: return StepResult.NoTarget
                if (v.destructive && !confirmDestructive(snap.labelOf(node.id))) return null
                if (v.spending && !confirmSpending()) return null
                val key = NodeKey.of(node)
                val locator: (ScreenSnapshot) -> List<ScreenNode> = { key.find(it) }
                val gesture = if (p.action == "long_press") Gesture.LONG_PRESS else Gesture.TAP
                // Money is spent only by the elder's own finger: no "Do it" button for these.
                val r = interactive(StepUi(p.say, gesture, canDoIt = doIt && !v.spending), locator)
                when (r) {
                    is StepResult.UserDid -> settle()
                    StepResult.DoIt -> { doIt(p.action, locator); settle() }
                    else -> {}
                }
                return r
            }
        }
    }

    // ---------------------------------------------------------------- SHOW, WAIT, ACT

    /**
     * Shows one instruction and waits for the elder. With a [locator], the glowing circle
     * follows the target as the screen moves, and taps elsewhere are handled gently.
     */
    protected suspend fun interactive(ui: StepUi, locator: ((ScreenSnapshot) -> List<ScreenNode>)?): StepResult {
        drain()
        var targets: List<ScreenNode> = emptyList()
        var ringRect: Rect? = null

        // Some apps (WhatsApp's chat list) never report a long press, so we would wait forever.
        // Watch the screen too: when the step's result appears, the elder did it. Only a change
        // counts: if the result is already on screen at the start (a chat preview saying
        // "deleted" matches "Delete"), we rely on click events alone.
        val expect = ui.expect
        val watchExpect = expect != null && host.snapshot()?.let { !TargetMatcher.satisfied(expect, it) } == true
        var reached: StepResult? = null

        fun refresh(): Boolean {
            if (locator == null && !watchExpect) return true
            val snap = host.snapshot() ?: return locator == null
            if (watchExpect && TargetMatcher.satisfied(expect!!, snap)) {
                val picked = locator?.invoke(snap)?.firstOrNull { it.selected }?.let { snap.labelOf(it.id) }
                Log.i(TAG, "step result seen on screen without a matching click (picked=$picked)")
                reached = StepResult.UserDid(picked)
                return true
            }
            if (locator == null) return true
            if (Safety.isBlockedScreen(snap)) return false
            targets = locator(snap)
            ringRect = targets.firstOrNull()?.let { snap.tapArea(it.id) }
            return targets.isNotEmpty()
        }

        fun render() {
            val ring = ui.fixedRing ?: ringRect
            val highlight = when {
                ui.gesture == Gesture.SWIPE_UP || ui.gesture == Gesture.SWIPE_DOWN ->
                    Highlight(Rect(0, 0, host.screenWidth, host.screenHeight), ui.gesture)
                ui.ring && ring != null -> Highlight(ring, ui.gesture)
                else -> null
            }
            // A first guess for where the card goes; OverlayController refines it once the card is
            // measured (CardPlacement). With no target the top leaves the app's content visible, except
            // for swipes: the card goes to the bottom so the elder sees the top of the page and the hand.
            val swipe = ui.gesture == Gesture.SWIPE_UP || ui.gesture == Gesture.SWIPE_DOWN
            val atTop = if (swipe) false else ring?.let { it.centerY() > host.screenHeight / 2 } ?: true
            val buttons = buildList {
                add(PanelButton(s(R.string.btn_say_again), OverlayAction.SayAgain))
                if (ui.needsDone) add(PanelButton(s(R.string.btn_done_step), OverlayAction.DoneStep, BtnStyle.PRIMARY))
                if (ui.canDoIt) add(PanelButton(s(R.string.btn_do_it), OverlayAction.DoIt, BtnStyle.PRIMARY))
                add(callButton())
                add(stopButton())
            }
            host.show(Panel.Step(ui.say, s(R.string.helping_badge), ui.gesture, atTop, buttons), highlight)
        }

        if (!refresh()) return StepResult.NoTarget
        reached?.let { return it }
        render()
        say(ui.say)

        var timeouts = 0
        while (true) {
            val ev: Any? = withTimeoutOrNull(STEP_TIMEOUT_MS) {
                select<Any> {
                    events.onReceive { it }
                    actions.onReceive { it }
                }
            }
            when (ev) {
                null -> {
                    // No event at all: still look whether the step got done.
                    refresh(); reached?.let { return it }
                    timeouts++
                    if (timeouts >= 2) {
                        offerHelp(ui.canDoIt)?.let { return it }
                        timeouts = 0
                        refresh(); reached?.let { return it }
                        render()
                    }
                    say(ui.say)
                }
                is ScreenEvent.Clicked -> {
                    if (locator == null) {
                        if (ui.acceptAnyClick) return StepResult.UserDid(ev.label)
                        continue
                    }
                    if (matches(ev, targets, ui.gesture)) return StepResult.UserDid(ev.label)
                    // A tap somewhere else. Be gentle: if the target is still here, point again.
                    delay(700)
                    if (refresh()) {
                        reached?.let { return it }
                        render()
                        say(s(R.string.step_wrong_tap))
                    } else {
                        return StepResult.Replan
                    }
                }
                is ScreenEvent.Scrolled -> {
                    if (ui.acceptScroll) return StepResult.UserDid(null)
                    if (locator != null) {
                        delay(250)
                        if (refresh()) { reached?.let { return it }; render() }
                    }
                }
                is ScreenEvent.Changed -> {
                    if (locator != null || watchExpect) {
                        delay(250)
                        if (refresh()) { reached?.let { return it }; render() } else {
                            delay(600)
                            if (!refresh()) return StepResult.Replan
                            reached?.let { return it }
                            render()
                        }
                    }
                }
                OverlayAction.SayAgain -> say(ui.say)
                OverlayAction.DoIt -> if (ui.canDoIt) return StepResult.DoIt
                OverlayAction.DoneStep -> return StepResult.UserDid(null)
                OverlayAction.CallFamily -> return StepResult.Escalate
            }
        }
    }

    /** Did this click land on the target? Compares positions, since rows contain their text. */
    protected fun matches(ev: ScreenEvent.Clicked, targets: List<ScreenNode>, gesture: Gesture): Boolean {
        if (gesture == Gesture.LONG_PRESS && !ev.long) return false
        val b = ev.bounds
        return targets.any { t ->
            val r = t.rect
            when {
                b != null && !b.isEmpty -> r.contains(b.centerX(), b.centerY()) || b.contains(r.centerX(), r.centerY())
                ev.viewId != null && ev.viewId == t.viewId -> true
                else -> ev.label != null && ev.label == t.label
            }
        }
    }

    /** After two silent timeouts: "Shall I press it for you, or call your family?" */
    protected suspend fun offerHelp(canDoIt: Boolean): StepResult? {
        val text = s(R.string.step_offer_help)
        val buttons = buildList {
            if (canDoIt) add(PanelButton(s(R.string.btn_do_it), OverlayAction.DoIt, BtnStyle.PRIMARY))
            add(callButton())
            add(PanelButton(s(R.string.btn_keep_trying), OverlayAction.KeepTrying))
        }
        showMessage("🙂", text, buttons)
        say(text)
        return when (awaitAction(OverlayAction.DoIt, OverlayAction.CallFamily, OverlayAction.KeepTrying)) {
            OverlayAction.DoIt -> StepResult.DoIt
            OverlayAction.CallFamily -> StepResult.Escalate
            else -> null
        }
    }

    /** Do-it mode: show where we are pressing, then press it. */
    protected suspend fun doIt(action: String, locator: (ScreenSnapshot) -> List<ScreenNode>): Boolean {
        record.usedDoIt = true
        val snap = host.snapshot() ?: return false
        val node = locator(snap).firstOrNull() ?: return false
        if (Safety.isSecretField(node) || Safety.isBlockedScreen(snap)) return false
        if (Safety.looksLikeSpending(snap.labelOf(node.id))) return false // Second fence: never pay for them.
        val text = s(R.string.doing_it)
        val gesture = if (action == "long_press") Gesture.LONG_PRESS else Gesture.TAP
        host.show(Panel.Thinking(text, s(R.string.btn_stop)), Highlight(node.rect, gesture))
        say(text)
        delay(900)
        val live = snap.liveNode(node.id)
        val ok = if (action == "long_press") host.performer.longPress(live, node.rect) else host.performer.tap(live, node.rect)
        drain()
        return ok
    }

    protected suspend fun verify(expect: TargetSpec?): Boolean {
        settle()
        if (expect == null) return true
        return withTimeoutOrNull(4000) {
            var ok = false
            while (!ok) {
                val snap = host.snapshot()
                ok = snap != null && TargetMatcher.satisfied(expect, snap)
                if (!ok) delay(400)
            }
            true
        } ?: false
    }

    protected fun yesNoButtons() = listOf(
        PanelButton(s(R.string.btn_yes), OverlayAction.Yes, BtnStyle.PRIMARY),
        PanelButton(s(R.string.btn_no), OverlayAction.No),
    )

    /** Anything that books, orders or pays asks first; then the elder presses it themselves. */
    protected suspend fun confirmSpending(): Boolean {
        val text = s(R.string.confirm_spending)
        showMessage("💰", text, listOf(
            PanelButton(s(R.string.btn_yes), OverlayAction.Yes, BtnStyle.PRIMARY),
            PanelButton(s(R.string.btn_no), OverlayAction.No, BtnStyle.NEUTRAL),
            callButton(),
        ))
        say(text)
        return when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> { record.steps += "spending-confirmed"; true }
            else -> false
        }
    }

    /** Anything that deletes asks first, with a big Yes / No and what will go (IDEAS.md §6.5). */
    protected suspend fun confirmDestructive(what: String?): Boolean {
        val text = if (what.isNullOrBlank()) s(R.string.confirm_destructive_generic) else s(R.string.confirm_destructive, what)
        showMessage("⚠️", text, listOf(
            PanelButton(s(R.string.btn_yes_delete), OverlayAction.Yes, BtnStyle.DANGER),
            PanelButton(s(R.string.btn_no), OverlayAction.No, BtnStyle.NEUTRAL),
        ), danger = true)
        say(text)
        return awaitAction(OverlayAction.Yes, OverlayAction.No) == OverlayAction.Yes
    }

    // ---------------------------------------------------------------- DONE

    protected suspend fun finish(outcome: Outcome) {
        when (outcome) {
            is Outcome.Done -> {
                record.status = "done"
                val text = outcome.say ?: s(R.string.done_well)
                showMessage("🎉", text, listOf(PanelButton(s(R.string.btn_ok), OverlayAction.Stop, BtnStyle.PRIMARY)))
                sayAndWait(text)
                withTimeoutOrNull(5000) { awaitAction(OverlayAction.Stop) }
            }
            Outcome.Escalate -> callFamily()
            Outcome.NotSure, Outcome.Progressed -> { record.status = "not_sure"; offerFamily("🤔", s(R.string.not_sure)) }
            Outcome.Blocked -> { record.status = "blocked"; offerFamily("🔒", s(R.string.blocked)) }
            Outcome.NotInstalled -> { record.status = "not_installed"; offerFamily("📱", s(R.string.not_installed)) }
            Outcome.AiError -> { record.status = "ai_error"; offerFamily("😥", s(R.string.ai_error)) }
            Outcome.Ended -> {}
            Outcome.Cancelled -> {
                record.status = "cancelled"
                val text = s(R.string.stopped)
                showThinking(text)
                sayAndWait(text)
            }
        }
    }

    /**
     * "Say it, I'll write it": listens for what goes in a box, reads it back ("I'll write: …. Is that
     * okay?") and returns it after Yes. Null if nothing was heard, voice does not work, or they said No.
     */
    protected suspend fun listenForText(prompt: String): String? {
        if (!graph.stt.isAvailable()) return null
        host.show(Panel.Listening(prompt, stopLabel = s(R.string.btn_stop)))
        sayAndWait(prompt)
        var partial: String? = null
        val heard = withTimeoutOrNull(15_000) {
            graph.stt.listen(lang) { p ->
                partial = p
                host.show(Panel.Listening(prompt, heard = p, stopLabel = s(R.string.btn_stop)))
            }
        }
        val text = (heard?.best ?: partial)?.trim().orEmpty()
        if (text.isEmpty()) return null
        val check = s(R.string.confirm_type, text)
        showMessage("✍️", check, yesNoButtons())
        say(check)
        return if (awaitAction(OverlayAction.Yes, OverlayAction.No) == OverlayAction.Yes) text else null
    }

    companion object {
        private const val TAG = "GuidedTask"
        const val STEP_TIMEOUT_MS = 20_000L
        const val MAX_PLANNER_STEPS = 15
    }
}
