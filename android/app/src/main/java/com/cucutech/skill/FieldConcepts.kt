package com.cucutech.skill

/**
 * Word checks on form labels, in the four languages (no AI, plain Kotlin, unit-tested):
 * what a box asks for (so an answer learned on one form fills another), whether it changes each
 * time, and which buttons send the form. Labels on Malaysian hospital and clinic forms are mostly
 * English or Malay; Chinese and Tamil cover apps set to those languages.
 */
object FieldConcepts {
    const val NAME = "name"
    const val IC = "ic"
    const val PASSPORT = "passport"
    const val PHONE = "phone"
    const val EMAIL = "email"
    const val ADDRESS = "address"
    const val POSTCODE = "postcode"
    const val DOB = "dob"

    /** The answers family can type in "My details", in display order. */
    val DETAILS = listOf(NAME, IC, PHONE, EMAIL, ADDRESS, POSTCODE, DOB)

    private val rules: List<Pair<String, Regex>> = listOf(
        // Order matters: "Name as per IC" is a name; then IC before the plain "name" rule.
        NAME to rx("^(full |patient'?s? |)name ?\\(?as per|^nama (penuh )?\\(?(seperti|mengikut)"),
        IC to rx("\\b(ic|nric|mykad|i/c|identity card|identity no|id no|ic no|ic number|no\\.? ?k/?p|kad pengenalan|no\\.? kad pengenalan)\\b|身份证|身份證|அடையாள அட்டை"),
        PASSPORT to rx("\\bpassport\\b|\\bpasport\\b|护照|護照|கடவுச்சீட்டு"),
        EMAIL to rx("e-?mail|e-?mel|电邮|邮箱|電郵|மின்னஞ்சல்"),
        PHONE to rx("\\b(phone|mobile|handphone|h/p|tel|telephone|contact (no|number)|telefon|no\\.? tel|no\\.? telefon)\\b|电话|手机|電話|手機|தொலைபேசி|கைபேசி"),
        POSTCODE to rx("post ?code|poskod|zip|邮编|邮政编码|அஞ்சல் குறியீடு"),
        DOB to rx("date of birth|\\bdob\\b|birth ?date|tarikh lahir|出生日期|生日|பிறந்த தேதி"),
        ADDRESS to rx("\\baddress\\b|\\balamat\\b|地址|住址|முகவரி"),
        // Not "first name" / "last name": split boxes cannot take the whole name.
        NAME to rx("^(full |patient'?s? |your |)name$|^(full |patient'?s? |your |)name\\b(?! of)|^nama( penuh| pesakit)?$|nama penuh|nama pesakit|姓名|^名字|全名|^பெயர்"),
    )

    /** Boxes about someone else (emergency contact, next of kin): never filled with the elder's answers. */
    private val someoneElse = rx("emergency|next of kin|relative|waris|kecemasan|referr|doctor'?s name|nama doktor|紧急|联系人|亲属|அவசர")

    /** What the box asks for, or null if it is none of the known details. */
    fun conceptOf(label: String?): String? {
        val l = norm(label)
        if (l.isEmpty() || someoneElse.containsMatchIn(l)) return null
        return rules.firstOrNull { (_, r) -> r.containsMatchIn(l) }?.first
    }

    fun isSensitive(concept: String?, label: String?): Boolean =
        concept == IC || concept == PASSPORT || (label != null && conceptOf(label) in setOf(IC, PASSPORT))

    private val changes = rx(
        "\\b(dates?|times?|days?|slots?|sessions?|reasons?|symptoms?|complaints?|remarks?|notes?|comments?|messages?|" +
            "enquir(y|ies)|inquir(y|ies)|preferred|appointment|visit|tarikh|masa|hari|sebab|tujuan|simptom|catatan|nota|komen|mesej)\\b" +
            "|日期|时间|時間|原因|症状|备注|備註|留言|说明|预约日|தேதி|நேரம்|காரணம்|குறிப்பு",
    )

    /** Answers that are different every time (date, time, reason for visit): asked, not reused. Date of birth is not. */
    fun variesEachTime(label: String?): Boolean {
        val l = norm(label)
        if (conceptOf(l) == DOB) return false
        return changes.containsMatchIn(l)
    }

    private val submit = rx(
        "^(submit|send|confirm|book|book now|book appointment|make (an )?appointment|request (an )?appointment|" +
            "request|register|sign up|finish|done|place order|pay|pay now|apply)\\b" +
            "|^(hantar|sahkan|tempah|daftar|mohon|selesai)\\b" +
            "|^(提交|发送|發送|确认|確認|预约|預約|预订|報名|报名|登记|完成)" +
            "|^(சமர்ப்பி|அனுப்பு|உறுதிப்படுத்து|பதிவு)",
    )

    /** A button that sends the form. Only counts after something was written (see SkillRecorder). */
    fun looksLikeSubmit(label: String?): Boolean = submit.containsMatchIn(norm(label))

    private val choice = rx(
        "^\\d{1,2}$|^\\d{1,2}[:.]\\d{2}( ?(am|pm))?$|^\\d{1,2} ?(am|pm)$|\\b\\d{1,2}[/-]\\d{1,2}([/-]\\d{2,4})?\\b" +
            "|^(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\\b" +
            "|^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t|tember)?|oct(ober)?|nov(ember)?|dec(ember)?)\\b" +
            "|^(isnin|selasa|rabu|khamis|jumaat|sabtu|ahad|pagi|petang)\\b" +
            "|^\\d{1,2} ?(日|号|號)$|星期|周[一二三四五六日]|上午|下午|早上|晚上|^\\d{1,2}月" +
            "|திங்கள்|செவ்வாய்|புதன்|வியாழன்|வெள்ளி|சனி|ஞாயிறு",
    )

    /** A press that picks a date, day or time slot: the elder chooses it again each time. */
    fun looksLikeChoice(label: String?): Boolean =
        choice.containsMatchIn(label.orEmpty().trim().lowercase().replace(Regex("\\s+"), " ")) // Keeps the ":" of "10:30".

    /** "880101-14-5678" → "••••••••5678": shown on cards, never read out loud. */
    fun mask(value: String): String {
        val keep = value.filter { it.isLetterOrDigit() }.takeLast(4)
        return "••••" + keep
    }

    private fun rx(p: String) = Regex(p, RegexOption.IGNORE_CASE)
}
