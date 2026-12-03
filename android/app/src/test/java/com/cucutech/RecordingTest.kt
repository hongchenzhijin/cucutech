package com.cucutech

import com.cucutech.voice.SpeechEndDetector
import com.cucutech.voice.pcm16ToWav
import com.cucutech.voice.rms
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

class RecordingTest {
    private val quiet = 0.003
    private val loud = 0.12

    /** Feeds frames of 100 ms; returns the time (ms) at which the detector said stop, or null. */
    private fun stopTime(d: SpeechEndDetector, levels: List<Double>): Long? {
        levels.forEachIndexed { i, level -> if (d.add(level, 100)) return (i + 1) * 100L }
        return null
    }

    @Test
    fun stopsTwoSecondsAfterSpeechEnds() {
        val d = SpeechEndDetector()
        val levels = List(5) { quiet } + List(15) { loud } + List(40) { quiet }
        assertEquals(4_000L, stopTime(d, levels)) // 0.5 s quiet + 1.5 s talk + 2 s pause
        assertTrue(d.heardSpeech)
    }

    @Test
    fun shortThinkingPauseDoesNotStop() {
        val d = SpeechEndDetector()
        val levels = List(5) { quiet } + List(10) { loud } + List(15) { quiet } + List(10) { loud } + List(30) { quiet }
        assertEquals(6_000L, stopTime(d, levels)) // the 1.5 s pause is not the end
    }

    @Test
    fun talkingFromTheFirstMomentIsStillHeard() {
        val d = SpeechEndDetector()
        val levels = List(20) { loud } + List(30) { quiet }
        assertEquals(4_000L, stopTime(d, levels))
        assertTrue(d.heardSpeech)
    }

    @Test
    fun givesUpWhenNobodySpeaks() {
        val d = SpeechEndDetector()
        assertEquals(6_000L, stopTime(d, List(100) { quiet }))
        assertFalse(d.heardSpeech)
    }

    @Test
    fun stopsAtTheTimeLimit() {
        assertEquals(9_000L, stopTime(SpeechEndDetector(), List(200) { loud }))
    }

    @Test
    fun noisyRoomNeedsLouderSpeech() {
        val d = SpeechEndDetector()
        // A TV at 0.03: anything under 0.05 counts as background, not speech.
        val levels = List(3) { 0.03 } + List(100) { 0.04 }
        assertEquals(6_000L, stopTime(d, levels))
        assertFalse(d.heardSpeech)
    }

    @Test
    fun rmsOfFullScaleSquareWaveIsAboutOne() {
        val s = ShortArray(100) { if (it % 2 == 0) 32767 else -32768 }
        assertEquals(1.0, rms(s), 0.001)
        assertEquals(0.0, rms(ShortArray(10)), 0.0)
    }

    @Test
    fun wavHeaderDescribes16kMono16Bit() {
        val pcm = ByteArray(3200) { 1 }
        val wav = pcm16ToWav(pcm, 16_000)
        assertEquals(44 + 3200, wav.size)
        val b = ByteBuffer.wrap(wav).order(ByteOrder.LITTLE_ENDIAN)
        assertEquals("RIFF", String(wav, 0, 4))
        assertEquals(36 + 3200, b.getInt(4))
        assertEquals("WAVE", String(wav, 8, 4))
        assertEquals(1, b.getShort(20).toInt()) // PCM
        assertEquals(1, b.getShort(22).toInt()) // mono
        assertEquals(16_000, b.getInt(24))
        assertEquals(16, b.getShort(34).toInt())
        assertEquals("data", String(wav, 36, 4))
        assertEquals(3200, b.getInt(40))
    }
}
