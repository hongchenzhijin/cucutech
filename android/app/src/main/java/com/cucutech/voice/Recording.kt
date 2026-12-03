package com.cucutech.voice

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.max
import kotlin.math.min

/**
 * Decides when to stop recording: after the person has spoken and then been quiet for a while,
 * or when nobody speaks, or at the time limit. Same rules as the website (web/src/lib/speech.ts).
 * Plain Kotlin, so it is tested on the JVM.
 */
class SpeechEndDetector(
    private val maxMs: Long = 9_000,
    private val noSpeechMs: Long = 6_000,
    /** Elders pause while thinking; Android's own recognizer is set to 2–2.5 s too. */
    private val silenceAfterSpeechMs: Long = 2_000,
) {
    var heardSpeech = false
        private set
    private var noiseFloor = 0.0
    private var frames = 0
    private var elapsed = 0L
    private var lastLoud = 0L

    /** Feeds one frame's loudness (RMS, 0..1). Returns true when recording should stop. */
    fun add(rms: Double, frameMs: Long): Boolean {
        elapsed += frameMs
        // The first frames set the room's noise level; the cap keeps someone who starts talking
        // at once from being taken as "noise".
        if (frames++ < CALIBRATION_FRAMES) noiseFloor = max(noiseFloor, rms)
        if (rms > max(MIN_SPEECH_RMS, min(noiseFloor * 2.5, MAX_THRESHOLD))) {
            heardSpeech = true
            lastLoud = elapsed
        }
        return elapsed >= maxMs ||
            (!heardSpeech && elapsed >= noSpeechMs) ||
            (heardSpeech && elapsed - lastLoud >= silenceAfterSpeechMs)
    }

    private companion object {
        const val CALIBRATION_FRAMES = 3
        const val MIN_SPEECH_RMS = 0.015
        const val MAX_THRESHOLD = 0.05
    }
}

/** Loudness of 16-bit samples, 0..1. */
fun rms(samples: ShortArray, count: Int = samples.size): Double {
    if (count <= 0) return 0.0
    var sum = 0.0
    for (i in 0 until count) {
        val s = samples[i] / 32768.0
        sum += s * s
    }
    return kotlin.math.sqrt(sum / count)
}

/** Wraps mono 16-bit little-endian PCM in a WAV header. */
fun pcm16ToWav(pcm: ByteArray, sampleRate: Int): ByteArray {
    val header = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
        put("RIFF".toByteArray(Charsets.US_ASCII))
        putInt(36 + pcm.size)
        put("WAVE".toByteArray(Charsets.US_ASCII))
        put("fmt ".toByteArray(Charsets.US_ASCII))
        putInt(16) // fmt chunk size
        putShort(1) // PCM
        putShort(1) // mono
        putInt(sampleRate)
        putInt(sampleRate * 2) // bytes per second
        putShort(2) // bytes per sample
        putShort(16) // bits per sample
        put("data".toByteArray(Charsets.US_ASCII))
        putInt(pcm.size)
    }.array()
    return header + pcm
}
