package com.cucutech.reminder

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.cucutech.Prefs
import com.cucutech.R
import com.cucutech.graph
import com.cucutech.ui.Cucu
import com.cucutech.ui.CucuButton
import com.cucutech.ui.CucuCard
import com.cucutech.ui.CucuTheme
import com.cucutech.ui.Kind

/**
 * The big reminder card: opens over the lock screen when an alarm rings, or when the elder taps the
 * notification. One thing at a time: what to do, then Done or "Later". Read aloud when it opens.
 */
class ReminderActivity : ComponentActivity() {

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(Prefs(newBase).lang.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        enableEdgeToEdge()
        show(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        show(intent)
    }

    private fun show(intent: Intent) {
        val id = intent.getStringExtra(ReminderScheduler.EXTRA_ID)
        val r = id?.let { ReminderStore(this).get(it) }
        if (r == null) { finish(); return }
        val eventMillis = intent.getLongExtra(ReminderScheduler.EXTRA_EVENT, System.currentTimeMillis())
        val eventAt = eventMillis.toLocalDateTime()
        val text = ReminderText.say(this, r, eventAt)
        // From the alarm itself the receiver is already speaking; from a tap on the notification, speak now.
        val speakNow = intent.getBooleanExtra(EXTRA_SPEAK, true)
        val lang = graph.prefs.lang

        setContent {
            CucuTheme {
                LaunchedEffect(r.id, eventMillis) { if (speakNow) graph.speaker.say(text, lang) }
                Column(
                    Modifier.fillMaxSize().background(Cucu.Bg).safeDrawingPadding().verticalScroll(rememberScrollState()).padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Spacer(Modifier.height(16.dp))
                    Text(ReminderText.emoji(r.kind), fontSize = 72.sp)
                    Text(ReminderText.clock(eventAt), fontSize = 44.sp, fontWeight = FontWeight.Bold, color = Cucu.Primary)
                    CucuCard(Modifier.fillMaxWidth()) {
                        Text(text, fontSize = 30.sp, lineHeight = 40.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                    }
                    CucuButton(getString(R.string.rem_btn_done), Kind.PRIMARY, Modifier.fillMaxWidth(), minHeight = 88.dp, fontSize = 30.sp) {
                        ReminderStore(this@ReminderActivity).setDone(r.id, eventAt.toLocalDate(), true)
                        ReminderNotifier.cancel(this@ReminderActivity, r.id)
                        graph.speaker.stop()
                        finish()
                    }
                    CucuButton(getString(R.string.rem_btn_later), Kind.SECONDARY, Modifier.fillMaxWidth(), minHeight = 80.dp, fontSize = 26.sp) {
                        ReminderScheduler.snooze(this@ReminderActivity, r.id, eventMillis)
                        ReminderNotifier.cancel(this@ReminderActivity, r.id)
                        graph.speaker.stop()
                        finish()
                    }
                    CucuButton(getString(R.string.btn_say_again), Kind.GHOST, Modifier.fillMaxWidth(), fontSize = 26.sp) {
                        graph.speaker.say(text, lang)
                    }
                }
            }
        }
    }

    companion object {
        private const val EXTRA_SPEAK = "speak"

        fun intent(ctx: Context, id: String, eventMillis: Long, speak: Boolean): Intent =
            Intent(ctx, ReminderActivity::class.java)
                .putExtra(ReminderScheduler.EXTRA_ID, id)
                .putExtra(ReminderScheduler.EXTRA_EVENT, eventMillis)
                .putExtra(EXTRA_SPEAK, speak)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
}
