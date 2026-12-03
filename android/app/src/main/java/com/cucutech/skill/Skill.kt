package com.cucutech.skill

import kotlinx.serialization.Serializable

/**
 * A task CucuTech learned by watching the elder do it once ("learn once, do it again",
 * DESIGN.md §20), e.g. booking an appointment on the Gleneagles website. Next time, CucuTech
 * opens the same page, presses the same buttons and writes the same answers, while the elder
 * chooses what changes (the date) and presses the last button (Submit) themselves.
 *
 * Saved only on this phone (files/skills.json; the app has backups turned off). The written
 * answers are never sent to the AI.
 */
@Serializable
data class Skill(
    val id: String,
    /** The task in the elder's words, as confirmed: "在 Gleneagles 预约看医生". */
    val title: String,
    val lang: String,
    /** The app it starts in (a browser for websites). */
    val app: String? = null,
    /** Websites only: the page to open first, e.g. "gleneagles.com.my/appointment". */
    val startUrl: String? = null,
    val steps: List<SkillStep>,
    /** Other ways the elder asked for it, so later requests match ("我要预约 Gleneagles"). */
    val asked: List<String> = emptyList(),
    val createdAt: Long,
    val lastUsedAt: Long? = null,
    val timesUsed: Int = 0,
) {
    val fills: List<SkillStep> get() = steps.filter { it.kind == StepKind.FILL }
}

enum class StepKind {
    /** Press a button or link. Pressed for them (Do it) or circled (Show me). */
    TAP,
    /** Write an answer in a box. */
    FILL,
    /** A choice that changes each time (a date, a time slot): the elder presses it. */
    CHOOSE,
    /** The last button that sends the form (Submit, Book, 提交): always the elder's own press. */
    SUBMIT,
}

@Serializable
data class SkillStep(
    val kind: StepKind,
    val pkg: String? = null,
    // TAP / CHOOSE / SUBMIT: how to find the button again (view ID first, then description, then text).
    val viewId: String? = null,
    val text: String? = null,
    val desc: String? = null,
    /** What the button says, for the spoken instruction. */
    val label: String? = null,
    val long: Boolean = false,
    // FILL
    val field: FieldKey? = null,
    /** The answer written last time. */
    val value: String? = null,
    /** What the box asks for, when known (FieldConcepts: name, ic, phone…): lets other forms reuse the answer. */
    val concept: String? = null,
    /** IC or passport number: shown masked, never read out loud. */
    val sensitive: Boolean = false,
    /** Changes every time (date, reason for visit): ask "Same as last time?" instead of writing it. */
    val askEachTime: Boolean = false,
)

/** How a text box is recognised again: its view ID, the words next to it, or its hint. */
@Serializable
data class FieldKey(val label: String? = null, val viewId: String? = null, val hint: String? = null) {
    /** Two keys name the same box. */
    fun sameAs(other: FieldKey): Boolean {
        if (viewId != null && other.viewId != null) return viewId == other.viewId && norm(label) == norm(other.label)
        val a = norm(label ?: hint)
        return a.isNotEmpty() && a == norm(other.label ?: other.hint)
    }
}

internal fun norm(s: String?): String = s.orEmpty().trim().lowercase().replace(Regex("[\\s:：*＊]+"), " ").trim()
