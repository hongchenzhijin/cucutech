package com.cucutech.skill

import android.util.Log
import com.cucutech.AppGraph
import com.cucutech.R
import com.cucutech.overlay.BtnStyle
import com.cucutech.overlay.Gesture
import com.cucutech.overlay.Highlight
import com.cucutech.overlay.OverlayAction
import com.cucutech.overlay.Panel
import com.cucutech.overlay.PanelButton
import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot
import com.cucutech.session.HelperHost
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.withTimeoutOrNull

/**
 * "Do it again" for a learned [Skill] (DESIGN.md §20), and "Fill this form for me".
 *
 * Repeating: one card says what CucuTech will do ("Do it for me" or "Show me how"), then it opens
 * the page and goes through the steps. Presses: done for them with the button shown first, or circled
 * for the elder to press (Show me how, or family turned Do-it off). Boxes: the remembered answer is
 * written in; answers that change (date, reason for visit) are asked: same as last time, say a new
 * one, or write it yourself. Choices (a date, a time slot): the elder presses them. The last button
 * that sends the form: always the elder's own press, after checking. If a step cannot be found
 * twice in a row, the page has probably changed: offer to learn it again.
 *
 * Filling a form ([fillForm]): the empty boxes on screen are matched to what CucuTech knows (family's
 * "My details", answers from learned forms). The AI may help match the box labels, but never sees
 * the answers; nothing is written before the elder says Yes, and nothing is sent.
 */
