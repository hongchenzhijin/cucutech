package com.cucutech.ai

import android.util.Base64
import android.util.Log
import com.cucutech.Lang
import com.cucutech.recipe.RecipeSummary
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Talks to any OpenAI-compatible /chat/completions endpoint (OpenAI itself, or Muse /
 * a proxy if they follow the same format). Uses JSON mode so replies are parseable.
 */
class OpenAiCompatibleClient(
    baseUrl: String,
    private val apiKey: String,
    private val model: String,
) : LlmClient {
    override val available = true
    override val name = model

    private val endpoint = baseUrl.trimEnd('/') + "/chat/completions"
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }
    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .build()

    override suspend fun planStep(request: PlanRequest): PlanResponse {
        val user = buildJsonObject {
            put("goal", request.goal)
            put("language", request.lang.englishName)
            put("steps_so_far", buildJsonArray { request.history.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) } })
            request.recipeHint?.let { put("recipe_hint", it) }
            request.doneWhen?.let { put("done_when", it) }
            put("screen", json.parseToJsonElement(request.screenJson))
        }.toString()
        val content = chat(Prompts.planner(request.lang), user)
        return json.decodeFromString(PlanResponse.serializer(), content)
    }

    override suspend fun understandGoal(heard: List<String>, lang: Lang, recipes: List<RecipeSummary>, currentApp: String?): GoalUnderstanding? {
        if (heard.isEmpty()) return null
        val user = buildJsonObject {
            put("heard", buildJsonArray { heard.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) } })
            put("elder_language", lang.englishName)
            currentApp?.let { put("app_open_now", it) }
            put("tasks", buildJsonArray {
                recipes.forEach { add(kotlinx.serialization.json.JsonPrimitive("${it.id}: ${it.titleEn} / ${it.title}")) }
            })
        }.toString()
        val obj = json.parseToJsonElement(chat(Prompts.understand(lang), user)).jsonObject
        val goal = obj["goal"]?.jsonPrimitive?.contentOrNull?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        val id = obj["recipeId"]?.jsonPrimitive?.contentOrNull?.takeIf { id -> recipes.any { it.id == id } }
        val conf = obj["confidence"]?.jsonPrimitive?.doubleOrNull ?: 0.0
        val kind = when (obj["kind"]?.jsonPrimitive?.contentOrNull) {
            "question" -> GoalKind.QUESTION
            "web_search" -> GoalKind.WEB_SEARCH
            "read_screen" -> GoalKind.READ_SCREEN
            "scam_check" -> GoalKind.SCAM_CHECK
            "call_family" -> GoalKind.CALL_FAMILY
            "pressed_wrong" -> GoalKind.PRESSED_WRONG
            "close_ad" -> GoalKind.CLOSE_AD
            "learn" -> GoalKind.LEARN
            "fill_form" -> GoalKind.FILL_FORM
            else -> GoalKind.TASK
        }
        val query = obj["query"]?.jsonPrimitive?.contentOrNull?.trim()?.takeIf { it.isNotEmpty() }
        val repeatable = obj["repeatable"]?.jsonPrimitive?.booleanOrNull ?: false
        // A recipe or learned skill is always a phone task, whatever the kind says.
        return GoalUnderstanding(goal, id, conf.coerceIn(0.0, 1.0), if (id != null) GoalKind.TASK else kind, query, repeatable)
    }

    override suspend fun answerQuestion(question: String, lang: Lang): Answer? {
        val obj = json.parseToJsonElement(chat(Prompts.answer(lang), question)).jsonObject
        val speech = obj["speech"]?.jsonPrimitive?.contentOrNull?.trim().orEmpty()
        val needsWeb = obj["needs_web"]?.jsonPrimitive?.booleanOrNull ?: false
        val query = obj["query"]?.jsonPrimitive?.contentOrNull?.trim()?.takeIf { it.isNotEmpty() }
        if (speech.isEmpty() && !needsWeb) return null
        return Answer(speech, needsWeb, query)
    }

    override suspend fun describeScreen(text: String, appPackage: String?, screenshotJpeg: ByteArray?, lang: Lang, question: String?): String {
        val user = buildString {
            question?.takeIf { it.isNotBlank() }?.let { append("The elder asked: ").append(it).append('\n') }
            appPackage?.let { append("App: ").append(it).append('\n') }
            append(if (screenshotJpeg != null) "A screenshot is attached.\n" else "No screenshot (words only).\n")
            append("Words on screen, top to bottom:\n")
            append(text.ifBlank { "(no words)" }.take(4000))
        }
        val content = try {
            chat(Prompts.readAloud(lang), user, screenshotJpeg)
        } catch (e: IOException) {
            // A model without image support rejects the request: try again with words only.
            if (screenshotJpeg == null || text.isBlank()) throw e
            Log.w(TAG, "Screenshot request failed, retrying with words only")
            chat(Prompts.readAloud(lang), user.replace("A screenshot is attached.", "No screenshot (words only)."))
        }
        return json.parseToJsonElement(content).jsonObject["speech"]?.jsonPrimitive?.contentOrNull ?: text
    }

    override suspend fun checkScam(message: String, lang: Lang): ScamVerdict? {
        val content = chat(Prompts.scam(lang), message.take(4000))
        return json.decodeFromString(ScamVerdict.serializer(), content)
    }

    override suspend fun findCloseButton(screenshotJpeg: ByteArray, screenWords: String): CloseGuess? {
        val user = "Words on screen, top to bottom:\n" + screenWords.ifBlank { "(no words)" }.take(2000)
        val content = chat(Prompts.closeButton(), user, screenshotJpeg)
        return json.decodeFromString(CloseGuess.serializer(), content)
    }

    override suspend fun matchFields(labels: List<String>, details: List<String>): Map<String, String> {
        if (labels.isEmpty() || details.isEmpty()) return emptyMap()
        val user = buildJsonObject {
            put("boxes", buildJsonArray { labels.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) } })
            put("details", buildJsonArray { details.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) } })
        }.toString()
        val obj = json.parseToJsonElement(chat(Prompts.fieldMatch(), user)).jsonObject
        val out = HashMap<String, String>()
        obj["matches"]?.jsonArray?.forEach { m ->
            val o = m.jsonObject
            val box = o["box"]?.jsonPrimitive?.contentOrNull ?: return@forEach
            val detail = o["detail"]?.jsonPrimitive?.contentOrNull ?: return@forEach
            if (box in labels && detail in details) out[box] = detail // Never trust AI output blindly.
        }
        return out
    }

    /**
     * One chat-completions call; returns the assistant message text (a JSON string).
     * With [imageJpeg], the user message carries the picture too (OpenAI vision format).
     */
    private suspend fun chat(system: String, user: String, imageJpeg: ByteArray? = null): String = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put("model", model)
            put("temperature", 0.2)
            put("response_format", buildJsonObject { put("type", "json_object") })
            put("messages", buildJsonArray {
                add(buildJsonObject { put("role", "system"); put("content", system) })
                add(buildJsonObject {
                    put("role", "user")
                    if (imageJpeg == null) {
                        put("content", user)
                    } else {
                        put("content", buildJsonArray {
                            add(buildJsonObject { put("type", "text"); put("text", user) })
                            add(buildJsonObject {
                                put("type", "image_url")
                                put("image_url", buildJsonObject {
                                    put("url", "data:image/jpeg;base64," + Base64.encodeToString(imageJpeg, Base64.NO_WRAP))
                                    put("detail", "high") // "low" shrinks to 512 px and words in pictures become unreadable.
                                })
                            })
                        })
                    }
                })
            })
        }.toString()

        val req = Request.Builder()
            .url(endpoint)
            .header("Authorization", "Bearer $apiKey")
            .post(body.toRequestBody("application/json".toMediaType()))
            .build()

        http.newCall(req).execute().use { resp ->
            val text = resp.body.string()
            if (!resp.isSuccessful) {
                // Never log the key; the response body is safe to log.
                Log.w(TAG, "LLM HTTP ${resp.code}: ${text.take(300)}")
                throw IOException("LLM HTTP ${resp.code}")
            }
            val root = json.parseToJsonElement(text) as JsonObject
            root["choices"]!!.jsonArray[0].jsonObject["message"]!!.jsonObject["content"]!!.jsonPrimitive.content
        }
    }

    private companion object {
        const val TAG = "LlmClient"
    }
}
