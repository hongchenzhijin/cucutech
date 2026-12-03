package com.cucutech.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.cucutech.R

/**
 * The website's design system (web/src/styles.css "Tokens"), shared by the app screens and the
 * helper overlay so the app and the site look like one product.
 * Keep these values in step with styles.css when either changes.
 */
object Cucu {
    val Bg = Color(0xFFF8F4EC)            // --bg: warm cream page
    val BgDeep = Color(0xFFF1EBDF)        // --bg-deep
    val Surface = Color(0xFFFFFFFF)       // --surface
    val SurfaceTint = Color(0xFFF3F8F3)   // --surface-tint
    val Text = Color(0xFF1B2620)          // --text
    val TextMuted = Color(0xFF55625A)     // --text-muted
    val Border = Color(0xFFE3DCCD)        // --border
    val BorderStrong = Color(0xFFCBC2B0)  // --border-strong
    val Primary = Color(0xFF1D5B3F)       // --primary: deep forest green
    val PrimarySoft = Color(0xFFE3EFE6)   // --primary-soft
    val OnPrimary = Color.White
    val Accent = Color(0xFFE46F0C)        // --accent: the circled button
    val Help = Color(0xFFFBE7CD)          // --help
    val HelpText = Color(0xFF6E3700)      // --help-text
    val WarnBg = Color(0xFFFFF4DC)        // --warn-bg
    val WarnBorder = Color(0xFFEFCF86)    // --warn-border
    val WarnText = Color(0xFF5F4100)      // --warn-text
    val Danger = Color(0xFFA3261D)        // --danger
    val DangerSoft = Color(0xFFFBECEB)    // --danger-soft
    val DangerBorder = Color(0xFFE7C2BF)
    val DisabledBg = Color(0xFFDFE6E1)
    val DisabledText = Color(0xFF6D7A72)

    /** Dim behind full-screen overlay panels (green-tinted, like the site's sheet backdrop). */
    val Dim = Color(0xB3141F19)
    /** Lighter dim behind the menu: the app underneath stays readable. */
    val Scrim = Color(0x61141F19)

    val RadiusMd = 14.dp  // --r-md: buttons
    val RadiusLg = 20.dp  // --r-lg: cards
    val Tap = 64.dp       // --tap

    val Font = FontFamily(
        Font(R.font.atkinson_regular, FontWeight.Normal),
        Font(R.font.atkinson_semibold, FontWeight.SemiBold),
        Font(R.font.atkinson_bold, FontWeight.Bold),
    )
}

/** Website font (Atkinson Hyperlegible Next) everywhere. Chinese and Tamil fall back to the phone's fonts. */
private val CucuTypography = Typography().let { t ->
    fun f(s: androidx.compose.ui.text.TextStyle) = s.copy(fontFamily = Cucu.Font)
    Typography(
        displayLarge = f(t.displayLarge), displayMedium = f(t.displayMedium), displaySmall = f(t.displaySmall),
        headlineLarge = f(t.headlineLarge), headlineMedium = f(t.headlineMedium), headlineSmall = f(t.headlineSmall),
        titleLarge = f(t.titleLarge), titleMedium = f(t.titleMedium), titleSmall = f(t.titleSmall),
        bodyLarge = f(t.bodyLarge).copy(color = Cucu.Text), bodyMedium = f(t.bodyMedium), bodySmall = f(t.bodySmall),
        labelLarge = f(t.labelLarge), labelMedium = f(t.labelMedium), labelSmall = f(t.labelSmall),
    )
}

@Composable
fun CucuTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Cucu.Primary, onPrimary = Cucu.OnPrimary,
            primaryContainer = Cucu.PrimarySoft, onPrimaryContainer = Cucu.Primary,
            secondary = Cucu.Primary, onSecondary = Cucu.OnPrimary,
            background = Cucu.Bg, onBackground = Cucu.Text,
            surface = Cucu.Surface, onSurface = Cucu.Text, onSurfaceVariant = Cucu.TextMuted,
            outline = Cucu.BorderStrong, outlineVariant = Cucu.Border,
            error = Cucu.Danger,
        ),
        typography = CucuTypography,
        content = content,
    )
}

/** The site's button variants (.btn-primary, .btn-secondary, .btn-ghost, .btn-help, .btn-danger). */
enum class Kind { PRIMARY, SECONDARY, GHOST, HELP, DANGER }

private data class KindColors(val bg: Color, val fg: Color, val border: Color?)

private fun Kind.colors(enabled: Boolean): KindColors = when {
    !enabled -> KindColors(Cucu.DisabledBg, Cucu.DisabledText, null)
    this == Kind.PRIMARY -> KindColors(Cucu.Primary, Cucu.OnPrimary, null)
    this == Kind.SECONDARY -> KindColors(Cucu.PrimarySoft, Cucu.Primary, null)
    this == Kind.GHOST -> KindColors(Cucu.Surface, Cucu.Text, Cucu.BorderStrong)
    this == Kind.HELP -> KindColors(Cucu.Help, Cucu.HelpText, null)
    else -> KindColors(Cucu.DangerSoft, Cucu.Danger, Cucu.DangerBorder)
}

/** A big button, ≥ 64dp tall, text ≥ 24sp (CLAUDE.md rule 3). */
@Composable
fun CucuButton(
    label: String,
    kind: Kind = Kind.PRIMARY,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    minHeight: Dp = Cucu.Tap,
    fontSize: TextUnit = 24.sp,
    onClick: () -> Unit,
) {
    val c = kind.colors(enabled)
    val shape = RoundedCornerShape(Cucu.RadiusMd)
    Box(
        modifier
            .heightIn(min = minHeight)
            .clip(shape)
            .background(c.bg)
            .then(if (c.border != null) Modifier.border(1.5.dp, c.border, shape) else Modifier)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = c.fg, fontSize = fontSize, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, lineHeight = fontSize * 1.2f)
    }
}

/** The site's .card: white, thin warm border, soft shadow, 20dp corners. */
@Composable
fun CucuCard(
    modifier: Modifier = Modifier,
    background: Color = Cucu.Surface,
    border: BorderStroke? = BorderStroke(1.dp, Cucu.Border),
    padding: Dp = 20.dp,
    spacing: Dp = 12.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    val shape = RoundedCornerShape(Cucu.RadiusLg)
    Column(
        modifier
            .shadow(1.dp, shape, ambientColor = Cucu.Text.copy(alpha = 0.08f), spotColor = Cucu.Text.copy(alpha = 0.08f))
            .clip(shape)
            .background(background)
            .then(if (border != null) Modifier.border(border, shape) else Modifier)
            .padding(padding),
        verticalArrangement = Arrangement.spacedBy(spacing),
        content = content,
    )
}

/** The site's .badge pill. */
@Composable
fun CucuBadge(text: String, bg: Color = Cucu.PrimarySoft, fg: Color = Cucu.Primary, fontSize: TextUnit = 20.sp) {
    Text(
        text,
        color = fg, fontSize = fontSize, fontWeight = FontWeight.SemiBold,
        modifier = Modifier.clip(RoundedCornerShape(999.dp)).background(bg).padding(horizontal = 14.dp, vertical = 4.dp),
    )
}
