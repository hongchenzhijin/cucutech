package com.cucutech.skill

import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot

/**
 * Finds the text boxes of a form on screen and the words that say what each one is for.
 * Plain Kotlin on a [ScreenSnapshot] (uses `bounds`, never android.graphics.Rect), so it is unit-tested.
 *
 * A box's label is, in order: its hint (unless it is only an example like "e.g. 012-3456789"),
 * its content description, the nearest words just above it or just left of it, or its view ID.
 * Web forms in Chrome usually show the label as text above the box. [verify] on the Gleneagles site.
 */
object FieldFinder {
    data class Field(val node: ScreenNode, val key: FieldKey, val value: String?)

    /** Password, PIN and OTP boxes, and the browser's address bar, are never included. */
    fun fields(snap: ScreenSnapshot): List<Field> {
        if (Safety.isBlockedScreen(snap)) return emptyList()
        return snap.nodes
            .filter { it.edit && !Safety.isSecretField(it) && !Browsers.isAddressBar(it, snap.pkg) }
            .map { n -> Field(n, FieldKey(labelFor(n, snap), n.viewId, n.hint?.trim()?.ifBlank { null }), valueOf(n)) }
            .filter { !Safety.isSecretLabel(it.key.label) }
            .sortedWith(compareBy({ it.node.bounds[1] }, { it.node.bounds[0] }))
    }

    /** What is written in the box, or null when it is empty (some apps report the hint as the text). */
    fun valueOf(n: ScreenNode): String? {
        val t = n.text?.trim()?.ifBlank { null } ?: return null
        return t.takeIf { it != n.hint?.trim() }
    }

    fun labelFor(n: ScreenNode, snap: ScreenSnapshot): String? {
        n.hint?.trim()?.takeIf { it.isNotEmpty() && !example.containsMatchIn(it) }?.let { return it }
        n.desc?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
        nearbyWords(n, snap)?.let { return it }
        n.hint?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
        return n.viewId?.substringAfter('/')?.replace('_', ' ')?.takeIf { it.isNotBlank() }
    }

    /** The same box again on a fresh screen: by view ID, then by its label, then by its hint. */
    fun find(key: FieldKey, snap: ScreenSnapshot): Field? {
        val fs = fields(snap)
        key.viewId?.let { id ->
            val byId = fs.filter { it.node.viewId == id }
            if (byId.size == 1) return byId[0]
            byId.firstOrNull { norm(it.key.label) == norm(key.label) }?.let { return it }
        }
        val l = norm(key.label)
        if (l.isNotEmpty()) fs.firstOrNull { norm(it.key.label) == l }?.let { return it }
        val h = norm(key.hint)
        if (h.isNotEmpty()) fs.firstOrNull { norm(it.node.hint) == h }?.let { return it }
        if (l.length >= 4) {
            fs.firstOrNull { val o = norm(it.key.label); o.length >= 4 && (o.contains(l) || l.contains(o)) }?.let { return it }
        }
        return null
    }

    /** "e.g. 0123456789", "contoh: …", "例如…", or only digits and dashes: an example, not a label. */
    private val example = Regex("^(e\\.?g\\.?|eg:|example|contoh|cth|例如|比如)|^[\\d\\s+()\\-/.]+$", RegexOption.IGNORE_CASE)

    /** Words just above the box (overlapping it sideways) or on its left on the same line, nearest first. */
    private fun nearbyWords(n: ScreenNode, snap: ScreenSnapshot): String? {
        val (l, t, r, b) = n.bounds
        val inside = HashSet<Int>()
        snap.nodes.forEach { c -> if (isInside(c, n.id, snap)) inside += c.id }
        var best: String? = null
        var bestGap = Int.MAX_VALUE
        for (c in snap.nodes) {
            if (c.id == n.id || c.edit || c.id in inside) continue
            val words = (c.text ?: c.desc)?.trim()?.takeIf { it.length in 1..60 } ?: continue
            val (cl, ct, cr, cb) = c.bounds
            val gap = when {
                // Above: ends at most ~a line above the box and overlaps it sideways.
                cb <= t + 8 && t - cb <= 260 && cl < r && cr > l -> t - cb
                // Left: on the same line and ends before the box starts.
                cr <= l + 8 && l - cr <= 500 && ct < b && cb > t -> l - cr
                else -> continue
            }
            if (gap < bestGap) { bestGap = gap; best = words }
        }
        return best
    }

    private fun isInside(c: ScreenNode, ancestor: Int, snap: ScreenSnapshot): Boolean {
        var p = c.parent
        var depth = 0
        while (p != null && depth < 10) {
            if (p == ancestor) return true
            p = snap.node(p)?.parent
            depth++
        }
        return false
    }
}
