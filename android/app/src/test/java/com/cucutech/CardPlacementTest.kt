package com.cucutech

import com.cucutech.overlay.CardPlacement
import org.junit.Assert.assertEquals
import org.junit.Test

class CardPlacementTest {
    // A 2640 px tall Honor screen with a ~900 px card, like the field screenshot.
    private fun place(top: Int?, bottom: Int?, card: Int = 900, noTargetAtTop: Boolean = false) =
        CardPlacement.choose(0, 2640, card, top, bottom, gap = 30, noTargetAtTop = noTargetAtTop)

    @Test fun targetNearTopPutsCardAtBottom() =
        assertEquals(CardPlacement.Result(atTop = false, fits = true), place(300, 450))

    @Test fun targetNearBottomPutsCardAtTop() =
        assertEquals(CardPlacement.Result(atTop = true, fits = true), place(2200, 2350))

    @Test fun bothSidesFitPicksRoomierSide() =
        // Card fits above (1020 px) and below (1410 px): below has more room.
        assertEquals(CardPlacement.Result(atTop = false, fits = true), place(1050, 1200))

    @Test fun onlyTopHasRoom() =
        // Below has only 610 px, too little for the card: it goes on top.
        assertEquals(CardPlacement.Result(atTop = true, fits = true), place(1880, 2000))

    @Test fun targetAt35PercentWithBigCardGoesBelow() =
        // Field case: a "Ride to airport" chip at ~1120 px; the top card (0..1040) covered the row above it.
        assertEquals(CardPlacement.Result(atTop = false, fits = true), place(1060, 1180))

    @Test fun tallTargetNeitherSideFits() =
        assertEquals(CardPlacement.Result(atTop = false, fits = false), place(800, 1800))

    @Test fun noTargetUsesHint() {
        assertEquals(CardPlacement.Result(atTop = true, fits = true), place(null, null, noTargetAtTop = true))
        assertEquals(CardPlacement.Result(atTop = false, fits = true), place(null, null, noTargetAtTop = false))
    }
}
