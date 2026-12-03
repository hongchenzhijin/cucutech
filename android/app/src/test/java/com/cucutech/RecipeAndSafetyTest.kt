package com.cucutech

import com.cucutech.recipe.Recipe
import com.cucutech.recipe.TargetMatcher
import com.cucutech.recipe.TargetSpec
import com.cucutech.safety.Safety
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSize
import com.cucutech.screen.ScreenSnapshot
import com.cucutech.screen.SnapshotData
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class RecipeAndSafetyTest {
    private val json = Json { ignoreUnknownKeys = true }

    private val recipes: List<Recipe> by lazy {
        File("src/main/assets/recipes").listFiles { f -> f.extension == "json" }!!
            .sortedBy { it.name }
            .map { json.decodeFromString<Recipe>(it.readText()) }
    }

    /** Same algorithm as RecipeRepository.matchLocal, without needing an Android Context. */
    private fun match(goal: String, lang: Lang): String? {
        val g = goal.lowercase()
        fun ok(groups: List<List<String>>?) = !groups.isNullOrEmpty() && groups.all { gr -> gr.any { g.contains(it.lowercase()) } }
        return (recipes.firstOrNull { ok(it.match[lang.code]) } ?: recipes.firstOrNull { r -> r.match.values.any { ok(it) } })?.id
    }

    @Test fun allRecipesParseAndHaveFourLanguageTitles() {
        assertEquals(6, recipes.size)
        recipes.forEach { r ->
            listOf("zh", "ms", "ta", "en").forEach { assertTrue("${r.id} title $it", r.title[it]?.isNotBlank() == true) }
            r.steps.forEach { s -> assertTrue("${r.id}/${s.id} has zh", s.say["zh"]?.isNotBlank() == true) }
        }
    }

    @Test fun mandarinGoalsMatchTheRightRecipe() {
        assertEquals("wa-delete-chat", match("我要删除这个聊天", Lang.ZH))
        assertEquals("wa-delete-chat", match("怎样删掉 WhatsApp 的对话", Lang.ZH))
        assertEquals("wa-clear-cache", match("手机说空间满了", Lang.ZH))
        assertEquals("bigger-text", match("字太小了，我看不清", Lang.ZH))
        assertEquals("wa-video-call", match("我要跟孙子视频", Lang.ZH))
        assertEquals("fb-not-interested", match("这个帖子我不想看", Lang.ZH))
        assertNull(match("今天天气怎样", Lang.ZH))
    }

    @Test fun mixedLanguageAndOtherLanguagesMatch() {
        assertEquals("wa-delete-chat", match("delete 这个 chat", Lang.ZH))
        assertEquals("wa-delete-chat", match("Saya nak padam chat ini", Lang.MS))
        assertEquals("wa-clear-cache", match("my phone storage is full", Lang.EN))
    }

    @Test fun pinChatMatchesGrandpasWordsEvenWhenMisheard() {
        // 27 Nov, real session: said "WhatsApp里面…contact的名字 我要放在上面", phone wrote this.
        assertEquals("wa-pin-chat", match("娃娃在里面的饭店有几个人我要放在前面", Lang.ZH))
        assertEquals("wa-pin-chat", match("WhatsApp里面我contact的名字我要放在上面", Lang.ZH))
        assertEquals("wa-pin-chat", match("pin this chat to the top", Lang.EN))
        // Deleting is still deleting.
        assertEquals("wa-delete-chat", match("我要删除这个聊天", Lang.ZH))
    }

    @Test fun pinTargetNeverPicksUnpin() {
        val pin = recipes.first { it.id == "wa-pin-chat" }.steps.first { it.id == "pin" }.target!!
        val alreadyPinned = snapshot(node(1, desc = "Unpin chat"), node(2, desc = "Delete"))
        assertNull(TargetMatcher.find(pin, alreadyPinned))
        val notPinned = snapshot(node(1, desc = "Pin chat"), node(2, desc = "Delete"))
        assertEquals(1, TargetMatcher.find(pin, notPinned)?.id)
    }

    @Test fun deniedPackages() {
        assertTrue(Safety.isDeniedPackage("my.com.tngdigital.ewallet"))
        assertTrue(Safety.isDeniedPackage("com.example.mybank.mobile"))
        assertTrue(Safety.isDeniedPackage("com.shopeepay.my"))
        assertFalse(Safety.isDeniedPackage("com.whatsapp"))
        assertFalse(Safety.isDeniedPackage("com.facebook.katana"))
        assertFalse(Safety.isDeniedPackage("com.android.settings"))
    }

    @Test fun grabIsHelpedButNotItsPinScreens() {
        // 27 Nov: "I wanna go to the nearest shopping mall" in Grab was refused as a money app.
        assertFalse(Safety.isDeniedPackage("com.grabtaxi.passenger"))
        assertTrue(Safety.isMoneyCareful("com.grabtaxi.passenger"))
        val search = snapshot("com.grabtaxi.passenger", node(1, text = "Where to?"), node(2, text = "Move the pin to your pickup point"))
        assertFalse(Safety.isBlockedScreen(search))
        val pin = snapshot("com.grabtaxi.passenger", node(1, text = "Enter your 6-digit PIN"))
        assertTrue(Safety.isBlockedScreen(pin))
        // Real e-wallets stay fully blocked.
        assertTrue(Safety.isBlockedScreen(snapshot("my.com.tngdigital.ewallet", node(1, text = "Home"))))
    }

    @Test fun spendingButtonsAreRecognised() {
        assertTrue(Safety.looksLikeSpending("Book GrabCar"))
        assertTrue(Safety.looksLikeSpending("Place order"))
        assertTrue(Safety.looksLikeSpending("Top up"))
        assertTrue(Safety.looksLikeSpending("确认预订"))
        assertTrue(Safety.looksLikeSpending("Bayar sekarang"))
        assertFalse(Safety.looksLikeSpending("Facebook"))
        assertFalse(Safety.looksLikeSpending("GrabPay"))
        assertFalse(Safety.looksLikeSpending("Where to?"))
        assertFalse(Safety.looksLikeSpending("Mid Valley Megamall"))
    }

    @Test fun secretFieldsAndDestructiveWords() {
        assertTrue(Safety.isSecretField(node(1, password = true)))
        assertTrue(Safety.isSecretField(node(1, edit = true, hint = "Enter OTP")))
        assertTrue(Safety.isSecretField(node(1, edit = true, hint = "请输入验证码")))
        assertFalse(Safety.isSecretField(node(1, edit = true, hint = "Search")))
        assertTrue(Safety.looksDestructive("Delete chat"))
        assertTrue(Safety.looksDestructive("删除聊天"))
        assertTrue(Safety.looksDestructive("Clear data"))
        assertFalse(Safety.looksDestructive("Clear cache"))
        assertFalse(Safety.looksDestructive("Video call"))
    }

    @Test fun matcherPrefersViewIdThenDescThenExactText() {
        val snap = snapshot(
            node(1, viewId = "com.whatsapp:id/contact_row_container", click = true),
            node(2, desc = "Delete"),
            node(3, text = "Delete for everyone"),
            node(4, text = "Delete chat"),
            node(5, text = "Clear data"),
        )
        assertEquals(1, TargetMatcher.find(TargetSpec(viewId = listOf("com.whatsapp:id/contact_row_container")), snap)?.id)
        assertEquals(2, TargetMatcher.find(TargetSpec(anyDesc = listOf("Delete")), snap)?.id)
        // Exact text wins over "starts with".
        assertEquals(4, TargetMatcher.find(TargetSpec(anyText = listOf("Delete chat", "Delete")), snap)?.id)
        // "Clear cache" never matches "Clear data".
        assertNull(TargetMatcher.find(TargetSpec(anyText = listOf("Clear cache")), snap))
    }

    @Test fun matcherNeverReturnsSecretFields() {
        val snap = snapshot(node(1, text = "PIN", edit = true, password = true))
        assertNull(TargetMatcher.find(TargetSpec(anyText = listOf("PIN")), snap))
    }

    private fun node(
        id: Int, text: String? = null, desc: String? = null, hint: String? = null, viewId: String? = null,
        click: Boolean = false, edit: Boolean = false, password: Boolean = false,
    ) = ScreenNode(id, text, desc, hint, viewId, "View", click, false, edit, false, null, password, listOf(0, id * 100, 1080, id * 100 + 90))

    private fun snapshot(vararg nodes: ScreenNode) = snapshot("com.whatsapp", *nodes)

    private fun snapshot(pkg: String, vararg nodes: ScreenNode) =
        ScreenSnapshot(SnapshotData(pkg, ScreenSize(1080, 2400), nodes.toList()), emptyMap())
}
