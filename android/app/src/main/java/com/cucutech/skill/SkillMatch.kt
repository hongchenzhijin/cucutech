package com.cucutech.skill

/**
 * Does a new request ask for a skill learned before? Works without AI (plain Kotlin, unit-tested);
 * the AI understand step is the backup for differently worded requests.
 *
 * Words are compared with weights: names ("Gleneagles", "KPJ") count fully, everyday booking words
 * ("appointment", "预约", "doktor") count little, so "book an appointment at KPJ" does not replay
 * the Gleneagles skill. Chinese is compared in pairs of characters, since it has no spaces.
 * A match is still confirmed by the elder before anything happens (SkillSession's first card).
 */
object SkillMatch {
    const val THRESHOLD = 0.55

    private val common = setOf(
        "book", "booking", "appointment", "appointments", "make", "doctor", "doctors", "hospital", "clinic", "form", "fill",
        "online", "see", "visit", "check", "up", "checkup",
        "temujanji", "buat", "tempah", "doktor", "klinik", "borang", "isi", "jumpa",
        "预约", "医生", "医院", "诊所", "看医", "挂号", "表格", "填表", "看病", "预订",
    )
    private val stopWords = setOf(
        "i", "want", "wanna", "to", "a", "an", "the", "at", "in", "on", "for", "my", "me", "please", "help", "can", "you",
        "would", "like", "do", "need", "with", "again", "it", "this", "of",
        "saya", "nak", "mahu", "hendak", "di", "ke", "untuk", "tolong", "boleh", "dengan", "mau", "lagi", "ini", "itu",
    )
    private const val STOP_CHARS = "我要想帮幫请請的在一下吧呢啊了给你去个再次这那"

    private val run = Regex("\\p{IsHan}+|[\\p{L}\\p{M}\\p{N}&&[^\\p{IsHan}]]+")

    fun tokens(s: String): Map<String, Double> {
        val out = HashMap<String, Double>()
        fun add(t: String) { out[t] = if (t in common) 0.3 else 1.0 }
        for (m in run.findAll(s.lowercase())) {
            val r = m.value
            if (r[0].isHan()) {
                val h = r.filterNot { it in STOP_CHARS }
                if (h.length == 1) add(h) else h.windowed(2).forEach(::add)
            } else if (r.length >= 2 && r !in stopWords) {
                add(r)
            }
        }
        return out
    }

    /** 0–1: weighted overlap of the words of [a] and [b]. */
    fun score(a: String, b: String): Double {
        val ta = tokens(a)
        val tb = tokens(b)
        if (ta.isEmpty() || tb.isEmpty()) return 0.0
        val shared = ta.keys.intersect(tb.keys).sumOf { ta.getValue(it) }
        return 2 * shared / (ta.values.sum() + tb.values.sum())
    }

    fun best(request: String, skills: List<Skill>): Skill? =
        skills
            .map { s -> s to (listOf(s.title) + s.asked).maxOf { score(request, it) } }
            .filter { it.second >= THRESHOLD }
            .maxByOrNull { it.second }
            ?.first

    private fun Char.isHan() = Character.UnicodeScript.of(code) == Character.UnicodeScript.HAN
}
