package com.cucutech.skill

import android.os.SystemClock
import com.cucutech.AppGraph
import com.cucutech.R
import com.cucutech.overlay.BtnStyle
import com.cucutech.overlay.OverlayAction
import com.cucutech.overlay.Panel
import com.cucutech.overlay.PanelButton
import com.cucutech.safety.Safety
import com.cucutech.session.HelperHost
import com.cucutech.session.ScreenEvent
import kotlinx.coroutines.delay
import kotlinx.coroutines.selects.select
import kotlinx.coroutines.withTimeoutOrNull
import java.util.UUID

/**
 * "Learn once" (DESIGN.md §20): the elder (or family sitting with them) does the task the normal way,
 * for example filling in the Gleneagles appointment form, while a slim bar at the top says CucuTech is
 * watching. CucuTech records each press and what is written in each box ([SkillRecorder]); at the
 * end it shows what it will remember and saves it after Yes. Next time [SkillSession] does it for them.
 *
 * While watching, the bar offers "🎤 Say it, I'll write it" when a box has the cursor (elders find
 * typing hard), and "🙋 What do I press?" to let the AI guide one step. Nothing is recorded on bank or
 * password screens, and typed answers are never sent to the AI ([SkillTask.hideTypedText]).
 *
 * [relearn]: the page changed since the skill was learned; learning again replaces it.
 */
