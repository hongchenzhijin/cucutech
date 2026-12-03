package com.cucutech

import com.cucutech.ai.GoalKind
import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSize
import com.cucutech.screen.ScreenSnapshot
import com.cucutech.screen.SnapshotData
import com.cucutech.session.QuickIntent
import com.cucutech.skill.FieldConcepts
import com.cucutech.skill.FieldFinder
import com.cucutech.skill.FieldKey
import com.cucutech.skill.Skill
import com.cucutech.skill.SkillMatch
import com.cucutech.skill.SkillRecorder
import com.cucutech.skill.SkillStep
import com.cucutech.skill.SkillTarget
import com.cucutech.skill.StepKind
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Learn once, do it again (DESIGN.md §20): the plain-Kotlin parts. */
class SkillTest {
    private val chrome = "com.android.chrome"

    private fun snap(pkg: String = chrome, vararg nodes: ScreenNode) =
        ScreenSnapshot(SnapshotData(pkg, ScreenSize(1080, 2400), nodes.toList()), emptyMap())

    private fun label(id: Int, text: String, top: Int) = ScreenNode(id, text = text, bounds = listOf(40, top, 700, top + 50))
    private fun box(id: Int, top: Int, text: String? = null, hint: String? = null, password: Boolean = false, viewId: String? = null) =
        ScreenNode(id, text = text, hint = hint, edit = true, click = true, password = password, viewId = viewId, bounds = listOf(40, top, 1040, top + 100))

    // ------------------------------------------------------------ what a box asks for

    @Test fun knowsCommonFormLabels() {
        assertEquals(FieldConcepts.NAME, FieldConcepts.conceptOf("Full Name*"))
        assertEquals(FieldConcepts.NAME, FieldConcepts.conceptOf("Name (as per IC)"))
        assertEquals(FieldConcepts.NAME, FieldConcepts.conceptOf("Nama Penuh (seperti dalam IC)"))
        assertEquals(FieldConcepts.IC, FieldConcepts.conceptOf("IC / Passport No."))
        assertEquals(FieldConcepts.IC, FieldConcepts.conceptOf("No. Kad Pengenalan"))
        assertEquals(FieldConcepts.PHONE, FieldConcepts.conceptOf("Mobile No."))
        assertEquals(FieldConcepts.EMAIL, FieldConcepts.conceptOf("Email Address"))
        assertEquals(FieldConcepts.DOB, FieldConcepts.conceptOf("Date of Birth"))
        assertEquals(FieldConcepts.NAME, FieldConcepts.conceptOf("姓名"))
        assertEquals(FieldConcepts.IC, FieldConcepts.conceptOf("身份证号码"))
    }

    @Test fun neverFillsSomeoneElsesOrSplitBoxes() {
        assertNull(FieldConcepts.conceptOf("Emergency Contact Name"))
        assertNull(FieldConcepts.conceptOf("Emergency contact number"))
        assertNull(FieldConcepts.conceptOf("First Name"))
        assertNull(FieldConcepts.conceptOf("Username"))
    }

    @Test fun datesAndReasonsAreAskedEachTime() {
        assertTrue(FieldConcepts.variesEachTime("Preferred Date"))
        assertTrue(FieldConcepts.variesEachTime("Reason for Visit"))
        assertTrue(FieldConcepts.variesEachTime("Remarks"))
        assertFalse(FieldConcepts.variesEachTime("Date of Birth"))
        assertFalse(FieldConcepts.variesEachTime("Full Name"))
    }

    @Test fun choicesAndSubmitButtons() {
        assertTrue(FieldConcepts.looksLikeChoice("12"))
        assertTrue(FieldConcepts.looksLikeChoice("10:30 AM"))
        assertTrue(FieldConcepts.looksLikeChoice("Wednesday"))
        assertFalse(FieldConcepts.looksLikeChoice("Married"))
        assertFalse(FieldConcepts.looksLikeChoice("Submit"))
        assertTrue(FieldConcepts.looksLikeSubmit("Submit"))
        assertTrue(FieldConcepts.looksLikeSubmit("Book Appointment"))
        assertTrue(FieldConcepts.looksLikeSubmit("提交"))
        assertFalse(FieldConcepts.looksLikeSubmit("Next"))
    }

    @Test fun icNumbersAreMasked() {
        assertEquals("••••5678", FieldConcepts.mask("880101-14-5678"))
    }

