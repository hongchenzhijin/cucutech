package com.cucutech

import com.cucutech.ai.CloseGuess
import com.cucutech.ai.GoalKind
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSize
import com.cucutech.screen.ScreenSnapshot
import com.cucutech.screen.SnapshotData
import com.cucutech.session.AdCloser
import com.cucutech.session.QuickIntent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AdCloserTest {
    private fun snap(pkg: String = "com.example.game", vararg nodes: ScreenNode) =
        ScreenSnapshot(SnapshotData(pkg, ScreenSize(1080, 2400), nodes.toList()), emptyMap())

    private val advert = ScreenNode(1, desc = "Install now", click = true, bounds = listOf(60, 600, 1020, 1800))

    @Test fun findsTheTinyCrossNotTheAdvert() {
        val x = ScreenNode(2, desc = "Close", click = true, bounds = listOf(960, 610, 1010, 660), parent = 1)
        val best = AdCloser.best(snap(nodes = arrayOf(advert, x)))
        assertEquals(2, best?.node?.id)
    }

    @Test fun findsCloseByViewIdWhenThereIsNoLabel() {
        val x = ScreenNode(2, viewId = "com.ads.sdk:id/iv_close", click = true, bounds = listOf(960, 200, 1020, 260))
        assertEquals(2, AdCloser.best(snap(nodes = arrayOf(advert, x)))?.node?.id)
    }

    @Test fun chineseSkipWithCountdownCanBePressedWhenClickable() {
        val skip = ScreenNode(2, text = "跳过 3", click = true, bounds = listOf(880, 120, 1040, 200))
        assertEquals(2, AdCloser.best(snap(nodes = arrayOf(skip)))?.node?.id)
    }

    @Test fun skipInFiveIsWaitingNotPressed() {
        val wait = ScreenNode(2, text = "Skip ad in 5", bounds = listOf(800, 1500, 1060, 1600))
        val s = snap(nodes = arrayOf(wait))
        assertNull(AdCloser.best(s))
        assertTrue(AdCloser.isCountingDown(s))
    }

    @Test fun neverPicksInstallOpenOrCloseTab() {
        val s = snap(
            "com.android.chrome",
            ScreenNode(1, text = "Download", click = true, bounds = listOf(900, 100, 1060, 180)),
            ScreenNode(2, desc = "Close tab", click = true, bounds = listOf(960, 100, 1040, 180)),
            ScreenNode(3, text = "Open app", click = true, bounds = listOf(900, 300, 1060, 380)),
        )
        assertNull(AdCloser.best(s))
    }

    @Test fun nothingOnBankingScreens() {
        val x = ScreenNode(2, desc = "Close", click = true, bounds = listOf(960, 610, 1010, 660))
        assertTrue(AdCloser.candidates(snap("com.maybank2u.life", x)).isEmpty())
    }

    @Test fun aiGuessIsCheckedBeforeTapping() {
        val s = snap(nodes = arrayOf(advert, ScreenNode(3, text = "Install", click = true, bounds = listOf(300, 1600, 780, 1750))))
        // A sure guess in the advert's top-right corner: allowed.
        assertNotNull(AdCloser.checkPoint(CloseGuess(found = true, x = 0.92, y = 0.26, confidence = 0.8), s))
        // Unsure, waiting, on the Install button, or in the status bar: refused.
        assertNull(AdCloser.checkPoint(CloseGuess(found = true, x = 0.92, y = 0.26, confidence = 0.5), s))
        assertNull(AdCloser.checkPoint(CloseGuess(found = true, x = 0.92, y = 0.26, confidence = 0.9, waiting = true), s))
        assertNull(AdCloser.checkPoint(CloseGuess(found = true, x = 0.5, y = 0.70, confidence = 0.9), s))
        assertNull(AdCloser.checkPoint(CloseGuess(found = true, x = 0.9, y = 0.01, confidence = 0.9), s))
        assertNull(AdCloser.checkPoint(CloseGuess(found = false, x = 0.9, y = 0.3, confidence = 0.9), s))
    }

    @Test fun closeAdPhrases() {
        assertEquals(GoalKind.CLOSE_AD, QuickIntent.clear("帮我把这个广告关掉"))
        assertEquals(GoalKind.CLOSE_AD, QuickIntent.clear("广告的叉叉按不到"))
        assertEquals(GoalKind.CLOSE_AD, QuickIntent.clear("please close the advertisement"))
        assertEquals(GoalKind.CLOSE_AD, QuickIntent.clear("tolong tutup iklan ni"))
        // Asking what an advert says is reading the screen, not closing it.
        assertFalse(QuickIntent.isCloseAd("这个广告在说什么"))
        // "Is this advert a scam?" is a scam check.
        assertEquals(GoalKind.SCAM_CHECK, QuickIntent.clear("这个广告是骗子吗"))
    }
}
