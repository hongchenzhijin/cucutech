package com.cucutech.overlay

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.cucutech.ui.Cucu
import com.cucutech.ui.CucuBadge
import com.cucutech.ui.CucuButton
import com.cucutech.ui.Kind

/**
 * Elder-mode overlay screens. Rules (IDEAS.md §6): text ≥ 24sp, touch targets ≥ 64dp,
 * high contrast, one instruction at a time, Stop and Call family always visible.
 */
private fun BtnStyle.kind(): Kind = when (this) {
    BtnStyle.PRIMARY -> Kind.PRIMARY
    BtnStyle.CALL -> Kind.HELP
    BtnStyle.DANGER -> Kind.DANGER
    BtnStyle.NEUTRAL -> Kind.GHOST
}

@Composable
fun BigButton(button: PanelButton, onAction: (OverlayAction) -> Unit, modifier: Modifier = Modifier, minHeight: Dp = 72.dp) {
    CucuButton(button.label, button.style.kind(), modifier, minHeight = minHeight) { onAction(button.action) }
}

/** Buttons two per row, full width. */
@Composable
fun ButtonGrid(buttons: List<PanelButton>, onAction: (OverlayAction) -> Unit, minHeight: Dp = 72.dp) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        buttons.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                row.forEach { BigButton(it, onAction, Modifier.weight(1f), minHeight) }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

/** The floating help button. Big, brand green, labelled; drag is handled by the window. */
@Composable
fun Bubble(label: String, modifier: Modifier = Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier
                .size(84.dp)
                .shadow(8.dp, CircleShape)
                .clip(CircleShape)
                .background(Cucu.Primary)
                .border(4.dp, Cucu.Bg, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Text(label, color = Cucu.OnPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, lineHeight = 26.sp)
        }
    }
}

/**
 * The bin at the bottom of the screen, shown only while the Help button is dragged. It grows and
 * turns red when the button is over it. [onCircle] reports the circle's centre and radius in window px.
 */
@Composable
fun BinDropTarget(label: String, visible: Boolean, hot: Boolean, onCircle: (cx: Float, cy: Float, radius: Float) -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(bottom = 28.dp)
            .graphicsLayer { alpha = if (visible) 1f else 0f },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        // Fixed-size slot, so the circle's centre does not move when it grows.
        Box(
            Modifier.size(BIN_SLOT).onGloballyPositioned { c ->
                val b = c.boundsInWindow()
                onCircle(b.center.x, b.center.y, b.width / 2 * (BIN_BASE / BIN_SLOT))
            },
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier
                    .size(if (hot) BIN_SLOT else BIN_BASE)
                    .shadow(8.dp, CircleShape)
                    .clip(CircleShape)
                    .background(if (hot) Cucu.Danger else Cucu.Text.copy(alpha = 0.78f))
                    .border(4.dp, Cucu.Bg, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Text("🗑️", fontSize = if (hot) 44.sp else 36.sp)
            }
        }
        Text(
            label, color = Cucu.OnPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center,
            modifier = Modifier.clip(RoundedCornerShape(999.dp)).background(if (hot) Cucu.Danger else Cucu.Text.copy(alpha = 0.78f))
                .padding(horizontal = 18.dp, vertical = 6.dp),
        )
    }
}

private val BIN_BASE = 88.dp
private val BIN_SLOT = 116.dp

/** Instruction card shown beside the real app while the elder does the step. */
@Composable
fun StepCard(step: Panel.Step, compact: Boolean, onAction: (OverlayAction) -> Unit) {
    // Compact: used when the full card would cover the button the elder must press.
    // It drops the badge line and tightens spacing, but keeps text ≥ 24sp and buttons ≥ 64dp.
    Column(
        Modifier
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(if (compact) 6.dp else 10.dp)
            .shadow(12.dp, RoundedCornerShape(24.dp))
            .clip(RoundedCornerShape(24.dp))
            .background(Cucu.Surface)
            .border(3.dp, Cucu.Primary, RoundedCornerShape(24.dp))
            .padding(if (compact) 12.dp else 16.dp),
        verticalArrangement = Arrangement.spacedBy(if (compact) 8.dp else 12.dp),
    ) {
        if (!compact) CucuBadge(step.badge, fontSize = 24.sp)
        Row(verticalAlignment = Alignment.CenterVertically) {
            gestureEmoji(step.gesture)?.let { Text(it, fontSize = if (compact) 30.sp else 40.sp, modifier = Modifier.padding(end = 10.dp)) }
            Text(step.text, color = Cucu.Text, fontSize = if (compact) 26.sp else 30.sp,
                lineHeight = if (compact) 32.sp else 38.sp, fontWeight = FontWeight.Bold)
        }
        ButtonGrid(step.buttons, onAction, minHeight = if (compact) 64.dp else 72.dp)
    }
}

/**
 * The slim bar at the top while CucuTech watches and learns (or writes in a box). The app below
 * stays usable; text ≥ 24sp and buttons ≥ 64dp, Stop and Call family always on it.
 */
