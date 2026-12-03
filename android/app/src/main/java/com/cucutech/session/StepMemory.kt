package com.cucutech.session

/**
 * Remembers which planner steps were already done in this session, so the AI cannot loop
 * on the same button (e.g. play / pause / play on a video). Plain Kotlin, tested on the JVM.
 *
 * Scrolling and Back are not guarded: doing them several times in a row is normal.
 */
class StepMemory {

    enum class Check {
        /** Not done before: go ahead. */
        NEW,
        /** Done once already: tell the AI and let it choose again. */
        WARN,
        /** The AI repeats it even after the warning: ask the elder whether the goal is done. */
        ASK_ELDER,
    }

    private val done = HashMap<String, Int>()
    private val warned = HashSet<String>()

    /** Call before running a step. */
    fun check(action: String, label: String?, text: String?): Check {
        val key = key(action, label, text) ?: return Check.NEW
        if ((done[key] ?: 0) == 0) return Check.NEW
        return if (warned.add(key)) Check.WARN else Check.ASK_ELDER
    }

    /** Call after a step has run. */
    fun record(action: String, label: String?, text: String?) {
        val key = key(action, label, text) ?: return
        done[key] = (done[key] ?: 0) + 1
    }

    private fun key(action: String, label: String?, text: String?): String? {
        if (action !in GUARDED) return null
        return "$action|${label?.trim()?.lowercase().orEmpty()}|${text?.trim()?.lowercase().orEmpty()}"
    }

    companion object {
        private val GUARDED = setOf("tap", "long_press", "type_text", "open_app")

        /**
         * A rough fingerprint of what is on screen, ignoring positions (which shift with
         * animations). Two equal fingerprints mean the step most likely changed nothing.
         */
        fun fingerprint(pkg: String?, labels: List<String?>): Int =
            (listOf(pkg) + labels).hashCode()
    }
}
