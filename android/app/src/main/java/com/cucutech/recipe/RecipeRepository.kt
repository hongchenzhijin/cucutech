package com.cucutech.recipe

import android.content.Context
import android.util.Log
import com.cucutech.Lang
import com.cucutech.pick
import kotlinx.serialization.json.Json

/** Loads the built-in recipes from assets/recipes. Family-recorded recipes (Firestore) come later. */
class RecipeRepository(private val context: Context) {
    private val json = Json { ignoreUnknownKeys = true }

    val all: List<Recipe> by lazy {
        val names = context.assets.list("recipes").orEmpty().filter { it.endsWith(".json") }.sorted()
        names.mapNotNull { name ->
            runCatching {
                context.assets.open("recipes/$name").bufferedReader().use { json.decodeFromString<Recipe>(it.readText()) }
            }.onFailure { Log.e("Recipes", "Bad recipe file $name", it) }.getOrNull()
        }
    }

    fun byId(id: String): Recipe? = all.firstOrNull { it.id == id }

    fun summaries(lang: Lang): List<RecipeSummary> =
        all.map { RecipeSummary(it.id, it.title.pick(lang), it.title["en"] ?: it.id) }

    /**
     * Fast offline match of the elder's words against each recipe's word groups.
     * Checks the elder's language first, then all languages (people mix languages).
     */
    fun matchLocal(goal: String, lang: Lang): Recipe? {
        val g = goal.lowercase()
        fun matches(groups: List<List<String>>?): Boolean =
            !groups.isNullOrEmpty() && groups.all { group -> group.any { g.contains(it.lowercase()) } }
        return all.firstOrNull { matches(it.match[lang.code]) }
            ?: all.firstOrNull { r -> r.match.values.any { matches(it) } }
    }
}
