package com.cucutech

import android.app.Application
import android.content.Context
import com.cucutech.ai.LlmClient
import com.cucutech.ai.LlmClients
import com.cucutech.ai.SpeechApi
import com.cucutech.recipe.RecipeRepository
import com.cucutech.reminder.ReminderNotifier
import com.cucutech.reminder.ReminderScheduler
import com.cucutech.service.HelperCommand
import com.cucutech.session.SessionLogger
import com.cucutech.skill.SkillStore
import com.cucutech.voice.AndroidSpeaker
import com.cucutech.voice.AndroidSpeechToText
import com.cucutech.voice.CloudSpeaker
import com.cucutech.voice.CloudSpeechToText
import com.cucutech.voice.Speaker
import com.cucutech.voice.SpeechToText
import kotlinx.coroutines.flow.MutableSharedFlow

/**
 * The Application object lives as long as the app process. It owns the shared
 * pieces (settings, AI client, voice, recipes) so the activity and the
 * accessibility service use the same instances.
 */
class CucuApp : Application() {
    lateinit var graph: AppGraph
        private set

    override fun onCreate() {
        super.onCreate()
        graph = AppGraph(this)
        // Alarms are lost if the app was force-stopped or updated; booking them again is cheap.
        ReminderNotifier.ensureChannel(this)
        ReminderScheduler.rescheduleAll(this)
    }
}

class AppGraph(context: Context) {
    val prefs = Prefs(context)
    val recipes = RecipeRepository(context)
    val llm: LlmClient = LlmClients.create()
    /** Cloud voice (ILMU) when set in local.properties; the phone's own voice otherwise and for Tamil. */
    private val speechApi = SpeechApi.create()
    val speaker: Speaker = AndroidSpeaker(context).let { phone -> speechApi?.let { CloudSpeaker(context, it, phone) } ?: phone }
    val stt: SpeechToText = AndroidSpeechToText(context).let { phone -> speechApi?.let { CloudSpeechToText(context, it, phone) } ?: phone }
    val logger = SessionLogger(context)
    /** Tasks learned by watching the elder, and "My details" for forms (skill/). */
    val skills = SkillStore(context)

    /** Requests from the app's home screen to the helper service (same process). */
    val commands = MutableSharedFlow<HelperCommand>(extraBufferCapacity = 4)
}

val Context.graph: AppGraph get() = (applicationContext as CucuApp).graph
