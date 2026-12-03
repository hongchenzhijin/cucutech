package com.cucutech.skill

import android.content.Context
import android.util.AtomicFile
import android.util.Log
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import java.io.File

/**
 * Learned skills (files/skills.json) and "My details" (files/my_details.json), the answers family
 * typed once for forms. Both stay on this phone: the app's files are private, backups are off
 * (AndroidManifest allowBackup=false), and the AI never receives the answers. Firestore sync for
 * family-taught skills comes later (PLAN.md).
 */
class SkillStore(context: Context) {
    private val skillsFile = AtomicFile(File(context.filesDir, "skills.json"))
    private val detailsFile = AtomicFile(File(context.filesDir, "my_details.json"))
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }
    private val listSer = ListSerializer(Skill.serializer())
    private val mapSer = MapSerializer(String.serializer(), String.serializer())
    private var cache: List<Skill>? = null

    /** Newest use first. */
    @Synchronized
    fun all(): List<Skill> = loaded().sortedByDescending { it.lastUsedAt ?: it.createdAt }

    fun byId(id: String): Skill? = all().firstOrNull { it.id == id }

    @Synchronized
    fun save(skill: Skill) = write(loaded().filter { it.id != skill.id } + skill)

    @Synchronized
    fun delete(id: String) = write(loaded().filter { it.id != id })

    /** The learned skill this request asks for, matched without AI, or null. */
    fun match(request: String): Skill? = SkillMatch.best(request, all())

    @Synchronized
    fun myDetails(): Map<String, String> = read(detailsFile)?.let { runCatching { json.decodeFromString(mapSer, it) }.getOrNull() } ?: emptyMap()

    @Synchronized
    fun saveMyDetails(details: Map<String, String>) = writeText(detailsFile, json.encodeToString(mapSer, details))

    /**
     * What we know for each detail (FieldConcepts: name, ic, phone…), to fill a new form: family's
     * "My details" first, then answers the elder wrote on forms CucuTech learned (newest first).
     */
    fun knownAnswers(): Map<String, String> {
        val out = LinkedHashMap<String, String>()
        myDetails().forEach { (k, v) -> if (v.isNotBlank()) out[k] = v.trim() }
        for (s in all()) for (f in s.fills) {
            val c = f.concept ?: continue
            val v = f.value?.trim()
            if (!f.askEachTime && !v.isNullOrEmpty()) out.putIfAbsent(c, v)
        }
        return out
    }

    private fun loaded(): List<Skill> = cache ?: (read(skillsFile)?.let {
        runCatching { json.decodeFromString(listSer, it) }.onFailure { e -> Log.e(TAG, "Bad skills file", e) }.getOrNull()
    } ?: emptyList()).also { cache = it }

    private fun write(list: List<Skill>) {
        cache = list
        writeText(skillsFile, json.encodeToString(listSer, list))
    }

    private fun read(f: AtomicFile): String? = runCatching { f.readFully().decodeToString() }.getOrNull()

    private fun writeText(f: AtomicFile, text: String) {
        val out = runCatching { f.startWrite() }.getOrElse { Log.w(TAG, "Could not save", it); return }
        try {
            out.write(text.encodeToByteArray())
            f.finishWrite(out)
        } catch (e: Exception) {
            f.failWrite(out)
            Log.w(TAG, "Could not save", e)
        }
    }

    private companion object {
        const val TAG = "SkillStore"
    }
}
