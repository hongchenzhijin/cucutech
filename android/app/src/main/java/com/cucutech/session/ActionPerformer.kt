package com.cucutech.session

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

/**
 * Does things for the elder (Do-it mode). Tries the accessibility action first; some apps
 * ignore it, so it falls back to a real finger gesture at the node's centre. [verify] per app.
 */
class ActionPerformer(private val service: AccessibilityService) {

    suspend fun tap(node: AccessibilityNodeInfo?, rect: Rect): Boolean {
        val clickable = node?.let { nearest(it) { n -> n.isClickable } }
        if (clickable?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true) return true
        return gesture(rect.centerX().toFloat(), rect.centerY().toFloat(), 60)
    }

    /**
     * Presses exactly here. Unlike [tap], never hands the press to a clickable parent: next to an
     * advert's ✕ the clickable parent is often the advert itself.
     */
    suspend fun tapExactly(node: AccessibilityNodeInfo?, rect: Rect): Boolean {
        if (node != null && node.isClickable && node.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
        return gesture(rect.centerX().toFloat(), rect.centerY().toFloat(), 60)
    }

    suspend fun longPress(node: AccessibilityNodeInfo?, rect: Rect): Boolean {
        val target = node?.let { nearest(it) { n -> n.isLongClickable } }
        if (target?.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK) == true) return true
        return gesture(rect.centerX().toFloat(), rect.centerY().toFloat(), 1000)
    }

    fun back() = service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK)

    fun home() = service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME)

    /** Scrolls [node] (or the first scrollable thing on screen). forward = show content further down. */
    suspend fun scroll(node: AccessibilityNodeInfo?, forward: Boolean, screenW: Int, screenH: Int): Boolean {
        val action = if (forward) AccessibilityNodeInfo.ACTION_SCROLL_FORWARD else AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
        val scrollable = node?.let { nearest(it) { n -> n.isScrollable } }
        if (scrollable?.performAction(action) == true) return true
        val x = screenW / 2f
        val (from, to) = if (forward) screenH * 0.7f to screenH * 0.35f else screenH * 0.35f to screenH * 0.7f
        return swipe(x, from, x, to)
    }

    /** Types text into a normal field. Callers must have checked Safety.isSecretField first. */
    fun setText(node: AccessibilityNodeInfo, text: String): Boolean {
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        }
        node.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
        return node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    /**
     * Presses the keyboard's Enter / Search key on a text field (runs a search).
     * Needs Android 11+; on older phones returns false and the planner taps a search button instead.
     */
    fun pressEnter(node: AccessibilityNodeInfo): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return false
        return node.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.id)
    }

    /** The node itself or the closest parent that passes [test] (rows are often clickable, not their text). */
    private fun nearest(start: AccessibilityNodeInfo, test: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo? {
        var n: AccessibilityNodeInfo? = start
        var depth = 0
        while (n != null && depth < 6) {
            if (test(n)) return n
            n = n.parent
            depth++
        }
        return null
    }

    private suspend fun gesture(x: Float, y: Float, durationMs: Long): Boolean {
        val path = Path().apply { moveTo(x, y) }
        return dispatch(GestureDescription.StrokeDescription(path, 0, durationMs))
    }

    private suspend fun swipe(x1: Float, y1: Float, x2: Float, y2: Float): Boolean {
        val path = Path().apply { moveTo(x1, y1); lineTo(x2, y2) }
        return dispatch(GestureDescription.StrokeDescription(path, 0, 450))
    }

    private suspend fun dispatch(stroke: GestureDescription.StrokeDescription): Boolean =
        suspendCancellableCoroutine { cont ->
            val gesture = GestureDescription.Builder().addStroke(stroke).build()
            val ok = service.dispatchGesture(gesture, object : AccessibilityService.GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) { if (cont.isActive) cont.resume(true) }
                override fun onCancelled(gestureDescription: GestureDescription?) { if (cont.isActive) cont.resume(false) }
            }, null)
            if (!ok && cont.isActive) cont.resume(false)
        }
}
