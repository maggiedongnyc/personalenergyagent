// Launch options shared by the server and the watch run. The grant is the launch config (contract §2).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STATUSES } from "../incentives.mjs";
import { parseNow, HOME_ID } from "../memory.mjs";

export const DEFAULT_HOMES = fileURLToPath(new URL("../homes/", import.meta.url)); // git-ignored
const GRANTS = ["H1", "H2", "L1"];

export function parseArgs(argv) {
  const o = { grants: ["H1"], homes: DEFAULT_HOMES, flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--home") o.home = argv[++i];
    else if (a === "--homes") o.homes = argv[++i];
    else if (a === "--grants") o.grants = String(argv[++i] || "").split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--incentive-table") o.tablePath = argv[++i];
    else if (a.startsWith("--")) o.flags.add(a.slice(2));
  }
  if (!o.home || !HOME_ID.test(o.home)) throw new Error("Start with --home <id> (letters, numbers, - or _).");
  if (!o.grants.length) throw new Error("No grants given. Use --grants H1 (read), H1,H2 (read and write), add L1 for the ZIP code.");
  const bad = o.grants.filter((g) => !GRANTS.includes(g));
  if (bad.length) throw new Error(`Unknown grant(s): ${bad.join(", ")}. Use H1, H2, L1.`);
  if (o.tablePath) o.table = loadTable(o.tablePath);
  return o;
}

// Test-only: a replacement incentive table. Checked row by row; the 14-day money rule still applies.
export function loadTable(path) {
  const t = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(t)) throw new Error("Incentive table must be a JSON array.");
  for (const p of t) {
    if (!p.id || !p.name || !STATUSES.includes(p.status) || !/^\d{4}-\d{2}-\d{2}$/.test(p.last_checked) || !/^https:\/\//.test(p.source_url) || !Array.isArray(p.items) || !Array.isArray(p.must_first))
      throw new Error(`Incentive table row "${p.id}" is missing a status, check date, https source, items or must_first.`);
  }
  return t;
}

// Time comes from the system clock, or WAYFINDER_NOW for tests (contract §3).
export const clock = () => (process.env.WAYFINDER_NOW ? parseNow(process.env.WAYFINDER_NOW) : new Date());
