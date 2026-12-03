package com.cucutech.session

import android.content.Context
import android.util.Log
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.util.UUID

/** One help session or tool use (DESIGN.md §9 `sessions`). */
@Serializable
data class SessionRecord(
    val id: String = UUID.randomUUID().toString(),
    val kind: String,
    val lang: String,
    val startedAt: Long = System.currentTimeMillis(),
    var endedAt: Long? = null,
    /** The task as understood (and confirmed) — what "Do it again" repeats. */
    var goalText: String? = null,
    /** The speech recognizer's best guess of the elder's words, kept to tune understanding. */
    var heardText: String? = null,
    var recipeId: String? = null,
    /** done | called_family | not_sure | blocked | stopped | ai_error | not_installed | cancelled | handed_off */
    var status: String = "stopped",
    var usedDoIt: Boolean = false,
    val steps: MutableList<String> = mutableListOf(),
)

/**
 * Keeps a local history in files/sessions.jsonl (one JSON object per line).
 * Firestore upload replaces this in the "Session logging to Firestore" task.
 */
class SessionLogger(context: Context) {
    private val file = File(context.filesDir, "sessions.jsonl")
    private val json = Json { encodeDefaults = true }

    fun save(record: SessionRecord) {
        record.endedAt = System.currentTimeMillis()
        runCatching { file.appendText(json.encodeToString(SessionRecord.serializer(), record) + "\n") }
            .onFailure { Log.w("SessionLogger", "Could not save session", it) }
        Log.i("SessionLogger", "${record.kind} ${record.status} recipe=${record.recipeId} steps=${record.steps.size}")
    }

    fun recent(limit: Int = 20): List<SessionRecord> =
        runCatching {
            file.readLines().takeLast(limit).reversed().mapNotNull {
                runCatching { json.decodeFromString(SessionRecord.serializer(), it) }.getOrNull()
            }
        }.getOrDefault(emptyList())

    /**
     * What the elder asked for before, newest first, one entry per request
     * (asking the same thing twice shows once, with the latest time).
     */
    fun askedBefore(limit: Int = 10): List<SessionRecord> =
        recent(300)
            // "handed_off": the help session passed the request to a skill, which has its own list.
            .filter { it.kind == "help" && it.status != "handed_off" && (!it.goalText.isNullOrBlank() || it.recipeId != null) }
            .distinctBy { it.recipeId ?: it.goalText!!.trim().lowercase() }
            .take(limit)
}
