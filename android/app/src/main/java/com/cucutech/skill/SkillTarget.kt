package com.cucutech.skill

import com.cucutech.recipe.TargetMatcher
import com.cucutech.recipe.TargetSpec
import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot

/**
 * Finds a learned button again on a fresh screen (CLAUDE.md: view ID, then description, then text).
 * In lists every row shares one view ID ("doctor_row"), so a view ID only counts together with the
 * words the elder pressed; on its own only when exactly one node has it.
 */
object SkillTarget {
    fun findAll(step: SkillStep, snap: ScreenSnapshot): List<ScreenNode> {
        if (Safety.isBlockedScreen(snap)) return emptyList()
        val pool = snap.nodes.filter { !Safety.isSecretField(it) && !it.edit }
        val words = listOfNotNull(step.text, step.desc, step.label).map(::norm).filter { it.isNotEmpty() }.distinct()

        step.viewId?.let { id ->
            val byId = pool.filter { it.viewId == id }
            val named = byId.filter { n -> listOfNotNull(n.text, n.desc, snap.labelOf(n.id)).any { norm(it) in words } }
            if (named.isNotEmpty()) return named
            if (byId.size == 1) return byId
        }
        if (step.text == null && step.desc == null && step.label == null) return emptyList()
        val spec = TargetSpec(
            anyDesc = listOfNotNull(step.desc),
            anyText = listOfNotNull(step.text ?: step.label),
        )
        return TargetMatcher.findAll(spec, snap).filter { !it.edit }
    }
}
