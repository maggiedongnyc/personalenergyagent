// Utility Agent Gateway — core logic (shared by the MCP server and the browser demo).
// Rules are modeled on PUBLIC California investor-owned-utility program rules (as of Nov 2026).
// Prices are illustrative. Customer records are synthetic. Nothing here is a real utility system.

export const GATEWAY_INFO = {
  name: "utility-agent-gateway",
  title: "Example Utility — Agent Gateway (demo)",
  version: "0.1.0",
  disclaimer:
    "Demo only. Program rules are modeled on public California utility programs as of Nov 2026; prices are illustrative; customers are synthetic.",
};

// ---------------------------------------------------------------- public knowledge
export const RATE_PLANS = [
  {
    id: "TOU_STANDARD",
    name: "Standard time-of-use",
    summary: "Peak 4–9 p.m. every day. No EV requirement.",
    eligibility: { requires: [], excludes: [] },
    prices: {
      summer: { peak: 0.52, partPeak: 0.4, offPeak: 0.4 },
      winter: { peak: 0.42, partPeak: 0.38, offPeak: 0.38 },
    },
    periods: { peak: [16, 21], partPeak: [] },
  },
  {
    id: "EV_WHOLE_HOME",
    name: "EV time-of-use (whole home)",
    summary: "Home + car on one meter. Cheapest midnight–3 p.m., peak 4–9 p.m.",
    eligibility: { requires: ["owns_plugin_ev"], excludes: [] },
    prices: {
      summer: { peak: 0.54, partPeak: 0.43, offPeak: 0.23 },
      winter: { peak: 0.42, partPeak: 0.4, offPeak: 0.22 },
    },
    periods: { peak: [16, 21], partPeak: [[15, 16], [21, 24]] },
  },
  {
    id: "EV_SEPARATE_METER",
    name: "EV rate on a second meter",
    summary: "Car gets its own meter. Needs a second meter installed.",
    eligibility: {
      requires: ["owns_plugin_ev", "second_meter"],
      excludes: ["income_assistance_rate", "medical_baseline"],
    },
    note: "Second-meter and panel work usually cost more than the savings for a typical home.",
  },
  {
    id: "ALL_ELECTRIC_HOME",
    name: "Electric home rate",
    summary: "For homes with an EV, battery, or heat pump. Includes a monthly base charge.",
    eligibility: { requires: ["ev_or_battery_or_heat_pump"], excludes: [] },
  },
];

export const PROGRAMS = {
  USED_EV_STANDARD: {
    name: "Used EV rebate — standard ($1,000)",
    amount: 1000,
    closesOn: "2026-09-30",
  },
  USED_EV_PLUS: {
    name: "Used EV rebate — income-qualified ($4,000)",
    amount: 4000,
    windowDays: 90,
    minBatteryKwh: 8,
    openUntil: "2026-12-31",
    fundingNote: "Open through Dec 2026 or until funds run out.",
  },
  CHARGER_STANDARD: {
    name: "Home charger rebate — standard",
    amountText: "Up to 50% of the pre-tax price of approved equipment",
  },
  CHARGER_PLUS: {
    name: "Home charger rebate — income-qualified",
    amountText: "Up to $2,000, or up to $5,000 if a panel upgrade is required",
    requires: ["preapproval_before_install", "trade_ally_contractor"],
  },
  LEGACY_CHARGER_PROGRAM: { name: "Earlier home-charging program (closed)" },
  MANAGED_CHARGING: {
    name: "Managed charging (bill credit)",
    amountText: "Monthly bill credit; schedules charging for low-cost hours",
    group: "demand_response",
  },
  SMART_THERMOSTAT_DR: { name: "Smart thermostat demand response", group: "demand_response" },
  INCOME_ASSISTANCE_RATE: { name: "Income-assistance rate discount" },
  MEDICAL_BASELINE: { name: "Medical baseline allowance" },
};

const QUALIFYING_ASSISTANCE = ["CALFRESH", "LIHEAP", "MEDI_CAL", "INCOME_ASSISTANCE_RATE", "USED_EV_PLUS_APPROVED"];