@Composable
fun WatchBar(bar: Panel.Watching, onAction: (OverlayAction) -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(8.dp)
            .shadow(12.dp, RoundedCornerShape(22.dp))
            .clip(RoundedCornerShape(22.dp))
            .background(Cucu.Surface)
            .border(3.dp, Cucu.Primary, RoundedCornerShape(22.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(bar.text, color = Cucu.Text, fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold)
        if (bar.buttons.isNotEmpty()) ButtonGrid(bar.buttons, onAction, minHeight = 64.dp)
    }
}

private fun gestureEmoji(g: Gesture) = when (g) {
    Gesture.TAP -> "👆"
    Gesture.LONG_PRESS -> "✋"
    Gesture.SWIPE_UP, Gesture.SWIPE_DOWN -> "↕️"
    Gesture.NONE -> null
}

/** Full-screen panels: the menu, listening, thinking, messages. */
@Composable
fun ModalPanel(panel: Panel, onAction: (OverlayAction) -> Unit) {
    if (panel is Panel.Menu) { MenuBar(panel, onAction); return }
    Box(
        Modifier
            .fillMaxSize()
            .background(Cucu.Dim)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(14.dp),
        contentAlignment = Alignment.BottomCenter,
    ) {
        val danger = panel is Panel.Message && panel.danger
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(28.dp))
                .background(Cucu.Bg)
                .border(if (danger) 4.dp else 1.dp, if (danger) Cucu.Danger else Cucu.Border, RoundedCornerShape(28.dp))
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            when (panel) {
                is Panel.Listening -> ListeningContent(panel, onAction)
                is Panel.Thinking -> {
                    Text("👀", fontSize = 56.sp)
                    BigText(panel.text)
                    BigButton(PanelButton(panel.stopLabel, OverlayAction.Stop), onAction, Modifier.fillMaxWidth())
                }
                is Panel.Message -> {
                    Text(panel.emoji, fontSize = 64.sp)
                    // Long text (e.g. "Read to me") may use all free height, so it rarely needs scrolling;
                    // when it does, it always starts at the first line.
                    val scroll = rememberScrollState()
                    LaunchedEffect(panel.text) { scroll.scrollTo(0) }
                    Column(Modifier.weight(1f, fill = false).verticalScroll(scroll)) { BigText(panel.text) }
                    panel.buttons.forEach { BigButton(it, onAction, Modifier.fillMaxWidth()) }
                }
                else -> Unit
            }
        }
    }
}

@Composable
private fun BigText(text: String) {
    Text(text, color = Cucu.Text, fontSize = 30.sp, lineHeight = 40.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
}

/**
 * The floating button's menu: one row, Close and Help me, over a light see-through dim so the
 * app stays visible. Tapping anywhere outside the row closes it.
 */
@Composable
fun MenuBar(panel: Panel.Menu, onAction: (OverlayAction) -> Unit) {
    val noRipple = remember { MutableInteractionSource() }
    Box(
        Modifier
            .fillMaxSize()
            .background(Cucu.Scrim)
            .clickable(interactionSource = noRipple, indication = null) { onAction(OverlayAction.Stop) }
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(horizontal = 14.dp, vertical = 24.dp),
        contentAlignment = Alignment.BottomCenter,
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .widthIn(max = 560.dp)
                .shadow(12.dp, RoundedCornerShape(28.dp))
                .clip(RoundedCornerShape(28.dp))
                .background(Cucu.Surface)
                .border(3.dp, Cucu.Primary, RoundedCornerShape(28.dp))
                // Taps on the card's own edge must not count as "outside".
                .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {}
                .padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                Modifier
                    .weight(1f)
                    .height(96.dp)
                    .clip(RoundedCornerShape(Cucu.RadiusMd))
                    .background(Cucu.Surface)
                    .border(1.5.dp, Cucu.BorderStrong, RoundedCornerShape(Cucu.RadiusMd))
                    .clickable { onAction(OverlayAction.Stop) },
                contentAlignment = Alignment.Center,
            ) {
                Text("✕ ${panel.closeLabel}", color = Cucu.Text, fontSize = 26.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            }
            Box(
                Modifier
                    .weight(2.2f)
                    .height(96.dp)
                    .clip(RoundedCornerShape(Cucu.RadiusMd))
                    .background(Cucu.Primary)
                    .clickable { onAction(OverlayAction.HelpMe) },
                contentAlignment = Alignment.Center,
            ) {
                Text("🎤 ${panel.helpLabel}", color = Cucu.OnPrimary, fontSize = 32.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            }
        }
    }
}

@Composable
private fun ColumnScope.ListeningContent(panel: Panel.Listening, onAction: (OverlayAction) -> Unit) {
    val pulse by rememberInfiniteTransition(label = "mic").animateFloat(
        initialValue = 0.9f, targetValue = 1.1f,
        animationSpec = infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "micScale",
    )
    Box(
        Modifier.size(110.dp).scale(pulse).clip(CircleShape).background(Cucu.Primary),
        contentAlignment = Alignment.Center,
    ) { Text("🎤", fontSize = 52.sp) }
    BigText(panel.prompt)
    panel.heard?.let {
        Text("“$it”", color = Cucu.Primary, fontSize = 28.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
    }
    if (panel.choices.isNotEmpty()) {
        panel.choicesTitle?.let { Text(it, color = Cucu.TextMuted, fontSize = 24.sp) }
        // Takes only the free height, so Stop below always stays on screen (also in landscape).
        Column(Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            panel.choices.forEach { c ->
                BigButton(PanelButton(c.label, OverlayAction.Choose(c.id), BtnStyle.NEUTRAL), onAction, Modifier.fillMaxWidth())
            }
        }
    }
    Spacer(Modifier.height(2.dp))
    BigButton(PanelButton(panel.stopLabel, OverlayAction.Stop), onAction, Modifier.fillMaxWidth())
}
