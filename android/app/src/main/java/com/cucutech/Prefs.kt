package com.cucutech

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class FamilyContact(val name: String, val phone: String)

/**
 * Settings that family chooses during setup. Stored in SharedPreferences
 * (a small key-value file private to the app), so the accessibility service
 * can read them instantly without waiting.
 */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("cucutech", Context.MODE_PRIVATE)
    private val json = Json { ignoreUnknownKeys = true }

    var lang: Lang
        get() = Lang.fromCode(sp.getString("lang", Lang.ZH.code))
        set(value) = sp.edit().putString("lang", value.code).apply()

    /** Whether the card shows "Do it for me". Deletes still always ask first. */
    var doItAllowed: Boolean
        get() = sp.getBoolean("doItAllowed", true)
        set(value) = sp.edit().putBoolean("doItAllowed", value).apply()

    var contacts: List<FamilyContact>
        get() = sp.getString("contacts", null)?.let {
            runCatching { json.decodeFromString<List<FamilyContact>>(it) }.getOrNull()
        } ?: emptyList()
        set(value) = sp.edit().putString("contacts", json.encodeToString(value)).apply()

    /** The first contact is the "cucu" called when the elder is stuck. */
    val cucu: FamilyContact? get() = contacts.firstOrNull()

    var bubbleX: Int
        get() = sp.getInt("bubbleX", -1)
        set(value) = sp.edit().putInt("bubbleX", value).apply()

    var bubbleY: Int
        get() = sp.getInt("bubbleY", -1)
        set(value) = sp.edit().putInt("bubbleY", value).apply()

    /**
     * Whether the floating Help button is shown. The helper itself stays on in Accessibility
     * settings; this only hides the button, so turning it back on never needs Settings.
     */
    var bubbleOn: Boolean
        get() = sp.getBoolean("bubbleOn", true)
        set(value) = sp.edit().putBoolean("bubbleOn", value).apply()

    /** Family finished the setup wizard: the app opens on the elder's home screen from now on. */
    var setupDone: Boolean
        get() = sp.getBoolean("setupDone", false)
        set(value) = sp.edit().putBoolean("setupDone", value).apply()

    /** Emits [bubbleOn] now and every time it changes (from the app or anywhere else). */
    fun bubbleOnFlow(): Flow<Boolean> = callbackFlow {
        trySend(bubbleOn)
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "bubbleOn") trySend(bubbleOn)
        }
        sp.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { sp.unregisterOnSharedPreferenceChangeListener(listener) }
    }.distinctUntilChanged()
}
