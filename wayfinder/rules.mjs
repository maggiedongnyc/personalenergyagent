// Wayfinder — deterministic rules (v4 plan: "stage detection is code, not prompt").
// State with provenance, stage detection, next-unknown ranking, panel load estimate with
// substitutions, federal credit status, and safety triggers. No LLM in this file.

export const STAGES = ["CURIOUS", "SCOPING", "FEASIBILITY", "ECONOMICS", "SEQUENCING", "READY_TO_ACT"];
export const TERMINAL = ["BLOCKED", "ESCALATED"];

// ---------------------------------------------------------------- state schema
const E = (...v) => ({ type: "enum", values: v });
export const FIELDS = {
  trigger: E("bought_an_ev", "furnace_died", "just_bought_house", "bills_too_high", "curious"),
  urgency: E("emergency", "weeks", "months", "someday"),
  stated_goal: { type: "string" },
  zip: { type: "string" },
  year_built: { type: "number" },
  sqft: { type: "number" },
  home_type: E("single_family", "condo", "townhome", "rental"),
  owns_home: { type: "boolean" },
  panel_amperage: { type: "number" },
  panel_age_years: { type: "number" },
  has_240v_garage: { type: "boolean" },
  heating_fuel: E("gas", "electric_resistance", "heat_pump", "propane", "none", "unknown"),
  has_central_ac: { type: "boolean" },
  water_heater_fuel: E("gas", "electric_resistance", "heat_pump", "unknown"),
  cooking_fuel: E("gas", "electric", "induction", "unknown"),
  dryer_fuel: E("gas", "electric", "heat_pump", "none", "unknown"),
  has_solar: { type: "boolean" },
  parking_type: E("garage", "driveway", "street", "shared_lot"),
  intended_measures: { type: "list", values: ["heat_pump", "hpwh", "evse", "induction", "heat_pump_dryer", "panel", "replace_like_for_like"] },
  measure_priority: { type: "list" },
  income_bracket: E("below_80pct_area_median", "80_to_150pct", "above_150pct", "prefer_not_to_say"),
  budget_ceiling: { type: "number" },
  financing_appetite: E("cash", "loan", "on_bill", "unknown"),
  utility_name: { type: "string" },
  rate_plan: { type: "string" },
  baseline_territory: E("P", "Q", "R", "S", "T", "V", "W", "X", "Y", "Z"),
  water_heater_age_years: { type: "number" },
  heating_age_years: { type: "number" },
  safety_flags: { type: "list", values: ["knob_and_tube", "aluminum_branch_wiring", "recalled_panel", "fuse_box", "gas_smell", "scorch_or_burning_smell"] },
};
const TOOL_FIELDS = ["feasibility_findings", "incentives_surfaced", "rate_comparison", "sequence", "blockers", "actions_taken", "utility_access"];

export function newState() {
  return { fields: {}, tool: { actions_taken: [] }, flags: { blocked: null, escalated: null }, history: [] };
}

function coerce(field, value) {
  const spec = FIELDS[field];
  if (!spec) throw new Error(`Unknown field "${field}". Allowed: ${Object.keys(FIELDS).join(", ")}`);
  if (field === "zip" && !/^\d{5}$/.test(String(value).trim())) throw new Error("zip must be a 5-digit ZIP code; leave it out if unknown");
  if (spec.type === "number") {
    const n = typeof value === "number" ? value : parseFloat(String(value).replace(/[^0-9.]/g, ""));
    if (!isFinite(n)) throw new Error(`${field} must be a number`);
    return n;
  }
  if (spec.type === "boolean") {
    if (typeof value === "boolean") return value;
    if (/^(true|yes)$/i.test(String(value))) return true;
    if (/^(false|no)$/i.test(String(value))) return false;
    throw new Error(`${field} must be true or false`);
  }
  if (spec.type === "enum") {
    if (!spec.values.includes(value)) throw new Error(`${field} must be one of: ${spec.values.join(", ")}`);
    return value;
  }
  if (spec.type === "list") {
    const arr = Array.isArray(value) ? value : [value];
    if (spec.values) {
      const bad = arr.filter((v) => !spec.values.includes(v));
      if (bad.length) throw new Error(`${field} accepts: ${spec.values.join(", ")}`);
    }
    return [...new Set(arr)];
  }
  return String(value).slice(0, 300);
}

