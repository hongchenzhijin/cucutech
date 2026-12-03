package com.cucutech.voice

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import com.cucutech.Lang
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

/** Voice in. Behind an interface so a cloud transcriber can replace it after the STT spike. */
interface SpeechToText {
    fun isAvailable(): Boolean

    /**
     * Listens once and returns what was said, or null if nothing was understood.
     * [onPartial] is called with words as they are recognised, to show on screen.
     */
    suspend fun listen(lang: Lang, onPartial: (String) -> Unit = {}): Heard?
}

/**
 * What the recognizer heard: its best guess plus other guesses. Elders mix English words into
 * Mandarin ("WhatsApp里面的contact"), which recognizers often turn into similar-sounding Chinese
 * words ("娃娃在里面的饭店"); the other guesses help the AI work out what was really said.
 */
data class Heard(val best: String, val others: List<String> = emptyList()) {
    val all: List<String> get() = listOf(best) + others
}

/**
 * Android's SpeechRecognizer (usually Google's speech service).
 * [verify] Mandarin/Malay/Tamil quality and that it works from the accessibility service on Honor.
 * Must be created and used on the main thread.
 */
class AndroidSpeechToText(private val context: Context) : SpeechToText {

    override fun isAvailable() = SpeechRecognizer.isRecognitionAvailable(context)

    override suspend fun listen(lang: Lang, onPartial: (String) -> Unit): Heard? =
        suspendCancellableCoroutine { cont ->
            val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
            fun finish(result: Heard?) {
                if (cont.isActive) cont.resume(result)
                recognizer.destroy()
            }
            recognizer.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
                override fun onError(error: Int) {
                    Log.i(TAG, "Recognizer error $error")
                    finish(null)
                }
                override fun onPartialResults(partialResults: Bundle?) {
                    partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()?.takeIf { it.isNotBlank() }?.let(onPartial)
                }
                override fun onResults(results: Bundle?) {
                    val guesses = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        .orEmpty().map { it.trim() }.filter { it.isNotEmpty() }.distinct()
                    finish(guesses.firstOrNull()?.let { Heard(it, guesses.drop(1)) })
                }
            })
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang.speechTag)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    // Nudges recognizers that support it towards the app names elders say in English.
                    putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, ArrayList(BIASING_WORDS))
                }
                // Elders pause while thinking; give them time before cutting off.
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
            }
            cont.invokeOnCancellation {
                recognizer.cancel()
                recognizer.destroy()
            }
            recognizer.startListening(intent)
        }

    private companion object {
        const val TAG = "SpeechToText"
        val BIASING_WORDS = listOf(
            "WhatsApp", "Facebook", "YouTube", "Google", "TikTok", "WiFi", "Bluetooth",
            "contact", "chat", "video call", "pin", "delete", "photo", "setting",
        )
    }
}
