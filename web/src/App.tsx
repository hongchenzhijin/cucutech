import { useApp, useRoute } from "./lib/app.tsx";
import { Signup } from "./pages/Signup.tsx";
import { Home } from "./pages/Home.tsx";
import { ChatPage } from "./pages/ChatPage.tsx";
import { GuidesPage } from "./pages/GuidesPage.tsx";
import { GuidePage } from "./pages/GuidePage.tsx";
import { SettingsPage } from "./pages/SettingsPage.tsx";
import { CalendarPage } from "./pages/CalendarPage.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { ReminderAlert } from "./components/ReminderAlert.tsx";
import { MockPreview } from "./pages/MockPreview.tsx";
import { HelperPage } from "./pages/HelperPage.tsx";
import { Thumbnail } from "./pages/Thumbnail.tsx";

export function App() {
  const { lang } = useApp();
  const route = useRoute();
  return (
    <ErrorBoundary key={location.hash} lang={lang}>
      <Page route={route} />
      <ReminderGate />
    </ErrorBoundary>
  );
}

/** Due reminders pop up on every page once signed up. */
function ReminderGate() {
  const { profile } = useApp();
  return profile ? <ReminderAlert /> : null;
}

function Page({ route }: { route: ReturnType<typeof useRoute> }) {
  const { profile } = useApp();
  // The CucuHelp app tour is open to everyone, so family can read it before signing up.
  if (route.page === "helper") return <HelperPage />;
  if (route.page === "thumb" && import.meta.env.DEV) return <Thumbnail />;
  if (!profile) return <Signup />;

  switch (route.page) {
    case "guide":
      return <GuidePage key={`${route.id}-${route.params.get("step") ?? ""}`} id={route.id!} startStep={route.params.get("step")} />;
    case "guides":
      return <GuidesPage />;
    case "chat":
      return <ChatPage initialQuestion={route.params.get("q") ?? undefined} />;
    case "settings":
      return <SettingsPage />;
    case "calendar":
      return <CalendarPage key={route.params.get("day") ?? ""} startDay={route.params.get("day")} />;
    case "mock":
      // Dev-only preview of drawn phone screens; the built site shows the home page instead.
      return import.meta.env.DEV ? <MockPreview /> : <Home />;
    default:
      return <Home />;
  }
}
