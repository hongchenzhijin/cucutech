package com.cucutech.ai

import com.cucutech.BuildConfig
import com.cucutech.Lang
import com.cucutech.recipe.RecipeSummary
import kotlinx.serialization.Serializable

/**
 * The only door to the AI provider (DESIGN.md §5). Everything outside the `ai` package
 * talks to this interface, so OpenAI, Muse or ILMU can be swapped in without touching
 * the rest of the app.
 */
interface LlmClient {
    /** False when no provider is set up; the app then runs on built-in recipes only. */
    val available: Boolean
    val name: String

    suspend fun planStep(request: PlanRequest): PlanResponse

    /**
     * Turns what the speech recognizer heard (several guesses, often garbled) into a clear task
     * in the elder's language, and matches it to a built-in recipe when one fits.
     * [currentApp] is the package open when they asked. Null if the AI could not answer.
     */
    suspend fun understandGoal(heard: List<String>, lang: Lang, recipes: List<RecipeSummary>, currentApp: String?): GoalUnderstanding?

    /** A short spoken answer to a general question. Null if the AI could not answer. */
    suspend fun answerQuestion(question: String, lang: Lang): Answer?

    /**
     * "Read to me": explains what is on screen in plain spoken [lang], using the screen's words
     * and, when given, a screenshot (so photos, videos and pictures with words are understood).
     * [screenshotJpeg] is null when there is none (Android 10 and older, or a screen with secrets).
     * [question] is what the elder asked about the screen, answered first; null = describe it all.
     */
    suspend fun describeScreen(text: String, appPackage: String?, screenshotJpeg: ByteArray?, lang: Lang, question: String? = null): String

    /** Checks a message for Malaysian scam signs. Null if the AI could not answer. */
    suspend fun checkScam(message: String, lang: Lang): ScamVerdict?

    /**
     * "关广告" when the screen tree has no close button (ads drawn as pictures or in games): finds the
     * advert's ✕ on a screenshot. Always checked by session/AdCloser.checkPoint before a tap. Null if
     * the AI could not answer.
     */
    suspend fun findCloseButton(screenshotJpeg: ByteArray, screenWords: String): CloseGuess?

    /**
     * "Fill this form for me": which known detail each empty box asks for. Gets ONLY the words next
     * to the boxes and the names of the details we know ("name", "ic", "phone"), never the answers.
     * Returns box label → detail name; skill/SkillSession checks every pair before writing anything.
     */
    suspend fun matchFields(labels: List<String>, details: List<String>): Map<String, String>
}

data class PlanRequest(
    val goal: String,
    val lang: Lang,
    /** ScreenSnapshot.toJson() — see DESIGN.md §4. */
    val screenJson: String,
    val history: List<String>,
    val recipeHint: String? = null,
    /** What the screen looks like when the goal is reached, as the AI described it on step 1. */
    val doneWhen: String? = null,
)

/** The planner's answer (DESIGN.md §5). Always validated by session/PlanValidator before use. */
@Serializable
data class PlanResponse(
    val say: String = "",
    val action: String = "ask_family",
    val target: Int? = null,
    val destructive: Boolean = false,
    val confidence: Double = 0.0,
    val done: Boolean = false,
    val why: String? = null,
    /** Package name for open_app. */
    val app: String? = null,
    /** Text for type_text. */
    val text: String? = null,
    /** type_text only: press Enter / Search on the keyboard after typing. */
    val submit: Boolean = false,
    /** Step 1 only: one sentence saying what the screen shows once the goal is reached. */
    @kotlinx.serialization.SerialName("done_when")
    val doneWhen: String? = null,
)

data class GoalUnderstanding(
    /** One clear sentence in the elder's language, e.g. "把 WhatsApp 里的几个聊天放到最上面". */
    val goal: String,
    /** A built-in recipe that is exactly this task, already checked to exist. */
    val recipeId: String?,
    /** 0–1: how sure the AI is that [goal] is what the elder meant. */
    val confidence: Double,
    val kind: GoalKind = GoalKind.TASK,
    /** Search words (question, web search), or the person's name (call family). */
    val query: String? = null,
    /**
     * A task people do again and again with the same answers (book a clinic appointment, fill in a
     * registration form): CucuTech offers to learn it (skill/LearnSession).
     */
    val repeatable: Boolean = false,
)

enum class GoalKind {
    /** Do something on the phone (open, send, change a setting, find a video in YouTube…): recipe or planner. */
    TASK,
    /** Wants to know something general: the AI answers out loud. */
    QUESTION,
    /** Needs fresh or local information (news, weather, prices, places): open a Google search. */
    WEB_SEARCH,
    /** Wants to know what is on the screen now, words or pictures ("这一面在说什么", "这张图是什么"). */
    READ_SCREEN,
    /** Asks whether the message on screen is a scam ("这是骗子吗"). */
    SCAM_CHECK,
    /** Wants to call a family member; [GoalUnderstanding.query] holds the name if they said one. */
    CALL_FAMILY,
    /** Pressed something by mistake and wants to get back ("我按错了"). */
    PRESSED_WRONG,
    /** Wants the advert or pop-up on screen closed ("把广告关掉", "这个叉叉按不到"). */
    CLOSE_AD,
    /** Wants CucuTech to watch how they do something and remember it ("学一下", "remember how I do this"). */
    LEARN,
    /** Wants the form on screen filled in with their details ("帮我填这个表", "isi borang ni"). */
    FILL_FORM,
}

data class Answer(
    /** What to say, in the elder's language. */
    val speech: String,
    /** The AI cannot answer well without the internet (today's news, prices, places…). */
    val needsWeb: Boolean,
    /** Search words for Google. */
    val query: String?,
)

/** Where the AI sees the advert's close button. [x] and [y] are fractions of the screen (0 = left/top). */
@Serializable
data class CloseGuess(
    val found: Boolean = false,
    val x: Double = -1.0,
    val y: Double = -1.0,
    val confidence: Double = 0.0,
    /** The close button is not there yet: a timer is counting down ("Skip in 5"). */
    val waiting: Boolean = false,
    val why: String? = null,
)

@Serializable
data class ScamVerdict(
    /** safe | suspicious | scam */
    val verdict: String,
    val reason: String = "",
)

object LlmClients {
    fun create(): LlmClient =
        if (BuildConfig.LLM_API_KEY.isBlank()) OfflineLlmClient()
        else OpenAiCompatibleClient(BuildConfig.LLM_BASE_URL, BuildConfig.LLM_API_KEY, BuildConfig.LLM_MODEL)
}

/** Used when no API key is set. Recipes still work; anything else goes to family. */
class OfflineLlmClient : LlmClient {
    override val available = false
    override val name = "offline"
    override suspend fun planStep(request: PlanRequest) =
        PlanResponse(action = "ask_family", confidence = 0.0, why = "No AI provider configured")
    override suspend fun understandGoal(heard: List<String>, lang: Lang, recipes: List<RecipeSummary>, currentApp: String?): GoalUnderstanding? = null
    override suspend fun answerQuestion(question: String, lang: Lang): Answer? = null
    override suspend fun describeScreen(text: String, appPackage: String?, screenshotJpeg: ByteArray?, lang: Lang, question: String?) = text
    override suspend fun checkScam(message: String, lang: Lang): ScamVerdict? = null
    override suspend fun findCloseButton(screenshotJpeg: ByteArray, screenWords: String): CloseGuess? = null
    override suspend fun matchFields(labels: List<String>, details: List<String>): Map<String, String> = emptyMap()
}