// Apply updates; never silently overwrite a different earlier value (persona #9).
export function applyUpdates(state, updates, now = new Date().toISOString()) {
  const applied = [], conflicts = [], errors = [];
  for (const u of updates || []) {
    try {
      const value = coerce(u.field, u.value);
      const prov = ["stated_by_homeowner", "read_from_photo", "retrieved_from_tool", "inferred"].includes(u.provenance) ? u.provenance : "inferred";
      const prev = state.fields[u.field];
      const changed = prev && JSON.stringify(prev.value) !== JSON.stringify(value);
      if (changed) conflicts.push({ field: u.field, was: prev.value, was_provenance: prev.provenance, now: value });
      const outranked = (prev?.provenance === "stated_by_homeowner" && (prov === "inferred" || prov === "read_from_photo")) || (prev?.provenance === "read_from_photo" && prov === "inferred");
      if (prev && changed && outranked) {
        errors.push(`${u.field}: kept the ${prev.provenance === "read_from_photo" ? "value read from their photo" : "homeowner's stated value"}; ${prov === "read_from_photo" ? "a photo reading" : "an inference"} can't overwrite it`);
        continue;
      }
      state.fields[u.field] = { value, provenance: prov, at: now, ...(u.source_url ? { source_url: u.source_url } : {}), ...(changed ? { previous: prev.value } : {}) };
      applied.push(u.field);
    } catch (e) {
      errors.push(e.message);
    }
  }
  return { applied, conflicts, errors };
}

const v = (s, f) => s.fields[f]?.value;
const has = (s, f) => s.fields[f] !== undefined && s.fields[f].value !== "unknown";

// ---------------------------------------------------------------- safety
export function safetyCheck(state) {
  const flags = v(state, "safety_flags") || [];
  if (flags.includes("gas_smell") || flags.includes("scorch_or_burning_smell"))
    return { level: "emergency", message: "Possible gas leak or electrical burning. Leave the house now and call 911 or your utility's emergency line from outside. Don't flip switches." };
  const serious = flags.filter((f) => ["knob_and_tube", "aluminum_branch_wiring", "recalled_panel", "fuse_box"].includes(f));
  if (serious.length) return { level: "escalate", message: `Safety finding: ${serious.join(", ")}. A licensed electrician should inspect before any new load is planned.` };
  return null;
}

// ---------------------------------------------------------------- stages (deterministic)
const STRUCTURAL = ["heat_pump", "hpwh", "panel", "induction"];
export function stageOf(state) {
  const safety = safetyCheck(state);
  if (state.flags.escalated || safety) return { stage: "ESCALATED", reason: state.flags.escalated || safety.message };
  const measures = v(state, "intended_measures") || [];
  if (v(state, "owns_home") === false && measures.some((m) => STRUCTURAL.includes(m)))
    return { stage: "BLOCKED", reason: "Renters usually need the owner's permission for heat pumps, water heaters, panels or ranges." };
  if (state.flags.blocked) return { stage: "BLOCKED", reason: state.flags.blocked };

  const trig = v(state, "trigger");
  if (!trig || (trig === "curious" && !measures.length)) return { stage: "CURIOUS" };
  const emergency = v(state, "urgency") === "emergency";
  if (emergency && measures.length && measures.every((m) => m === "replace_like_for_like"))
    return { stage: "READY_TO_ACT", reason: "Emergency: restore heat now with a like-for-like replacement; plan electrification later." };
  if (!measures.length) return { stage: "SCOPING" };
  if (!state.tool.feasibility_findings) return { stage: "FEASIBILITY" };
  if (emergency) return { stage: "READY_TO_ACT", reason: "Emergency: fix the immediate problem first; optimize later." };
  if (!state.tool.incentives_surfaced) return { stage: "ECONOMICS" };
  if (measures.length > 1 && !state.tool.sequence) return { stage: "SEQUENCING" };
  return { stage: "READY_TO_ACT" };
}

