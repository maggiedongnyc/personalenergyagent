#!/usr/bin/env node
// Zero-dependency MCP server (stdio, JSON-RPC 2.0, newline-delimited).
// Run: node server.mjs   — or add to an MCP client config (see README.md).
import { createInterface } from "node:readline";
import { GATEWAY_INFO, TOOLS, callTool } from "./core.mjs";

const SUPPORTED = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26"];
const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");
const log = (...a) => process.stderr.write("[gateway] " + a.join(" ") + "\n");

function handle(req) {
  const { id, method, params = {} } = req;
  switch (method) {
    case "initialize": {
      const v = SUPPORTED.includes(params.protocolVersion) ? params.protocolVersion : SUPPORTED[0];
      log(`initialize from ${params.clientInfo?.name ?? "unknown client"} (protocol ${v})`);
      return {
        protocolVersion: v,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: GATEWAY_INFO.name, title: GATEWAY_INFO.title, version: GATEWAY_INFO.version },
        instructions:
          "Agent gateway for a utility. Public tools need no auth. For customer data, call request_customer_consent first and pass the consent_token. Write actions only create drafts; the customer confirms in the utility's own channel. " +
          GATEWAY_INFO.disclaimer,
      };
    }
    case "ping":
      return {};
    case "tools/list":
      return {
        tools: TOOLS.map(({ name, description, inputSchema, access }) => ({
          name,
          description,
          inputSchema,
          annotations: {
            readOnlyHint: name !== "request_customer_consent" && name !== "draft_application",
            title: `${name} [${access}]`,
          },
        })),
      };
    case "tools/call": {
      const r = callTool(params.name, params.arguments);
      log(`tools/call ${params.name} -> ${r.ok ? "ok" : "error"}`);
      return r.ok
        ? { content: [{ type: "text", text: JSON.stringify(r.data, null, 2) }], structuredContent: r.data, isError: false }
        : { content: [{ type: "text", text: r.error }], isError: true };
    }
    default:
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
  if (req.id === undefined) return; // notification (e.g. notifications/initialized)
  try {
    send({ jsonrpc: "2.0", id: req.id, result: handle(req) });
  } catch (e) {
    send({ jsonrpc: "2.0", id: req.id, error: { code: e.code ?? -32603, message: e.message } });
  }
});
log("ready on stdio");
