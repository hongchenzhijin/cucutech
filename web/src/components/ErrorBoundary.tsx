import { Component, type ReactNode } from "react";
import { House, LifeBuoy, RotateCcw } from "lucide-react";
import { translate } from "../i18n/strings.ts";
import type { Lang } from "../shared/types.ts";

interface Props {
  lang: Lang;
  children: ReactNode;
}

/** If any page crashes, show a calm way out instead of a frozen screen (never blame, Home always reachable). */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[cucutech] page crashed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const t = (k: "oops" | "try_again" | "back_home") => translate(this.props.lang, k);
    return (
      <main className="page">
        <section className="card center">
          <span className="icon-chip icon-chip-lg" aria-hidden>
            <LifeBuoy />
          </span>
          <p className="lead">{t("oops")}</p>
          <div className="row-center">
            <button className="btn btn-ghost" onClick={() => this.setState({ failed: false })}>
              <RotateCcw aria-hidden />
              {t("try_again")}
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                location.hash = "#/";
                this.setState({ failed: false });
              }}
            >
              <House aria-hidden />
              {t("back_home")}
            </button>
          </div>
        </section>
      </main>
    );
  }
}