// Highest-value unknowns for the current stage, in order. Value of information: a fact is
// only worth a question if its answer could change the result. Everything else is assumed
// (and said out loud) or retrieved with a tool.
const FUELS = ["heating_fuel", "water_heater_fuel", "cooking_fuel", "dryer_fuel"];
const HIGH = { heating_fuel: "electric_resistance", water_heater_fuel: "electric_resistance", cooking_fuel: "electric", dryer_fuel: "electric", sqft: 2800, has_central_ac: true };
const LOW = { heating_fuel: "gas", water_heater_fuel: "gas", cooking_fuel: "gas", dryer_fuel: "gas", sqft: 1100, has_central_ac: false };
const verdict = (r) => (r.primary === "measured" ? r.measured.fits : r.fits || !!r.fits_with_substitutions);

export function panelSensitivity(state) {
  if (!has(state, "panel_amperage")) return { decisive: false, ask: "panel_amperage" };
  const unknown = [...FUELS, "sqft", "has_central_ac"].filter((f) => !has(state, f));
  if (!unknown.length) return { decisive: true, unknown: [] };
  const pick = (src, only) => Object.fromEntries(unknown.map((f) => [f, (only ? f === only : true) ? src[f] : LOW[f]]));
  const lo = verdict(estimatePanelLoad(state, pick(LOW)));
  const hi = verdict(estimatePanelLoad(state, pick(HIGH)));
  if (lo === hi) return { decisive: true, unknown, verdict_either_way: lo };
  // Which single unknown flips it, or moves the load most?
  let best = null, bestSwing = -1;
  for (const f of unknown) {
    const a = estimatePanelLoad(state, pick(LOW)), b = estimatePanelLoad(state, pick(HIGH, f));
    const amps = (r) => (r.primary === "measured" ? r.measured.planned_load_amps : r.planned_load_amps);
    const swing = (verdict(a) !== verdict(b) ? 1000 : 0) + Math.abs(amps(b) - amps(a));
    if (swing > bestSwing) { bestSwing = swing; best = f; }
  }
  return { decisive: false, ask: best, unknown };
}

export function nextUnknowns(state) {
  const { stage } = stageOf(state);
  const measures = v(state, "intended_measures") || [];
  const need = [];
  const ask = (f, why) => need.push({ field: f, ask: true, why });
  const tool = (f, t, why, extra = {}) => need.push({ field: f, tool: t, why, ...extra });
  if (stage === "CURIOUS") { if (!has(state, "stated_goal")) ask("stated_goal", "What they hope to change"); }
  if (stage === "SCOPING") {
    if (!measures.length) ask("intended_measures", "What they want to do (infer it from what they said if you can)");
    if (v(state, "trigger") === "furnace_died" && !has(state, "urgency")) ask("urgency", "No heat means emergency");
  }
  if (stage === "FEASIBILITY") {
    const sens = panelSensitivity(state);
    if (sens.ask === "panel_amperage" && sens.decisive === false && !has(state, "panel_amperage")) ask("panel_amperage", "Panel capacity limits what fits; it can't be inferred (a photo of the panel label also works)");
    else if (sens.decisive) tool("feasibility_findings", "estimate_panel_load", "The unknowns can't change the answer: run it and state the assumptions", { assume: sens.unknown || [] });
    else ask(sens.ask, `This one answer changes whether the panel fits; everything else can be assumed`);
  }
  if (stage === "ECONOMICS") tool("incentives_surfaced", "check_incentives", "Check what money is available; income-based programs can be shown as 'if you qualify' without asking income");
  if (stage === "SEQUENCING") tool("sequence", "set_sequence", "Decide the order given panel, budget and urgency");
  if (stage === "READY_TO_ACT" && !state.tool.contractor_kit) {
    if (!has(state, "zip")) ask("zip", "Only now: contractor directories and the quote request need it (only if they want quotes)");
    else tool("contractor_kit", "prepare_contractor_kit", "If they want to move forward");
  }
  const assumptions = Object.entries(state.fields).filter(([, x]) => x.provenance === "inferred").map(([k, x]) => `${k}=${JSON.stringify(x.value)}`);
  return { stage, unknowns: need.slice(0, 2), questions_needed: need.filter((n) => n.ask).length, assumptions_to_confirm: assumptions };
}

