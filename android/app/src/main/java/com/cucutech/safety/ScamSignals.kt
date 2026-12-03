package com.cucutech.safety

/**
 * Our own scam word check, independent of the AI (Malaysian patterns: Macau scam, fake LHDN/PDRM,
 * parcels, prizes, urgent transfers, links and .apk files). It can only make the answer more careful.
 */
object ScamSignals {
    private val signals = Regex(
        "https?://|www\\.|\\.apk\\b|\\b(otp|tac|pin)\\b|lhdn|pdrm|polis|police|mahkamah|court|bank negara|" +
            "akaun (anda )?(dibekukan|disekat)|account (is )?(frozen|suspended|blocked)|urgent|segera|today only|" +
            "transfer|pindahan|hadiah|tahniah|prize|winner|lucky draw|parcel|bungkusan|customs|kastam|" +
            "转账|汇款|中奖|奖品|包裹|警察|法院|冻结|验证码|紧急|投资|高回报",
        RegexOption.IGNORE_CASE,
    )

    /** How many different warning signs the text has. */
    fun count(text: String): Int = signals.findAll(text).map { it.value.lowercase() }.toSet().size
}
