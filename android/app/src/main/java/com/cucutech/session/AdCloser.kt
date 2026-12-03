package com.cucutech.session

import com.cucutech.ai.CloseGuess
import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot

/**
 * "关广告": finds the button that closes an advert or pop-up, the tiny ✕ that elders keep missing
 * and pressing the advert instead. Pure logic on a [ScreenSnapshot], so it is unit-tested.
 *
 * Order of trust (CLAUDE.md rule 5): the screen tree first (labels, view IDs); the AI's guess from a
 * screenshot only when the tree has nothing, and that guess is checked by [checkPoint] before any tap.
 * Real ad SDK view IDs and labels: [verify] on Honor (in-app ads, YouTube "Skip ad", splash ads).
 */
object AdCloser {
    /** [waiting]: a "Skip in 5" style button that cannot be pressed yet. */
    data class Candidate(val node: ScreenNode, val score: Int, val waiting: Boolean)

    /** Score at which we press without asking: an exact close label, or a close word/ID plus one more sign. */
    const val SURE_SCORE = 5

    /** Where a mis-pressed advert lands. Seeing one of these after our press means: go back. [verify] Honor store/browser IDs */
    val AD_LANDING = setOf(
        "com.android.vending",            // Play Store
        "com.hihonor.appmarket",          // Honor App Market [verify]
        "com.huawei.appmarket",           // Huawei AppGallery
        "com.xiaomi.market", "com.heytap.market", "com.oppo.market", "com.bbk.appstore", // Xiaomi, Oppo, Vivo stores
        "com.sec.android.app.samsungapps",
        "com.android.chrome", "com.hihonor.browser", "com.huawei.browser", "com.sec.android.app.sbrowser",
        "com.mi.globalbrowser", "com.heytap.browser", "com.vivo.browser",
    )

    /** A label that is nothing but a close mark or a close word. Digits are removed first ("跳过 5" → "跳过"). */
    private val exactClose = Regex(
        "^(x|×|✕|✖|✗|╳|ⓧ|⊗|close|close ad|close ads|close advert|close advertisement|close this ad|skip|skip ad|skip ads|" +
            "skip video|dismiss|no thanks|no, thanks|not now|maybe later|" +
            "关闭|关闭广告|关|关掉|跳过|跳过广告|不用了|以后再说|暂不|" +
            "tutup|tutup iklan|langkau|langkau iklan|tidak, terima kasih|" +
            "மூடு|தவிர்)$",
        RegexOption.IGNORE_CASE,
    )
    private val closeWord = Regex("\\b(close|dismiss|skip)\\b|关闭|跳过|关掉|tutup|langkau|மூடு|தவிர்", RegexOption.IGNORE_CASE)
    private val closeViewId = Regex("close|dismiss|skip|btn_x|iv_x|cancel_ad|ad_cancel", RegexOption.IGNORE_CASE)

    /** Pressing these opens or keeps the advert, or closes something that matters (a tab, a chat, a call). */
    private val avoid = Regex(
        "install|download|\\bopen|learn more|shop|\\bbuy|sign up|subscribe|get it|play now|visit|watch more|claim|reward|" +
            "\\btab\\b|chat|\\bcall|window|\\bapp\\b|account|" +
            "安装|下载|打开|了解|立即|购买|领取|观看|奖励|标签页|聊天|通话|" +
            "pasang|muat turun|\\bbuka|\\bbeli|langgan|" +
            "நிறுவு|பதிவிறக்கு",
        RegexOption.IGNORE_CASE,
    )
    private val countdown = Regex("\\d+\\s*(s|sec|secs|seconds|秒|saat)?", RegexOption.IGNORE_CASE)

    /** Close buttons on screen, best first. Empty on screens we must not touch (banks, PIN pages). */
    fun candidates(snap: ScreenSnapshot): List<Candidate> {
        if (Safety.isBlockedScreen(snap)) return emptyList()
        val w = snap.data.screen.w
        val h = snap.data.screen.h
        return snap.nodes.mapNotNull { score(it, snap, w, h) }.sortedByDescending { it.score }
    }

    /** The close button to press now, or null. */
    fun best(snap: ScreenSnapshot): Candidate? = candidates(snap).firstOrNull { !it.waiting && it.score >= SURE_SCORE }

    /** A close button is on screen but still counting down ("Skip in 5"). */
    fun isCountingDown(snap: ScreenSnapshot): Boolean = best(snap) == null && candidates(snap).any { it.waiting }

    /** After our press: is the same close button still in the same place? */
    fun stillThere(before: ScreenNode, now: ScreenSnapshot): Boolean =
        now.nodes.any { it.bounds == before.bounds && it.label == before.label && it.viewId == before.viewId }