// ---------------------------------------------------------------- panel load (NEC 220.83-style triage)
// Values are typical nameplate VA. This is triage, not an electrician's calculation.
const VA = {
  range: { electric: 12000, induction: 11000, induction_120v: 1800, gas: 0 },
  dryer: { electric: 5600, heat_pump: 3000, heat_pump_120v: 1500, gas: 0, none: 0 },
  water: { electric_resistance: 4500, heat_pump: 4500, heat_pump_120v: 1000, gas: 0 },
  heat: { electric_resistance: 10000, heat_pump: 6000, gas: 0, propane: 0, none: 0 },
  ac: 5000,
  evse: { 48: 11520, 40: 9600, 32: 7680, 24: 5760, 16: 3840 },
};
const baseOther = (sqft) => 3 * sqft + 4500 + 1500; // lighting + small appliance/laundry + dishwasher/disposal

function demandVA({ sqft, range, dryer, water, heat, ac, evseAmps }) {
  const hvac = Math.max(VA.heat[heat] ?? 0, ac ? VA.ac : 0);
  const other = baseOther(sqft) + (VA.range[range] ?? 0) + (VA.dryer[dryer] ?? 0) + (VA.water[water] ?? 0) + (evseAmps ? VA.evse[evseAmps] : 0);
  // 220.83(B)-style: 100% HVAC + 100% of first 8 kVA of other loads + 40% of the rest
  return hvac + Math.min(other, 8000) + 0.4 * Math.max(0, other - 8000);
}

