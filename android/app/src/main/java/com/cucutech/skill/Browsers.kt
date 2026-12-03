package com.cucutech.skill

import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot

/**
 * Web browsers. A skill learned on a website (most Malaysian hospital booking forms) starts by
 * opening the page again, so we read the address bar while learning and leave it out of the
 * form's boxes. Package names and address-bar IDs: [verify] Honor's own browser on MagicOS.
 */
object Browsers {
    val PACKAGES = setOf(
        "com.android.chrome", "com.chrome.beta",
        "com.hihonor.baidu.browser", "com.hihonor.browser",   // Honor [verify]
        "com.huawei.browser", "com.sec.android.app.sbrowser", "com.mi.globalbrowser", "com.android.browser",
        "com.heytap.browser", "com.vivo.browser", "org.mozilla.firefox", "com.microsoft.emmx", "com.opera.browser",
    )

    private val addressBarIds = setOf(
        "com.android.chrome:id/url_bar", "com.chrome.beta:id/url_bar",
        "com.sec.android.app.sbrowser:id/location_bar_edit_text",
        "org.mozilla.firefox:id/mozac_browser_toolbar_url_view",
    )
    private val addressBarWords = Regex("url|location_bar|omnibox|address|search_box|toolbar_url", RegexOption.IGNORE_CASE)

    fun isBrowser(pkg: String?): Boolean = pkg != null && pkg in PACKAGES

    /** The browser's own address / search bar: not a box of the form. */
    fun isAddressBar(n: ScreenNode, pkg: String?): Boolean {
        if (!isBrowser(pkg)) return false
        val id = n.viewId ?: return false
        if (!id.startsWith("$pkg:")) return false // A view ID inside the web page belongs to the page.
        return id in addressBarIds || addressBarWords.containsMatchIn(id.substringAfter('/'))
    }

    /** What the address bar shows ("gleneagles.com.my/appointment"), or null. */
    fun urlOf(snap: ScreenSnapshot): String? {
        if (!isBrowser(snap.pkg)) return null
        return snap.nodes.firstOrNull { isAddressBar(it, snap.pkg) && it.text?.contains('.') == true && !it.text.contains(' ') }
            ?.text?.trim()
    }

    /** "https://www.gleneagles.com.my/book?x=1" → "gleneagles.com.my". */
    fun domainOf(url: String?): String? {
        val u = url?.trim()?.lowercase() ?: return null
        val host = u.removePrefix("https://").removePrefix("http://").removePrefix("www.")
            .substringBefore('/').substringBefore('?').substringBefore('#')
        return host.takeIf { it.contains('.') && ' ' !in it }
    }

    /** Address bars often hide "https://". */
    fun toHttp(url: String): String = if (url.startsWith("http://") || url.startsWith("https://")) url else "https://$url"
}
