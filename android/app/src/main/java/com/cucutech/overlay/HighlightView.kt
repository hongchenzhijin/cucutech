package com.cucutech.overlay

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.view.View
import android.view.animation.LinearInterpolator

/**
 * Full-screen, touch-through layer that draws a glowing circle around the target and
 * an animated hand showing the gesture (tap, press-and-hold, swipe). Drawn with a plain
 * View because it needs exact pixel positions from the accessibility tree.
 */
class HighlightView(context: Context) : View(context) {
    private val density = resources.displayMetrics.density
    private var highlight: Highlight? = null
    private var phase = 0f // 0..1, loops
    private val loc = IntArray(2)

    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE; strokeWidth = 8 * density; color = Color.parseColor("#E46F0C") // web --accent
    }
    private val ringShadow = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE; strokeWidth = 16 * density; color = Color.parseColor("#99000000")
    }
    private val hold = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE; strokeWidth = 10 * density; color = Color.parseColor("#E46F0C"); strokeCap = Paint.Cap.ROUND
    }
    private val hand = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 56 * density; textAlign = Paint.Align.CENTER }

    private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = 1600
        repeatCount = ValueAnimator.INFINITE
        interpolator = LinearInterpolator()
        addUpdateListener { phase = it.animatedValue as Float; invalidate() }
    }

    /** The instruction card's area in screen px: the hand is never drawn under it. */
    private var avoid: Rect? = null

    fun setAvoid(r: Rect?) {
        if (r == avoid) return
        avoid = r
        invalidate()
    }

    fun setHighlight(h: Highlight?) {
        highlight = h
        if (h != null && !animator.isStarted) animator.start()
        if (h == null) animator.cancel()
        invalidate()
    }

    override fun onDetachedFromWindow() {
        animator.cancel()
        super.onDetachedFromWindow()
    }

    override fun onDraw(canvas: Canvas) {
        val h = highlight ?: return
        // Node bounds are in screen pixels; our window may not start at (0,0).
        getLocationOnScreen(loc)
        val r = RectF(h.rect)
        r.offset(-loc[0].toFloat(), -loc[1].toFloat())
        val card = avoid?.let { RectF(it).apply { offset(-loc[0].toFloat(), -loc[1].toFloat()) } }

        when (h.gesture) {
            Gesture.SWIPE_UP, Gesture.SWIPE_DOWN -> drawSwipe(canvas, h.gesture == Gesture.SWIPE_UP, card)
            else -> {
                val pulse = (Math.sin(phase * 2 * Math.PI).toFloat() + 1f) / 2f
                val pad = (10 + 8 * pulse) * density
                val edge = ringShadow.strokeWidth / 2
                val box = RectF(
                    maxOf(r.left - pad, edge), maxOf(r.top - pad, edge),
                    minOf(r.right + pad, width - edge), minOf(r.bottom + pad, height - edge),
                )
                val corner = 24 * density
                canvas.drawRoundRect(box, corner, corner, ringShadow)
                ring.alpha = (170 + 85 * pulse).toInt()
                canvas.drawRoundRect(box, corner, corner, ring)
                drawHand(canvas, box, h.gesture, card)
            }
        }
    }

    private fun drawHand(canvas: Canvas, box: RectF, gesture: Gesture, card: RectF?) {
        if (gesture == Gesture.NONE) return
        val cx = box.centerX()
        // The hand goes below the target, or above it when below is off screen or under the card.
        val handH = 70 * density
        fun underCard(top: Float, bottom: Float) = card != null && top < card.bottom && bottom > card.top
        val belowOk = box.bottom + handH < height && !underCard(box.bottom, box.bottom + handH)
        val aboveOk = box.top - handH > 0 && !underCard(box.top - handH, box.top)
        val below = belowOk || !aboveOk
        val baseY = if (below) box.bottom + 58 * density else box.top - 12 * density
        val emoji = if (below) "👆" else "👇"
        when (gesture) {
            Gesture.TAP -> {
                // Hand moves towards the button and back.
                val bob = (Math.sin(phase * 4 * Math.PI).toFloat()) * 10 * density
                canvas.drawText(emoji, cx, baseY + if (below) bob else -bob, hand)
            }
            Gesture.LONG_PRESS -> {
                // Hand stays still while a circle fills up: "press and keep holding".
                canvas.drawText(emoji, cx, baseY, hand)
                val radius = 30 * density
                val cy = box.centerY()
                canvas.drawArc(cx - radius, cy - radius, cx + radius, cy + radius, -90f, 360f * phase, false, hold)
            }
            else -> Unit
        }
    }

    private fun drawSwipe(canvas: Canvas, up: Boolean, card: RectF?) {
        val cx = width / 2f
        // Move the hand only through the part of the screen the card leaves free.
        var top = 0f
        var bottom = height.toFloat()
        if (card != null) {
            if (card.centerY() < height / 2f) top = maxOf(top, card.bottom) else bottom = minOf(bottom, card.top)
        }
        val handH = 56 * density // the emoji is drawn above its baseline
        val span = (bottom - top - handH).coerceAtLeast(0f)
        val high = top + handH + span * 0.2f
        val low = top + handH + span * 0.85f
        val from = if (up) low else high
        val to = if (up) high else low
        val y = from + (to - from) * phase
        canvas.drawText("👆", cx, y, hand)
    }
}
