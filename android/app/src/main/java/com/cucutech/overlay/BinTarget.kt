package com.cucutech.overlay

import kotlin.math.hypot

/**
 * "Drag the Help button to the bin to hide it", like YouTube's floating player.
 * Pure geometry, so it is unit-tested (BinTargetTest).
 */
object BinTarget {
    /**
     * True when the dragged button's centre is over the bin. [slackPx] makes the bin easier to hit
     * than it looks: shaky hands should not have to land exactly on it.
     */
    fun isOver(buttonCx: Float, buttonCy: Float, binCx: Float, binCy: Float, binRadiusPx: Float, slackPx: Float): Boolean =
        hypot(buttonCx - binCx, buttonCy - binCy) <= binRadiusPx + slackPx
}
