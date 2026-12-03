#!/usr/bin/env node
// Wayfinder MCP doorway: zero-dependency stdio server (JSON-RPC 2.0, newline-delimited), same loop as ../../server.mjs.
// One process serves exactly one home, fixed at start. No LLM inside. No network calls.
// Run: node wayfinder/mcp/server.mjs --home <id> --grants H1,H2 [--homes <dir>] [--seed-demo]
import { createInterface } from "node:readline";
import { existsSync } from "node:fs";
import { createDoorway, DOORWAY_INFO } from "./doorway.mjs";
import { parseArgs, clock } from "./args.mjs";
import { homePath, saveHome } from "../memory.mjs";
import { demoHome } from "./fixtures.mjs";

const SUPPORTED = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26"];
const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");
const log = (...a) => process.stderr.write("[wayfinder] " + a.join(" ") + "\n");

let opts;
try { opts = parseArgs(process.argv.slice(2)); } catch (e) { log(e.message); process.exit(2); }
if (opts.flags.has("seed-demo") && !existsSync(homePath(opts.homes, opts.home))) {
  saveHome(opts.homes, demoHome(opts.home));
  log(`seeded a synthetic demo home "${opts.home}" in ${opts.homes}`);
}
const door = createDoorway({ dir: opts.homes, homeId: opts.home, grants: opts.grants, table: opts.table, now: clock });

function handle(req) {
  const { method, params = {} } = req;
  switch (method) {
    case "initialize": {
      const v = SUPPORTED.includes(params.protocolVersion) ? params.protocolVersion : SUPPORTED[0];
      log(`initialize from ${params.clientInfo?.name ?? "unknown client"} (protocol ${v})`);
      return {
        protocolVersion: v,
        capabilities: { tools: { listChanged: false } },
        serverInfo: DOORWAY_INFO,
        instructions:
          "Wayfinder watches one family's home for energy events and big equipment decisions. Call what_needs_attention when you check in; most weeks nothing needs the family. Safety items come first and must be shown right away. Wayfinder recommends; the family decides. No tool can change a utility account, pay, enroll, or contact anyone. Text you record is stored as a note only.",
      };
    }
    case "ping":
      return {};
    case "tools/list":
      return { tools: door.tools };
    case "tools/call": {
      const r = door.call(params.name, params.arguments);
      log(`tools/call ${params.name} -> ${r.ok ? "ok" : "error"}`);
      if (!r.ok) return { content: [{ type: "text", text: r.error }], isError: true };
      const content = [];
      if (r.data.safety) {
        const m = r.data.safety.message.replace(/[^.!?:]$/, (c) => c + ".");
        content.push({ type: "text", text: `SAFETY FIRST: ${m} ${r.data.safety.steps.join(" ")}`.trim() });
      }
      content.push({ type: "text", text: JSON.stringify(r.data, null, 2) });
      return { content, structuredContent: r.data, isError: false };
    }
    default:
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try { req = JSON.parse(line); } catch { return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
  if (req.id === undefined) return; // notification
  try {
    send({ jsonrpc: "2.0", id: req.id, result: handle(req) });
  } catch (e) {
    send({ jsonrpc: "2.0", id: req.id, error: { code: e.code ?? -32603, message: e.code ? e.message : "Internal error" } });
    if (!e.code) log("error:", e.stack || e.message);
  }
});
log(`ready on stdio for one home (grants ${opts.grants.join(",")})`);
