// Fixed replies the server sends without the AI (offline mode and safety stops).
// ms and ta need a native-speaker check.
import type { Lang } from "../../web/src/shared/types.ts";

type Msg = Record<Lang, string>;

export const MSG = {
  codeStop: {
    zh: "请不要把验证码或密码告诉任何人，连我也不要。银行、警察和家人都不会跟你要这个号码。如果有人跟你要，可能是骗子，先问家人。",
    ms: "Jangan beri kod atau kata laluan kepada sesiapa, termasuk saya. Bank, polis dan keluarga tidak akan minta nombor ini. Jika ada yang minta, mungkin penipu. Tanya keluarga dulu.",
    ta: "குறியீடு அல்லது கடவுச்சொல்லை யாரிடமும் சொல்லாதீர்கள், என்னிடமும் கூட. வங்கி, காவல்துறை, குடும்பம் யாரும் இதைக் கேட்க மாட்டார்கள். யாராவது கேட்டால், அது மோசடியாக இருக்கலாம். முதலில் குடும்பத்தினரிடம் கேளுங்கள்.",
    en: "Please don't share codes or passwords with anyone, not even me. Banks, police and family will never ask for this number. If someone asks, it may be a scam. Ask your family first.",
  },
  stepAgain: {
    zh: "这一步是：{say}",
    ms: "Langkah ini: {say}",
    ta: "இந்தப் படி: {say}",
    en: "This step is: {say}",
  },
  stepCheck: {
    zh: "做好以后：{check}",
    ms: "Selepas itu: {check}",
    ta: "அதன் பிறகு: {check}",
    en: "After that: {check}",
  },
  stepNotMatch: {
    zh: "如果你的手机看起来不一样，可以回到上一步再试一次，或者问家人。",
    ms: "Jika telefon anda nampak lain, kembali ke langkah sebelum dan cuba lagi, atau tanya keluarga.",
    ta: "உங்கள் போன் வேறு மாதிரி தெரிந்தால், முந்தைய படிக்குச் சென்று மீண்டும் முயலுங்கள், அல்லது குடும்பத்தினரிடம் கேளுங்கள்.",
    en: "If your phone looks different, go back one step and try again, or ask your family.",
  },
  foundGuide: {
    zh: "我找到一个教学：{title}。按下面的按钮开始。",
    ms: "Saya jumpa panduan: {title}. Tekan butang di bawah untuk mula.",
    ta: "ஒரு வழிகாட்டி கிடைத்தது: {title}. தொடங்க கீழே உள்ள பொத்தானை அழுத்துங்கள்.",
    en: "I found a guide: {title}. Press the button below to start.",
  },
  noAi: {
    zh: "我现在不能回答这个问题。你可以试试上面的教学，或者问家人。",
    ms: "Saya tidak dapat menjawab sekarang. Cuba panduan di atas, atau tanya keluarga.",
    ta: "இப்போது என்னால் பதில் சொல்ல முடியவில்லை. மேலே உள்ள வழிகாட்டிகளை முயலுங்கள், அல்லது குடும்பத்தினரிடம் கேளுங்கள்.",
    en: "I can't answer this right now. Try one of the guides, or ask your family.",
  },
  unsure: {
    zh: "我不太确定，要不要问家人？",
    ms: "Saya kurang pasti. Mahu tanya keluarga?",
    ta: "எனக்கு உறுதியாகத் தெரியவில்லை. குடும்பத்தினரிடம் கேட்கலாமா?",
    en: "I'm not quite sure. Shall we ask your family?",
  },
} satisfies Record<string, Msg>;

export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
}
