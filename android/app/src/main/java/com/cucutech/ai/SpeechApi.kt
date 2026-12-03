package com.cucutech.ai

import com.cucutech.BuildConfig
import com.cucutech.Lang
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Cloud voice through OpenAI-style /audio/speech and /audio/transcriptions (ILMU's ilmu-tts and
 * ilmu-asr, same key as the chat model). The only place the app knows about the speech provider;
 * voice/CloudSpeaker and voice/CloudSpeechToText use it.
 */
class SpeechApi(
    baseUrl: String,
    private val apiKey: String,
    private val ttsModel: String,
    private val sttModel: String,
    private val voice: String?,
    /** Languages the cloud voice handles; the rest use the phone's own voice. */
    val langs: Set<Lang>,
) {
    private val base = baseUrl.trimEnd('/')
    private val json = Json { ignoreUnknownKeys = true }
    private val http = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    /** MP3 audio of [text], read a little slower than normal for elders. */
    suspend fun synthesize(text: String): ByteArray = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put("model", ttsModel)
            put("input", text)
            put("speed", 0.9)
            put("response_format", "mp3")
            voice?.let { put("voice", it) }
        }.toString().toRequestBody(JSON)
        val request = Request.Builder().url("$base/audio/speech").header("Authorization", "Bearer $apiKey").post(body).build()
        http.newCall(request).execute().use { res ->
            if (!res.isSuccessful) throw IOException("speech provider returned ${res.code}")
            res.body.bytes()
        }
    }

    /** What was said in a WAV recording ("" if nothing). */
    suspend fun transcribe(wav: ByteArray, lang: Lang): String = withContext(Dispatchers.IO) {
        val body = MultipartBody.Builder().setType(MultipartBody.FORM)
            .addFormDataPart("model", sttModel)
            .addFormDataPart("language", lang.code) // a hint; ILMU detects the language itself
            .addFormDataPart("file", "speech.wav", wav.toRequestBody(WAV))
            .build()
        val request = Request.Builder().url("$base/audio/transcriptions").header("Authorization", "Bearer $apiKey").post(body).build()
        http.newCall(request).execute().use { res ->
            if (!res.isSuccessful) throw IOException("speech provider returned ${res.code}")
            json.parseToJsonElement(res.body.string()).jsonObject["text"]?.jsonPrimitive?.contentOrNull?.trim().orEmpty()
        }
    }

    companion object {
        private val JSON = "application/json".toMediaType()
        private val WAV = "audio/wav".toMediaType()

        /** Null when no key or no speech models are set: the phone's own voice is used. */
        fun create(): SpeechApi? {
            val langs = BuildConfig.SPEECH_LANGS.split(',').mapNotNull { c -> Lang.entries.find { it.code == c.trim() } }.toSet()
            if (BuildConfig.LLM_API_KEY.isBlank() || BuildConfig.SPEECH_TTS_MODEL.isBlank() || BuildConfig.SPEECH_STT_MODEL.isBlank() || langs.isEmpty()) return null
            return SpeechApi(
                BuildConfig.LLM_BASE_URL, BuildConfig.LLM_API_KEY,
                BuildConfig.SPEECH_TTS_MODEL, BuildConfig.SPEECH_STT_MODEL,
                BuildConfig.SPEECH_VOICE.ifBlank { null }, langs,
            )
        }
    }
}
