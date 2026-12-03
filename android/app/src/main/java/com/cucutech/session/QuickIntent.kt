package com.cucutech.session

import com.cucutech.ai.GoalKind

/**
 * Word checks that need no AI. [clear] catches phrases that can only mean one thing ("读给我听",
 * "这是骗子吗"), so they start at once. [offline] is the backup when the AI cannot be reached.
 */
object QuickIntent {
    private val READ = listOf(
        "读给我听", "念给我听", "这一面在说什么", "这页在说什么", "这里写什么", "这里说什么", "这是什么意思", "看不懂",
        "read to me", "read this", "what does this say", "bacakan", "apa ni", "படித்துக் காட்டு",
    )
    private val SCAM = listOf("骗子", "骗人", "诈骗", "可以相信吗", "是真的吗", "scam", "penipu", "tipu", "மோசடி")
    private val WRONG = listOf("按错", "点错", "pressed wrong", "salah tekan", "தவறாக அழுத்")
    /** "关广告", "close the ad", "tutup iklan". Chinese: 广告 together with a close word, since "这个广告说什么" is reading. */
    private val AD_EN_MS_TA = listOf(
        "close ad", "close the ad", "close this ad", "close advert", "close the advert", "close advertisement",
        "close the advertisement", "close this advertisement", "skip ad", "skip the ad", "remove the ad", "get rid of the ad",
        "tutup iklan", "buang iklan", "langkau iklan", "விளம்பரத்தை மூடு", "விளம்பரம் மூடு",
    )
    private val AD_ZH_CLOSE = listOf("关", "掉", "叉", "跳过", "去掉", "不要", "拿走")
    private val CALL = listOf("打给家人", "打电话给家人", "call family", "call my family", "telefon keluarga")
    /** "Watch how I do it and remember it" (skill/LearnSession). */
    private val LEARN = listOf(
        "学一下", "学学", "你学着", "记住怎么", "记住我怎么", "教你", "看我怎么做",
        "learn this", "learn how", "remember how", "watch me", "watch how i",
        "ingat cara", "belajar cara", "tengok saya buat", "கற்றுக்கொள்", "நினைவில் வை",
    )
    /** "Fill in this form with my details" (skill/SkillSession.fillForm). */
    private val FILL = listOf(
        "帮我填", "替我填", "填表", "填资料", "填这个", "填一下",
        "fill this", "fill in this", "fill in the form", "fill the form", "fill it in", "fill in for me", "fill up the form",
        "isi borang", "tolong isi", "isikan", "படிவத்தை நிரப்பு", "நிரப்பு",
    )
    /** Words of tasks people repeat with the same answers: CucuTech offers to learn them. */
    private val FORM = listOf(
        "预约", "预订", "订位", "挂号", "报名", "登记", "申请", "表格",
        "appointment", "booking", "book a", "register", "registration", "apply", "application", "form",
        "temujanji", "tempah", "daftar", "borang", "mohon", "முன்பதிவு", "பதிவு", "விண்ணப்ப",
    )

    private val SEARCH = listOf(
        "搜一下", "搜一搜", "搜索", "帮我搜", "找一找", "找一下资料", "查一查", "查一下", "什么是", "是什么",
        "cari", "carikan", "google", "search", "look up", "what is",
        "தேடு", "என்ன",
    )
    private val APPS = listOf(
        "whatsapp", "youtube", "facebook", "tiktok", "instagram", "telegram", "wechat", "微信", "脸书", "油管", "相册", "photo", "gallery",
    )

    private val FAMILY = listOf(
        "家人", "家里", "儿子", "女儿", "孙子", "孙女", "外孙", "老婆", "老公", "太太", "先生", "哥哥", "姐姐", "弟弟", "妹妹", "媳妇", "女婿",
        "family", "son", "daughter", "grandson", "granddaughter", "grandchild", "wife", "husband", "cucu", "anak", "keluarga", "isteri", "suami",
        "குடும்ப", "மகன்", "மகள்", "பேரன்", "பேத்தி",
    )

    /** "儿子", "my grandson", "keluarga": words for family rather than a name. */
    fun isFamilyWord(text: String): Boolean {
        val t = text.lowercase()
        return FAMILY.any { t.contains(it) }
    }

    /** A family contact's saved name and the name the elder said refer to the same person. */
    fun sameName(saved: String, said: String): Boolean {
        val a = saved.trim().lowercase()
        val b = said.trim().lowercase()
        return a.isNotEmpty() && b.isNotEmpty() && (a.contains(b) || b.contains(a))
    }

    /** A request that can only mean one built-in helper, or null. */
    fun clear(text: String): GoalKind? {
        val t = text.lowercase()
        return when {
            LEARN.any { t.contains(it) } -> GoalKind.LEARN
            SCAM.any { t.contains(it) } -> GoalKind.SCAM_CHECK
            isCloseAd(t) -> GoalKind.CLOSE_AD
            WRONG.any { t.contains(it) } -> GoalKind.PRESSED_WRONG
            FILL.any { t.contains(it) } -> GoalKind.FILL_FORM
            READ.any { t.contains(it) } -> GoalKind.READ_SCREEN
            CALL.any { t.contains(it) } -> GoalKind.CALL_FAMILY
            else -> null
        }
    }

    /** "预约", "booking", "borang": a task worth learning once (skill/LearnSession). */
    fun looksLikeForm(text: String): Boolean {
        val t = text.lowercase()
        return FORM.any { t.contains(it) }
    }

    /** "把广告关掉", "close the ad", "tutup iklan ni". */
    fun isCloseAd(text: String): Boolean {
        val t = text.lowercase()
        if (AD_EN_MS_TA.any { t.contains(it) }) return true
        return t.contains("广告") && AD_ZH_CLOSE.any { t.contains(it) }
    }

    /** Without the AI: the clear helpers, then "搜一下…" goes to Google, else a phone task. */
    fun offline(text: String): GoalKind = clear(text) ?: if (looksLikeWebSearch(text)) GoalKind.WEB_SEARCH else GoalKind.TASK

    /** "搜一下…" without an app name: search the internet, not the app that happens to be open. */
    fun looksLikeWebSearch(text: String): Boolean {
        val t = text.lowercase()
        return SEARCH.any { t.contains(it) } && APPS.none { t.contains(it) }
    }
}
