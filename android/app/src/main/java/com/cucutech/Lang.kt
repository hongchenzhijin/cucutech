package com.cucutech

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

/** The four languages CucuTech speaks. `code` matches the keys used in recipe JSON. */
enum class Lang(val code: String, val locale: Locale, val speechTag: String, val englishName: String) {
    ZH("zh", Locale.SIMPLIFIED_CHINESE, "zh-CN", "Mandarin (Simplified Chinese)"),
    MS("ms", Locale.forLanguageTag("ms-MY"), "ms-MY", "Malay"),
    TA("ta", Locale.forLanguageTag("ta-IN"), "ta-IN", "Tamil"),
    EN("en", Locale.forLanguageTag("en-MY"), "en-US", "English");

    /** Label shown on the language picker, written in the language itself. */
    val nativeName: String
        get() = when (this) {
            ZH -> "中文"
            MS -> "Bahasa Melayu"
            TA -> "தமிழ்"
            EN -> "English"
        }

    /**
     * A Context whose resources use this language, whatever the phone's own language is.
     * The elder's language is chosen by family in setup, so strings must follow it.
     */
    fun wrap(context: Context): Context {
        val config = Configuration(context.resources.configuration)
        config.setLocale(locale)
        return context.createConfigurationContext(config)
    }

    companion object {
        fun fromCode(code: String?): Lang = entries.firstOrNull { it.code == code } ?: ZH
    }
}

/** Picks the best string for [lang] from a recipe-style map {"zh": "...", "en": "..."}. */
fun Map<String, String>.pick(lang: Lang): String =
    this[lang.code] ?: this["en"] ?: values.firstOrNull() ?: ""
