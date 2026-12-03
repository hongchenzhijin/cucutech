// Home-page layout picker (design tool, not shipped).
// Run: node tools/home-picker/serve.mjs  →  http://localhost:5180
// "Send my pick" saves tools/home-picker/choice.json.
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5180;

createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/pick") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const pick = JSON.parse(body);
      const saved = { ...pick, savedAt: new Date().toISOString() };
      await writeFile(join(dir, "choice.json"), JSON.stringify(saved, null, 2) + "\n", "utf8");
      console.log("Pick saved:", saved);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "GET" && (req.url === "/" || req.url?.startsWith("/?"))) {
      const html = await readFile(join(dir, "index.html"));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(html);
      return;
    }
    res.writeHead(404).end("Not found");
  } catch (e) {
    res.writeHead(500).end(String(e));
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Home picker: http://localhost:${PORT}`));
