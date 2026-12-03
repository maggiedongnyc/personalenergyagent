// Wayfinder: home memory. About 16 facts per home, each with a source, a date, a confidence and an expiry.
// Schema: agents/pm/contract.md §4. Built on rules.mjs (field types, provenance). No LLM in this file.
//
// Hard rules kept here:
// - A weaker source never overwrites a stronger one. It is listed as a conflict instead.
// - Equipment is stored as the year it was made. Age is computed at read time, so it stays right.
// - A guessed, expired or "needs confirming" fact can be shown, but toState() leaves it out,
//   so it can't drive money or a decision until it is confirmed.
// - One file per home, in a data folder given at start. Never in the repo's tracked files.
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { FIELDS as RULE_FIELDS, newState, applyUpdates } from "./rules.mjs";
import { planIdFrom } from "./rates.mjs";

export const SCHEMA = "wayfinder.home/1";
const DAY = 864e5;

// ---------------------------------------------------------------- the 16 facts
// place: expires when the family moves. ttl_months: expires that long after it was observed.
// equipment: expires (needs confirming) when that item is replaced.
const nowYear = (now) => new Date(now).getUTCFullYear();
export const FACTS = {
  owns_home: { type: "boolean", place: true },
  home_type: { type: "rule", place: true },
  year_built: { type: "year", place: true },
  sqft: { type: "rule", place: true },
  zip: { type: "rule", place: true, needs_grant: "L1" },
  electric_utility: { type: "name", place: true },
  gas_utility: { type: "name", place: true },
  climate_zone: { type: "int", min: 1, max: 16, place: true },
  baseline_territory: { type: "rule", place: true, ttl_months: 12 },
  // Contract §4 lists 12 months for these two. We also expire them on a move: a new home means
  // a new account and a new roof.
  rate_plan: { type: "plan", place: true, ttl_months: 12 },
  has_solar: { type: "boolean", place: true, ttl_months: 12 },
  water_heater_fuel: { type: "rule", place: true, equipment: "water_heater" },
  water_heater_made_year: { type: "year", place: true, equipment: "water_heater" },
  heating_fuel: { type: "rule", place: true, equipment: "heating" },
  heating_made_year: { type: "year", place: true, equipment: "heating" },
  panel_amperage: { type: "rule", place: true, equipment: "panel" },
};
export const FACT_NAMES = Object.keys(FACTS);
export const PLACE_FACTS = FACT_NAMES.filter((f) => FACTS[f].place);

// Plain labels for the family. Never built from recorded text.
export const FACT_LABEL = {
  owns_home: "whether you own the home", home_type: "home type", year_built: "year the home was built", sqft: "home size",
  zip: "ZIP code", electric_utility: "electric utility", gas_utility: "gas utility", climate_zone: "climate zone",
  baseline_territory: "baseline territory (a letter on your bill)", rate_plan: "rate plan", has_solar: "whether you have solar",
  water_heater_fuel: "water heater type", water_heater_made_year: "year your water heater was made",
  heating_fuel: "heating type", heating_made_year: "year your furnace or heating was made", panel_amperage: "electrical panel size",
};

// ---------------------------------------------------------------- provenance, strongest first
export const SOURCES = ["stated", "read_from_photo", "document", "agent_reported", "public_data", "inferred"];
const RANK = Object.fromEntries(SOURCES.map((s, i) => [s, SOURCES.length - i]));
const DEFAULT_CONFIDENCE = { stated: "confirmed", read_from_photo: "confirmed", document: "confirmed", agent_reported: "likely", public_data: "likely", inferred: "guess" };
export const CONFIDENCE = ["confirmed", "likely", "guess", "needs_confirming"];
// rules.mjs knows four provenance names. Map ours onto them for brain.mjs.
const TO_RULES = { stated: "stated_by_homeowner", read_from_photo: "read_from_photo", document: "read_from_photo", agent_reported: "retrieved_from_tool", public_data: "retrieved_from_tool", inferred: "inferred" };
const FROM_TEXT = { stated: "you told me", read_from_photo: "read from your photo", document: "read from a document you gave me", agent_reported: "passed on by your assistant", public_data: "looked up in public data", inferred: "estimated, please check" };
export const sourceText = (s) => FROM_TEXT[s] || "unknown source";

// ---------------------------------------------------------------- dates
export function parseNow(v) {
  if (v instanceof Date) return v;
  if (typeof v === "number") return new Date(v);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(v + "T12:00:00Z");
  if (typeof v === "string" && isFinite(Date.parse(v))) return new Date(v);
  return new Date();
}
export const isoDay = (d) => parseNow(d).toISOString().slice(0, 10);
export function addMonths(iso, n) {
  const d = new Date(String(iso).slice(0, 10) + "T00:00:00Z");
  const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}
