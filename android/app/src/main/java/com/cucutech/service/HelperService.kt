package com.cucutech.service

import android.accessibilityservice.AccessibilityService
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Rect
import android.os.Build
import android.provider.Settings
import android.util.Log
import android.view.Display
import android.view.WindowManager
import android.widget.Toast
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import com.cucutech.Lang
import com.cucutech.R
import com.cucutech.graph
import com.cucutech.overlay.Highlight
import com.cucutech.overlay.OverlayAction
import com.cucutech.overlay.OverlayController
import com.cucutech.overlay.OverlayState
import com.cucutech.overlay.Panel
import com.cucutech.screen.ScreenReader
import com.cucutech.screen.ScreenSnapshot
import com.cucutech.session.ActionPerformer
import com.cucutech.session.HelpSession
import com.cucutech.session.HelperHost
import com.cucutech.session.HelperTask
import com.cucutech.session.ScreenEvent
import com.cucutech.skill.SkillSession
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import kotlin.coroutines.resume

/**
 * The accessibility service: Android's official way for helper apps (like screen readers)
 * to see other apps' screens and act on them. The family turns it on once in Settings.
 *
 * Privacy rule: events are ignored and the screen is never read unless a help session or a
 * tool the elder started is running.
 */
class HelperService : AccessibilityService(), HelperHost {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val state = MutableStateFlow(OverlayState())
    private lateinit var overlay: OverlayController
    override lateinit var performer: ActionPerformer
        private set

    private var task: HelperTask? = null
    private var taskJob: Job? = null

    override val lang: Lang get() = graph.prefs.lang

    override fun onServiceConnected() {
        super.onServiceConnected()
        running = true
        performer = ActionPerformer(this)
        overlay = OverlayController(
            this, state, graph.prefs,
            bubbleLabel = { str(R.string.bubble_label) },
            binLabel = { str(R.string.bin_label) },
            onAction = ::onOverlayAction,
            onBubbleBinned = ::onBubbleBinned,
        )
        overlay.attach(scope)
        scope.launch { graph.commands.collect(::onCommand) }
        Log.i(TAG, "Helper connected")
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        val t = task ?: return // Not helping right now: ignore everything.
        val pkg = event.packageName?.toString()
        if (pkg == packageName) return // Our own overlay.
        val e = when (event.eventType) {
            AccessibilityEvent.TYPE_VIEW_CLICKED, AccessibilityEvent.TYPE_VIEW_LONG_CLICKED -> {
                val src = event.source
                val r = src?.let { Rect().also(it::getBoundsInScreen) }
                ScreenEvent.Clicked(
                    pkg = pkg,
                    bounds = r,
                    viewId = src?.viewIdResourceName,
                    label = event.text.joinToString(" ").ifBlank { null } ?: src?.let(::firstLabel),
                    long = event.eventType == AccessibilityEvent.TYPE_VIEW_LONG_CLICKED,
                    text = if (src?.isPassword == true) null else src?.text?.toString(),
                    desc = src?.contentDescription?.toString(),
                    edit = src?.isEditable == true,
                    password = src?.isPassword == true || event.isPassword,
                )
            }
            // Never forwarded for password boxes; the words themselves are not taken from the event.
            AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED -> if (event.isPassword) null else ScreenEvent.Typed(pkg)
            AccessibilityEvent.TYPE_VIEW_FOCUSED -> ScreenEvent.Focused(pkg, event.source?.isEditable == true)
            AccessibilityEvent.TYPE_VIEW_SCROLLED -> ScreenEvent.Scrolled(pkg)
            AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
            AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED,
            AccessibilityEvent.TYPE_WINDOWS_CHANGED -> ScreenEvent.Changed(pkg)
            else -> null
        } ?: return
        t.deliver(e)
    }

    override fun onInterrupt() {
        graph.speaker.stop()
    }

    override fun onDestroy() {
        running = false
        taskJob?.cancel()
        if (::overlay.isInitialized) overlay.detach()
        scope.cancel()
        super.onDestroy()
    }