// ---------------------------------------------------------------- synthetic customers
export const CUSTOMERS = {
  "C-1001": {
    displayName: "Demo customer A (new homeowner)",
    homeKwhPerDay: 16,
    panelAmps: 100,
    enrollments: ["SMART_THERMOSTAT_DR", "INCOME_ASSISTANCE_RATE"],
    approvals: [{ program: "USED_EV_PLUS", ref: "UEV-88412", approvedOn: "2026-11-02" }],
    currentRate: "TOU_STANDARD",
    serviceAddress: "123 Demo St, Oakland CA (synthetic)",
  },
  "C-1002": {
    displayName: "Demo customer B (new EV, larger home)",
    homeKwhPerDay: 22,
    panelAmps: 200,
    enrollments: [],
    approvals: [],
    currentRate: "TOU_STANDARD",
    serviceAddress: "456 Sample Ave, San Jose CA (synthetic)",
  },
};

// ---------------------------------------------------------------- consent (simulated OAuth)
export const SCOPES = {
  "usage:read": "Read 12 months of interval usage and current rate",
  "enrollments:read": "Read current program enrollments and prior approvals",
  "application:draft": "Prepare application drafts (never submits)",
};
const consents = new Map();

export function requestConsent({ agent_id, customer_id, scopes, demo_auto_approve = true }) {
  if (!CUSTOMERS[customer_id]) return err(`Unknown customer ${customer_id}`);
  const bad = (scopes || []).filter((s) => !SCOPES[s]);
  if (bad.length) return err(`Unknown scopes: ${bad.join(", ")}`);
  const token = "ct_" + Math.random().toString(36).slice(2, 10);
  const record = {
    agent_id,
    customer_id,
    scopes,
    issuedAt: new Date().toISOString(),
    expiresIn: 3600,
  };
  const consentScreen = {
    shown_to_customer: true,
    text: `"${agent_id}" is asking to act for you at Example Utility.`,
    asks_for: scopes.map((s) => SCOPES[s]),
    never: ["Submit or sign anything without your confirmation", "Change your rate or enrollments"],
  };
  if (!demo_auto_approve) return ok({ status: "pending_customer_approval", consentScreen });
  consents.set(token, record);
  return ok({
    status: "approved",
    consent_token: token,
    scopes,
    expires_in: 3600,
    consentScreen,
    real_world_mapping: "OAuth 2.1 authorization code + PKCE, as in the MCP authorization spec",
  });
}

function checkScope(token, scope) {
  const c = consents.get(token);
  if (!c) return { error: "Missing or expired consent token. Call request_customer_consent first." };
  if (!c.scopes.includes(scope)) return { error: `Consent does not include scope ${scope}.` };
  return { consent: c, customer: CUSTOMERS[c.customer_id] };
}

// ---------------------------------------------------------------- tools
export function getJourneyChecklist({ life_event }) {
  const journeys = {
    buy_ev: [
      { step: 1, title: "Buy the car", checks: ["Used-EV rebate eligibility", "Apply within 90 days of purchase"] },
      { step: 2, title: "Can my home charge it?", checks: ["Panel capacity", "Load evaluation application if adding load"] },
      { step: 3, title: "Install a charger", checks: ["Charger rebate (preapproval first if income-qualified)", "Approved contractor"] },
      { step: 4, title: "Pick a rate plan", checks: ["Compare plans on your real usage", "Check rate exclusions"] },
      { step: 5, title: "Managed charging", checks: ["Bill credit", "Conflicts with other demand-response programs"] },
      { step: 6, title: "Ongoing", checks: ["Monthly bill check", "Re-compare plans each season"] },
    ],
  };
  if (!journeys[life_event])
    return ok({ life_event, status: "not_modeled_yet", supported: Object.keys(journeys), planned: ["new_home", "renovation", "rate_change", "new_business"] });
  return ok({ life_event, steps: journeys[life_event] });
}

export function listRatePlans() {
  return ok({
    plans: RATE_PLANS.map(({ id, name, summary, eligibility, note }) => ({ id, name, summary, eligibility, note })),
    prices_note: "Prices illustrative; fixed monthly charges not included.",
  });
}

