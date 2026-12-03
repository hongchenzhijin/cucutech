package com.cucutech.service

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Settings
import android.util.Log

/** What the app's home screen can ask the helper to do. */
sealed interface HelperCommand {
    /** Same as pressing the floating button and "Help me". */
    data object HelpMe : HelperCommand

    /** Run an earlier request again, without asking what they want. */
    data class Again(val goalText: String?, val recipeId: String?) : HelperCommand

    /**
     * The elder said (or family typed) what they want on the app's home screen ("我要在 Gleneagles
     * 预约"). [others] are the speech recognizer's other guesses. Starts like Help me, minus listening.
     */
    data class Ask(val text: String, val others: List<String> = emptyList()) : HelperCommand

    /** "Do it for me" on a skill CucuTech learned (skill/Skill.kt). */
    data class RunSkill(val id: String) : HelperCommand
}

/**
 * Switches the helper (the accessibility service) on from inside the app.
 *
 * Normal apps cannot change Accessibility settings. It works only after family grants
 * WRITE_SECURE_SETTINGS once from a computer:
 *   adb shell pm grant com.cucutech android.permission.WRITE_SECURE_SETTINGS
 * Without it, the app opens Accessibility settings instead. Useful on Honor, where the
 * battery manager sometimes switches helpers off.
 */
object HelperSwitch {
    private const val TAG = "HelperSwitch"

    fun canSwitch(context: Context): Boolean =
        context.checkSelfPermission("android.permission.WRITE_SECURE_SETTINGS") == PackageManager.PERMISSION_GRANTED

    /** Adds the helper to the enabled list. Returns false if not allowed or it failed. */
    fun turnOn(context: Context): Boolean {
        if (!canSwitch(context)) return false
        return runCatching {
            val cr = context.contentResolver
            val me = ComponentName(context, HelperService::class.java).flattenToString()
            val current = Settings.Secure.getString(cr, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty()
            val list = current.split(':').filter { it.isNotBlank() && !it.equals(me, true) }
            Settings.Secure.putString(cr, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, (list + me).joinToString(":"))
            Settings.Secure.putInt(cr, Settings.Secure.ACCESSIBILITY_ENABLED, 1)
            true
        }.onFailure { Log.w(TAG, "Could not switch the helper on", it) }.getOrDefault(false)
    }
}