class LearnSession(
    host: HelperHost,
    graph: AppGraph,
    private val goal: String,
    private val relearn: Skill? = null,
) : SkillTask(host, graph, "learn") {

    private val ignore = host.launcherPackages() + setOf("com.android.systemui")
    private val recorder = SkillRecorder(ignore)
    @Volatile private var watching = false
    private var lastSampleAt = 0L
    private var lastUrl: String? = null
    private var boxFocused = false
    private var blockedNow = false

    override fun observe(e: ScreenEvent) {
        if (!watching) return
        when (e) {
            is ScreenEvent.Clicked -> {
                // Read the boxes first (the press may open the next page), then note the press.
                val urlBefore = lastUrl
                sample(force = true)
                recorder.onClick(e.pkg, e.viewId, e.text, e.desc, e.label, e.long, e.edit, e.password, urlBefore ?: lastUrl)
            }
            is ScreenEvent.Typed -> sample(minGapMs = 400)
            is ScreenEvent.Focused -> sample(force = true)
            else -> sample(minGapMs = 1200)
        }
    }

    /** Reads the boxes on screen into the recorder. Throttled: it runs on every keystroke. */
    private fun sample(force: Boolean = false, minGapMs: Long = 400) {
        val now = SystemClock.elapsedRealtime()
        if (!force && now - lastSampleAt < minGapMs) return
        lastSampleAt = now
        val snap = host.snapshot() ?: return
        if (snap.pkg == null || snap.pkg in ignore) return
        blockedNow = Safety.isBlockedScreen(snap)
        if (blockedNow) { boxFocused = false; return }
        Browsers.urlOf(snap)?.let { lastUrl = it }
        val fields = FieldFinder.fields(snap)
        recorder.onFields(snap.pkg, fields, lastUrl)
        boxFocused = fields.any { it.node.focused }
    }

    override suspend fun execute() {
        record.goalText = goal
        val intro = s(R.string.learn_intro, goal)
        showMessage("👀", intro, listOf(
            PanelButton(s(R.string.btn_start), OverlayAction.Yes, BtnStyle.PRIMARY),
            callButton(),
            stopButton(),
        ))
        say(intro)
        if (awaitAction(OverlayAction.Yes, OverlayAction.CallFamily) == OverlayAction.CallFamily) { callFamily(); return }

        relearn?.let { if (!openStart(it)) { offerFamily("📱", s(R.string.not_installed)); return } }

        drain()
        watching = true
        sample(force = true)
        val finished = try { watch() } finally { watching = false }
        if (!finished) return
        sample(force = true)
        save()
    }

    /** The watching bar, until they press Finished (true) or Call family (false). */
    private suspend fun watch(): Boolean {
        var shown: Pair<Boolean, Boolean>? = null
        while (true) {
            val state = boxFocused to blockedNow
            if (state != shown) { showBar(); shown = state }
            val got: Any? = withTimeoutOrNull(500) {
                select<Any> {
                    actions.onReceive { it }
                    events.onReceive { it } // Already seen by observe(); taken here so they do not pile up.
                }
            }
            when (got) {
                OverlayAction.Finished -> return true
                OverlayAction.CallFamily -> { callFamily(); return false }
                OverlayAction.SayIt -> { sayIt(); shown = null }
                OverlayAction.WhatNext -> { whatNext(); shown = null }
            }
        }
    }

    private fun showBar() {
        val text = s(if (blockedNow) R.string.learn_blocked else R.string.learn_watching)
        host.show(Panel.Watching(text, buildList {
            add(PanelButton(s(R.string.btn_finished), OverlayAction.Finished, BtnStyle.PRIMARY))
            if (boxFocused && graph.stt.isAvailable()) add(PanelButton(s(R.string.btn_say_it), OverlayAction.SayIt, BtnStyle.PRIMARY))
            else if (graph.llm.available && !blockedNow) add(PanelButton(s(R.string.btn_what_next), OverlayAction.WhatNext))
            add(callButton())
            add(stopButton())
        }))
    }

    /** Dictation for the box with the cursor. What is written is recorded like typing. */
    private suspend fun sayIt() {
        val key = host.snapshot()?.let { snap -> FieldFinder.fields(snap).firstOrNull { it.node.focused }?.key } ?: return
        val text = listenForText(s(R.string.learn_say_prompt))
        host.show(Panel.None)
        delay(250)
        if (text == null) return
        val snap = host.snapshot() ?: return
        val live = FieldFinder.find(key, snap)?.let { snap.liveNode(it.node.id) } ?: return
        record.usedDoIt = true
        host.performer.setText(live, text)
        delay(300)
        sample(force = true)
    }

    /** One step guided by the AI; the presses it leads to are recorded by observe() as usual. */
    private suspend fun whatNext() {
        record.steps += "learn-ai-step"
        val hint = "CucuTech is learning this task while the elder does it for the first time. Guide only the next step. " +
            "Never type the elder's personal details: when a box needs their name, IC number, phone or similar, " +
            "use wait_user and ask them to fill it in (they can press Say it, I'll write it)."
        val outcome = runPlanner(goal, hint, maxSteps = 1)
        val text = when (outcome) {
            is Outcome.Done -> s(R.string.learn_ai_done)
            Outcome.Progressed, Outcome.Cancelled, Outcome.Ended -> null
            Outcome.Blocked -> s(R.string.blocked)
            Outcome.Escalate -> { callFamily(); null }
            else -> s(R.string.learn_ai_unsure)
        }
        text?.let { showThinking(it); sayAndWait(it) }
    }

    private suspend fun save() {
        val now = System.currentTimeMillis()
        val built = recorder.build(
            id = relearn?.id ?: UUID.randomUUID().toString(),
            title = relearn?.title ?: goal,
            lang = lang.code,
            now = relearn?.createdAt ?: now,
            asked = (relearn?.asked.orEmpty() + goal).distinct(),
        )
        record.steps += "recorded:${recorder.stepCount} fills:${recorder.fillCount}"
        if (built == null) {
            val t = s(R.string.learn_nothing)
            showMessage("🤔", t, listOf(PanelButton(s(R.string.btn_ok), OverlayAction.Stop, BtnStyle.PRIMARY)))
            sayAndWait(t)
            return
        }
        val skill = built.copy(lastUsedAt = now, timesUsed = relearn?.timesUsed ?: 0)
        val remembered = rememberedList(skill)
        val asked = skill.steps.count { it.askEachTime || it.kind == StepKind.CHOOSE }
        val text = buildString {
            append(s(R.string.learn_review, skill.title))
            if (remembered.isNotEmpty()) append("\n\n").append(s(R.string.learn_fills)).append('\n').append(remembered)
            if (asked > 0) append("\n\n").append(s(R.string.learn_will_ask))
        }
        showMessage("🧠", text, listOf(
            PanelButton(s(R.string.btn_remember), OverlayAction.Yes, BtnStyle.PRIMARY),
            PanelButton(s(R.string.btn_no), OverlayAction.No),
        ))
        say(s(R.string.learn_review, skill.title)) // The answers are on the card, not read out.
        if (awaitAction(OverlayAction.Yes, OverlayAction.No) != OverlayAction.Yes) {
            val t = s(R.string.learn_not_saved)
            showThinking(t); sayAndWait(t)
            return
        }
        graph.skills.save(skill)
        record.status = "done"
        val done = s(R.string.learn_saved, skill.title)
        showMessage("🎉", done, listOf(PanelButton(s(R.string.btn_ok), OverlayAction.Stop, BtnStyle.PRIMARY)))
        sayAndWait(done)
        withTimeoutOrNull(6000) { awaitAction(OverlayAction.Stop) }
    }
}