    private fun score(n: ScreenNode, snap: ScreenSnapshot, w: Int, h: Int): Candidate? {
        if (n.edit || Safety.isSecretField(n)) return null
        val label = n.label?.trim()?.trimEnd('.', '!', ' ')?.lowercase()
        if (label != null && (avoid.containsMatchIn(label) || Safety.looksDestructive(label) || Safety.looksLikeSpending(label))) return null
        val viewId = n.viewId?.substringAfter(":id/")

        var s = 0
        if (label != null) {
            val bare = label.replace(countdown, "").replace(Regex("\\s+"), " ").trim()
            when {
                exactClose.matches(bare) -> s += 6
                closeWord.containsMatchIn(label) && label.length <= 30 -> s += 4
            }
        }
        if (viewId != null && closeViewId.containsMatchIn(viewId) && !avoid.containsMatchIn(viewId)) s += 4
        if (s == 0) return null

        val bw = n.bounds[2] - n.bounds[0]
        val bh = n.bounds[3] - n.bounds[1]
        if (bw <= 0 || bh <= 0) return null
        if (bw > w * 0.9 && bh > h * 0.3) return null // A whole panel, not a button.
        if (bw <= w * 0.2 && bh <= h * 0.12) s += 1 // Small, like a ✕.
        val cx = (n.bounds[0] + n.bounds[2]) / 2
        val cy = (n.bounds[1] + n.bounds[3]) / 2
        if (cy < h * 0.3 && (cx < w * 0.3 || cx > w * 0.7)) s += 1 // Top corners, where ✕ usually sits.
        val clickable = clickableNearby(n, snap, w, h)
        if (clickable) s += 1

        val waiting = !clickable && label != null && closeWord.containsMatchIn(label) && Regex("\\d").containsMatchIn(label)
        return Candidate(n, s, waiting)
    }

    /** The node, or a small parent of it, takes presses. A big clickable parent is the advert itself, not the ✕. */
    private fun clickableNearby(n: ScreenNode, snap: ScreenSnapshot, w: Int, h: Int): Boolean {
        if (n.click) return true
        var p = n.parent?.let { snap.node(it) }
        var depth = 0
        while (p != null && depth < 2) {
            val pw = p.bounds[2] - p.bounds[0]
            val ph = p.bounds[3] - p.bounds[1]
            if (p.click && pw <= w * 0.25 && ph <= h * 0.15) return true
            p = p.parent?.let { snap.node(it) }
            depth++
        }
        return false
    }

    /**
     * Checks the AI's guess (a point as fractions of the screen) before anything is tapped.
     * Returns the point in screen pixels, or null if it is unsure, off screen, or lands on something
     * that installs, opens, pays, deletes or takes a password.
     */
    fun checkPoint(g: CloseGuess, snap: ScreenSnapshot): Pair<Int, Int>? {
        if (!g.found || g.waiting || g.confidence < MIN_AI_CONFIDENCE) return null
        if (g.x !in 0.0..1.0 || g.y !in 0.0..1.0) return null
        if (Safety.isBlockedScreen(snap)) return null
        val w = snap.data.screen.w
        val h = snap.data.screen.h
        val px = (g.x * w).toInt()
        val py = (g.y * h).toInt()
        // The status bar and the navigation bar are never the advert's ✕.
        if (py < h * 0.03 || py > h * 0.96) return null
        val under = snap.nodes
            .filter { px in it.bounds[0]..it.bounds[2] && py in it.bounds[1]..it.bounds[3] }
            .minByOrNull { (it.bounds[2] - it.bounds[0]).toLong() * (it.bounds[3] - it.bounds[1]) }
        if (under != null) {
            if (under.edit || Safety.isSecretField(under)) return null
            // A ✕ drawn on top of the advert is often not in the screen tree, so the smallest node under it
            // can be the whole advert ("Install now"). Only a button-sized Install / Open / Pay under the
            // point means the AI picked the wrong thing.
            val bw = under.bounds[2] - under.bounds[0]
            val bh = under.bounds[3] - under.bounds[1]
            val buttonSized = bw <= w * 0.5 && bh <= h * 0.12
            val l = under.label?.lowercase()?.takeIf { buttonSized }
            if (l != null && (avoid.containsMatchIn(l) || Safety.looksLikeSpending(l) || Safety.looksDestructive(l))) return null
        }
        return px to py
    }

    /** Same bar as the planner (CLAUDE.md rule 5). */
    const val MIN_AI_CONFIDENCE = 0.6
}
