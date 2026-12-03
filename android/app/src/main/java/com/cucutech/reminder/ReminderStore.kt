package com.cucutech.reminder

import android.content.Context
import kotlinx.serialization.json.Json
import java.time.LocalDate

/**
 * Reminders and which ones were done on which day, kept in SharedPreferences (private to the app)
 * on this phone only, until Firebase exists (PLAN.md P2). Small enough to read on every alarm.
 */
class ReminderStore(context: Context) {
    private val sp = context.applicationContext.getSharedPreferences("reminders", Context.MODE_PRIVATE)
    private val json = Json { ignoreUnknownKeys = true }

    fun all(): List<Reminder> = sp.getString(KEY_LIST, null)?.let {
        runCatching { json.decodeFromString<List<Reminder>>(it) }.getOrNull()
    } ?: emptyList()

    fun get(id: String): Reminder? = all().firstOrNull { it.id == id }

    fun save(r: Reminder) {
        val list = all().filter { it.id != r.id } + r
        sp.edit().putString(KEY_LIST, json.encodeToString(list)).apply()
    }

    fun delete(id: String) {
        sp.edit().putString(KEY_LIST, json.encodeToString(all().filter { it.id != id })).apply()
    }

    /** Ids ticked "Done" on [day]. */
    fun doneOn(day: LocalDate): Set<String> = sp.getStringSet(doneKey(day), emptySet()) ?: emptySet()

    fun setDone(id: String, day: LocalDate, done: Boolean) {
        val now = doneOn(day).toMutableSet()
        if (done) now += id else now -= id
        val edit = sp.edit().putStringSet(doneKey(day), now)
        // Keep two weeks of ticks; older days are never shown.
        sp.all.keys.filter { it.startsWith(DONE_PREFIX) }.forEach { key ->
            val d = runCatching { LocalDate.parse(key.removePrefix(DONE_PREFIX)) }.getOrNull()
            if (d == null || d.isBefore(LocalDate.now().minusDays(14))) edit.remove(key)
        }
        edit.apply()
    }

    private fun doneKey(day: LocalDate) = DONE_PREFIX + day

    private companion object {
        const val KEY_LIST = "list.v1"
        const val DONE_PREFIX = "done."
    }
}
