package com.cucutech

import com.cucutech.overlay.BinTarget
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BinTargetTest {
    // A 1080 x 2400 screen: bin circle of radius 120 px at the bottom centre, 50 px of slack.
    private fun over(x: Float, y: Float) = BinTarget.isOver(x, y, 540f, 2150f, 120f, 50f)

    @Test fun overTheBinCountsEvenWithShakyHands() {
        assertTrue(over(540f, 2150f))
        assertTrue(over(680f, 2200f)) // 140 + a bit off centre, inside radius + slack.
    }

    @Test fun elsewhereDoesNotHideTheButton() {
        assertFalse(over(540f, 1800f)) // Just above the bin.
        assertFalse(over(950f, 2150f)) // Bottom-right corner, where people park the button.
        assertFalse(over(100f, 300f))
    }
}
