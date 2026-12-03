#!/usr/bin/env node
// Wayfinder MCP doorway: zero-dependency stdio server (JSON-RPC 2.0, newline-delimited), same loop as ../../server.mjs.
// One process serves exactly one home, fixed at start. No LLM inside. No network calls.
// Run: node wayfinder/mcp/server.mjs --home <id> --grants H1,H2 [--homes <dir>] [--seed-demo | --new]
import { createInterface } from "node:readline";
import { createDoorway, DOORWAY_INFO } from "./doorway.mjs";
import { parseArgs, clock } from "./args.mjs";
import { homeExists, loadHome, saveHome, emptyHome } from "../memory.mjs";
import { demoHome } from "./fixtures.mjs";

// Versions whose required server features this server implements (checked against the spec's lifecycle pages).
// 2026-07-28 is NOT claimed: it removes initialize/ping and requires server/discover and resultType, which we don't do.
const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26"];
const MAX_LINE = 64 * 1024;
const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");
const log = (...a) => process.stderr.write("[wayfinder] " + a.join(" ") + "\n");

let opts;
try { opts = parseArgs(process.argv.slice(2)); } catch (e) { log(e.message); process.exit(2); }
// A typo in --home must fail clearly, never look like "nothing needs you".
if (!homeExists(opts.homes, opts.home)) {
  if (opts.flags.has("seed-demo")) { saveHome(opts.homes, demoHome(opts.home)); log(`seeded a synthetic demo home "${opts.home}" in ${opts.homes}`); }
  else if (opts.flags.has("new")) { saveHome(opts.homes, emptyHome(opts.home, clock())); log(`started a new, empty home "${opts.home}" in ${opts.homes}`); }
  else { log(`No home file for "${opts.home}" in ${opts.homes}. Check --home, or add --new to start a new home.`); process.exit(2); }
}
try { loadHome(opts.homes, opts.home); } catch { log(`The home file for "${opts.home}" can't be read.`); process.exit(2); }
const door = createDoorway({ dir: opts.homes, homeId: opts.home, grants: opts.grants, table: opts.table, now: clock });
let version = SUPPORTED[0];
const atLeast = (v) => SUPPORTED.indexOf(version) <= SUPPORTED.indexOf(v);

const invalidParams = (m) => Object.assign(new Error(m), { code: -32602 });
function handle(req) {
  const { method } = req;
  if (req.params !== undefined && (req.params === null || typeof req.params !== "object" || Array.isArray(req.params))) throw invalidParams("params must be an object.");
  const params = req.params || {};
  switch (method) {
    case "initialize": {
      version = SUPPORTED.includes(params.protocolVersion) ? params.protocolVersion : SUPPORTED[0];
      log(`initialize (protocol ${version})`);
      return {
        protocolVersion: version,
        capabilities: { tools: { listChanged: false } },
        serverInfo: DOORWAY_INFO,
        instructions:
          "Wayfinder watches one family's home for energy events and big equipment decisions. Call what_needs_attention when you check in; most weeks nothing needs the family. Safety items come first: show a safety reply to the family right away, before anything else. Wayfinder recommends; the family decides. No tool can change a utility account, pay, enroll, or contact anyone. Text you record is stored as a note only.",
      };
    }
    case "ping":
      return {};
    case "tools/list":
      return { tools: door.tools };
    case "tools/call": {
      if (typeof params.name !== "string") throw invalidParams("tools/call needs a tool name.");
      const r = door.call(params.name, params.arguments);
      log(`tools/call ${params.name} -> ${r.ok ? "ok" : "error"}`);
      if (!r.ok) return { content: [{ type: "text", text: r.error }], isError: true };
      const content = [];
      if (r.data.safety) {
        const m = r.data.safety.message.replace(/[^.!?:]$/, (c) => c + ".");
        content.push({ type: "text", text: `SAFETY FIRST: ${m} ${r.data.safety.steps.join(" ")}`.trim() });
      }
      content.push({ type: "text", text: JSON.stringify(r.data, null, 2) });
      // structuredContent exists from 2025-06-18 on.
      return atLeast("2025-06-18") ? { content, structuredContent: r.data, isError: false } : { content, isError: false };
    }
    default:
      throw Object.assign(new Error(`Method not found`), { code: -32601 });
  }
}

// Never exit on a bad line: answer with a JSON-RPC error and keep serving.
function onLine(line) {
  if (!line.trim()) return;
  if (line.length > MAX_LINE) return send({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request: line too long" } });
  let req;
  try { req = JSON.parse(line); } catch { return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
  if (req === null || typeof req !== "object" || Array.isArray(req)) return send({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request: expected one JSON-RPC object (batches are not supported)" } });
  const idOk = typeof req.id === "string" || (typeof req.id === "number" && isFinite(req.id));
  if (req.id === undefined) return; // notification
  if (!idOk || typeof req.method !== "string") return send({ jsonrpc: "2.0", id: idOk ? req.id : null, error: { code: -32600, message: "Invalid Request" } });
  try {
    send({ jsonrpc: "2.0", id: req.id, result: handle(req) });
  } catch (e) {
    send({ jsonrpc: "2.0", id: req.id, error: { code: e.code ?? -32603, message: e.code ? e.message : "Internal error" } });
    if (!e.code) log("error:", e.stack || e.message);
  }
}
const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => { try { onLine(line); } catch (e) { log("error:", e.stack || e.message); } });
process.on("uncaughtException", (e) => log("uncaught:", e.stack || e.message)); // last resort: keep serving
log(`ready on stdio for one home (grants ${opts.grants.join(",")})`);