class SkillSession private constructor(
    host: HelperHost,
    graph: AppGraph,
    private val skill: Skill?,
    kind: String,
) : SkillTask(host, graph, kind) {

    companion object {
        fun replay(host: HelperHost, graph: AppGraph, skill: Skill) = SkillSession(host, graph, skill, "skill")
        fun fillForm(host: HelperHost, graph: AppGraph) = SkillSession(host, graph, null, "fill_form")

        private const val TAG = "SkillSession"
        /** Scrolls down, then up past the start, looking for the next button or box. */
        private const val SCROLLS_DOWN = 3
        private const val SCROLLS_UP = 6
    }

    private enum class Step { DONE, BY_HAND, ESCALATE, CANCELLED }

    override suspend fun execute() {
        val outcome = try {
            if (skill != null) replay(skill) else fillForm()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Skill failed", e)
            Outcome.AiError
        }
        finish(outcome)
    }

    // ---------------------------------------------------------------- repeat a skill

    private suspend fun replay(skill: Skill): Outcome {
        record.goalText = skill.title
        val remembered = rememberedList(skill)
        val text = buildString {
            append(s(R.string.skill_intro, skill.title))
            if (remembered.isNotEmpty()) append("\n\n").append(s(R.string.learn_fills)).append('\n').append(remembered)
        }
        showMessage("🧠", text, listOf(
            PanelButton(s(R.string.btn_do_for_me), OverlayAction.Yes, BtnStyle.PRIMARY),
            PanelButton(s(R.string.btn_show_me), OverlayAction.ShowMe),
            callButton(),
            stopButton(),
        ))
        say(s(R.string.skill_intro, skill.title))
        // "Show me how" = circles only, so the elder learns to do it alone. Family's Do-it switch wins.
        val auto = when (awaitAction(OverlayAction.Yes, OverlayAction.ShowMe, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> graph.prefs.doItAllowed
            OverlayAction.ShowMe -> false
            else -> return Outcome.Escalate
        }
        record.steps += if (auto) "mode:do" else "mode:show"
        if (!openStart(skill)) return Outcome.NotInstalled

        val steps = skill.steps.toMutableList()
        var byHand = 0
        for ((i, step) in skill.steps.withIndex()) {
            record.steps += "skill:${step.kind.name.lowercase()}"
            val result = when (step.kind) {
                StepKind.TAP -> tap(step, auto)
                StepKind.FILL -> fill(step)?.let { (r, value) -> if (value != null) steps[i] = step.copy(value = value); r } ?: Step.DONE
                StepKind.CHOOSE -> choose(step)
                StepKind.SUBMIT -> submit(step)
            }
            when (result) {
                Step.DONE -> byHand = 0
                Step.BY_HAND -> if (++byHand >= 2) return offerRelearn(skill)
                Step.ESCALATE -> return Outcome.Escalate
                Step.CANCELLED -> return Outcome.Cancelled
            }
        }
        record.status = "done"
        graph.skills.save(skill.copy(steps = steps, lastUsedAt = System.currentTimeMillis(), timesUsed = skill.timesUsed + 1))
        return Outcome.Done(s(R.string.skill_done))
    }

    private suspend fun tap(step: SkillStep, auto: Boolean): Step {
        findOnPage { SkillTarget.findAll(step, it).firstOrNull() } ?: return byHand(step.label)
        val locator: (ScreenSnapshot) -> List<ScreenNode> = { SkillTarget.findAll(step, it).take(1) }
        val label = step.label.orEmpty()
        if (Safety.looksDestructive(label) && !confirmDestructive(label)) return Step.CANCELLED
        // Anything that books or pays is the elder's own press (D22), even in the middle of a skill.
        val spending = Safety.looksLikeSpending(label)
        val action = if (step.long) "long_press" else "tap"
        if (auto && !spending && doIt(action, locator)) { settle(); return Step.DONE }
        val gesture = if (step.long) Gesture.LONG_PRESS else Gesture.TAP
        val say = if (label.isBlank()) s(R.string.skill_press_circled) else s(R.string.skill_press, label)
        val ui = StepUi(say, gesture, canDoIt = graph.prefs.doItAllowed && !spending)
        return when (interactive(ui, locator)) {
            StepResult.Escalate -> Step.ESCALATE
            StepResult.DoIt -> { doIt(action, locator); settle(); Step.DONE }
            else -> { settle(); Step.DONE }
        }
    }

    /** Writes one answer. Returns the result and the answer used (kept as "last time" for next time). */
    private suspend fun fill(step: SkillStep): Pair<Step, String?>? {
        val key = step.field ?: return null
        val name = boxName(step.concept, key)
        findField(key) ?: return byHand(name) to null
        var value = step.value.orEmpty()
        if (step.askEachTime) {
            when (val a = askValue(step, name)) {
                null -> return writeYourself(key, name)
                "" -> return Step.ESCALATE to null
                else -> value = a
            }
        }
        if (value.isBlank()) return Step.DONE to null
        if (!write(key, value, name)) return writeYourself(key, name)
        return Step.DONE to value
    }

    /** "Same as last time / Say a new one / I'll write it myself". Null = write it yourself, "" = call family. */
    private suspend fun askValue(step: SkillStep, name: String): String? {
        val last = step.value.orEmpty()
        val text = if (last.isNotBlank()) s(R.string.skill_ask_value, name, shown(last, step.sensitive)) else s(R.string.skill_ask_new, name)
        val canSpeak = graph.stt.isAvailable()
        showMessage("✍️", text, buildList {
            if (last.isNotBlank()) add(PanelButton(s(R.string.btn_same), OverlayAction.Yes, BtnStyle.PRIMARY))
            if (canSpeak) add(PanelButton(s(R.string.btn_say_new), OverlayAction.SayIt, if (last.isBlank()) BtnStyle.PRIMARY else BtnStyle.NEUTRAL))
            add(PanelButton(s(R.string.btn_write_myself), OverlayAction.WriteMyself))
            add(callButton())
        })
        say(if (last.isNotBlank() && !step.sensitive) text else s(R.string.skill_ask_new, name))
        return when (awaitAction(OverlayAction.Yes, OverlayAction.SayIt, OverlayAction.WriteMyself, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> last
            OverlayAction.SayIt -> listenForText(s(R.string.skill_say_value, name))
            OverlayAction.CallFamily -> ""
            else -> null
        }
    }

    /** Shows which box and writes in it. False if the box would not take the words. */
    private suspend fun write(key: FieldKey, value: String, name: String): Boolean {
        val snap = host.snapshot() ?: return false
        val field = FieldFinder.find(key, snap) ?: return false
        host.show(Panel.Watching(s(R.string.skill_writing, name), listOf(stopButton())), Highlight(field.node.rect, Gesture.NONE))
        say(s(R.string.skill_writing, name)) // The box's name only: answers such as an IC number are never read out.
        delay(700)
        val live = snap.liveNode(field.node.id) ?: return false
        record.usedDoIt = true
        if (!host.performer.setText(live, value)) return false
        delay(300)
        return true
    }

    /** The box did not take our words (or the elder prefers to): circle it and wait for "I've done it". */
    private suspend fun writeYourself(key: FieldKey, name: String): Pair<Step, String?> {
        val ring = host.snapshot()?.let { FieldFinder.find(key, it) }?.node?.rect
        val ui = StepUi(s(R.string.skill_write_yourself, name), Gesture.TAP, canDoIt = false, needsDone = true, fixedRing = ring)
        if (interactive(ui, null) == StepResult.Escalate) return Step.ESCALATE to null
        val typed = host.snapshot()?.let { FieldFinder.find(key, it) }?.value
        return Step.DONE to typed
    }

    private suspend fun choose(step: SkillStep): Step {
        val ui = StepUi(s(R.string.skill_choose, step.label.orEmpty()), Gesture.NONE, canDoIt = false, needsDone = true, ring = false)
        return if (interactive(ui, null) == StepResult.Escalate) Step.ESCALATE else { settle(); Step.DONE }
    }

    /** The button that sends the form: circled, and only ever pressed by the elder after checking. */
    private suspend fun submit(step: SkillStep): Step {
        findOnPage { SkillTarget.findAll(step, it).firstOrNull() } ?: return byHand(step.label)
        val locator: (ScreenSnapshot) -> List<ScreenNode> = { SkillTarget.findAll(step, it).take(1) }
        val ui = StepUi(s(R.string.skill_submit, step.label.orEmpty()), Gesture.TAP, canDoIt = false)
        return if (interactive(ui, locator) == StepResult.Escalate) Step.ESCALATE else { settle(); Step.DONE }
    }

    /** The step is not on the page: the elder does it by hand and says when. */
    private suspend fun byHand(what: String?): Step {
        record.steps += "skill:not-found"
        val say = if (what.isNullOrBlank()) s(R.string.skill_missing_plain) else s(R.string.skill_missing, what)
        val ui = StepUi(say, Gesture.NONE, canDoIt = false, needsDone = true, ring = false)
        return if (interactive(ui, null) == StepResult.Escalate) Step.ESCALATE else { settle(); Step.BY_HAND }
    }

    private suspend fun offerRelearn(skill: Skill): Outcome {
        val text = s(R.string.skill_changed)
        showMessage("🤔", text, listOf(
            PanelButton(s(R.string.btn_learn_yes), OverlayAction.Yes, BtnStyle.PRIMARY),
            PanelButton(s(R.string.btn_no), OverlayAction.No),
            callButton(),
        ))
        say(text)
        return when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> { next = LearnSession(host, graph, skill.title, relearn = skill); record.status = "handed_off"; Outcome.Ended }
            OverlayAction.CallFamily -> Outcome.Escalate
            else -> Outcome.NotSure
        }
    }

    private suspend fun findField(key: FieldKey): FieldFinder.Field? {
        var found: FieldFinder.Field? = null
        findOnPage { snap -> FieldFinder.find(key, snap)?.also { found = it }?.node }
        return found
    }

    /**
     * Waits for the page, then scrolls down (and back up past the start) until [find] sees it.
     * Our panels are hidden while scrolling, so a swipe can never land on them.
     */
    private suspend fun findOnPage(find: (ScreenSnapshot) -> ScreenNode?): ScreenNode? {
        val scrolls = List(SCROLLS_DOWN) { true } + List(SCROLLS_UP) { false }
        for (attempt in 0..scrolls.size) {
            val found = withTimeoutOrNull(if (attempt == 0) 4000L else 1500L) {
                var n: ScreenNode? = null
                while (n == null) {
                    val snap = host.snapshot()
                    if (snap != null && !Safety.isBlockedScreen(snap)) n = find(snap)
                    if (n == null) delay(400)
                }
                n
            }
            if (found != null) return found
            if (attempt == scrolls.size) break
            if (attempt == 0) record.steps += "skill:scroll"
            host.show(Panel.Watching(s(R.string.skill_looking), listOf(stopButton())))
            val snap = host.snapshot() ?: continue
            val page = snap.nodes.filter { it.scroll }.maxByOrNull { (it.bounds[2] - it.bounds[0]).toLong() * (it.bounds[3] - it.bounds[1]) }
            host.performer.scroll(page?.let { snap.liveNode(it.id) }, scrolls[attempt], host.screenWidth, host.screenHeight)
            settle(waitForChangeMs = 800, quietMs = 300, maxMs = 1500)
        }
        return null
    }

    // ---------------------------------------------------------------- fill the form on screen

    private suspend fun fillForm(): Outcome {
        record.goalText = s(R.string.fill_title)
        host.show(Panel.None) // Read the form, not our panel.
        delay(300)
        val snap = host.snapshot() ?: return Outcome.NotSure
        if (Safety.isBlockedScreen(snap)) return Outcome.Blocked
        val known = graph.skills.knownAnswers()
        if (known.isEmpty()) return tell("🙂", s(R.string.fill_none_known))

        val empty = FieldFinder.fields(snap).filter { it.value == null }
        val concepts = HashMap<Int, String>() // box id → detail
        for (f in empty) FieldConcepts.conceptOf(f.key.label ?: f.key.hint)?.let { concepts[f.node.id] = it }
        val unknown = empty.filter { it.node.id !in concepts }.mapNotNull { f -> (f.key.label ?: f.key.hint)?.let { f to it } }
        if (unknown.isNotEmpty() && graph.llm.available) {
            showThinking()
            // Only the box labels and the detail NAMES go to the AI; the answers stay on the phone.
            val matched = try {
                withTimeout(20_000) { graph.llm.matchFields(unknown.map { it.second }.distinct(), known.keys.toList()) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "matchFields failed", e)
                emptyMap()
            }
            for ((f, label) in unknown) matched[label]?.takeIf { it in known }?.let { concepts[f.node.id] = it }
        }
        val plan = empty.mapNotNull { f -> concepts[f.node.id]?.let { c -> known[c]?.let { v -> Triple(f, c, v) } } }
        record.steps += "fill:boxes=${empty.size} known=${plan.size}"
        if (plan.isEmpty()) return tell("🤔", s(R.string.fill_nothing_here))

        val list = plan.joinToString("\n") { (f, c, v) -> "• " + boxName(c, f.key) + ": " + shown(v, FieldConcepts.isSensitive(c, null)) }
        showMessage("✍️", s(R.string.fill_offer, list), listOf(
            PanelButton(s(R.string.btn_fill_yes), OverlayAction.Yes, BtnStyle.PRIMARY),
            PanelButton(s(R.string.btn_no), OverlayAction.No),
            callButton(),
        ))
        say(s(R.string.fill_offer_say, plan.size))
        when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> {}
            OverlayAction.CallFamily -> return Outcome.Escalate
            else -> return Outcome.Cancelled
        }
        var filled = 0
        for ((f, c, v) in plan) if (write(f.key, v, boxName(c, f.key))) filled++
        record.steps += "filled:$filled"
        if (filled == 0) return Outcome.NotSure
        record.status = "done"
        return Outcome.Done(s(R.string.fill_done))
    }

    private suspend fun tell(emoji: String, text: String): Outcome {
        record.status = "done"
        showMessage(emoji, text, listOf(PanelButton(s(R.string.btn_ok), OverlayAction.Stop, BtnStyle.PRIMARY), callButton()))
        sayAndWait(text)
        if (awaitAction(OverlayAction.CallFamily) == OverlayAction.CallFamily) return Outcome.Escalate
        return Outcome.Ended
    }
}