export function checkRebateEligibility({ vehicle = {}, household = {}, prior_programs = [], today }) {
  const now = today ? new Date(today) : new Date();
  const out = [];
  const assistance = household.assistance_programs || [];
  const incomeQualified = household.income_qualified === true || assistance.some((a) => QUALIFYING_ASSISTANCE.includes(a));

  // used EV standard
  const stdClosed = now > new Date(PROGRAMS.USED_EV_STANDARD.closesOn + "T23:59:59");
  out.push({
    program: "USED_EV_STANDARD",
    eligible: vehicle.condition === "used" && !stdClosed,
    reasons: stdClosed ? [`Closed on ${PROGRAMS.USED_EV_STANDARD.closesOn}`] : vehicle.condition !== "used" ? ["Used vehicles only"] : [],
  });

  // used EV plus
  const reasons = [];
  if (vehicle.condition !== "used") reasons.push("Used vehicles only");
  if (!["BEV", "PHEV"].includes(vehicle.type)) reasons.push("Must be a battery-electric or plug-in hybrid");
  if ((vehicle.battery_kwh || 0) < PROGRAMS.USED_EV_PLUS.minBatteryKwh) reasons.push("Battery must be at least 8 kWh");
  if (!incomeQualified) reasons.push("Income qualification required");
  let deadline = null;
  if (vehicle.purchase_date) {
    const d = new Date(vehicle.purchase_date);
    deadline = new Date(d.getTime() + PROGRAMS.USED_EV_PLUS.windowDays * 864e5);
    if (now > deadline) reasons.push("More than 90 days since purchase");
    const programEnd = new Date(PROGRAMS.USED_EV_PLUS.openUntil + "T23:59:59");
    if (programEnd < deadline) deadline = programEnd;
  }
  if (now > new Date(PROGRAMS.USED_EV_PLUS.openUntil + "T23:59:59")) reasons.push("Program closed");
  out.push({
    program: "USED_EV_PLUS",
    eligible: reasons.length === 0,
    amount: 4000,
    reasons,
    apply_by: deadline ? deadline.toISOString().slice(0, 10) : "within 90 days of purchase",
    funding_note: PROGRAMS.USED_EV_PLUS.fundingNote,
  });

  // chargers
  const legacy = prior_programs.includes("LEGACY_CHARGER_PROGRAM");
  out.push({
    program: incomeQualified ? "CHARGER_PLUS" : "CHARGER_STANDARD",
    eligible: !legacy,
    amount_text: incomeQualified ? PROGRAMS.CHARGER_PLUS.amountText : PROGRAMS.CHARGER_STANDARD.amountText,
    reasons: legacy ? ["Not available after the earlier home-charging program"] : [],
    must_do_first: incomeQualified ? ["Get preapproval BEFORE installing", "Use an approved contractor"] : [],
  });

  return ok({ income_qualified: incomeQualified, results: out });
}

export function checkProgramConflicts({ current_enrollments = [], proposed = [] }) {
  const conflicts = [];
  for (const p of proposed) {
    if (p === "EV_SEPARATE_METER") {
      for (const c of current_enrollments)
        if (["INCOME_ASSISTANCE_RATE", "MEDICAL_BASELINE"].includes(c))
          conflicts.push({ proposed: p, conflicts_with: c, why: "Second-meter EV rate excludes this program" });
    }
    if (PROGRAMS[p]?.group === "demand_response") {
      for (const c of current_enrollments)
        if (c !== p && PROGRAMS[c]?.group === "demand_response")
          conflicts.push({ proposed: p, conflicts_with: c, why: "Only one demand-response or managed-charging program at a time" });
    }
    if (["CHARGER_STANDARD", "CHARGER_PLUS"].includes(p) && current_enrollments.includes("LEGACY_CHARGER_PROGRAM"))
      conflicts.push({ proposed: p, conflicts_with: "LEGACY_CHARGER_PROGRAM", why: "Can't join after the earlier charging program" });
  }
  return ok({ conflicts, ok_to_proceed: conflicts.length === 0 });
}

export function estimatePanelReadiness({ panel_amps, charger_amps = 40, large_electric_loads = [] }) {
  // Rough heuristic for triage only — not an engineering load calculation.
  const loadsPenalty = large_electric_loads.length * 20;
  const headroom = panel_amps - 60 - loadsPenalty; // typical home baseline draw
  const needed = charger_amps * 1.25; // continuous-load factor
  let verdict, next;
  if (headroom >= needed) {
    verdict = "likely_ok";
    next = ["Electrician confirms with a load calculation", "Submit a load evaluation request (required for added load)"];
  } else if (headroom >= 12 * 1.25) {
    verdict = "tight";
    next = ["Consider an adjustable charger set to a lower amperage, or a smart splitter", "Load evaluation request before install"];
  } else {
    verdict = "likely_needs_upgrade";
    next = ["Panel upgrade likely", "If income-qualified, charger rebate can cover more when a panel upgrade is required", "Load evaluation request before install"];
  }
  return ok({ verdict, est_headroom_amps: Math.max(0, headroom), charger_needs_amps: needed, next_steps: next, caveat: "Triage heuristic only." });
}