    // ------------------------------------------------------------ finding boxes

    @Test fun labelAboveTheBox() {
        val s = snap(nodes = arrayOf(label(1, "Full Name", 400), box(2, 460)))
        assertEquals("Full Name", FieldFinder.fields(s).single().key.label)
    }

    @Test fun exampleHintLosesToTheRealLabel() {
        val s = snap(nodes = arrayOf(label(1, "Mobile No.", 400), box(2, 460, hint = "e.g. 0123456789")))
        assertEquals("Mobile No.", FieldFinder.fields(s).single().key.label)
    }

    @Test fun hintTextIsNotAnAnswer() {
        val s = snap(nodes = arrayOf(box(1, 460, text = "Phone number", hint = "Phone number")))
        assertNull(FieldFinder.fields(s).single().value)
    }

    @Test fun secretsAndTheAddressBarAreNeverBoxes() {
        val s = snap(
            chrome,
            ScreenNode(1, text = "gleneagles.com.my", edit = true, viewId = "com.android.chrome:id/url_bar", bounds = listOf(0, 80, 1080, 180)),
            box(2, 400, password = true),
            label(3, "OTP", 600), box(4, 660),
            label(5, "Full Name", 900), box(6, 960, text = "Tan Ah Kow"),
        )
        val fields = FieldFinder.fields(s)
        assertEquals(listOf(6), fields.map { it.node.id })
        assertEquals("Tan Ah Kow", fields.single().value)
    }

    @Test fun findsTheSameBoxOnAFreshScreen() {
        val key = FieldKey(label = "Full Name")
        val again = snap(nodes = arrayOf(label(7, "Remarks", 100), box(8, 160), label(9, "Full Name", 400), box(10, 460)))
        assertEquals(10, FieldFinder.find(key, again)?.node?.id)
    }

    @Test fun nothingOnBankScreens() {
        assertTrue(FieldFinder.fields(snap("com.maybank2u.life", label(1, "Full Name", 400), box(2, 460))).isEmpty())
    }

    // ------------------------------------------------------------ recording a skill

    private fun field(label: String, value: String?) =
        FieldFinder.Field(box(0, 0, text = value), FieldKey(label = label), value)

    @Test fun recordsTheGleneaglesBookingFromTheFormOnwards() {
        val r = SkillRecorder(ignore = setOf("com.hihonor.android.launcher"))
        r.onClick("com.hihonor.android.launcher", null, "Chrome", null, null, false, false, false, null)
        r.onClick(chrome, null, "Gleneagles Hospital Kuala Lumpur", null, null, false, false, false, "google.com/search?q=gleneagles")
        r.onClick(chrome, null, "Book an Appointment", null, null, false, false, false, "gleneagles.com.my")
        r.onClick(chrome, null, null, null, "Full Name", false, edit = true, password = false, url = "gleneagles.com.my/appointment")
        r.onFields(chrome, listOf(field("Full Name", "Tan Ah")), "gleneagles.com.my/appointment")
        r.onFields(chrome, listOf(field("Full Name", "Tan Ah Kow"), field("IC / Passport No.", "880101-14-5678")), "gleneagles.com.my/appointment")
        r.onFields(chrome, listOf(field("Reason for Visit", "Knee pain")), "gleneagles.com.my/appointment")
        r.onClick(chrome, null, "12", null, null, false, false, false, "gleneagles.com.my/appointment")
        r.onClick(chrome, null, "10:30 AM", null, null, false, false, false, "gleneagles.com.my/appointment")
        r.onClick(chrome, null, "Submit", null, null, false, false, false, "gleneagles.com.my/appointment")
        r.onClick(chrome, null, "OK", null, null, false, false, false, "gleneagles.com.my/thank-you")

        val skill = r.build("s1", "在 Gleneagles 预约看医生", "zh", now = 1L)!!
        assertEquals(chrome, skill.app)
        assertEquals("gleneagles.com.my", skill.startUrl)
        assertEquals(
            listOf(StepKind.TAP, StepKind.FILL, StepKind.FILL, StepKind.FILL, StepKind.CHOOSE, StepKind.SUBMIT),
            skill.steps.map { it.kind },
        )
        assertEquals("Book an Appointment", skill.steps[0].label)
        val (name, ic, reason) = skill.fills
        assertEquals("Tan Ah Kow", name.value) // Typing updates the same step.
        assertEquals(FieldConcepts.NAME, name.concept)
        assertTrue(ic.sensitive)
        assertTrue(reason.askEachTime)
        assertEquals("12, 10:30 AM", skill.steps[4].label) // Date and time are one question.
        assertEquals("Submit", skill.steps.last().label) // Nothing after the form is sent.
    }

