#!/usr/bin/env node
// Scripted "personal agent" that runs the full handshake against server.mjs over stdio.
// Run: node demo-client.mjs
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const srv = spawn(process.execPath, [join(here, "server.mjs")], { stdio: ["pipe", "pipe", "inherit"] });
const rl = createInterface({ input: srv.stdout });
const pending = new Map();
let nextId = 1;
rl.on("line", (l) => {
  const m = JSON.parse(l);
  pending.get(m.id)?.(m);
  pending.delete(m.id);
});
const rpc = (method, params) =>
  new Promise((res) => {
    const id = nextId++;
    pending.set(id, res);
    srv.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
const call = async (name, args) => {
  const r = await rpc("tools/call", { name, arguments: args });
  if (r.error) throw new Error(r.error.message);
  if (r.result.isError) throw new Error(r.result.content[0].text);
  return r.result.structuredContent;
};
const step = (t) => console.log(`\n=== ${t}`);

const AGENT = "maggies-personal-agent";
const TODAY = "2026-11-30";

step("1. Discover: initialize + list tools");
const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: AGENT, version: "0.1" } });
console.log("server:", init.result.serverInfo.title, "| protocol", init.result.protocolVersion);
srv.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
const { result } = await rpc("tools/list", {});
console.log("tools:", result.tools.map((t) => t.annotations.title).join("\n       "));

step("2. Public knowledge: journey + rebates (no auth)");
const j = await call("get_journey_checklist", { life_event: "buy_ev" });
console.log(j.steps.map((s) => `${s.step}. ${s.title}`).join(" -> "));
const reb = await call("check_rebate_eligibility", {
  vehicle: { condition: "used", type: "BEV", battery_kwh: 60, purchase_date: "2026-10-20" },
  household: { assistance_programs: ["CALFRESH"] },
  today: TODAY,
});
for (const r of reb.results) console.log(`${r.program}: ${r.eligible ? "ELIGIBLE" : "no"} ${r.reasons.join("; ")} ${r.apply_by ? "| apply by " + r.apply_by : ""}`);
const panel = await call("estimate_panel_readiness", { panel_amps: 100, charger_amps: 40, large_electric_loads: ["dryer"] });
console.log("panel:", panel.verdict, "->", panel.next_steps[0]);

step("3. Handshake: customer consent with scopes");
const consent = await call("request_customer_consent", {
  agent_id: AGENT,
  customer_id: "C-1001",
  scopes: ["usage:read", "enrollments:read", "application:draft"],
});
console.log("status:", consent.status, "| token:", consent.consent_token);
console.log("customer sees:", consent.consentScreen.asks_for.join(" / "));
const tok = consent.consent_token;

step("4. Customer data: usage, enrollments, rate comparison");
const en = await call("get_enrollments", { consent_token: tok });
console.log("enrolled:", en.enrollments.join(", "));
const cmp = await call("compare_rate_plans", { consent_token: tok, ev_kwh_per_day: 10, charging_window: "after_midnight" });
console.log(cmp.estimates.map((e) => `${e.plan} $${e.est_monthly_usd}/mo`).join(" | "), "| save $" + cmp.est_monthly_savings_vs_current + "/mo |", cmp.timing_insight);

step("5. Guardrails: conflict check before proposing");
const conf = await call("check_program_conflicts", { current_enrollments: en.enrollments, proposed: ["MANAGED_CHARGING", "EV_SEPARATE_METER", "EV_WHOLE_HOME"] });
for (const c of conf.conflicts) console.log(`! ${c.proposed} vs ${c.conflicts_with}: ${c.why}`);

step("6. Action: draft (never submit) — proof reused, no screenshot");
const d = await call("draft_application", { consent_token: tok, application_type: "charger_rebate_preapproval", fields: { charger: "adjustable 12-48A" } });
console.log(d.draft_id, d.status, "| human confirm:", d.requires_human_confirmation);
console.log("verified by utility:", d.verified_by_utility.map((v) => `${v.proof} via ${v.source}`).join(", "));

step("7. Scope enforcement: token without draft scope");
const narrow = await call("request_customer_consent", { agent_id: AGENT, customer_id: "C-1002", scopes: ["usage:read"] });
try {
  await call("draft_application", { consent_token: narrow.consent_token, application_type: "rate_change" });
} catch (e) {
  console.log("refused as expected:", e.message);
}

srv.kill();
