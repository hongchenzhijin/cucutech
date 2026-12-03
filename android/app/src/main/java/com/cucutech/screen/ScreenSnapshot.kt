package com.cucutech.screen

import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * One meaningful element on screen (DESIGN.md §4). `bounds` = [left, top, right, bottom]
 * in screen pixels.
 */
@Serializable
data class ScreenNode(
    val id: Int,
    val text: String? = null,
    val desc: String? = null,
    val hint: String? = null,
    val viewId: String? = null,
    val cls: String? = null,
    val click: Boolean = false,
    val longClick: Boolean = false,
    val edit: Boolean = false,
    val scroll: Boolean = false,
    val checked: Boolean? = null,
    val password: Boolean = false,
    val bounds: List<Int>,
    val parent: Int? = null,
    /** Highlighted as chosen, e.g. a chat row after a long press in WhatsApp. // [verify] on Honor */
    val selected: Boolean = false,
    /** Has the cursor (a text box being typed in). Used by skill learning's "Say it, I'll write it". */
    val focused: Boolean = false,
) {
    val rect: Rect get() = Rect(bounds[0], bounds[1], bounds[2], bounds[3])

    /** Best human label: what the elder sees or what a screen reader would say. */
    val label: String? get() = text?.takeIf { it.isNotBlank() } ?: desc?.takeIf { it.isNotBlank() }
}

@Serializable
data class ScreenSize(val w: Int, val h: Int)

@Serializable
data class SnapshotData(
    val `package`: String?,
    val screen: ScreenSize,
    val nodes: List<ScreenNode>,
)

/**
 * A snapshot of the screen at one moment. [data] is what we send to the AI;
 * [live] keeps the real Android node objects so we can tap them later.
 */
class ScreenSnapshot(
    val data: SnapshotData,
    private val live: Map<Int, AccessibilityNodeInfo>,
) {
    val pkg: String? get() = data.`package`
    val nodes: List<ScreenNode> get() = data.nodes

    fun node(id: Int): ScreenNode? = nodes.firstOrNull { it.id == id }
    fun liveNode(id: Int): AccessibilityNodeInfo? = live[id]

    /** Joins a node's own label with the labels of nodes inside it (e.g. a chat row's name). */
    fun labelOf(id: Int): String? {
        val n = node(id) ?: return null
        n.label?.let { return it }
        return nodes.filter { it.parent == id }.firstNotNullOfOrNull { it.label }
    }

    /**
     * The area the elder should press: the node, or the row/button around it if the node
     * itself is just a line of text (rings around whole rows are easier to see and hit).
     */
    fun tapArea(id: Int): android.graphics.Rect {
        val start = node(id) ?: return android.graphics.Rect()
        val screenArea = data.screen.w.toLong() * data.screen.h
        var n: ScreenNode? = start
        var depth = 0
        while (n != null && depth < 4) {
            if (n.click || n.longClick) {
                val r = n.rect
                return if (r.width().toLong() * r.height() <= screenArea * 35 / 100) r else start.rect
            }
            n = n.parent?.let { node(it) }
            depth++
        }
        return start.rect
    }

    fun toJson(): String = compactJson.encodeToString(SnapshotData.serializer(), data)

    /**
     * Like [toJson], but what is typed in text boxes is replaced by "(filled in)". Used while
     * learning or repeating a skill, so answers such as an IC number never reach the AI.
     */
    fun toJsonHidingTyped(): String = compactJson.encodeToString(
        SnapshotData.serializer(),
        data.copy(nodes = nodes.map { n -> if (n.edit && !n.text.isNullOrBlank() && n.text != n.hint) n.copy(text = "(filled in)") else n }),
    )

    companion object {
        private val compactJson = Json { explicitNulls = false; encodeDefaults = false }
    }
}

object ScreenReader {
    private const val MAX_NODES = 150
    private const val MAX_TEXT = 80

    /**
     * Flattens the tree under [root] into at most [MAX_NODES] visible, meaningful nodes.
     * Password fields are kept (so the safety check can see them) but their text is dropped.
     */
    @Suppress("DEPRECATION") // isChecked: its replacement is API 36+, and minSdk is 26.
    fun read(root: AccessibilityNodeInfo, screenW: Int, screenH: Int): ScreenSnapshot {
        val out = ArrayList<ScreenNode>()
        val live = HashMap<Int, AccessibilityNodeInfo>()
        val screen = Rect(0, 0, screenW, screenH)

        fun visit(node: AccessibilityNodeInfo, parentId: Int?, depth: Int) {
            if (out.size >= MAX_NODES || depth > 40) return
            if (!node.isVisibleToUser) return
            val r = Rect()
            node.getBoundsInScreen(r)
            if (r.isEmpty || !Rect.intersects(r, screen)) return

            val text = node.text?.toString()?.trim()?.take(MAX_TEXT)?.ifBlank { null }
            val desc = node.contentDescription?.toString()?.trim()?.take(MAX_TEXT)?.ifBlank { null }
            val hint = node.hintText?.toString()?.trim()?.take(MAX_TEXT)?.ifBlank { null }
            val meaningful = text != null || desc != null || node.isClickable || node.isLongClickable ||
                node.isEditable || node.isScrollable || node.isCheckable || node.isPassword

            var myId = parentId
            if (meaningful) {
                val id = out.size + 1
                out += ScreenNode(
                    id = id,
                    text = if (node.isPassword) null else text,
                    desc = desc,
                    hint = hint,
                    viewId = node.viewIdResourceName,
                    cls = node.className?.toString()?.substringAfterLast('.'),
                    click = node.isClickable,
                    longClick = node.isLongClickable,
                    edit = node.isEditable,
                    scroll = node.isScrollable,
                    checked = if (node.isCheckable) node.isChecked else null,
                    selected = node.isSelected,
                    focused = node.isFocused,
                    password = node.isPassword,
                    bounds = listOf(r.left, r.top, r.right, r.bottom),
                    parent = parentId,
                )
                live[id] = node
                myId = id
            }
            for (i in 0 until node.childCount) {
                val child = node.getChild(i) ?: continue
                visit(child, myId, depth + 1)
            }
        }

        visit(root, null, 0)
        return ScreenSnapshot(
            SnapshotData(root.packageName?.toString(), ScreenSize(screenW, screenH), out),
            live,
        )
    }
}
