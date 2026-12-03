package com.cucutech.recipe

import kotlinx.serialization.Serializable

/**
 * A tested, step-by-step script for one common task. Format: DESIGN.md §6.
 * Built-in recipes live in assets/recipes/<id>.json.
 */
@Serializable
data class Recipe(
    val id: String,
    val version: Int = 1,
    val title: Map<String, String>,
    /** Package names, first installed one wins. Empty = no app needed (e.g. Settings). */
    val app: List<String> = emptyList(),
    val destructive: Boolean = false,
    /**
     * Offline goal matching: per language, a list of word groups. The goal matches if
     * every group has at least one word in it. Example zh: [["删","清除"],["聊天","对话"]].
     */
    val match: Map<String, List<List<String>>> = emptyMap(),
    val done: Map<String, String> = emptyMap(),
    val steps: List<RecipeStep>,
)

@Serializable
data class RecipeStep(
    val id: String,
    /** open_app | open_settings | tap | long_press | wait_user */
    val action: String,
    val say: Map<String, String>,
    val target: TargetSpec? = null,
    /** The elder picks which item (which chat, which post). We never guess. */
    val elderChooses: Boolean = false,
    val destructive: Boolean = false,
    /** What should be on screen after this step worked. */
    val expect: TargetSpec? = null,
    /** If the target is missing while inside the recipe's app, press Back up to this many times to find it. */
    val backToFind: Int = 0,
    /** For open_settings: an Intent action, e.g. android.settings.DISPLAY_SETTINGS. */
    val intent: String? = null,
    /** For open_settings: Intent data URI. "{app}" is replaced by the installed recipe app. */
    val data: String? = null,
)

/**
 * How to find a node on screen. Lists mean "any of these". Matched in order:
 * viewId first, then content description, then visible text (DESIGN.md §6).
 * Extra fields narrow the match.
 */
@Serializable
data class TargetSpec(
    val viewId: List<String> = emptyList(),
    val anyDesc: List<String> = emptyList(),
    val anyText: List<String> = emptyList(),
    val cls: String? = null,
    val clickable: Boolean? = null,
    val longClick: Boolean? = null,
    /**
     * Skip nodes whose text or description contains any of these, e.g. "Unpin" when looking
     * for "Pin chat" (the "contains" rule would otherwise match it).
     */
    val avoid: List<String> = emptyList(),
    /** Package that should be in front (used in `expect`). */
    val pkg: String? = null,
    /** True when these values have not been checked on a real phone yet. */
    val verify: Boolean = false,
)

data class RecipeSummary(val id: String, val title: String, val titleEn: String)