    @Test fun neverRecordsBanksOrPasswordBoxes() {
        val r = SkillRecorder()
        r.onClick("com.maybank2u.life", null, "Transfer", null, null, false, false, false, null)
        r.onClick("com.example.app", null, null, null, "Password", false, edit = false, password = true, url = null)
        r.onFields("my.com.tngdigital.ewallet", listOf(field("Name", "Tan")), null)
        assertNull(r.build("x", "t", "en", 1L))
    }

    @Test fun bookingLinkBeforeTheFormIsNotTheSubmitButton() {
        val r = SkillRecorder()
        r.onClick("my.example.clinic", "my.example.clinic:id/book", "Book now", null, null, false, false, false, null)
        r.onFields("my.example.clinic", listOf(field("Full Name", "Tan Ah Kow")), null)
        r.onClick("my.example.clinic", null, "Confirm", null, null, false, false, false, null)
        val steps = r.build("x", "t", "en", 1L)!!.steps
        assertEquals(listOf(StepKind.TAP, StepKind.FILL, StepKind.SUBMIT), steps.map { it.kind })
        assertNull(r.build("y", "t", "en", 1L)!!.startUrl) // An app, not a website.
    }

    // ------------------------------------------------------------ matching a request

    private fun skill(title: String) = Skill("id-$title", title, "zh", steps = emptyList(), createdAt = 1L)

    @Test fun matchesTheSameHospitalInOtherWords() {
        val g = skill("在 Gleneagles 预约看医生")
        assertEquals(g, SkillMatch.best("我要在Gleneagles预约", listOf(g)))
        val e = skill("Book an appointment at Gleneagles")
        assertEquals(e, SkillMatch.best("book Gleneagles appointment again", listOf(e)))
    }

    @Test fun anotherHospitalIsNotTheSameSkill() {
        assertNull(SkillMatch.best("book an appointment at KPJ", listOf(skill("Book an appointment at Gleneagles"))))
        assertNull(SkillMatch.best("打开 YouTube", listOf(skill("在 Gleneagles 预约看医生"))))
    }

    // ------------------------------------------------------------ finding the button again

    @Test fun picksTheRowThatWasPressedNotTheFirstWithTheSameId() {
        val s = snap(
            "my.example.clinic",
            ScreenNode(1, viewId = "my.example.clinic:id/row", click = true, bounds = listOf(0, 300, 1080, 450)),
            ScreenNode(2, text = "Dr Lim", parent = 1, bounds = listOf(40, 320, 600, 380)),
            ScreenNode(3, viewId = "my.example.clinic:id/row", click = true, bounds = listOf(0, 460, 1080, 610)),
            ScreenNode(4, text = "Dr Tan", parent = 3, bounds = listOf(40, 480, 600, 540)),
        )
        val step = SkillStep(StepKind.TAP, viewId = "my.example.clinic:id/row", label = "Dr Tan")
        assertEquals(3, SkillTarget.findAll(step, s).first().id)
    }

    // ------------------------------------------------------------ words that need no AI, and privacy

    @Test fun learnAndFillPhrases() {
        assertEquals(GoalKind.LEARN, QuickIntent.clear("你学一下我怎么预约"))
        assertEquals(GoalKind.FILL_FORM, QuickIntent.clear("帮我填这个表"))
        assertEquals(GoalKind.FILL_FORM, QuickIntent.clear("tolong isi borang ni"))
        assertTrue(QuickIntent.looksLikeForm("我要在 Gleneagles 预约"))
        assertFalse(QuickIntent.looksLikeForm("打开 YouTube"))
    }

    @Test fun typedAnswersNeverReachTheAi() {
        val s = snap(nodes = arrayOf(label(1, "IC", 400), box(2, 460, text = "880101-14-5678", hint = "IC number")))
        val json = s.toJsonHidingTyped()
        assertFalse(json.contains("880101"))
        assertTrue(json.contains("(filled in)"))
        assertNotNull(Regex("IC number").find(json)) // The label stays, so the AI still knows what the box is.
    }
}