export function getUsageSummary({ consent_token }) {
  const s = checkScope(consent_token, "usage:read");
  if (s.error) return err(s.error);
  const c = s.customer;
  return ok({
    customer: c.displayName,
    current_rate: c.currentRate,
    avg_home_kwh_per_day: c.homeKwhPerDay,
    panel_amps_on_record: c.panelAmps,
    data_note: "Synthetic interval data (stands in for a Green Button / Share My Data feed).",
  });
}

export function getEnrollments({ consent_token }) {
  const s = checkScope(consent_token, "enrollments:read");
  if (s.error) return err(s.error);
  return ok({ enrollments: s.customer.enrollments, approvals: s.customer.approvals });
}

// 24-hour household shape (sums to 1): low overnight, evening hump.
const HOME_SHAPE = (() => {
  const w = [2, 2, 2, 2, 2, 2.5, 3.5, 4, 3.5, 3, 3, 3, 3, 3, 3.5, 4, 5, 6.5, 7.5, 7.5, 7, 6, 4.5, 3];
  const t = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / t);
})();
const CHARGING_WINDOWS = {
  after_midnight: [0, 1, 2, 3, 4],
  on_arrival_6pm: [18, 19, 20, 21, 22],
};

function periodOf(plan, h) {
  const [ps, pe] = plan.periods.peak;
  if (h >= ps && h < pe) return "peak";
  if (plan.periods.partPeak.some(([a, b]) => h >= a && h < b)) return "partPeak";
  return "offPeak";
}
function monthlyCost(plan, homeKwh, evKwh, window) {
  const hours = CHARGING_WINDOWS[window];
  let summer = 0, winter = 0;
  for (let h = 0; h < 24; h++) {
    const kwh = homeKwh * HOME_SHAPE[h] + (hours.includes(h) ? evKwh / hours.length : 0);
    const p = periodOf(plan, h);
    summer += kwh * plan.prices.summer[p];
    winter += kwh * plan.prices.winter[p];
  }
  return ((summer * 4 + winter * 8) / 12) * 30.4;
}

export function compareRatePlans({ consent_token, ev_kwh_per_day = 10, charging_window = "after_midnight" }) {
  const s = checkScope(consent_token, "usage:read");
  if (s.error) return err(s.error);
  if (!CHARGING_WINDOWS[charging_window]) return err(`charging_window must be one of ${Object.keys(CHARGING_WINDOWS).join(", ")}`);
  const home = s.customer.homeKwhPerDay;
  const priced = RATE_PLANS.filter((p) => p.prices);
  const rows = priced.map((p) => ({
    plan: p.id,
    est_monthly_usd: Math.round(monthlyCost(p, home, ev_kwh_per_day, charging_window)),
  }));
  rows.sort((a, b) => a.est_monthly_usd - b.est_monthly_usd);
  const alt = Object.keys(CHARGING_WINDOWS).find((w) => w !== charging_window);
  const best = rows[0];
  const bestAlt = Math.round(monthlyCost(RATE_PLANS.find((p) => p.id === best.plan), home, ev_kwh_per_day, alt));
  return ok({
    inputs: { avg_home_kwh_per_day: home, ev_kwh_per_day, charging_window },
    estimates: rows,
    recommended: best.plan,
    est_monthly_savings_vs_current: Math.max(0, rows.find((r) => r.plan === s.customer.currentRate).est_monthly_usd - best.est_monthly_usd),
    timing_insight: `Same plan, charging ${alt.replace(/_/g, " ")}: ~$${bestAlt}/mo`,
    caveat: "Illustrative prices; excludes fixed charges and taxes. Not a bill guarantee.",
  });
}

export function draftApplication({ consent_token, application_type, fields = {} }) {
  const s = checkScope(consent_token, "application:draft");
  if (s.error) return err(s.error);
  const c = s.customer;
  const types = {
    charger_rebate_preapproval: "Home charger rebate — preapproval",
    load_evaluation: "Load evaluation (added load)",
    rate_change: "Rate plan change",
    managed_charging_enrollment: "Managed charging enrollment",
  };
  if (!types[application_type]) return err(`application_type must be one of ${Object.keys(types).join(", ")}`);
  const verified = [];
  if (application_type === "charger_rebate_preapproval") {
    const prior = c.approvals.find((a) => a.program === "USED_EV_PLUS");
    if (prior)
      verified.push({
        proof: "income_qualification",
        source: `Prior approval ${prior.ref} (${prior.approvedOn})`,
        replaces: "Customer re-uploading a screenshot or approval email",
      });
  }
  return ok({
    draft_id: "DRAFT-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
    application: types[application_type],
    prefilled: { service_address: c.serviceAddress, panel_amps: c.panelAmps, ...fields },
    verified_by_utility: verified,
    status: "draft",
    requires_human_confirmation: true,
    confirm_how: "Customer reviews and confirms in the utility's own app or site. The agent cannot submit.",
  });
}

