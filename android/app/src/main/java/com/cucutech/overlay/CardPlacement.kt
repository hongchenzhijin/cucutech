package com.cucutech.overlay

/**
 * Decides where the instruction card goes so it never covers the button the elder must press.
 * Pure Kotlin (plain pixel numbers, no Android types) so it can be unit-tested on the JVM.
 *
 * The card is a full-width strip at the top or the bottom of the screen. With a target, it goes
 * on whichever side has room for the whole card, preferring the roomier side. When neither side
 * has room, the caller shrinks the card ([Result.fits] = false) and puts it on the roomier side.
 * Without a target (swipe steps, "press the one you want") it uses [noTargetAtTop].
 */
internal object CardPlacement {

    data class Result(val atTop: Boolean, val fits: Boolean)

    /**
     * @param screenTop top edge of the screen in px (usually 0)
     * @param screenBottom bottom edge of the screen in px
     * @param cardHeight measured height of the card window in px
     * @param targetTop top of the target in px, or null when there is no target
     * @param targetBottom bottom of the target in px, or null when there is no target
     * @param gap free space to keep between the card and the target in px
     */
    fun choose(
        screenTop: Int,
        screenBottom: Int,
        cardHeight: Int,
        targetTop: Int?,
        targetBottom: Int?,
        gap: Int,
        noTargetAtTop: Boolean,
    ): Result {
        if (targetTop == null || targetBottom == null) return Result(noTargetAtTop, fits = true)
        val roomAbove = targetTop - screenTop - gap
        val roomBelow = screenBottom - targetBottom - gap
        val topFits = cardHeight <= roomAbove
        val bottomFits = cardHeight <= roomBelow
        return when {
            topFits && bottomFits -> Result(atTop = roomAbove > roomBelow, fits = true)
            topFits -> Result(atTop = true, fits = true)
            bottomFits -> Result(atTop = false, fits = true)
            else -> Result(atTop = roomAbove > roomBelow, fits = false)
        }
    }
}
