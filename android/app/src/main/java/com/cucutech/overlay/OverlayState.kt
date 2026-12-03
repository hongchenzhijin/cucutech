package com.cucutech.overlay

import android.graphics.Rect

/** Which hand animation to show next to the glowing circle (no hidden gestures). */
enum class Gesture { NONE, TAP, LONG_PRESS, SWIPE_UP, SWIPE_DOWN }

/** Everything the elder can press on our overlay. */
sealed interface OverlayAction {
    data object OpenMenu : OverlayAction
    data object HelpMe : OverlayAction
    data class Choose(val id: String) : OverlayAction
    data object SayAgain : OverlayAction
    data object DoIt : OverlayAction
    data object CallFamily : OverlayAction
    data object DoneStep : OverlayAction
    data object Yes : OverlayAction
    data object No : OverlayAction
    data object KeepTrying : OverlayAction
    /** After a spoken answer: open a Google search for more. */
    data object SeeMore : OverlayAction
    data object BackMore : OverlayAction
    data object Stop : OverlayAction
    data class Call(val index: Int) : OverlayAction
    // Learning and repeating skills (skill/).
    /** "✓ Finished": the elder finished the task CucuTech was watching. */
    data object Finished : OverlayAction
    /** "🎤 Say it, I'll write it": dictate what goes in the box. */
    data object SayIt : OverlayAction
    /** "🙋 What do I press?": let the AI guide one step while learning. */
    data object WhatNext : OverlayAction
    /** "Show me how": repeat a skill with circles only, so the elder learns to do it alone. */
    data object ShowMe : OverlayAction
    /** "I'll write it myself". */
    data object WriteMyself : OverlayAction
}


enum class BtnStyle { PRIMARY, CALL, DANGER, NEUTRAL }

data class PanelButton(val label: String, val action: OverlayAction, val style: BtnStyle = BtnStyle.NEUTRAL)

data class Choice(val id: String, val label: String)


/** One panel at a time (one instruction at a time, IDEAS.md §6). */
sealed interface Panel {
    data object None : Panel

    /**
     * What the floating button opens: one row with Close and Help me. Everything else
     * (read the screen, scam check, call family…) is asked for by voice after Help me.
     */
    data class Menu(val helpLabel: String, val closeLabel: String) : Panel

    data class Listening(
        val prompt: String,
        val heard: String? = null,
        val choicesTitle: String? = null,
        val choices: List<Choice> = emptyList(),
        val stopLabel: String,
    ) : Panel

    data class Thinking(val text: String, val stopLabel: String) : Panel

    /** The instruction card shown next to the real app. Not modal: the elder taps the real button. */
    data class Step(
        val text: String,
        val badge: String,
        val gesture: Gesture,
        val atTop: Boolean,
        val buttons: List<PanelButton>,
    ) : Panel

    /**
     * A slim bar at the top of the screen that leaves the app usable, e.g. "I'm watching and learning"
     * while the elder fills in a form. Shown in the card window, never modal.
     */
    data class Watching(val text: String, val buttons: List<PanelButton>) : Panel

    /** Full-screen message with big buttons (confirmations, results, offers). */
    data class Message(
        val emoji: String,
        val text: String,
        val buttons: List<PanelButton>,
        val danger: Boolean = false,
    ) : Panel
}

data class Highlight(val rect: Rect, val gesture: Gesture)

data class OverlayState(
    val panel: Panel = Panel.None,
    val highlight: Highlight? = null,
    val bubbleVisible: Boolean = true,
)
