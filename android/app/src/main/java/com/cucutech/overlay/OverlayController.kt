package com.cucutech.overlay

import com.cucutech.ui.CucuTheme
import android.accessibilityservice.AccessibilityService
import android.graphics.PixelFormat
import android.graphics.Rect
import android.os.Build
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.WindowManager
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.unit.dp
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import com.cucutech.Prefs
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch

/**
 * Owns the overlay windows drawn over other apps. Accessibility overlays
 * (TYPE_ACCESSIBILITY_OVERLAY) need no extra "draw over apps" permission, which avoids
 * a confusing extra step on Xiaomi / Oppo / Vivo.
 *
 * Windows, bottom to top:
 *  1. highlight: full screen, touches pass through to the app
 *  2. card: the instruction card, only covers itself
 *  2b. bin: the drop target at the bottom while the help button is dragged; never takes touches
 *  3. bubble: the floating help button
 *  4. modal: full-screen panels (tool sheet, listening, messages)
 */
class OverlayController(
    private val service: AccessibilityService,
    private val state: StateFlow<OverlayState>,
    private val prefs: Prefs,
    private val bubbleLabel: () -> String,
    private val binLabel: () -> String,
    private val onAction: (OverlayAction) -> Unit,
    /** The elder dropped the help button on the bin. */
    private val onBubbleBinned: () -> Unit,
) {
    private val wm = service.getSystemService(WindowManager::class.java)
    private val owner = OverlayLifecycleOwner()
    private val shown = HashSet<View>()

    private lateinit var highlightView: HighlightView
    private lateinit var cardView: ComposeView
    private lateinit var bubbleView: ComposeView
    private lateinit var modalView: ComposeView
    private lateinit var binView: ComposeView

    private val highlightParams = params(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS)
    private val cardParams = params(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN)
    private val bubbleParams = params(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN).apply { gravity = Gravity.TOP or Gravity.START }
    private val binParams = params(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN).apply { gravity = Gravity.BOTTOM }
    private val modalParams = params(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN)

    /** Last state rendered; the card is re-placed when its measured height changes. */
    private var current = OverlayState()
    /** Text of the step on screen: a new step starts with the full-size card again. */
    private var stepText: String? = null
    /** Height of the full-size card for this step, so the compact decision does not flip back and forth. */
    private var fullCardHeight = 0
    /** Smaller card (no badge line, tighter spacing) when the full one would cover the target. */
    private val compact = mutableStateOf(false)
    private val loc = IntArray(2)

    // Dragging the help button: the bin shows, and lights up when the button is over it.
    private val dragging = mutableStateOf(false)
    private val overBin = mutableStateOf(false)
    /** The bin circle's centre and radius in its window (px), reported by [BinDropTarget]. */
    private var binCircle = Triple(0f, 0f, 0f)

    fun attach(scope: CoroutineScope) {
        owner.start()
        highlightView = HighlightView(service)
        cardView = composeView {
            val s by state.collectAsState()
            when (val p = s.panel) {
                is Panel.Step -> StepCard(p, compact.value, onAction)
                is Panel.Watching -> WatchBar(p, onAction)
                else -> Unit
            }
        }
        // The card's height is only known after layout (it depends on the text and language).
        cardView.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> cardView.post { placeCard(); updateAvoid() } }
        modalView = composeView {
            val s by state.collectAsState()
            val p = s.panel
            if (p !is Panel.None && p !is Panel.Step && p !is Panel.Watching) ModalPanel(p, onAction)
        }
        bubbleView = composeView { BubbleWithDrag() }
        binView = composeView {
            BinDropTarget(binLabel(), visible = dragging.value, hot = overBin.value) { cx, cy, r -> binCircle = Triple(cx, cy, r) }
        }

        val m = service.resources.displayMetrics
        bubbleParams.x = prefs.bubbleX.takeIf { it >= 0 } ?: (m.widthPixels - (110 * m.density).toInt())
        bubbleParams.y = prefs.bubbleY.takeIf { it >= 0 } ?: (m.heightPixels * 0.6f).toInt()

        // The highlight layer stays attached (it never takes touches) so it is always the lowest window.
        add(highlightView, highlightParams)
        // The bin stays attached too (invisible until a drag starts), so it is always under the help button.
        add(binView, binParams)
        // The family/elder can hide the floating button from the app (Prefs.bubbleOn).
        // Help panels still show when a task is started from the app.
        scope.launch {
            combine(state, prefs.bubbleOnFlow()) { s, on -> if (on) s else s.copy(bubbleVisible = false) }
                .collect { render(it) }
        }
    }

    fun detach() {
        shown.toList().forEach { remove(it) }
        owner.destroy()
    }

    private fun render(s: OverlayState) {
        current = s
        highlightView.setHighlight(s.highlight)

        val step = s.panel as? Panel.Step
        if (step?.text != stepText) {
            stepText = step?.text
            fullCardHeight = 0
            compact.value = false
        }
        val bar = s.panel is Panel.Watching
        if (step != null) placeCard() else if (bar) pinCardTop()
        toggle(cardView, cardParams, step != null || bar)
        toggle(bubbleView, bubbleParams, s.bubbleVisible)
        toggle(modalView, modalParams, s.panel !is Panel.None && step == null && !bar)
        updateAvoid()
    }

    /**
     * Puts the card at the top or bottom so it does not cover the target (see [CardPlacement]).
     * Before the card has been measured, the session's hint ([Panel.Step.atTop]) is used.
     */
    private fun placeCard() {
        val step = current.panel as? Panel.Step ?: return
        val swipe = step.gesture == Gesture.SWIPE_UP || step.gesture == Gesture.SWIPE_DOWN
        var atTop = step.atTop
        val h = cardView.height
        if (h > 0 && cardView in shown) {
            if (!compact.value) fullCardHeight = h
            val target = current.highlight?.rect?.takeUnless { swipe }
            val (top, bottom) = screenBounds()
            val gap = (12 * service.resources.displayMetrics.density).toInt()
            val r = CardPlacement.choose(top, bottom, fullCardHeight.takeIf { it > 0 } ?: h,
                target?.top, target?.bottom, gap, noTargetAtTop = step.atTop)
            atTop = r.atTop
            if (!r.fits && !compact.value) compact.value = true
        }
        val g = if (atTop) Gravity.TOP else Gravity.BOTTOM
        if (cardParams.gravity != g) {
            cardParams.gravity = g
            if (cardView in shown) wm.updateViewLayout(cardView, cardParams)
            updateAvoid()
        }
    }

    /** The watching bar always sits at the top: at the bottom it would cover the keyboard. */
    private fun pinCardTop() {
        if (cardParams.gravity != Gravity.TOP) {
            cardParams.gravity = Gravity.TOP
            if (cardView in shown) wm.updateViewLayout(cardView, cardParams)
        }
    }

    /** Top and bottom of the whole screen in px. The highlight layer always covers it all. */
    private fun screenBounds(): Pair<Int, Int> {
        if (highlightView.height > 0) {
            highlightView.getLocationOnScreen(loc)
            return loc[1] to loc[1] + highlightView.height
        }
        return 0 to service.resources.displayMetrics.heightPixels
    }

    /** Tells the hand animation where the card is, so the hand is never drawn under it. */
    private fun updateAvoid() {
        val h = cardView.height
        if (cardView !in shown || h == 0) { highlightView.setAvoid(null); return }
        // Worked out from the gravity rather than read back: right after a move the window
        // position on screen is not updated yet.
        val (top, bottom) = screenBounds()
        val y = if (cardParams.gravity == Gravity.TOP) top else bottom - h
        highlightView.setAvoid(Rect(0, y, cardView.width, y + h))
    }

    @Composable
    private fun BubbleWithDrag() {
        Bubble(
            label = bubbleLabel(),
            modifier = Modifier
                .padding(6.dp)
                .pointerInput(Unit) { detectTapGestures(onTap = { onAction(OverlayAction.OpenMenu) }) }
                .pointerInput(Unit) {
                    detectDragGestures(
                        onDragStart = {
                            dragging.value = true
                            overBin.value = false
                        },
                        onDragEnd = { endDrag() },
                        onDragCancel = { endDrag(cancelled = true) },
                    ) { change, drag ->
                        change.consume()
                        bubbleParams.x += drag.x.toInt()
                        bubbleParams.y += drag.y.toInt()
                        if (bubbleView in shown) wm.updateViewLayout(bubbleView, bubbleParams)
                        checkOverBin()
                    }
                },
        )
    }

    /** Lights the bin up (with a small buzz) while the help button's centre is over it. */
    private fun checkOverBin() {
        val (cx, cy, r) = binCircle
        if (r <= 0f || binView !in shown || bubbleView !in shown) return
        // Positions on screen: the bubble window follows bubbleParams; the bin window sits at the bottom.
        bubbleView.getLocationOnScreen(loc)
        val bx = loc[0] + bubbleView.width / 2f
        val by = loc[1] + bubbleView.height / 2f
        binView.getLocationOnScreen(loc)
        val hot = BinTarget.isOver(bx, by, loc[0] + cx, loc[1] + cy, r, slackPx = 40 * service.resources.displayMetrics.density)
        if (hot != overBin.value) {
            overBin.value = hot
            if (hot) bubbleView.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
        }
    }

    private fun endDrag(cancelled: Boolean = false) {
        val binned = !cancelled && overBin.value
        dragging.value = false
        overBin.value = false
        if (binned) {
            // Put it back where it was before this drag, so it comes back there when switched on again.
            val m = service.resources.displayMetrics
            bubbleParams.x = prefs.bubbleX.takeIf { it >= 0 } ?: (m.widthPixels - (110 * m.density).toInt())
            bubbleParams.y = prefs.bubbleY.takeIf { it >= 0 } ?: (m.heightPixels * 0.6f).toInt()
            onBubbleBinned()
        } else {
            prefs.bubbleX = bubbleParams.x
            prefs.bubbleY = bubbleParams.y
        }
    }

    private fun composeView(content: @Composable () -> Unit) = ComposeView(service).apply {
        setViewTreeLifecycleOwner(owner)
        setViewTreeSavedStateRegistryOwner(owner)
        setContent { CucuTheme(content) }
    }

    private fun toggle(view: View, p: WindowManager.LayoutParams, visible: Boolean) {
        if (visible) add(view, p) else remove(view)
    }

    private fun add(view: View, p: WindowManager.LayoutParams) {
        if (view in shown) return
        runCatching { wm.addView(view, p); shown += view }
    }

    private fun remove(view: View) {
        if (view !in shown) return
        runCatching { wm.removeView(view) }
        shown -= view
    }

    private fun params(w: Int, h: Int, flags: Int) = WindowManager.LayoutParams(
        w, h, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, flags, PixelFormat.TRANSLUCENT,
    ).apply {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
    }
}
