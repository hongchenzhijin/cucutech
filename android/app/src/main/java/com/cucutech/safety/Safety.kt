package com.cucutech.safety

import com.cucutech.screen.ScreenNode
import com.cucutech.screen.ScreenSnapshot

/**
 * Safety rules from DESIGN.md §12. These apply now, not later:
 *  - never read or tap inside banking, e-wallet or purchase apps
 *  - never read or tap password / PIN / OTP fields
 *  - anything that deletes needs a confirmation, even when the AI says it doesn't
 *  - anything that spends money needs a confirmation and the elder's own press (never Do-it)
 */
object Safety {

    /** Exact package names. Malaysian bank IDs are best guesses: [verify] on a real phone. */
    private val deniedPackages = setOf(
        // Banks [verify]
        "com.maybank2u.life",              // Maybank MAE
        "com.maybank2u.m2umobile",         // Maybank2u
        "com.cimbmalaysia",                // CIMB Clicks
        "com.cimb.octomy",                 // CIMB OCTO
        "com.pbb.mypb",                    // Public Bank
        "com.rhbgroup.rhbmobilebanking",   // RHB
        "com.hongleong.hlbconnect",        // Hong Leong Connect
        "com.ambank.amonline",             // AmBank
        "com.bankislam.go",                // Bank Islam GO
        "com.bsn.mybsn",                   // BSN
        // E-wallets and payments
        "my.com.tngdigital.ewallet",       // Touch 'n Go eWallet
        "my.com.myboost",                  // Boost
        "com.tpaay.bigpay",                // BigPay
        "com.paypal.android.p2pmobile",
        "com.google.android.apps.walletnfcrel",
        "com.hihonor.wallet",              // Honor Wallet [verify]
        // Shopping and purchases
        "com.android.vending",             // Play Store
        "com.shopee.my",
        "com.lazada.android",
    )

    /**
     * Everyday apps that also hold money: Grab is rides, food and maps, plus GrabPay. Helped like
     * any app, except that screens asking for a PIN, password or OTP are blocked (isBlockedScreen),
     * and spending steps need the elder's Yes and their own press (looksLikeSpending).
     */
    private val moneyCarefulPackages = setOf(
        "com.grabtaxi.passenger",          // Grab
    )

    private val deniedSegments = listOf("bank", "wallet", "ewallet")

    /** True if CucuTech must not read or touch anything in this app. */
    fun isDeniedPackage(pkg: String?): Boolean {
        if (pkg == null) return false
        if (pkg in deniedPackages) return true
        val segments = pkg.lowercase().split('.')
        return segments.any { seg -> deniedSegments.any { seg.contains(it) } || seg.startsWith("pay") || seg.endsWith("pay") }
    }

    fun isMoneyCareful(pkg: String?): Boolean = pkg != null && pkg in moneyCarefulPackages

    /**
     * Words of a screen that asks for a secret ("Enter your 6-digit PIN"). Stricter than [secretWords]:
     * a bare "pin" is not enough, because Grab's map talks about the pickup pin.
     */
    private val secretPrompt = Regex(
        "enter (your )?(\\d-digit )?(pin|password|otp|passcode)|\\bpin code\\b|\\b\\d-digit pin\\b|\\bpassword\\b|\\bpasscode\\b|\\botp\\b|\\btac\\b" +
            "|验证码|支付密码|密码|密碼|kata laluan|kod pengesahan|masukkan pin|கடவுச்சொல்",
        RegexOption.IGNORE_CASE,
    )

    /**
     * True if CucuTech must stop reading and tapping on this screen: a denied app, or a
     * money-careful app (Grab) showing a PIN, password or OTP screen.
     */
    fun isBlockedScreen(snap: ScreenSnapshot): Boolean {
        if (isDeniedPackage(snap.pkg)) return true
        if (!isMoneyCareful(snap.pkg)) return false
        return snap.nodes.any { n ->
            isSecretField(n) || listOfNotNull(n.text, n.desc, n.hint).any { secretPrompt.containsMatchIn(it) }
        }
    }

    private val secretWords = Regex(
        "\\b(otp|tac|pin|cvv|cvc|password|passcode|passwd)\\b|验证码|動態碼|动态码|密码|密碼|kata laluan|kod pengesahan|கடவுச்சொல்",
        RegexOption.IGNORE_CASE,
    )

    /** Password, PIN or OTP field: never read, never type into, never tap. */
    fun isSecretField(node: ScreenNode): Boolean {
        if (node.password) return true
        if (!node.edit) return false
        val haystack = listOfNotNull(node.hint, node.desc, node.viewId?.substringAfter('/')?.replace('_', ' '), node.text)
            .joinToString(" ")
        return secretWords.containsMatchIn(haystack)
    }

    /**
     * The words next to a box ask for a secret ("OTP", "Kata laluan"). Web forms often put the label
     * beside the box rather than in it, so skill learning checks the label too (skill/FieldFinder).
     */
    fun isSecretLabel(label: String?): Boolean = label != null && secretWords.containsMatchIn(label)

    private val longNumber = Regex("\\d{4,}")

    /**
     * A password/PIN/OTP box, or a message showing a code ("Your OTP is 482913").
     * Such screens are never sent as a screenshot: the words list already hides secret fields,
     * but a picture would show everything.
     */
    fun hasSecrets(snap: ScreenSnapshot): Boolean = snap.nodes.any { n ->
        isSecretField(n) || n.text?.let { secretWords.containsMatchIn(it) && longNumber.containsMatchIn(it) } == true
    }

    private val destructiveWords = Regex(
        "\\b(delete|remove|uninstall|erase|reset|format|block|report|clear data|clear storage|exit group|leave group|unfriend)\\b" +
            "|删除|删掉|刪除|卸载|清除数据|清空数据|清除資料|重置|恢复出厂|退出群|移除|拉黑|屏蔽" +
            "|\\b(padam|buang|nyahpasang|kosongkan data|set semula|sekat)\\b" +
            "|நீக்கு|அழி",
        RegexOption.IGNORE_CASE,
    )

    private val spendWords = Regex(
        "\\b(book|book now|confirm booking|pay|pay now|confirm payment|place order|order now|checkout|check out|" +
            "top up|top-up|send money|transfer|buy|buy now|purchase|subscribe)\\b" +
            "|预订|确认预订|付款|支付|下单|结账|结算|充值|转账|购买" +
            "|\\b(tempah|bayar|beli|tambah nilai|pindah wang)\\b",
        RegexOption.IGNORE_CASE,
    )

    /**
     * Our own check, independent of the AI: does tapping this book, order or pay? ("Book GrabCar",
     * "Place order", "Top up"). Such steps need the elder's Yes, and they press it themselves.
     */
    fun looksLikeSpending(label: String?): Boolean = label != null && spendWords.containsMatchIn(label)

    /** Our own check, independent of the AI: does tapping this look like it deletes something? */
    fun looksDestructive(label: String?): Boolean = label != null && destructiveWords.containsMatchIn(label)
}