    // ------------------------------------------------------------ overlay buttons

    private fun onOverlayAction(action: OverlayAction) {
        when (action) {
            OverlayAction.Stop -> stopTask()
            OverlayAction.OpenMenu -> if (task == null) showMenu()
            OverlayAction.HelpMe -> start(HelpSession(this, graph))
            else -> task?.actions?.trySend(action)
        }
    }

    /**
     * The elder dragged the help button to the bin: hide it (the same switch as the app's "Help button"
     * card), and say how to get it back. The helper itself stays on.
     */
    private fun onBubbleBinned() {
        graph.prefs.bubbleOn = false
        val text = str(R.string.bubble_hidden)
        Toast.makeText(lang.wrap(this), text, Toast.LENGTH_LONG).show()
        graph.speaker.say(text, lang)
    }

        /** Requests from the app's home screen ("Help me now", "Do it again"). */
    private fun onCommand(command: HelperCommand) {
        if (task != null) return // Already helping: finish that first.
        when (command) {
            HelperCommand.HelpMe -> start(HelpSession(this, graph))
            is HelperCommand.Again -> start(HelpSession(this, graph, again = command))
            is HelperCommand.Ask -> start(HelpSession(this, graph, asked = command))
            is HelperCommand.RunSkill -> graph.skills.byId(command.id)?.let { start(SkillSession.replay(this, graph, it)) }
        }
    }

    /** One row: Close and Help me. What they need is worked out from what they say. */
    private fun showMenu() {
        state.value = OverlayState(
            panel = Panel.Menu(str(R.string.sheet_help_me), str(R.string.sheet_close)),
            bubbleVisible = false,
        )
    }

    private fun start(newTask: HelperTask) {
        taskJob?.cancel()
        task = newTask
        // Hide the menu first, so reading the screen reads the app underneath, not our menu.
        state.value = OverlayState(bubbleVisible = false)
        taskJob = scope.launch {
            try {
                newTask.run()
            } finally {
                if (task === newTask) {
                    task = null
                    state.value = OverlayState()
                }
            }
            // The help session found what the elder wants (learn or repeat a skill): carry on with that.
            // Not reached after Stop, because cancelling skips the rest of this block.
            newTask.next?.let { if (task == null) start(it) }
        }
    }

    private fun stopTask() {
        val job = taskJob
        if (job == null || task == null) {
            state.value = OverlayState()
            return
        }
        scope.launch {
            job.cancelAndJoin() // The task's cleanup silences the voice, so speak after it.
            graph.speaker.say(str(R.string.stopped), lang)
        }
    }

    // ------------------------------------------------------------ HelperHost

    override val screenWidth: Int get() = realSize().width()
    override val screenHeight: Int get() = realSize().height()

