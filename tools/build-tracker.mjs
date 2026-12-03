#!/usr/bin/env node
// Builds dashboard/tracker-data.js from PLAN.md.
//   node tools/build-tracker.mjs          one-off build (used by the Claude Code hook)
//   node tools/build-tracker.mjs --watch  rebuild whenever PLAN.md is saved
// The dashboard polls tracker-data.js, so an open browser tab refreshes by itself.

import { readFileSync, writeFileSync, mkdirSync, watchFile, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLAN = join(ROOT, "PLAN.md");
const OUT_DIR = join(ROOT, "dashboard");
const OUT = join(OUT_DIR, "tracker-data.js");

function parseTable(lines) {
  const rows = lines.filter((l) => l.trim().startsWith("|"));
  if (rows.length < 2) return [];
  const split = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const head = split(rows[0]);
  return rows
    .slice(1)
    .filter((r) => !/^\|?\s*:?-{2,}/.test(r.trim()))
    .map((r) => {
      const cells = split(r);
      return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""]));
    });
}

function parse(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const title = (lines.find((l) => l.startsWith("# ")) || "# Tracker").slice(2).trim();

  // Split into ## sections.
  const sections = {};
  let cur = null;
  for (const line of lines) {
    const m = line.match(/^##\s+(?!#)(.+)$/);
    if (m) {
      cur = m[1].trim();
      sections[cur] = [];
    } else if (cur) sections[cur].push(line);
  }

  const phases = [];
  let phase = null;
  let group = null;
  for (const line of sections["Phases"] || []) {
    const ph = line.match(/^###\s+(P\d+)\s*[·:\-–—]\s*(.+)$/);
    if (ph) {
      phase = { id: ph[1], name: ph[2].trim(), goal: "", statusOverride: null, tasks: [] };
      group = null;
      phases.push(phase);
      continue;
    }
    if (!phase) continue;
    const gr = line.match(/^####\s+(.+)$/);
    if (gr) { group = gr[1].trim(); continue; }
    const goal = line.match(/^Goal:\s*(.+)$/i);
    if (goal) { phase.goal = goal[1].trim(); continue; }
    const st = line.match(/^Status:\s*(.+)$/i);
    if (st) { phase.statusOverride = st[1].trim().toLowerCase(); continue; }
    const t = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (t) phase.tasks.push({ done: t[1].toLowerCase() === "x", text: t[2].trim(), group });
  }

  for (const p of phases) {
    p.total = p.tasks.length;
    p.done = p.tasks.filter((t) => t.done).length;
    p.percent = p.total ? Math.round((p.done / p.total) * 100) : 0;
    let status = p.total && p.done === p.total ? "done" : p.done > 0 ? "in-progress" : "not-started";
    if (p.statusOverride) {
      if (p.statusOverride.startsWith("block")) status = "blocked";
      else if (p.statusOverride.includes("progress")) status = status === "done" ? "done" : "in-progress";
      else if (p.statusOverride.startsWith("done")) status = "done";
    }
    p.status = status;
    delete p.statusOverride;
  }

  const allTasks = phases.flatMap((p) => p.tasks);
  const current = phases.find((p) => p.status !== "done") || null;

  return {
    title,
    generatedAt: new Date().toISOString(),
    overall: {
      total: allTasks.length,
      done: allTasks.filter((t) => t.done).length,
      percent: allTasks.length ? Math.round((allTasks.filter((t) => t.done).length / allTasks.length) * 100) : 0,
      phasesDone: phases.filter((p) => p.status === "done").length,
      phasesTotal: phases.length,
      currentPhase: current ? current.id : null,
    },
    phases,
    keyDates: parseTable(sections["Key dates"] || []),
    decisions: parseTable(sections["Decisions"] || []),
    questions: parseTable(sections["Open questions"] || []),
  };
}

function build() {
  if (!existsSync(PLAN)) {
    console.error("build-tracker: PLAN.md not found at " + PLAN);
    process.exitCode = 1;
    return;
  }
  const data = parse(readFileSync(PLAN, "utf8"));
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    OUT,
    "// Generated from PLAN.md by tools/build-tracker.mjs. Do not edit by hand.\n" +
      "window.TRACKER = " + JSON.stringify(data, null, 2) + ";\n",
    "utf8"
  );
  return data;
}

const data = build();
if (process.argv.includes("--watch")) {
  if (data) console.log(`Tracker built: ${data.overall.done}/${data.overall.total} tasks. Watching PLAN.md for changes (Ctrl+C to stop)...`);
  watchFile(PLAN, { interval: 1000 }, () => {
    const d = build();
    if (d) console.log(`[${new Date().toLocaleTimeString()}] rebuilt: ${d.overall.done}/${d.overall.total} tasks`);
  });
}
