package com.cucutech.skill

import android.content.Intent
import android.net.Uri
import com.cucutech.AppGraph
import com.cucutech.R
import com.cucutech.session.GuidedTask
import com.cucutech.session.HelperHost

/** What learning a skill ([LearnSession]) and repeating one ([SkillSession]) share. */
abstract class SkillTask(host: HelperHost, graph: AppGraph, kind: String) : GuidedTask(host, graph, kind) {

    /** Answers typed in boxes (names, IC numbers) never go to the AI, also when it guides a step. */
    override val hideTypedText = true

    /** Opens where the skill starts: the website's page, or the app. False if the app is not on the phone. */
    protected suspend fun openStart(skill: Skill): Boolean {
        val t = s(R.string.skill_opening)
        showThinking(t)
        say(t)
        val app = skill.app?.let { host.firstInstalled(listOf(it)) }
        val url = skill.startUrl
        val opened = if (url != null) {
            val view = Intent(Intent.ACTION_VIEW, Uri.parse(Browsers.toHttp(url)))
            (app != null && host.startActivitySafely(Intent(view).setPackage(app))) || host.startActivitySafely(view)
        } else {
            if (skill.app == null) return true
            if (app == null) return false
            host.currentPackage() == app || host.launchApp(app)
        }
        if (!opened) return false
        skill.app?.let { awaitPackage(it, timeoutMs = 8000) }
        settle(waitForChangeMs = 3000, maxMs = 6000) // Web pages take a while.
        return true
    }

    /** "IC number" in the elder's language for known details, else the form's own words ("Reason for visit"). */
    protected fun boxName(concept: String?, field: FieldKey?): String =
        SkillText.conceptRes(concept)?.let { s(it) } ?: field?.label ?: field?.hint ?: s(R.string.skill_this_box)

    /** For cards: IC and passport numbers masked, long answers cut. Never read out loud. */
    protected fun shown(value: String?, sensitive: Boolean): String {
        val v = value?.trim().orEmpty()
        return if (sensitive) FieldConcepts.mask(v) else if (v.length > 30) v.take(30) + "…" else v
    }

    /** "Name: Tan Ah Kow, IC number: ••••5678" for the answers a skill reuses without asking. */
    protected fun rememberedList(skill: Skill): String =
        skill.fills.filter { !it.askEachTime }.joinToString("\n") { "• " + boxName(it.concept, it.field) + ": " + shown(it.value, it.sensitive) }
}

/** Names of the details CucuTech knows (FieldConcepts), shown on cards and in "My details". */
object SkillText {
    fun conceptRes(concept: String?): Int? = when (concept) {
        FieldConcepts.NAME -> R.string.concept_name
        FieldConcepts.IC -> R.string.concept_ic
        FieldConcepts.PASSPORT -> R.string.concept_passport
        FieldConcepts.PHONE -> R.string.concept_phone
        FieldConcepts.EMAIL -> R.string.concept_email
        FieldConcepts.ADDRESS -> R.string.concept_address
        FieldConcepts.POSTCODE -> R.string.concept_postcode
        FieldConcepts.DOB -> R.string.concept_dob
        else -> null
    }
}
