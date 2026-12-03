package com.cucutech

import com.cucutech.session.StepMemory
import com.cucutech.session.StepMemory.Check
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class StepMemoryTest {

    @Test
    fun newStepIsAllowed() {
        val m = StepMemory()
        assertEquals(Check.NEW, m.check("tap", "Play", null))
    }

    /** The YouTube play / pause loop from the first phone test. */
    @Test
    fun sameTapWarnsOnceThenAsksElder() {
        val m = StepMemory()
        m.record("tap", "Play video", null)
        assertEquals(Check.WARN, m.check("tap", "Play video", null))
        assertEquals(Check.ASK_ELDER, m.check("tap", "play video ", null))
    }

    @Test
    fun differentButtonsAndTextsAreDifferentSteps() {
        val m = StepMemory()
        m.record("tap", "Search", null)
        m.record("type_text", "Search YouTube", "AI短剧")
        assertEquals(Check.NEW, m.check("tap", "AI短剧 第1集", null))
        assertEquals(Check.NEW, m.check("type_text", "Search YouTube", "AI 短剧 合集"))
        assertEquals(Check.WARN, m.check("type_text", "Search YouTube", "AI短剧"))
    }

    @Test
    fun scrollingAndBackMayRepeat() {
        val m = StepMemory()
        repeat(3) {
            assertEquals(Check.NEW, m.check("scroll_down", null, null))
            m.record("scroll_down", null, null)
            assertEquals(Check.NEW, m.check("back", null, null))
            m.record("back", null, null)
        }
    }

    @Test
    fun fingerprintIgnoresNothingButLabels() {
        val a = StepMemory.fingerprint("com.google.android.youtube", listOf("Play", "0:12"))
        assertEquals(a, StepMemory.fingerprint("com.google.android.youtube", listOf("Play", "0:12")))
        assertNotEquals(a, StepMemory.fingerprint("com.google.android.youtube", listOf("Pause", "0:12")))
    }
}