export function estimatePanelLoad(state, overrides = {}) {
  const f = (k, d) => overrides[k] ?? v(state, k) ?? d;
  const amps = f("panel_amperage");
  if (!amps) throw new Error("panel_amperage is required");
  const sqft = f("sqft", 1500);
  const measures = f("intended_measures", []);
  const assumed = [];
  if (!v(state, "sqft") && !overrides.sqft) assumed.push("sqft assumed 1,500");

  const cook = f("cooking_fuel", "gas"), dry = f("dryer_fuel", "gas"), wat = f("water_heater_fuel", "gas"), ht = f("heating_fuel", "gas");
  for (const [k, val] of [["cooking", cook], ["dryer", dry], ["water heater", wat], ["heating", ht]]) if (val === "unknown") assumed.push(`${k} assumed gas`);
  const now = {
    sqft,
    range: cook === "unknown" ? "gas" : cook === "induction" ? "induction" : cook,
    dryer: dry === "unknown" ? "gas" : dry,
    water: wat === "unknown" ? "gas" : wat,
    heat: ht === "unknown" ? "gas" : ht,
    ac: f("has_central_ac", false),
    evseAmps: 0,
  };
  const plan = { ...now };
  if (measures.includes("heat_pump")) { plan.heat = "heat_pump"; plan.ac = false; }
  if (measures.includes("hpwh")) plan.water = "heat_pump";
  if (measures.includes("induction")) plan.range = "induction";
  if (measures.includes("heat_pump_dryer")) plan.dryer = "heat_pump";
  if (measures.includes("evse")) plan.evseAmps = 40;

  const capacity = amps * 240;
  const today = demandVA(now), planned = demandVA(plan);
  const headroom = (d) => Math.round((capacity - d) / 240);
  const result = {
    panel_amps: amps,
    existing_load_amps: Math.round(today / 240),
    planned_load_amps: Math.round(planned / 240),
    headroom_after_plan_amps: headroom(planned),
    fits: planned <= capacity,
    substitutions: [],
    assumptions: assumed,
    method: "NEC 220.83-style estimate, in the spirit of the Watt Diet approach (redwoodenergy.net/watt-diet-calculator). Triage only — an electrician must confirm with a load calculation.",
  };
  if (!result.fits) {
    const steps = [
      [plan.evseAmps >= 40, "Set the EV charger to 24 A instead of 40 A (still adds ~120 miles overnight)", (p) => { p.evseAmps = 24; }],
      [plan.water === "heat_pump", "Choose a 120 V plug-in heat pump water heater", (p) => { p.water = "heat_pump_120v"; }],
      [plan.range === "induction" || plan.range === "electric", "Choose a 120 V battery-assisted induction range", (p) => { p.range = "induction_120v"; }],
      [plan.dryer === "electric" || plan.dryer === "heat_pump", "Choose a 120 V heat pump dryer", (p) => { p.dryer = "heat_pump_120v"; }],
      [plan.evseAmps > 16, "Charge at 16 A, or add a load-management device so the car charges only when there's room", (p) => { p.evseAmps = 16; }],
    ];
    const p = { ...plan };
    for (const [applies, label, apply] of steps) {
      if (demandVA(p) <= capacity) break;
      if (!applies) continue;
      const before = demandVA(p);
      apply(p);
      result.substitutions.push({ change: label, frees_amps: Math.round((before - demandVA(p)) / 240), headroom_after_amps: headroom(demandVA(p)) });
    }
    result.fits_with_substitutions = demandVA(p) <= capacity;
    if (!result.fits_with_substitutions) result.substitutions.push({ change: "A panel or service upgrade is likely needed. Ask an electrician; the utility may need a load evaluation too." });
  }

  // Tier 2: measured existing load from the homeowner's own interval data (NEC 220.87-style).
  const up = state.tool?.usage_profile;
  if (up && up.peak_kw > 0) {
    const nameplate = (s) => Math.max(VA.heat[s.heat] ?? 0, s.ac ? VA.ac : 0) + (VA.range[s.range] ?? 0) + (VA.dryer[s.dryer] ?? 0) + (VA.water[s.water] ?? 0) + (s.evseAmps ? VA.evse[s.evseAmps] : 0);
    const addedVA = Math.max(0, nameplate(plan) - nameplate(now));
    const existingVA = up.peak_kw * 1000 * 1.25;
    const plannedVA = existingVA + addedVA;
    result.measured = {
      existing_load_amps: Math.round(existingVA / 240),
      added_load_amps: Math.round(addedVA / 240),
      planned_load_amps: Math.round(plannedVA / 240),
      headroom_amps: Math.round((capacity - plannedVA) / 240),
      fits: plannedVA <= capacity,
      based_on: `${up.days_covered} days of ${up.interval_minutes}-minute data, ${up.from} to ${up.to}`,
      method: up.full_year ? "125% of the measured 12-month peak, plus new loads at nameplate (NEC 220.87-style)" : "Measured peak from less than a year of data, plus new loads at nameplate; may miss seasonal highs",
      full_year: up.full_year,
      ...(plan.evseAmps && up.possible_ev_charging_nights_pct >= 20 ? { note: "Their data suggests a car is already charging at home some nights. If so, that load is already in the measured peak; ask before counting a new charger." } : {}),
    };
    result.estimate_vs_measured = `Estimate from questions: ${result.existing_load_amps} A existing. From their data: ${result.measured.existing_load_amps} A.`;
    result.primary = up.full_year && up.interval_minutes <= 15 ? "measured" : "estimate";
  }
  return result;
}

