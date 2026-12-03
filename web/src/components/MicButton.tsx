import { useRef, useState } from "react";
import { Mic } from "lucide-react";
import { useApp } from "../lib/app.tsx";
import { canListen, listen, type Listening } from "../lib/speech.ts";

/**
 * Press to speak; calls onText with what was heard. Shows a short note when speech isn't available.
 * `big`: the round main button in the home page's ask box; it says "I'm listening" on itself while on.
 */
export function MicButton({ onText, onNote, big }: { onText: (text: string) => void; onNote: (note: string) => void; big?: boolean }) {
  const { t, lang } = useApp();
  const [on, setOn] = useState(false);
  const current = useRef<Listening | null>(null);

  async function press() {
    if (on) {
      current.current?.stop();
      return;
    }
    if (!canListen()) {
      onNote(t("mic_unsupported"));
      return;
    }
    setOn(true);
    onNote(big ? "" : t("listening"));
    try {
      const l = listen(lang);
      current.current = l;
      const text = await l.result;
      if (text) {
        onNote("");
        onText(text);
      } else onNote(t("mic_nothing"));
    } catch {
      onNote(t("mic_unsupported"));
    } finally {
      setOn(false);
      current.current = null;
    }
  }

  if (big)
    return (
      <button type="button" className={`big-mic ${on ? "is-listening" : ""}`} onClick={press} aria-pressed={on}>
        <Mic aria-hidden />
        <span>{on ? t("listening") : t("press_speak")}</span>
      </button>
    );

  return (
    <button type="button" className={`btn btn-tool ${on ? "is-listening" : ""}`} onClick={press} aria-pressed={on}>
      {on ? <span className="mic-dot" aria-hidden /> : <Mic aria-hidden />}
      {t("mic")}
    </button>
  );
}
