package com.cucutech

import com.cucutech.ai.GoalKind
import com.cucutech.session.QuickIntent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class QuickIntentTest {
    @Test fun clearPhrasesStartTheRightHelper() {
        assertEquals(GoalKind.READ_SCREEN, QuickIntent.clear("告诉我这一面在说什么"))
        assertEquals(GoalKind.READ_SCREEN, QuickIntent.clear("读给我听"))
        assertEquals(GoalKind.SCAM_CHECK, QuickIntent.clear("这是骗子吗？"))
        assertEquals(GoalKind.SCAM_CHECK, QuickIntent.clear("ini penipu ke"))
        assertEquals(GoalKind.PRESSED_WRONG, QuickIntent.clear("我按错了"))
        assertEquals(GoalKind.CALL_FAMILY, QuickIntent.clear("帮我打给家人"))
        // Everything else goes to the AI.
        assertNull(QuickIntent.clear("帮我在YouTube搜一下周杰伦"))
        assertNull(QuickIntent.clear("我要删除这个聊天"))
    }

    @Test fun offlineSearchesGoToTheInternet() {
        assertEquals(GoalKind.WEB_SEARCH, QuickIntent.offline("帮我搜一下AI的资料"))
        assertEquals(GoalKind.WEB_SEARCH, QuickIntent.offline("help me to search about info for AI"))
        assertTrue(QuickIntent.looksLikeWebSearch("tolong cari maklumat tentang AI"))
    }

    @Test fun searchingInsideANamedAppStaysAPhoneTask() {
        assertFalse(QuickIntent.looksLikeWebSearch("帮我在YouTube搜一下周杰伦"))
        assertEquals(GoalKind.TASK, QuickIntent.offline("search my son in WhatsApp"))
        assertEquals(GoalKind.TASK, QuickIntent.offline("字太小了，我看不清"))
    }

    @Test fun familyWordsAndNames() {
        assertTrue(QuickIntent.isFamilyWord("我儿子"))
        assertTrue(QuickIntent.isFamilyWord("my grandson"))
        assertFalse(QuickIntent.isFamilyWord("王医生"))
        assertTrue(QuickIntent.sameName("阿明", "阿明"))
        assertTrue(QuickIntent.sameName("Ah Ming (grandson)", "ah ming"))
        assertFalse(QuickIntent.sameName("阿明", "王医生"))
    }
}