// ---------------------------------------------------------------- tool registry (MCP shape)
const obj = (props, required = []) => ({ type: "object", properties: props, required });
export const TOOLS = [
  {
    name: "get_journey_checklist",
    description: "Public. The steps and checks for a customer life event (e.g. buy_ev).",
    inputSchema: obj({ life_event: { type: "string", enum: ["buy_ev", "new_home", "renovation", "rate_change", "new_business"] } }, ["life_event"]),
    access: "public",
    run: getJourneyChecklist,
  },
  { name: "list_rate_plans", description: "Public. Residential rate plans and who can use them.", inputSchema: obj({}), access: "public", run: listRatePlans },
  {
    name: "check_rebate_eligibility",
    description: "Public. Check EV and charger rebates from facts the customer gives. Returns deadlines and what must happen first.",
    inputSchema: obj({
      vehicle: obj({ condition: { type: "string", enum: ["new", "used"] }, type: { type: "string", enum: ["BEV", "PHEV", "HEV"] }, battery_kwh: { type: "number" }, purchase_date: { type: "string" } }),
      household: obj({ income_qualified: { type: "boolean" }, assistance_programs: { type: "array", items: { type: "string" } } }),
      prior_programs: { type: "array", items: { type: "string" } },
      today: { type: "string", description: "ISO date override for testing" },
    }),
    access: "public",
    run: checkRebateEligibility,
  },
  {
    name: "check_program_conflicts",
    description: "Public. Find rule conflicts between current enrollments and what the customer wants to join.",
    inputSchema: obj({ current_enrollments: { type: "array", items: { type: "string" } }, proposed: { type: "array", items: { type: "string" } } }, ["proposed"]),
    access: "public",
    run: checkProgramConflicts,
  },
  {
    name: "estimate_panel_readiness",
    description: "Public. Rough triage: can this panel take a home charger? Not an engineering calculation.",
    inputSchema: obj({ panel_amps: { type: "number" }, charger_amps: { type: "number" }, large_electric_loads: { type: "array", items: { type: "string" } } }, ["panel_amps"]),
    access: "public",
    run: estimatePanelReadiness,
  },
  {
    name: "request_customer_consent",
    description: "Start the handshake: ask the customer to let this agent act for them with named scopes. Demo auto-approves.",
    inputSchema: obj({ agent_id: { type: "string" }, customer_id: { type: "string" }, scopes: { type: "array", items: { type: "string", enum: Object.keys(SCOPES) } }, demo_auto_approve: { type: "boolean" } }, ["agent_id", "customer_id", "scopes"]),
    access: "handshake",
    run: requestConsent,
  },
  { name: "get_usage_summary", description: "Scope usage:read. Customer's usage summary and current rate.", inputSchema: obj({ consent_token: { type: "string" } }, ["consent_token"]), access: "usage:read", run: getUsageSummary },
  { name: "get_enrollments", description: "Scope enrollments:read. Current programs and prior approvals.", inputSchema: obj({ consent_token: { type: "string" } }, ["consent_token"]), access: "enrollments:read", run: getEnrollments },
  {
    name: "compare_rate_plans",
    description: "Scope usage:read. Estimate monthly cost on each plan using the customer's usage plus a planned EV.",
    inputSchema: obj({ consent_token: { type: "string" }, ev_kwh_per_day: { type: "number" }, charging_window: { type: "string", enum: Object.keys(CHARGING_WINDOWS) } }, ["consent_token"]),
    access: "usage:read",
    run: compareRatePlans,
  },
  {
    name: "draft_application",
    description: "Scope application:draft. Prefill an application. Never submits; the customer must confirm in the utility's own channel.",
    inputSchema: obj({ consent_token: { type: "string" }, application_type: { type: "string", enum: ["charger_rebate_preapproval", "load_evaluation", "rate_change", "managed_charging_enrollment"] }, fields: { type: "object" } }, ["consent_token", "application_type"]),
    access: "application:draft",
    run: draftApplication,
  },
];

export function callTool(name, args) {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) return err(`Unknown tool ${name}`);
  try {
    return t.run(args || {});
  } catch (e) {
    return err(String(e.message || e));
  }
}

function ok(data) { return { ok: true, data }; }
function err(message) { return { ok: false, error: message }; }
