package com.cucutech.session

import android.graphics.Rect
import com.cucutech.ai.PlanResponse
import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot

/**
 * Never trust AI output blindly (CLAUDE.md rule 5, DESIGN.md §5). Every planner answer
 * passes through here before anything is shown or tapped.
 */
object PlanValidator {
    const val MIN_CONFIDENCE = 0.6

    private val actions = setOf(
        "tap", "long_press", "scroll_down", "scroll_up", "back", "home",
        "open_app", "type_text", "wait_user", "done", "ask_family",
    )
    private val needsTarget = setOf("tap", "long_press", "type_text")

    sealed interface Verdict {
        /**
         * Safe to show. [destructive] is true if the AI *or our own check* thinks it deletes something;
         * [spending] if our check thinks it books, orders or pays (needs Yes, and the elder's own press).
         */
        data class Ok(val plan: PlanResponse, val node: ScreenNode?, val destructive: Boolean, val spending: Boolean = false) : Verdict
        data class Finished(val say: String) : Verdict
        data object NotSure : Verdict
        data object Blocked : Verdict
        data class Invalid(val reason: String) : Verdict
    }

    fun validate(plan: PlanResponse, snap: ScreenSnapshot): Verdict {
        // 3. Denylisted app: refuse, offer Call family.
        if (Safety.isBlockedScreen(snap)) return Verdict.Blocked

        if (plan.action == "done" || plan.done) return Verdict.Finished(plan.say)
        if (plan.action == "ask_family") return Verdict.NotSure
        if (plan.action !in actions) return Verdict.Invalid("unknown action '${plan.action}'")

        // 4. Low confidence: do not guess.
        if (plan.confidence < MIN_CONFIDENCE) return Verdict.NotSure
        if (plan.say.isBlank()) return Verdict.Invalid("empty 'say'")

        var node: ScreenNode? = null
        if (plan.action in needsTarget || plan.target != null) {
            // 1. Target must exist in the snapshot and be on screen.
            val id = plan.target ?: return Verdict.Invalid("action '${plan.action}' needs a target")
            node = snap.node(id) ?: return Verdict.Invalid("target $id is not on screen")
            val screen = Rect(0, 0, snap.data.screen.w, snap.data.screen.h)
            if (node.rect.isEmpty || !Rect.intersects(node.rect, screen)) return Verdict.Invalid("target $id is off screen")
            if (Safety.isSecretField(node)) return Verdict.Blocked
        }

        // 2. Action must suit the node. Tap / long-press on a non-clickable node is allowed
        //    because ActionPerformer falls back to a gesture at the node's centre.
        when (plan.action) {
            "type_text" -> {
                if (node?.edit != true) return Verdict.Invalid("type_text target is not a text field")
                if (plan.text.isNullOrBlank()) return Verdict.Invalid("type_text without text")
            }
            "open_app" -> {
                val app = plan.app ?: return Verdict.Invalid("open_app without app")
                if (Safety.isDeniedPackage(app)) return Verdict.Blocked
            }
        }

        // 5. Destructive: confirmation card even in Do-it mode. Our own word check backs up the AI.
        val label = node?.let { snap.labelOf(it.id) }
        val destructive = plan.destructive || Safety.looksDestructive(label) || Safety.looksDestructive(plan.say)
        // 6. Spending (Book GrabCar, Place order, Top up): only for presses, judged by the button's own label.
        val spending = plan.action in needsTarget && plan.action != "type_text" && Safety.looksLikeSpending(label)
        return Verdict.Ok(plan, node, destructive, spending)
    }
}