    private fun realSize(): Rect {
        val wm = getSystemService(WindowManager::class.java)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            wm.currentWindowMetrics.bounds
        } else {
            val p = android.graphics.Point()
            @Suppress("DEPRECATION") wm.defaultDisplay.getRealSize(p)
            Rect(0, 0, p.x, p.y)
        }
    }

    private var langContext: Pair<Lang, Context>? = null

    /** Strings in the elder's language, whatever language the phone itself uses. */
    override fun str(id: Int, vararg args: Any): String {
        val l = lang
        val ctx = langContext?.takeIf { it.first == l }?.second ?: l.wrap(this).also { langContext = l to it }
        return ctx.getString(id, *args)
    }

    override fun snapshot(): ScreenSnapshot? {
        if (task == null) return null // Never read the screen outside a session.
        val root = appRoot() ?: return null
        val size = realSize()
        return ScreenReader.read(root, size.width(), size.height())
    }

    override suspend fun screenshot(): ByteArray? {
        if (task == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
        delay(SCREENSHOT_SETTLE_MS) // Let the tool sheet and button disappear first.
        val shot = suspendCancellableCoroutine<ScreenshotResult?> { cont ->
            takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor, object : TakeScreenshotCallback {
                override fun onSuccess(result: ScreenshotResult) = cont.resume(result)
                override fun onFailure(errorCode: Int) {
                    // e.g. ERROR_TAKE_SCREENSHOT_SECURE_WINDOW: the app blocks screenshots (banks do).
                    Log.w(TAG, "Screenshot failed: $errorCode")
                    cont.resume(null)
                }
            })
        } ?: return null
        return withContext(Dispatchers.Default) {
            val buffer = shot.hardwareBuffer
            val hw = Bitmap.wrapHardwareBuffer(buffer, shot.colorSpace)
            val bmp = hw?.copy(Bitmap.Config.ARGB_8888, false)
            hw?.recycle()
            buffer.close()
            if (bmp == null) return@withContext null
            // The AI looks at ~768 px on the short side anyway; smaller is faster to send.
            val scale = minOf(1f, SCREENSHOT_SHORT_SIDE / minOf(bmp.width, bmp.height).toFloat())
            val small = if (scale < 1f) Bitmap.createScaledBitmap(bmp, (bmp.width * scale).toInt(), (bmp.height * scale).toInt(), true) else bmp
            val out = ByteArrayOutputStream()
            small.compress(Bitmap.CompressFormat.JPEG, 70, out)
            if (small !== bmp) small.recycle()
            bmp.recycle()
            out.toByteArray()
        }
    }

    /** The app the elder is using (skipping our own overlay windows). */
    private fun appRoot(): AccessibilityNodeInfo? {
        rootInActiveWindow?.let { if (it.packageName != packageName) return it }
        return windows
            .filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION }
            .firstNotNullOfOrNull { w -> w.root?.takeIf { it.packageName != packageName } }
    }

    override fun currentPackage(): String? = appRoot()?.packageName?.toString()

    override fun show(panel: Panel, highlight: Highlight?) {
        state.value = OverlayState(panel = panel, highlight = highlight, bubbleVisible = false)
    }

    override fun startActivitySafely(intent: Intent): Boolean = try {
        startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
    } catch (e: ActivityNotFoundException) {
        Log.w(TAG, "No activity for $intent")
        false
    } catch (e: SecurityException) {
        Log.w(TAG, "Not allowed: $intent", e)
        false
    }

    override fun launchApp(pkg: String): Boolean {
        val intent = packageManager.getLaunchIntentForPackage(pkg) ?: return false
        return startActivitySafely(intent)
    }

    override fun firstInstalled(pkgs: List<String>): String? =
        pkgs.firstOrNull { packageManager.getLaunchIntentForPackage(it) != null }

    override fun hasPermission(permission: String): Boolean =
        checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    override fun launcherPackages(): Set<String> {
        val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        return packageManager.queryIntentActivities(home, PackageManager.MATCH_DEFAULT_ONLY)
            .mapNotNull { it.activityInfo?.packageName }.toSet()
    }

    /** First text inside a clicked row, e.g. the contact name in a chat row. */
    private fun firstLabel(node: AccessibilityNodeInfo, depth: Int = 0): String? {
        node.text?.toString()?.takeIf { it.isNotBlank() }?.let { return it }
        node.contentDescription?.toString()?.takeIf { it.isNotBlank() }?.let { return it }
        if (depth >= 3) return null
        for (i in 0 until node.childCount) {
            node.getChild(i)?.let { c -> firstLabel(c, depth + 1)?.let { return it } }
        }
        return null
    }

    companion object {
        private const val TAG = "HelperService"
        private const val SCREENSHOT_SETTLE_MS = 350L
        private const val SCREENSHOT_SHORT_SIDE = 768f

        /** True while the service is connected (used by the setup screen). */
        @Volatile var running = false
            private set

        /** Whether the family has switched the helper on in Accessibility settings. */
        fun isEnabled(context: Context): Boolean {
            val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
            val me = "${context.packageName}/${HelperService::class.java.name}"
            val short = "${context.packageName}/.service.HelperService"
            return enabled.split(':').any { it.equals(me, true) || it.equals(short, true) }
        }
    }
}
