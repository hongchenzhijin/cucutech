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
import com.cucutech.recipe.RecipeSummary
import com.cucutech.skill.LearnSession
import com.cucutech.skill.Skill
import com.cucutech.skill.SkillSession
import com.cucutech.voice.Heard
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.selects.select
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.withTimeoutOrNull

/**
 * One help session: LISTEN → UNDERSTAND → (READ SCREEN → DECIDE → SHOW & SPEAK →
 * WAIT / ACT → VERIFY)* → DONE. See DESIGN.md §3.
 */
class HelpSession(
    host: HelperHost,
    graph: AppGraph,
    /** Set when the elder pressed "Do it again" in the app: skip listening. */
    private val again: HelperCommand.Again? = null,
    /** Set when the elder said or typed what they want on the app's home screen: skip listening. */
    private val asked: HelperCommand.Ask? = null,
) : GuidedTask(host, graph, "help") {

    /**
     * [text] is the clear task; [heard] is what speech recognition wrote down, if they spoke.
     * [kind] decides the route: a phone task (recipe/planner), a question the AI answers out
     * loud, or a Google search. [query] holds the search words for the last two.
     */
    private data class Goal(
        val text: String,
        val recipe: Recipe?,
        val heard: Heard? = null,
        val kind: GoalKind = GoalKind.TASK,
        val query: String? = null,
        /** A task CucuTech learned before (skill/): repeat it. */
        val skill: Skill? = null,
        /** Worth learning once, so next time CucuTech can do it (bookings, forms). */
        val repeatable: Boolean = false,
    )

    override suspend fun execute() {
        val goal = if (again != null) {
            repeatGoal(again) ?: return
        } else {
            val first = asked?.let { Goal(it.text, null, Heard(it.text, it.others)) }
            when (val a = ask(first)) {
                is Asked.Got -> a.goal
                is Asked.End -> { a.outcome?.let { finish(it) }; return }
            }
        }
        record.goalText = goal.text
        record.heardText = goal.heard?.best
        val outcome = try {
            solve(goal)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Session failed", e)
            Outcome.AiError
        }
        finish(outcome)
    }

    // ---------------------------------------------------------------- LISTEN

    private sealed interface Asked {
        data class Got(val goal: Goal) : Asked
        /** No goal. [outcome] null = the elder stopped, nothing more to say. */
        data class End(val outcome: Outcome?) : Asked
    }

    /**
     * Listens, works out what they mean, and when the AI is unsure reads its understanding
     * back ("你是想：……，对吗？") before doing anything. Speech recognition garbles the English
     * words elders mix into Mandarin, and acting on a wrong guess is worse than one question.
     */
    private suspend fun ask(first: Goal? = null): Asked {
        var prompt = s(R.string.listen_prompt)
        var pending = first // Already said on the app's home screen: understand it before listening.
        if (first != null) showThinking(s(R.string.listen_heard, first.text))
        repeat(2) { attempt ->
            val heard = pending ?: listen(prompt, showChoices = attempt > 0)
            pending = null
            if (heard == null) {
                if (attempt > 0) return Asked.End(Outcome.NotSure)
                // Pressed Help me but said nothing for 12 s: most often they want to know what is on screen.
                record.steps += "silence-read"
                val t = s(R.string.read_by_default)
                showThinking(t); sayAndWait(t)
                return Asked.Got(Goal(s(R.string.tool_read), null, kind = GoalKind.READ_SCREEN))
            }
            if (heard.recipe != null) return Asked.Got(heard) // They pressed a task.
            val understood = understand(heard)
            if (understood != null && !understood.second) return Asked.Got(understood.first)
            if (understood != null) {
                val text = s(R.string.confirm_goal, understood.first.text)
                showMessage("🤔", text, yesNoButtons() + callButton())
                say(text)
                when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
                    OverlayAction.Yes -> return Asked.Got(understood.first)
                    OverlayAction.CallFamily -> return Asked.End(Outcome.Escalate)
                    else -> record.steps += "goal-rejected"
                }
            } else {
                record.steps += "goal-unclear"
            }
            prompt = s(R.string.listen_say_again)
        }
        return Asked.End(Outcome.NotSure)
    }

    /**
     * Returns the goal and whether to check it with the elder first, or null when the words
     * could not be understood at all (ask again).
     */
    private suspend fun understand(heard: Goal): Pair<Goal, Boolean>? {
        val guesses = heard.heard?.all ?: listOf(heard.text)
        // A built-in task's own words: sure enough to start (recipes still confirm deletes).
        guesses.firstNotNullOfOrNull { graph.recipes.matchLocal(it, lang) }?.let { return heard.copy(recipe = it) to false }
        // Something CucuTech learned by watching ("Gleneagles 预约"): SkillSession confirms before doing anything.
        guesses.firstNotNullOfOrNull { graph.skills.match(it) }?.let { return heard.copy(skill = it) to false }
        // "读给我听", "这是骗子吗", "我按错了": only one meaning, start at once.
        // "学一下…" goes to the AI when it can, so the skill gets a clean name without the words about learning.
        QuickIntent.clear(heard.text)?.takeIf { it != GoalKind.LEARN || !graph.llm.available }
            ?.let { return heard.copy(kind = it, query = heard.text) to false }
        // Without the AI, "搜一下…" still goes to Google instead of the app that happens to be open.
        val offline = heard.copy(kind = QuickIntent.offline(heard.text), query = heard.text, repeatable = QuickIntent.looksLikeForm(heard.text))
        if (!graph.llm.available) return offline to false
        showThinking(s(R.string.listen_heard, heard.text))
        val u = try {
            withTimeout(20_000) { graph.llm.understandGoal(guesses, lang, taskList(), host.currentPackage()) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "understandGoal failed", e)
            null
        } ?: return offline to false // AI did not answer: carry on with the words as heard.
        Log.i(TAG, "understood: '${u.goal}' kind=${u.kind} query=${u.query} recipe=${u.recipeId} conf=${u.confidence} from $guesses")
        record.steps += "understood:${u.kind.name.lowercase()}:${"%.2f".format(u.confidence)}"
        if (u.confidence < GUESS_CONFIDENCE) return null
        val skill = u.recipeId?.takeIf { it.startsWith(SKILL_ID) }?.let { graph.skills.byId(it.removePrefix(SKILL_ID)) }
        val recipe = if (skill != null) null else u.recipeId?.let { graph.recipes.byId(it) }
        // For questions about the screen, their own words say best what they want to know.
        val query = if (u.kind == GoalKind.READ_SCREEN) heard.text else u.query
        val repeatable = u.repeatable || QuickIntent.looksLikeForm(u.goal) || QuickIntent.looksLikeForm(heard.text)
        return Goal(u.goal, recipe, heard.heard, u.kind, query, skill, repeatable) to (u.confidence < SURE_CONFIDENCE)
    }

    /**
     * Listens for up to 12 s after the prompt. Returns what they said or the task they pressed,
     * or null if they said nothing. Recognizers often stop early on silence; we start them again
     * until the time is up.
     */
    private suspend fun listen(prompt: String, showChoices: Boolean): Goal? {
        val choices = graph.recipes.summaries(lang).map { Choice(it.id, it.title) }

        if (graph.stt.isAvailable()) {
            host.show(Panel.Listening(prompt, stopLabel = s(R.string.btn_stop)))
            sayAndWait(prompt)
            val shownChoices = if (showChoices) choices else emptyList()
            val deadline = SystemClock.elapsedRealtime() + LISTEN_TIMEOUT_MS
            while (true) {
                val left = deadline - SystemClock.elapsedRealtime()
                if (left < MIN_LISTEN_MS) return null
                host.show(listeningPanel(s(R.string.listen_hearing), null, shownChoices))
                val got = coroutineScope {
                    var lastPartial: String? = null
                    val heard = async {
                        // Some recognizers never give up on silence; never leave the elder waiting.
                        withTimeoutOrNull(left) {
                            graph.stt.listen(lang) { partial ->
                                lastPartial = partial
                                host.show(listeningPanel(s(R.string.listen_hearing), partial, shownChoices))
                            }
                        } ?: lastPartial?.let { Heard(it) }
                    }
                    val result: Any? = select<Any?> {
                        heard.onAwait { it }
                        actions.onReceive { it }
                    }
                    heard.cancel()
                    result
                }
                when (got) {
                    is Heard -> if (got.best.isNotBlank()) {
                        showThinking(s(R.string.listen_heard, got.best))
                        return Goal(got.best, null, got)
                    }
                    is OverlayAction.Choose -> return chosenGoal(got.id)
                }
                delay(300) // The recognizer stopped with nothing: give it a moment, then listen again.
            }
        }

        // Voice did not work: let them press a task instead.
        val text = s(R.string.listen_or_choose)
        host.show(listeningPanel(text, null, choices).copy(choicesTitle = null))
        say(text)
        while (true) {
            val a = actions.receive()
            if (a is OverlayAction.Choose) return chosenGoal(a.id)
        }
    }

    /** "Do it again" from the app's history list. */
    private suspend fun repeatGoal(a: HelperCommand.Again): Goal? {
        val recipe = a.recipeId?.let { graph.recipes.byId(it) }
        val text = a.goalText?.takeIf { it.isNotBlank() } ?: recipe?.title?.pick(lang) ?: return null
        val msg = s(R.string.again_start, text)
        showThinking(msg)
        sayAndWait(msg)
        if (recipe != null) return Goal(text, recipe)
        // Work out the route again (question, search or task); the text was already confirmed once.
        return understand(Goal(text, null))?.first ?: Goal(text, null)
    }

    private fun listeningPanel(prompt: String, heard: String?, choices: List<Choice>) = Panel.Listening(
        prompt = prompt,
        heard = heard,
        choicesTitle = if (choices.isEmpty()) null else s(R.string.listen_choose_title),
        choices = choices,
        stopLabel = s(R.string.btn_stop),
    )

    private fun chosenGoal(id: String): Goal? {
        val r = graph.recipes.byId(id) ?: return null
        return Goal(r.title.pick(lang), r)
    }

    // ---------------------------------------------------------------- UNDERSTAND

    private suspend fun solve(goal: Goal): Outcome {
        goal.skill?.let { return handOff(SkillSession.replay(host, graph, it)) }
        when (goal.kind) {
            GoalKind.QUESTION -> return answerQuestion(goal)
            GoalKind.WEB_SEARCH -> return webSearch(goal.query ?: goal.text)
            GoalKind.READ_SCREEN -> { readScreenAloud(goal.query); return Outcome.Ended }
            GoalKind.SCAM_CHECK -> { checkScamOnScreen(); return Outcome.Ended }
            GoalKind.CALL_FAMILY -> {
                // "打给王医生": a name that is neither a family contact nor a family word is a normal phone task.
                val name = goal.query
                if (name == null || QuickIntent.isFamilyWord(name) || graph.prefs.contacts.any { QuickIntent.sameName(it.name, name) }) {
                    callFamilyByName(name); return Outcome.Ended
                }
                record.steps += "call-not-family"
            }
            GoalKind.PRESSED_WRONG -> { goBackCalmly(); return Outcome.Ended }
            GoalKind.CLOSE_AD -> return closeAd()
            GoalKind.LEARN -> return handOff(LearnSession(host, graph, goal.text))
            GoalKind.FILL_FORM -> return handOff(SkillSession.fillForm(host, graph))
            GoalKind.TASK -> {}
        }
        val recipe = goal.recipe ?: graph.recipes.matchLocal(goal.text, lang)
        if (recipe != null) return runRecipe(recipe, goal.text)
        // Bookings and forms: offer to learn it once, so next time CucuTech fills it in.
        // Without the AI there is no other way to help with a new task, so the offer is made for any task.
        if (goal.repeatable || !graph.llm.available) offerLearning(goal)?.let { return it }
        if (!graph.llm.available) return Outcome.NotSure
        return runPlanner(goal.text, hint = null, maxSteps = MAX_PLANNER_STEPS)
    }

    // ---------------------------------------------------------------- SKILLS (learn once, do it again)

    /** Built-in tasks and the skills learned on this phone ("skill:<id>"), for the AI's understand step. */
    private fun taskList(): List<RecipeSummary> =
        graph.recipes.summaries(lang) + graph.skills.all().map { RecipeSummary(SKILL_ID + it.id, it.title, it.title) }

    /** Ends this session and starts [task] straight after (HelperService runs [next]). */
    private fun handOff(task: HelperTask): Outcome {
        record.steps += "handoff:${task.javaClass.simpleName}"
        record.status = "handed_off"
        next = task
        return Outcome.Ended
    }

    /**
     * "I can learn this with you…": for bookings and forms with no skill yet. Null = they said No,
     * help them the usual way.
     */
    private suspend fun offerLearning(goal: Goal): Outcome? {
        val text = s(R.string.learn_offer)
        showMessage("👀", text, listOf(
            PanelButton(s(R.string.btn_learn_yes), OverlayAction.Yes, BtnStyle.PRIMARY),
            PanelButton(s(R.string.btn_learn_no), OverlayAction.No),
            callButton(),
        ))
        say(text)
        return when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> handOff(LearnSession(host, graph, goal.text))
            OverlayAction.CallFamily -> Outcome.Escalate
            else -> { record.steps += "learn-declined"; null }
        }
    }

    // ---------------------------------------------------------------- QUESTIONS & SEARCH

    /**
     * Answers a general question out loud ("AI 是什么"), with Say again and "See more online".
     * Questions about today, prices or places go straight to Google instead.
     */
    private suspend fun answerQuestion(goal: Goal): Outcome {
        showThinking(s(R.string.answer_thinking))
        val a = try {
            withTimeout(30_000) { graph.llm.answerQuestion(goal.text, lang) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "answerQuestion failed", e)
            null
        }
        val query = a?.query ?: goal.query ?: goal.text
        if (a == null || a.speech.isBlank()) return webSearch(query)
        if (a.needsWeb) {
            showThinking(a.speech); sayAndWait(a.speech)
            return webSearch(query, announce = false)
        }
        record.steps += "answered"
        record.status = "done"
        while (true) {
            showMessage("💡", a.speech, listOf(
                PanelButton(s(R.string.btn_say_again), OverlayAction.SayAgain, BtnStyle.PRIMARY),
                PanelButton(s(R.string.btn_see_more), OverlayAction.SeeMore),
                callButton(),
                stopButton(),
            ))
            sayAndWait(a.speech)
            when (awaitAction(OverlayAction.SayAgain, OverlayAction.SeeMore, OverlayAction.CallFamily)) {
                OverlayAction.SeeMore -> return webSearch(query, announce = false)
                OverlayAction.CallFamily -> return Outcome.Escalate
                else -> {} // Say again.
            }
        }
    }

    /** Opens a Google search (Google app, else the browser), then offers to read the results aloud. */
    private suspend fun webSearch(query: String, announce: Boolean = true): Outcome {
        record.steps += "web-search"
        if (announce) {
            val t = s(R.string.web_searching)
            showThinking(t); sayAndWait(t)
        }
        val opened = host.startActivitySafely(Intent(Intent.ACTION_WEB_SEARCH).putExtra(SearchManager.QUERY, query)) ||
            host.startActivitySafely(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(query))))
        if (!opened) return Outcome.NotSure
        settle(waitForChangeMs = 3000, maxMs = 5000)
        record.status = "done"
        val t = s(R.string.web_opened)
        showMessage("🔎", t, yesNoButtons() + callButton())
        say(t)
        return when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> { readScreenAloud(); Outcome.Ended }
            OverlayAction.CallFamily -> Outcome.Escalate
            else -> Outcome.Ended
        }
    }

    // ---------------------------------------------------------------- CLOSE AN ADVERT

    /**
     * "关广告": finds the advert's tiny ✕ (or Skip) and presses it for them, or circles it when family
     * turned Do-it off. The screen tree first; a screenshot and the AI only when the tree has nothing.
     * If a press opens the advert instead (Play Store, a browser), it goes straight back.
     */
    private suspend fun closeAd(): Outcome {
        record.steps += "close-ad"
        val looking = s(R.string.ad_looking)
        showThinking(looking); say(looking)
        var presses = 0
        var waitedMs = 0L
        var aiTries = 0
        while (presses < MAX_AD_PRESSES) {
            host.show(Panel.None) // Our card must not cover the advert or be in the screenshot.
            delay(300)
            val snap = host.snapshot() ?: return Outcome.NotSure
            if (Safety.isBlockedScreen(snap)) return Outcome.Blocked
            val sure = AdCloser.best(snap)

            // "Skip in 5": the button is there but cannot be pressed yet.
            if (sure == null && AdCloser.isCountingDown(snap) && waitedMs < AD_WAIT_MS) {
                if (waitedMs == 0L) { val t = s(R.string.ad_wait); showThinking(t); say(t) }
                delay(2000); waitedMs += 2000
                continue
            }

            val ring: Rect = if (sure != null) {
                record.steps += "ad-tree:${sure.score}"
                sure.node.rect
            } else {
                if (aiTries >= 2 || !graph.llm.available || Safety.hasSecrets(snap)) break
                aiTries++
                val shot = host.screenshot() ?: break
                showThinking(looking)
                val guess = try {
                    withTimeout(30_000) { graph.llm.findCloseButton(shot, readableText(snap, withDescriptions = true)) }
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    Log.w(TAG, "findCloseButton failed", e)
                    null
                } ?: break
                Log.i(TAG, "ad close guess: $guess")
                record.steps += "ad-ai:${"%.2f".format(guess.confidence)}${if (guess.waiting) ":waiting" else ""}"
                if (guess.waiting && waitedMs < AD_WAIT_MS) {
                    val t = s(R.string.ad_wait); showThinking(t); say(t)
                    delay(4000); waitedMs += 4000
                    continue
                }
                val (x, y) = AdCloser.checkPoint(guess, snap) ?: break
                val half = maxOf(24, host.screenWidth / 30)
                Rect(x - half, y - half, x + half, y + half)
            }

            if (!pressClose(ring, sure?.node?.let { snap.liveNode(it.id) })) return Outcome.Escalate
            presses++
            settle()

            // The press opened the advert: go back to where they were.
            val now = host.currentPackage()
            if (now != null && now != snap.pkg && now in AdCloser.AD_LANDING) {
                record.steps += "ad-opened:$now"
                val t = s(R.string.ad_opened_back); showThinking(t); say(t)
                host.performer.back()
                settle()
                continue
            }
            val after = host.snapshot() ?: return Outcome.Done(s(R.string.ad_closed))
            val gone = if (sure != null) !AdCloser.stillThere(sure.node, after) else fingerprint(after) != fingerprint(snap)
            if (gone && AdCloser.best(after) == null) {
                record.status = "done"
                return Outcome.Done(s(R.string.ad_closed))
            }
            // Some adverts ask twice ("Close anyway?"), or the ✕ did not take the press: look again.
        }
        return offerBackForAd()
    }

    /** Presses the ✕ for them, or circles it when Do-it is off. False if they asked for family instead. */
    private suspend fun pressClose(ring: Rect, live: android.view.accessibility.AccessibilityNodeInfo?): Boolean {
        // A ✕ is often smaller than a fingertip: draw the ring at least ~10 mm wide so it is easy to see.
        val minSide = host.screenWidth / 8
        val shown = Rect(ring).apply {
            if (width() < minSide) inset(-(minSide - width()) / 2, 0)
            if (height() < minSide) inset(0, -(minSide - height()) / 2)
        }
        if (!graph.prefs.doItAllowed) {
            val ui = StepUi(s(R.string.ad_press_here), Gesture.TAP, canDoIt = false, acceptAnyClick = true, fixedRing = shown)
            return interactive(ui, null) !is StepResult.Escalate
        }
        record.usedDoIt = true
        val text = s(R.string.ad_closing)
        host.show(Panel.Thinking(text, s(R.string.btn_stop)), Highlight(shown, Gesture.TAP))
        say(text)
        delay(1200) // Long enough to see where we press; Stop still works.
        host.show(Panel.None) // Nothing of ours may sit on top of the ✕ when we press.
        delay(150)
        host.performer.tapExactly(live, ring)
        drain()
        return true
    }

    /** No close button found: Back closes most full-screen adverts, but it may also leave the page, so ask. */
    private suspend fun offerBackForAd(): Outcome {
        record.steps += "ad-not-found"
        val text = s(R.string.ad_not_found)
        showMessage("🤔", text, yesNoButtons() + callButton())
        say(text)
        return when (awaitAction(OverlayAction.Yes, OverlayAction.No, OverlayAction.CallFamily)) {
            OverlayAction.Yes -> {
                host.performer.back()
                settle()
                askIfDone()
            }
            OverlayAction.CallFamily -> Outcome.Escalate
            else -> Outcome.NotSure
        }
    }

    // ---------------------------------------------------------------- RECIPES

    private suspend fun runRecipe(recipe: Recipe, goalText: String): Outcome {
        record.recipeId = recipe.id
        val appPkg = if (recipe.app.isEmpty()) null else host.firstInstalled(recipe.app) ?: return Outcome.NotInstalled
        val steps = recipe.steps
        var i = 0
        var chosen: String? = null
        var plannerBudget = 3
        var failures = 0
        var replans = 0

        while (i < steps.size) {
            val step = steps[i]
            val say = step.say.pick(lang)
            record.steps += "recipe:${step.id}"

            when (step.action) {
                "open_app" -> {
                    if (appPkg != null && host.currentPackage() != appPkg) {
                        showThinking(say); say(say)
                        host.launchApp(appPkg)
                        awaitPackage(appPkg)
                        settle()
                    }
                    i++; continue
                }
                "open_settings" -> {
                    showThinking(say); say(say)
                    val intent = Intent(step.intent ?: return Outcome.NotSure)
                    step.data?.let { intent.data = Uri.parse(it.replace("{app}", appPkg ?: "")) }
                    if (!host.startActivitySafely(intent)) return Outcome.NotSure
                    settle(waitForChangeMs = 3000)
                    i++; continue
                }
                "wait_user" -> {
                    when (interactive(StepUi(say, Gesture.NONE, canDoIt = false, needsDone = true, ring = false), null)) {
                        StepResult.Escalate -> return Outcome.Escalate
                        else -> { i++; continue }
                    }
                }
            }

            // tap / long_press
            val spec = step.target
            if (spec == null) { i++; continue }
            if (replans > MAX_REPLANS) return Outcome.NotSure
            val found = locate(step, appPkg)
            if (found.isEmpty()) {
                // Maybe the elder already went ahead by themselves.
                val snap = host.snapshot()
                val later = if (snap == null) null else (i + 1 until steps.size).firstOrNull { j ->
                    steps[j].target?.let { TargetMatcher.find(it, snap) } != null
                }
                if (later != null) { i = later; continue }
                if (snap != null && Safety.isBlockedScreen(snap)) return Outcome.Blocked
                // Let the AI planner take this one step, with the recipe as a hint.
                if (graph.llm.available && plannerBudget-- > 0) {
                    val hint = "Following the task '${recipe.title["en"]}'. Next planned step: ${step.say["en"] ?: say}"
                    when (val r = runPlanner(goalText, hint, maxSteps = 1)) {
                        Outcome.Progressed -> continue
                        else -> return r
                    }
                }
                return Outcome.NotSure
            }

            if (step.destructive) {
                // After the elder picked an item, the target here is just the "Delete" button:
                // naming it would read "This will delete: Delete". Say what was picked, or nothing.
                val pickedEarlier = steps.take(i).any { it.elderChooses }
                val what = chosen ?: if (pickedEarlier) null else host.snapshot()?.let { snap -> found.firstOrNull()?.let { snap.labelOf(it.id) } }
                if (!confirmDestructive(what)) return Outcome.Cancelled
            }

            val gesture = if (step.action == "long_press") Gesture.LONG_PRESS else Gesture.TAP
            val ui = StepUi(
                say = say,
                gesture = gesture,
                canDoIt = !step.elderChooses && graph.prefs.doItAllowed,
                ring = !step.elderChooses,
                expect = step.expect,
            )
            val locator: (ScreenSnapshot) -> List<ScreenNode> = { TargetMatcher.findAll(spec, it) }
            val ok = when (val r = interactive(ui, locator)) {
                is StepResult.UserDid -> {
                    if (step.elderChooses) chosen = r.label ?: chosen
                    verify(step.expect)
                }
                StepResult.DoIt -> doIt(step.action, locator) && verify(step.expect)
                StepResult.Escalate -> return Outcome.Escalate
                StepResult.Replan, StepResult.NoTarget -> {
                    replans++
                    say(s(R.string.its_okay))
                    continue
                }
            }
            if (ok) {
                failures = 0
                replans = 0
                i++
            } else {
                failures++
                if (failures >= 2) return Outcome.NotSure
                sayAndWait(s(R.string.step_not_worked))
            }
        }
        return Outcome.Done(recipe.done.takeIf { it.isNotEmpty() }?.pick(lang))
    }

    /** Finds a recipe step's target, waiting for the page to load and pressing Back if allowed. */
    private suspend fun locate(step: RecipeStep, appPkg: String?): List<ScreenNode> {
        val spec = step.target ?: return emptyList()
        repeat(step.backToFind + 1) { attempt ->
            val found: List<ScreenNode>? = withTimeoutOrNull(2500) {
                var f: List<ScreenNode> = emptyList()
                while (f.isEmpty()) {
                    val snap = host.snapshot()
                    if (snap != null && !Safety.isBlockedScreen(snap)) f = TargetMatcher.findAll(spec, snap)
                    if (f.isEmpty()) delay(400)
                }
                f
            }
            if (!found.isNullOrEmpty()) return found
            if (attempt < step.backToFind && appPkg != null && host.currentPackage() == appPkg) {
                showThinking(s(R.string.going_back)); say(s(R.string.going_back))
                host.performer.back()
                settle()
            }
        }
        return emptyList()
    }

    private companion object {
        const val TAG = "HelpSession"
        /** Learned skills appear in the AI's task list with this prefix. */
        const val SKILL_ID = "skill:"
        /** How long Help me waits for words before reading the screen instead. */
        const val LISTEN_TIMEOUT_MS = 12_000L
        /** Not worth starting the recognizer again with less time than this left. */
        const val MIN_LISTEN_MS = 1_500L
        const val MAX_REPLANS = 4
        /** An advert may need two presses ("Close anyway?"); a third means something else is wrong. */
        const val MAX_AD_PRESSES = 3
        /** How long to wait for a "Skip in 5" countdown. */
        const val AD_WAIT_MS = 30_000L
        /** Below this the AI is guessing: ask the elder to say it again. */
        const val GUESS_CONFIDENCE = 0.4
        /** Below this, read the understood task back and wait for Yes before acting. */
        const val SURE_CONFIDENCE = 0.85
    }
}

/** Finds the same node again in a fresh snapshot (ids change every time the screen is read). */
data class NodeKey(val viewId: String?, val text: String?, val desc: String?, val cls: String?, val rect: Rect) {
    fun find(snap: ScreenSnapshot): List<ScreenNode> =
        snap.nodes
            .filter { it.viewId == viewId && it.text == text && it.desc == desc && it.cls == cls && !Safety.isSecretField(it) }
            .sortedBy { val r = it.rect; Math.abs(r.centerX() - rect.centerX()) + Math.abs(r.centerY() - rect.centerY()) }
            .take(1)

    companion object {
        fun of(n: ScreenNode) = NodeKey(n.viewId, n.text, n.desc, n.cls, n.rect)
    }
}
