package com.cucutech.recipe

import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot

/**
 * Finds the node(s) a recipe step points at. Order (CLAUDE.md): viewId, then content
 * description, then text in several languages. View IDs stay the same whatever language
 * the app is set to, so they are the most reliable.
 */
object TargetMatcher {

    /** All matching nodes, best first. Secret fields are never returned. */
    fun findAll(spec: TargetSpec, snap: ScreenSnapshot): List<ScreenNode> {
        val pool = snap.nodes.filter { !Safety.isSecretField(it) && narrows(spec, it) }

        if (spec.viewId.isNotEmpty()) {
            val byId = pool.filter { n -> spec.viewId.any { it == n.viewId } }
            if (byId.isNotEmpty()) return byId
        }
        if (spec.anyDesc.isNotEmpty()) {
            val byDesc = rank(pool, spec.anyDesc) { it.desc }
            if (byDesc.isNotEmpty()) return byDesc
        }
        if (spec.anyText.isNotEmpty()) {
            val byText = rank(pool, spec.anyText) { it.text }
            if (byText.isNotEmpty()) return byText
        }
        // A spec with only class/clickable constraints (e.g. "any chat row").
        if (spec.viewId.isEmpty() && spec.anyDesc.isEmpty() && spec.anyText.isEmpty() &&
            (spec.cls != null || spec.clickable != null || spec.longClick != null)
        ) return pool
        return emptyList()
    }

    fun find(spec: TargetSpec, snap: ScreenSnapshot): ScreenNode? = findAll(spec, snap).firstOrNull()

    /** True when `expect` is satisfied by the current screen. */
    fun satisfied(expect: TargetSpec, snap: ScreenSnapshot): Boolean {
        if (expect.pkg != null && snap.pkg != expect.pkg) return false
        val hasNodeRule = expect.viewId.isNotEmpty() || expect.anyDesc.isNotEmpty() || expect.anyText.isNotEmpty()
        return !hasNodeRule || find(expect, snap) != null
    }

    private fun narrows(spec: TargetSpec, n: ScreenNode): Boolean {
        if (spec.cls != null && n.cls?.endsWith(spec.cls) != true) return false
        if (spec.clickable == true && !n.click) return false
        if (spec.longClick == true && !n.longClick) return false
        if (spec.avoid.isNotEmpty()) {
            val words = listOfNotNull(n.text, n.desc).map { norm(it) }
            if (spec.avoid.any { a -> words.any { it.contains(norm(a)) } }) return false
        }
        return true
    }

    /** Exact (case-insensitive) matches first, then "starts with", then "contains" for words of 3+ chars. */
    private fun rank(pool: List<ScreenNode>, words: List<String>, field: (ScreenNode) -> String?): List<ScreenNode> {
        val wanted = words.map { norm(it) }
        val exact = pool.filter { n -> field(n)?.let { norm(it) in wanted } == true }
        if (exact.isNotEmpty()) return exact
        val starts = pool.filter { n -> field(n)?.let { v -> wanted.any { norm(v).startsWith(it) } } == true }
        if (starts.isNotEmpty()) return starts
        return pool.filter { n ->
            field(n)?.let { v -> wanted.any { it.length >= 3 && norm(v).contains(it) } } == true
        }
    }

    private fun norm(s: String) = s.trim().lowercase().replace(Regex("\\s+"), " ")
}