export const addDays = (iso, n) => new Date(Date.parse(String(iso).slice(0, 10) + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
// A real calendar date (round-trip check, so 2026-02-30 is refused).
export const validDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && isFinite(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;

// ---------------------------------------------------------------- values
// Free text never becomes a fact. Names are short, plain, and can't carry links, emails, money or long numbers.
function coerceFact(field, value, now) {
  const spec = Object.hasOwn(FACTS, field) ? FACTS[field] : null;
  if (!spec) throw new Error("unknown fact name");
  if (value === null || (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean")) throw new Error(`${field} must be a plain value (text, number or true/false)`);
  if (spec.type === "rule" || spec.type === "boolean") {
    const s = newState();
    const r = applyUpdates(s, [{ field, value, provenance: "inferred" }]);
    if (r.errors.length) throw new Error(r.errors[0]);
    return s.fields[field].value;
  }
  if (spec.type === "year") {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1850 || n > nowYear(now)) throw new Error(`${field} must be a year between 1850 and ${nowYear(now)}`);
    return n;
  }
  if (spec.type === "int") {
    const n = Number(value);
    if (!Number.isInteger(n) || n < spec.min || n > spec.max) throw new Error(`${field} must be a whole number from ${spec.min} to ${spec.max}`);
    return n;
  }
  if (spec.type === "plan") {
    const id = planIdFrom(value);
    if (!id) throw new Error("rate_plan must be a known plan code: E-1, E-TOU-C, E-TOU-D, EV2-A or E-ELEC");
    return id;
  }
  if (spec.type === "name") {
    const s = String(value).trim();
    if (!s || s.length > 60 || /[$@<>{}\[\]]|https?:|www\.|\d{5,}/i.test(s) || !/^[\p{L}\p{N} &.,'()\-]+$/u.test(s))
      throw new Error(`${field} must be a short utility name (letters only, no links, numbers or symbols)`);
    return s;
  }
  throw new Error(`No rule for ${field}`);
}

// Old page fields: ages become made years (made year = observed year − age).
const LEGACY = { water_heater_age_years: "water_heater_made_year", heating_age_years: "heating_made_year", utility_name: "electric_utility" };
// Errors never repeat what the caller sent: unknown names are only counted (contract §3: recorded text
// comes back only inside untrusted_text). Known names come from our own list, so they can be named.
export const MAX_FACTS_PER_EVENT = 32;
export function normalizeOffered(facts, observedOn, now) {
  const out = {}, errors = [];
  const entries = Object.entries(facts || {});
  if (entries.length > MAX_FACTS_PER_EVENT) return { facts: {}, errors: [`Too many facts in one event (max ${MAX_FACTS_PER_EVENT}). None were used.`] };
  let unknown = 0;
  for (const [k, v] of entries) {
    if (Object.hasOwn(LEGACY, k)) {
      const target = LEGACY[k];
      try {
        if (/_made_year$/.test(target)) {
          const age = Number(v);
          if (typeof v === "object" || !isFinite(age) || age < 0 || age > 150) throw new Error(`${k} must be a number of years`);
          out[target] = coerceFact(target, new Date(observedOn + "T00:00:00Z").getUTCFullYear() - Math.round(age), now);
        } else out[target] = coerceFact(target, v, now);
      } catch (e) { errors.push(e.message.startsWith(k) ? e.message : `${k}: ${e.message.replace(target, "value")}`); }
      continue;
    }
    if (!Object.hasOwn(FACTS, k)) { unknown++; continue; }
    try { out[k] = coerceFact(k, v, now); } catch (e) { errors.push(e.message); }
  }
  if (unknown) errors.push(`${unknown} unknown fact name${unknown > 1 ? "s were" : " was"} ignored. Allowed: ${FACT_NAMES.join(", ")}.`);
  return { facts: out, errors };
}

// ---------------------------------------------------------------- a home
export function emptyHome(id, now = new Date()) {
  return { schema: SCHEMA, home_id: id, created_at: parseNow(now).toISOString(), facts: {}, fact_history: [], pending_confirmations: {}, events: [], decisions: {}, ready_packs: {}, agent_log: [], usage_profile: null, digests: [], last_watch_run: null, moved_on: null };
}

export function makeFact(field, value, source, observedOn, opts = {}) {
  const spec = FACTS[field];
  if (!SOURCES.includes(source)) throw new Error(`Unknown source "${source}"`);
  const confidence = opts.confidence && CONFIDENCE.includes(opts.confidence) ? opts.confidence : DEFAULT_CONFIDENCE[source];
  return {
    value, source, source_detail: opts.source_detail ?? null, observed_on: observedOn,
    recorded_at: opts.recorded_at ?? new Date().toISOString(), confidence,
    expires_on: opts.expires_on !== undefined ? opts.expires_on : spec.ttl_months ? addMonths(observedOn, spec.ttl_months) : null,
  };
}

// The fact as the outside world sees it, at "now".
export function factView(home, field, now) {
  const f = home.facts[field];
  if (!f) return null;
  const today = isoDay(now);
  const expired = !!f.expires_on && f.expires_on <= today;
  const view = { value: f.value, source: f.source, source_detail: f.source_detail, observed_on: f.observed_on, confidence: f.confidence, expires_on: f.expires_on, expired };
  if (f.expired_reason && expired) view.expired_reason = f.expired_reason;
  if (/_made_year$/.test(field) && f.value != null) view.age_years = nowYear(now) - f.value;
  return view;
}
export function isUsable(view) {
  return !!view && view.value !== null && view.value !== undefined && !view.expired && (view.confidence === "confirmed" || view.confidence === "likely");
}
// Facts that exist but can't drive money or a decision yet.
export function unusableFacts(home, now) {
  return FACT_NAMES.map((f) => [f, factView(home, f, now)]).filter(([, v]) => v && !isUsable(v)).map(([field, v]) => ({ field, reason: v.expired ? "expired" : v.confidence === "needs_confirming" ? "needs_confirming" : "guess", ...v }));
}

function archive(home, field, why, now) {
  if (!home.facts[field]) return;
  home.fact_history = [...(home.fact_history || []), { field, ...home.facts[field], replaced_at: parseNow(now).toISOString(), why }].slice(-100);
}

// Apply offered facts with provenance. Maggie's rule (Dec 3, 2026): "if there is hard truth (like an old
// bill), confirm with user before overwrite. do not automatic overwrite." So:
// - Empty or unusable (expired, guess, needs_confirming) fact: fill it.
// - Same value: no change (a stronger or newer source refreshes the date and source).
// - Different value from a usable fact:
//     stated (the family)  -> overwrite directly; the family decides.
//     inferred             -> dropped (listed as a conflict, no question).
//     any other source     -> never overwrite, whatever the date or rank. Saved as ONE pending
//                             confirmation per field (newest offer replaces an older one), asked as a question.
// Pending offers live in home.pending_confirmations and are never read by toState(), so they can't reach
// money or a decision before the family confirms.
export function applyFacts(home, offered, { source, observedOn, now = new Date(), source_detail = null, confidence, via = null } = {}) {
  const applied = [], conflicts = [], pending = [];
  home.pending_confirmations = home.pending_confirmations || {};
  const write = (field, value) => {
    archive(home, field, "updated", now);
    home.facts[field] = makeFact(field, value, source, observedOn, { source_detail, confidence, recorded_at: parseNow(now).toISOString() });
    delete home.pending_confirmations[field];
    applied.push(field);
  };
  for (const [field, value] of Object.entries(offered || {})) {
    const prev = factView(home, field, now);
    if (!prev || !isUsable(prev)) { write(field, value); continue; }
    if (JSON.stringify(prev.value) === JSON.stringify(value)) {
      delete home.pending_confirmations[field]; // newer evidence agrees with what we have
      if (RANK[source] >= RANK[prev.source] && observedOn > prev.observed_on) write(field, value);
      continue;
    }
    if (source === "stated") { write(field, value); continue; }
    const base = { field, kept: prev.value, kept_source: prev.source, kept_observed_on: prev.observed_on, offered: value };
    if (source === "inferred") { conflicts.push({ ...base, reason: "inferred_dropped" }); continue; }
    home.pending_confirmations[field] = {
      field,
      current: { value: prev.value, source: prev.source, observed_on: prev.observed_on },
      offered: { value, source, observed_on: observedOn, source_detail, confidence: confidence ?? null, via },
      created_at: parseNow(now).toISOString(),
    };
    conflicts.push({ ...base, reason: "needs_confirmation" });
    pending.push(field);
  }
  return { applied, conflicts, pending };
}

// The family's answer to a pending confirmation. "use_new" writes the offer with its original source and
// date (the old fact goes to history); "keep" drops the offer.
export function resolvePending(home, field, choice, now) {
  const p = home.pending_confirmations?.[field];
  if (!p) return false;
  if (choice === "use_new") {
    archive(home, field, "replaced_by_confirmed_offer", now);
    const o = p.offered;
    home.facts[field] = makeFact(field, o.value, o.source, o.observed_on, { source_detail: o.source_detail, confidence: o.confidence ?? undefined, recorded_at: parseNow(now).toISOString() });
  } else {
    home.fact_history = [...(home.fact_history || []), { field, ...p.offered, rejected_at: parseNow(now).toISOString(), why: "offer_rejected_by_family" }].slice(-100);
  }
  delete home.pending_confirmations[field];
  return true;
}

export function expireFacts(home, fields, onDay, reason, now) {
  const out = [];
  for (const f of fields) {
    const fact = home.facts[f];
    if (!fact) continue;
    if (!fact.expires_on || fact.expires_on > onDay) fact.expires_on = onDay;
    fact.expired_reason = reason;
    out.push(f);
  }
  return out;
}
export function markNeedsConfirming(home, field, detail, now) {
  archive(home, field, "needs_confirming", now);
  home.facts[field] = { value: null, source: null, source_detail: detail, observed_on: isoDay(now), recorded_at: parseNow(now).toISOString(), confidence: "needs_confirming", expires_on: null };
}

// ---------------------------------------------------------------- to brain.mjs state
// Only usable facts go in, so brain.review and the ready pack can never act on a guess or an expired fact.
const TO_FIELD = { electric_utility: "utility_name" };
export function toState(home, now, { grants = [], includeUnusable = false } = {}) {
  const s = newState();
  for (const field of FACT_NAMES) {
    const v = factView(home, field, now);
    if (!v || (!includeUnusable && !isUsable(v))) continue;
    if (field === "zip" && !grants.includes("L1")) continue;
    if (!RULE_FIELDS[TO_FIELD[field] || field] && !/_made_year$/.test(field)) continue; // gas_utility, climate_zone: memory only
    const at = parseNow(now).toISOString();
    if (field === "water_heater_made_year") s.fields.water_heater_age_years = { value: v.age_years, provenance: TO_RULES[v.source], at };
    else if (field === "heating_made_year") s.fields.heating_age_years = { value: v.age_years, provenance: TO_RULES[v.source], at };
    else s.fields[TO_FIELD[field] || field] = { value: v.value, provenance: TO_RULES[v.source], at };
  }
  s.tool.decisions = Object.fromEntries(Object.entries(home.decisions || {}).map(([id, d]) => [id, { answer: d.answer === "not_now" ? "no" : d.answer, at: d.at }]));
  s.tool.ready_packs = { ...(home.ready_packs || {}) };
  s.tool.agent_log = [...(home.agent_log || [])];
  if (home.usage_profile) s.tool.usage_profile = home.usage_profile;
  return s;
}

// ---------------------------------------------------------------- storage: one JSON file per home
export const HOME_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export function homePath(dir, id) {
  if (!HOME_ID.test(id)) throw new Error("Home id must be letters, numbers, - or _ (up to 64).");
  return join(dir, `${id}.json`);
}
export const homeExists = (dir, id) => existsSync(homePath(dir, id));
export function loadHome(dir, id, now = new Date(), { allowMissing = false } = {}) {
  const p = homePath(dir, id);
  if (!existsSync(p)) {
    if (allowMissing) return emptyHome(id, now);
    throw Object.assign(new Error(`No home file for "${id}".`), { code: "NO_HOME" });
  }
  const h = JSON.parse(readFileSync(p, "utf8"));
  if (h.schema !== SCHEMA || h.home_id !== id) throw new Error(`File for ${id} is not a Wayfinder home (schema ${SCHEMA}).`);
  return { ...emptyHome(id, now), ...h };
}
export function saveHome(dir, home) {
  mkdirSync(dir, { recursive: true });
  const p = homePath(dir, home.home_id);
  const tmp = p + ".tmp";
  writeFileSync(tmp, JSON.stringify(home, null, 2) + "\n");
  renameSync(tmp, p);
}

// Who-serves-this-home context for the incentive table. Only usable facts count.
export function servingContext(home, now) {
  const val = (f) => { const v = factView(home, f, now); return isUsable(v) ? v.value : null; };
  return { electric_utility: val("electric_utility"), gas_utility: val("gas_utility"), zip: val("zip") };
}

export function logDid(home, text, now) {
  home.agent_log = [...(home.agent_log || []), { text, at: parseNow(now).toISOString() }].slice(-30);
}
