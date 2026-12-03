package com.cucutech.voice

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import com.cucutech.Lang
import com.cucutech.ai.SpeechApi
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.coroutines.coroutineContext

/**
 * Records the elder and sends the recording to the cloud transcriber (ILMU's ilmu-asr) for the
 * languages it covers; it copes with Malaysian Mandarin/Malay mixed with English app names.
 * Other languages, a missing microphone permission or a muted microphone use [fallback]
 * (Android's SpeechRecognizer).
 *
 * [verify] On Honor: that the microphone is not muted while the accessibility overlay is open
 * from another app (Android can silence background recording). If every sample is zero, this
 * switches to [fallback] for the rest of the session.
 */
class CloudSpeechToText(
    private val context: Context,
    private val api: SpeechApi,
    private val fallback: SpeechToText,
) : SpeechToText {
    @Volatile private var micSilenced = false

    override fun isAvailable() = hasMicPermission() || fallback.isAvailable()

    override suspend fun listen(lang: Lang, onPartial: (String) -> Unit): Heard? {
        if (lang !in api.langs || micSilenced || !hasMicPermission()) return fallback.listen(lang, onPartial)
        val take = try {
            record()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Could not record (${e.message}); using the phone's recognizer")
            return fallback.listen(lang, onPartial)
        }
        if (take.silenced) {
            Log.w(TAG, "Microphone gave only silence; using the phone's recognizer from now on")
            micSilenced = true
            return fallback.listen(lang, onPartial)
        }
        if (!take.heardSpeech) return null
        val text = try {
            api.transcribe(pcm16ToWav(take.pcm, SAMPLE_RATE), lang)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            // The recording is gone; the elder is asked to say it again.
            Log.w(TAG, "Cloud transcription failed: ${e.message}")
            return null
        }
        if (text.isBlank()) return null
        onPartial(text) // shows what was heard, the same way the phone's recognizer does
        return Heard(text)
    }

    private fun hasMicPermission() =
        context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private class Take(val pcm: ByteArray, val heardSpeech: Boolean, val silenced: Boolean)

    /** Records until the elder stops talking (see [SpeechEndDetector]). */
    @SuppressLint("MissingPermission") // checked in listen()
    private suspend fun record(): Take = withContext(Dispatchers.IO) {
        val minBuf = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val rec = AudioRecord(
            MediaRecorder.AudioSource.VOICE_RECOGNITION, SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(minBuf, FRAME * 4),
        )
        if (rec.state != AudioRecord.STATE_INITIALIZED) {
            rec.release()
            throw IllegalStateException("AudioRecord not initialised")
        }
        val out = ByteArrayOutputStream()
        val frame = ShortArray(FRAME)
        val bytes = ByteArray(FRAME * 2)
        val detector = SpeechEndDetector()
        var anySound = false
        try {
            rec.startRecording()
            while (coroutineContext.isActive) {
                val n = rec.read(frame, 0, frame.size)
                if (n <= 0) break
                for (i in 0 until n) {
                    val s = frame[i].toInt()
                    if (s != 0) anySound = true
                    bytes[i * 2] = (s and 0xff).toByte()
                    bytes[i * 2 + 1] = (s shr 8 and 0xff).toByte()
                }
                out.write(bytes, 0, n * 2)
                if (detector.add(rms(frame, n), n * 1000L / SAMPLE_RATE)) break
            }
        } finally {
            runCatching { rec.stop() }
            rec.release()
        }
        Take(out.toByteArray(), detector.heardSpeech, silenced = !anySound)
    }

    private companion object {
        const val TAG = "CloudSpeechToText"
        const val SAMPLE_RATE = 16_000
        const val FRAME = SAMPLE_RATE / 10 // 100 ms
    }
}
