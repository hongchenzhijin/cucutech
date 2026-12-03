package com.cucutech.skill

import com.cucutech.safety.Safety

/**
 * Turns what the elder did while CucuTech watched into a [Skill]. Plain Kotlin, unit-tested.
 *
 * Fed by skill/LearnSession: every press ([onClick]) and, while they type, the boxes on screen
 * with what is written in them ([onFields]). Never records: password / PIN / OTP boxes (FieldFinder
 * leaves them out), banking and e-wallet apps, the home screen ([ignore]), or presses on a box
 * (those only put the cursor there; writing in it is recorded as one FILL step).
 */
class SkillRecorder(private val ignore: Set<String> = emptySet()) {
    /** One recorded step and the address bar at that moment (websites only, used to trim the start). */
    private class Rec(var step: SkillStep, val url: String?)

    private val recs = ArrayList<Rec>()

    val stepCount: Int get() = recs.size
    val fillCount: Int get() = recs.count { it.step.kind == StepKind.FILL && !it.step.value.isNullOrBlank() }

    private fun skip(pkg: String?) = pkg == null || pkg in ignore || Safety.isDeniedPackage(pkg)

    fun onClick(
        pkg: String?, viewId: String?, text: String?, desc: String?, label: String?,
        long: Boolean, edit: Boolean, password: Boolean, url: String?,
    ) {
        if (skip(pkg) || edit || password) return
        val t = text?.trim()?.ifBlank { null }?.take(80)
        val d = desc?.trim()?.ifBlank { null }?.take(80)
        val l = (label?.trim()?.ifBlank { null } ?: t ?: d)?.take(60)
        if (viewId == null && t == null && d == null && l == null) return // Nothing to find it by next time.
        val step = SkillStep(StepKind.TAP, pkg, viewId = viewId, text = t, desc = d, label = l, long = long)
        val last = recs.lastOrNull()?.step
        if (last != null && last.kind == StepKind.TAP && last.copy(pkg = step.pkg) == step) return // A double tap.
        recs += Rec(step, url)
    }

    /** The boxes on screen right now. A box seen again updates its answer; a new box with words becomes a step. */
    fun onFields(pkg: String?, fields: List<FieldFinder.Field>, url: String?) {
        if (skip(pkg)) return
        for (f in fields) {
            val existing = recs.indexOfLast { it.step.kind == StepKind.FILL && it.step.pkg == pkg && it.step.field?.sameAs(f.key) == true }
            if (existing >= 0) {
                recs[existing].step = recs[existing].step.copy(value = f.value)
                continue
            }
            if (f.value.isNullOrBlank()) continue
            recs += Rec(SkillStep(StepKind.FILL, pkg, field = f.key, value = f.value), url)
        }
    }

    /**
     * The finished skill, or null if nothing usable was seen. Websites start at the form's own site
     * (the Google search that found it is dropped); presses after the form was sent are dropped;
     * presses that pick a date or time become CHOOSE, and the button that sends the form becomes SUBMIT.
     */
    fun build(id: String, title: String, lang: String, now: Long, asked: List<String> = emptyList()): Skill? {
        var list: List<Rec> = recs.filter { it.step.kind != StepKind.FILL || !it.step.value.isNullOrBlank() }
        if (list.isEmpty()) return null

        var startUrl: String? = null
        val anchor = list.indexOfFirst { it.step.kind == StepKind.FILL }.coerceAtLeast(0)
        val domain = Browsers.domainOf(list[anchor].url)
        if (domain != null && Browsers.isBrowser(list[anchor].step.pkg)) {
            val start = list.indexOfFirst { Browsers.domainOf(it.url) == domain }
            list = list.drop(start)
            startUrl = list.first().url
        } else if (Browsers.isBrowser(list.first().step.pkg)) {
            startUrl = list.first().url
        }

        var seenFill = false
        val classified = list.map { r ->
            val s = r.step
            if (s.kind == StepKind.FILL) {
                seenFill = true
                val label = s.field?.label ?: s.field?.hint
                val concept = FieldConcepts.conceptOf(label)
                s.copy(concept = concept, sensitive = FieldConcepts.isSensitive(concept, label), askEachTime = FieldConcepts.variesEachTime(label))
            } else when {
                seenFill && (FieldConcepts.looksLikeSubmit(s.label) || Safety.looksLikeSpending(s.label)) -> s.copy(kind = StepKind.SUBMIT)
                FieldConcepts.looksLikeChoice(s.label) -> s.copy(kind = StepKind.CHOOSE)
                else -> s
            }
        }

        // Picking a date and then a time is one question for the elder, not two.
        val merged = ArrayList<SkillStep>()
        for (s in classified) {
            val prev = merged.lastOrNull()
            if (s.kind == StepKind.CHOOSE && prev?.kind == StepKind.CHOOSE) {
                merged[merged.size - 1] = prev.copy(label = listOfNotNull(prev.label, s.label).joinToString(", "))
            } else {
                merged += s
            }
        }

        val lastSubmit = merged.indexOfLast { it.kind == StepKind.SUBMIT }
        val steps = if (lastSubmit >= 0) merged.take(lastSubmit + 1) else merged
        if (steps.isEmpty()) return null
        return Skill(
            id = id, title = title, lang = lang, app = steps.first().pkg, startUrl = startUrl,
            steps = steps, asked = asked, createdAt = now,
        )
    }
}