// ---------------------------------------------------------------- incentives (federal: verified Nov 2026)
export const FEDERAL = [
  { id: "25C", measures: ["heat_pump", "hpwh"], status: "ended", text: "Federal heat pump / water heater credit (25C) ended for equipment placed in service after Dec 31, 2025.", source_url: "https://www.irs.gov/EnergyCreditFAQs" },
  { id: "30D", measures: ["ev"], status: "ended", text: "Federal EV purchase credit (30D/25E) ended Sep 30, 2025.", source_url: "https://www.irs.gov/newsroom/faqs-for-modification-of-sections-25C-25D-25E-30C-30D-45L-45W-and-179D-under-public-law-119-21-139-stat-72-july-4-2025-commonly-known-as-the-one-big-beautiful-bill-obbb" },
  { id: "30C", measures: ["evse"], status: "ended", text: "Federal home EV charger credit (30C) ended for chargers placed in service after June 30, 2026.", source_url: "https://afdc.energy.gov/laws/10513" },
];
export const LAST_VERIFIED = "2026-11-30";

export function federalCredits(measures) {
  const m = new Set(measures);
  return FEDERAL.filter((c) => c.measures.some((x) => m.has(x) || (x === "ev" && (m.has("evse") || m.has("ev")))));
}

export const SAFE_FIELDS_FOR_LOG = Object.keys(FIELDS).filter((k) => k !== "zip");
export { TOOL_FIELDS };

// ---------------------------------------------------------------- contractor hand-off kit (verified links, Dec 2026)
export const CONTRACTOR_LINKS_CA = [
  { label: "Find rebate-program contractors near you (The Switch Is On)", url: "https://www.switchison.org/contractor-finder", why: "Statewide directory of contractors enrolled in electrification rebate programs; filter by service and ZIP" },
  { label: "Find licensed contractors by ZIP (CSLB)", url: "https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/ZipCodeSearch.aspx", why: "California's official list of licensed contractors" },
  { label: "Check a contractor's license (CSLB)", url: "https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/CheckLicense.aspx", why: "Confirm the license is active and see complaints before you sign" },
  { label: "How to compare quotes (The Switch Is On)", url: "https://www.switchison.org/learn/articles/best-heat-pump-contractors-how-to-hire-and-compare-quotes", why: "A checklist for comparing quotes beyond price" },
];
// CSLB, retrieved 2026-12-03: "That down payment should never exceed 10 percent of the contract price or $1,000, whichever is less."
export const DEPOSIT_RULE_CA = { text: "In California, a home-improvement down payment can't be more than $1,000 or 10% of the price, whichever is less.", url: "https://www.cslb.ca.gov/Consumers/Hire%5FA%5FContractor/Contracts%5FAnd%5FBinding%5FAgreements.aspx" };
export const TRADE = {
  hpwh: { trade: "plumber", license: "C-36 Plumbing", item: "a heat pump water heater" },
  heat_pump: { trade: "HVAC contractor", license: "C-20 HVAC", item: "a heat pump for heating and cooling" },
  evse: { trade: "electrician", license: "C-10 Electrical", item: "a Level 2 EV charger" },
  panel: { trade: "electrician", license: "C-10 Electrical", item: "an electrical panel or service upgrade" },
  induction: { trade: "electrician", license: "C-10 Electrical", item: "a 240 V circuit for an induction range" },
  heat_pump_dryer: { trade: "electrician", license: "C-10 Electrical", item: "a heat pump dryer circuit, if needed" },
  replace_water_heater: { trade: "plumber", license: "C-36 Plumbing", item: "a replacement water heater of the same type" },
  replace_furnace: { trade: "HVAC contractor", license: "C-20 HVAC", item: "a replacement furnace of the same type" },
  replace_ac: { trade: "HVAC contractor", license: "C-20 HVAC", item: "a replacement air conditioner of the same type" },
  replace_like_for_like: { trade: "plumber or HVAC contractor", license: "C-36 Plumbing or C-20 HVAC", item: "a replacement for the failed unit" },
};
const LABEL = { gas: "gas", electric_resistance: "electric resistance", heat_pump: "heat pump", propane: "propane", electric: "electric", induction: "induction", none: "none" };

