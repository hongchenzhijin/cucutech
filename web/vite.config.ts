import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { createChatMiddleware } from "../functions/src/devMiddleware.ts";

const here = fileURLToPath(new URL(".", import.meta.url));

/** Mounts the AI chat server at /api/chat and the voice at /api/tts + /api/stt on localhost (docs/DESIGN.md §15, §17). */
function cucuApi(mode: string): Plugin {
  return {
    name: "cucutech-api",
    configureServer(server) {
      // Only LLM_* and SPEECH_* from functions/.env.local; these are not VITE_ vars, so never bundled.
      const env = loadEnv(mode, fileURLToPath(new URL("../functions", import.meta.url)), ["LLM_", "SPEECH_"]);
      server.middlewares.use(createChatMiddleware({ guidesDir: `${here}src/guides`, env }));
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), cucuApi(mode)],
  server: { port: 5173, host: true },
}));
