package com.cucutech.voice

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import com.cucutech.Lang
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/** Voice out. Behind an interface so a cloud voice can replace the phone's own (e.g. for Tamil). */
interface Speaker {
    /** Starts speaking, replacing anything currently being said. Returns at once. */
    fun say(text: String, lang: Lang)

    /** Speaks and waits until finished (or about 15 s). */
    suspend fun sayAndWait(text: String, lang: Lang)

    fun stop()

    /** Whether the phone has a voice for this language. [verify] Tamil on Honor. */
    fun hasVoice(lang: Lang): Boolean
}

/**
 * Android's built-in TextToSpeech. Speaks a little slower than normal for elders.
 * TTS starts up asynchronously, so early calls are queued until it is ready.
 */
class AndroidSpeaker(context: Context) : Speaker {
    private var ready = false
    private val pending = ArrayList<Pair<String, Lang>>()
    private val waiters = ConcurrentHashMap<String, CompletableDeferred<Unit>>()

    private val tts: TextToSpeech = TextToSpeech(context.applicationContext) { status ->
        ready = status == TextToSpeech.SUCCESS
        if (!ready) Log.w(TAG, "TextToSpeech failed to start: $status")
        pending.forEach { (t, l) -> speak(t, l, null) }
        pending.clear()
    }.apply {
        setSpeechRate(0.85f)
        setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) { utteranceId?.let { waiters.remove(it)?.complete(Unit) } }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) { utteranceId?.let { waiters.remove(it)?.complete(Unit) } }
            override fun onStop(utteranceId: String?, interrupted: Boolean) { utteranceId?.let { waiters.remove(it)?.complete(Unit) } }
        })
    }

    override fun say(text: String, lang: Lang) {
        if (!ready) { pending += text to lang; return }
        speak(text, lang, null)
    }

    override suspend fun sayAndWait(text: String, lang: Lang) {
        if (!ready) { say(text, lang); return }
        val id = UUID.randomUUID().toString()
        val done = CompletableDeferred<Unit>()
        waiters[id] = done
        speak(text, lang, id)
        withTimeoutOrNull(15_000) { done.await() }
    }

    private fun speak(text: String, lang: Lang, id: String?) {
        val result = tts.setLanguage(lang.locale)
        if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
            Log.w(TAG, "No TTS voice for ${lang.code}; text is still shown on screen")
            id?.let { waiters.remove(it)?.complete(Unit) }
            return
        }
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id ?: UUID.randomUUID().toString())
    }

    override fun stop() {
        tts.stop()
        waiters.values.forEach { it.complete(Unit) }
        waiters.clear()
    }

    override fun hasVoice(lang: Lang): Boolean =
        ready && tts.isLanguageAvailable(lang.locale) >= TextToSpeech.LANG_AVAILABLE

    private companion object {
        const val TAG = "Speaker"
    }
}
