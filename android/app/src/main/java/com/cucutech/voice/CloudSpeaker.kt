package com.cucutech.voice

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.util.Log
import com.cucutech.Lang
import com.cucutech.ai.SpeechApi
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import java.security.MessageDigest
import kotlin.coroutines.resume

/**
 * Speaks with the cloud voice (ILMU) for the languages it covers, so Malay and Mandarin sound
 * right even on phones without those voices installed. Other languages, or no internet, use the
 * phone's own voice ([fallback]). Audio is kept in the cache folder: recipe steps repeat a lot.
 */
class CloudSpeaker(
    context: Context,
    private val api: SpeechApi,
    private val fallback: Speaker,
) : Speaker {
    private val cacheDir = File(context.cacheDir, "tts").apply { mkdirs() }
    // Main thread: MediaPlayer callbacks and the overlay both live there.
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var job: Job? = null
    private var player: MediaPlayer? = null

    override fun say(text: String, lang: Lang) {
        stop()
        job = scope.launch { speakNow(text, lang) }
    }

    override suspend fun sayAndWait(text: String, lang: Lang) {
        stop()
        val j = scope.launch { speakNow(text, lang) }
        job = j
        // Fetching the audio adds about a second to the device voice's 15 s limit.
        withTimeoutOrNull(20_000) { j.join() }
    }

    private suspend fun speakNow(text: String, lang: Lang) {
        if (text.isBlank()) return
        if (lang !in api.langs) return fallback.sayAndWait(text, lang)
        val file = try {
            audioFile(text, lang)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Cloud voice failed (${e.message}); using the phone's voice")
            return fallback.sayAndWait(text, lang)
        }
        if (!play(file)) fallback.sayAndWait(text, lang)
    }

    private suspend fun audioFile(text: String, lang: Lang): File = withContext(Dispatchers.IO) {
        val name = MessageDigest.getInstance("SHA-1").digest("${lang.code}\u0000$text".toByteArray())
            .joinToString("") { "%02x".format(it) }
        val file = File(cacheDir, "$name.mp3")
        if (file.length() > 0) return@withContext file
        val audio = api.synthesize(text)
        val tmp = File(cacheDir, "$name.tmp")
        tmp.writeBytes(audio)
        tmp.renameTo(file)
        prune()
        file
    }

    /** Keeps the newest files only; each is about 30 KB. */
    private fun prune() {
        val files = cacheDir.listFiles { f -> f.name.endsWith(".mp3") } ?: return
        if (files.size <= MAX_FILES) return
        files.sortedBy { it.lastModified() }.take(files.size - MAX_FILES).forEach { it.delete() }
    }

    /** Plays the file to the end; false if the phone could not play it. */
    private suspend fun play(file: File): Boolean = suspendCancellableCoroutine { cont ->
        val mp = MediaPlayer()
        player = mp
        fun done(ok: Boolean) {
            if (player === mp) player = null
            mp.release()
            if (cont.isActive) cont.resume(ok)
        }
        try {
            mp.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build(),
            )
            mp.setDataSource(file.path)
            mp.setOnCompletionListener { done(true) }
            mp.setOnErrorListener { _, what, _ ->
                Log.w(TAG, "MediaPlayer error $what")
                done(false)
                true
            }
            mp.prepare() // a local file: quick
            mp.start()
        } catch (e: Exception) {
            Log.w(TAG, "Could not play cloud voice: ${e.message}")
            file.delete()
            done(false)
        }
        cont.invokeOnCancellation {
            scope.launch {
                runCatching { mp.stop() }
                if (player === mp) player = null
                mp.release()
            }
        }
    }

    override fun stop() {
        job?.cancel()
        job = null
        player?.let { runCatching { it.stop() } }
        fallback.stop()
    }

    override fun hasVoice(lang: Lang): Boolean = lang in api.langs || fallback.hasVoice(lang)

    private companion object {
        const val TAG = "CloudSpeaker"
        const val MAX_FILES = 300
    }
}
