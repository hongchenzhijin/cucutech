import { ArrowLeft } from "lucide-react";
import { go, useApp } from "../lib/app.tsx";
import { ChatPanel } from "../components/ChatPanel.tsx";

/**
 * The AI chat on its own page (#/chat). The home page sends her here after she speaks,
 * presses "Type" or picks a photo (handOffToChat). Old #/chat?q= links still fill the box.
 */
export function ChatPage({ initialQuestion }: { initialQuestion?: string }) {
  const { t } = useApp();
  return (
    <main className="page chat-page">
      <div className="guide-top">
        <button className="btn btn-ghost" onClick={() => go("#/")}>
          <ArrowLeft aria-hidden />
          {t("home")}
        </button>
      </div>
      <h1>{t("chat_title")}</h1>
      <ChatPanel embedded persistKey="home" takeHandOff initialQuestion={initialQuestion} />
    </main>
  );
}