export function contractorKit(state, opts = {}) {
  const st = stageOf(state);
  const emergency = v(state, "urgency") === "emergency" || !!opts.emergency;
  if (!opts.planning && !(st.stage === "READY_TO_ACT" || (emergency && st.stage !== "ESCALATED")))
    throw new Error(`Not yet: the project is at ${st.stage}. Finish the earlier steps (panel check, money, order) before contacting contractors.`);
  const measures = (opts.measures || v(state, "intended_measures") || []).filter((m) => TRADE[m]);
  const zip = v(state, "zip") || "";
  const inCA = /^9[0-6]\d{3}$/.test(zip);
  const trades = [...new Map(measures.map((m) => [TRADE[m].license, TRADE[m]])).values()];
  const pf = state.tool.feasibility_findings;
  const lines = [];
  if (opts.compare) lines.push(`Hi, I'd like two prices for replacing my ${opts.compare.what} at my home in ${zip || "[ZIP]"}:`, `1. ${opts.compare.same}`, `2. ${opts.compare.heat_pump}`, "Please say how many days each one would take.", "", "About the home:");
  else lines.push(`Hi, I'm looking for a quote to install ${measures.map((m) => TRADE[m].item).join(" and ") || "home electrification work"} at my home in ${zip || "[ZIP]"}.`, "", "About the home:");
  const add = (label, f, fmt = (x) => x) => { const val = v(state, f); if (val !== undefined && val !== "unknown") lines.push(`- ${label}: ${fmt(val)}`); };
  add("Type", "home_type", (x) => String(x).replace(/_/g, " "));
  add("Year built", "year_built"); add("Size", "sqft", (x) => `about ${x} sq ft`);
  add("Electrical panel", "panel_amperage", (x) => `${x} A`);
  add("Current heating", "heating_fuel", (x) => LABEL[x] || x); add("Current water heater", "water_heater_fuel", (x) => LABEL[x] || x);
  add("Current cooking", "cooking_fuel", (x) => LABEL[x] || x); add("Current dryer", "dryer_fuel", (x) => LABEL[x] || x);
  if (pf?.measured) lines.push(`- Measured peak load from 12 months of utility data: about ${pf.measured.existing_load_amps} A (125% of peak); estimated headroom after this project: ${pf.measured.headroom_amps} A`);
  else if (pf) lines.push(`- Rough panel estimate (not measured): about ${pf.headroom_after_plan_amps} A of headroom after this project`);
  if (pf?.substitutions?.length && pf.fits_with_substitutions) lines.push(`- I'm open to options that avoid a panel upgrade, such as ${pf.substitutions[0].change.toLowerCase()}`);
  if (emergency) lines.push("- Timing: urgent, the current unit has failed");
  else if (opts.planning) lines.push(`- Timing: planned replacement. The current unit still works${opts.age ? ` and is about ${opts.age} years old` : ""}, so I'd like to be ready before it fails`);
  lines.push("", "Could you include:", "- An itemized quote (equipment model, labor, permit, any electrical work)", "- Whether you'll pull the permit and schedule the inspection", "- Which rebates you're enrolled in and whether you file the paperwork", "- Your license number and earliest install date", "", "Thank you!");
  return {
    trades: trades.map((t) => ({ who: t.trade, license_class: t.license })),
    links: inCA ? CONTRACTOR_LINKS_CA : [],
    outside_california: !inCA,
    questions: [
      "Is your license active, and are you insured? (Check the number yourself on the license site.)",
      "Will you pull the permit and handle the inspection?",
      "Are you enrolled in the rebate programs I qualify for, and will you file the paperwork?",
      "What exact model and size do you recommend, and why?",
      "Is any electrical work needed, and is it in the quote?",
    ],
    deposit_rule: inCA ? DEPOSIT_RULE_CA.text : null,
    deposit_source: inCA ? DEPOSIT_RULE_CA.url : null,
    quote_request: lines.join("\n"),
    get_quotes_from: emergency ? 2 : 3,
    rule: "Wayfinder doesn't rank or recommend specific companies.",
    last_verified: "2026-12-02",
  };
}
