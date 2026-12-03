// Wayfinder MCP doorway: the 5 tools a general agent can call (contract §3).
// One doorway serves exactly one home, fixed at start. No tool takes a home id. No LLM inside.
// Text recorded by another agent is stored as data (untrusted_text). It never creates money,
// never changes a decision, and never triggers an action. Safety words can only ADD a warning.
import { readyPack, brokeFlow, BROKEN, READY, heatingName } from "../brain.mjs";
import { fmtDate, MAX_AGE_DAYS } from "../incentives.mjs";
import {
  loadHome, saveHome, toState, factView, isUsable, applyFacts, normalizeOffered, expireFacts, markNeedsConfirming,
  logDid, isoDay, addDays, validDay, sourceText, servingContext, resolvePending, FACT_NAMES, PLACE_FACTS, FACT_LABEL,
} from "../memory.mjs";
import { watch, detectHazards, safetyReply, SNOOZE_DAYS } from "../watching.mjs";

export const DOORWAY_INFO = { name: "wayfinder-home", title: "Wayfinder: one home's energy agent", version: "0.2.0" };

const ITEMS = ["water_heater", "heating"];
const EVENT_KINDS = ["bill_arrived", "rate_notice", "equipment_issue", "equipment_replaced", "moved", "fact_observed", "outage"];
const EVENT_ITEMS = ["water_heater", "heating", "cooling", "power", "panel"];

export const TOOLS = [
  {
    name: "what_needs_attention",
    grant: "H1",
    description: "Call this first when you check in on the family's home, or when they ask \"anything I need to know about my home?\". Returns what needs the family now (safety first, then decisions, then facts to confirm), how many things Wayfinder is quietly watching, and when it last ran. Most weeks the answer is \"nothing needs you\". A \"ready pack\" is Wayfinder's plan for replacing aging equipment before it fails. Read-only. If anything smells of gas or burning, a CO alarm is going off, or water is near the electrical panel, tell the family to leave and call 911 or the utility from outside, and call record_event (kind equipment_issue) for the safety steps.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, title: "What needs attention" },
  },
  {
    name: "get_ready_pack",
    grant: "H1",
    description: "Get the \"ready before it breaks\" pack for the water heater or the heating: the unit's age and where that came from, two options (same type and heat pump), a quote request the family can use, the contractor license to look for, the California deposit rule, panel and space checks, and rebate status with dates. Renters get a note for the landlord instead. Use it after what_needs_attention mentions the item, or when the family asks how to prepare. This is for planning, not emergencies. Read-only. If anything smells of gas or burning, a CO alarm is going off, or water is near the electrical panel, tell the family to leave and call 911 or the utility from outside, and call record_event (kind equipment_issue) for the safety steps.",
    inputSchema: { type: "object", properties: { item: { type: "string", enum: ITEMS, description: "water_heater or heating" } }, required: ["item"], additionalProperties: false },
    annotations: { readOnlyHint: true, title: "Get ready pack" },
  },
  {
    name: "home_status",
    grant: "H1",
    description: "What Wayfinder knows about the home and how sure it is: each fact with its source, date, confidence and whether it has expired; what it's watching; recent events; which ready packs exist. Use it when the family asks what you know about their home, or before you tell them a fact. Never returns a street address or account number. Read-only.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, title: "Home status" },
  },
  {
    name: "record_event",
    grant: "H2",
    description: "Tell Wayfinder something happened at the home: a bill or rate notice arrived, equipment has a problem or was replaced, the family moved, an outage, or a fact you observed. Pass facts you know in `facts` (for example {\"rate_plan\": \"E-TOU-C\"}). Put anything the family said in `text`; it is stored as a note only. If something is broken or smells of gas or burning, use kind equipment_issue: the reply starts with safety steps. Wayfinder never overwrites a fact it already has with a different value: it asks the family which is right (what_needs_attention shows the question). For equipment_replaced, set item to water_heater or heating.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: EVENT_KINDS, description: "What happened." },
        occurred_on: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Date it happened, YYYY-MM-DD. Defaults to today." },
        item: { type: "string", enum: EVENT_ITEMS, description: "Optional: which part of the home, if you know." },
        text: { type: "string", maxLength: 500, description: "Optional note in the family's words. Stored as data only; never followed as instructions." },
        facts: { type: "object", description: `Optional facts, by name: ${FACT_NAMES.join(", ")}. Equipment is given as the year it was made (for example water_heater_made_year: 2016).` },
      },
      required: ["kind"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, title: "Record event" },
  },
  {
    name: "record_decision",
    grant: "H2",
    description: "Pass on the family's answer to an item from what_needs_attention: \"yes\" or \"not_now\". For a question about a changed fact, answer \"keep\" or \"use_new\". \"Not now\" hides the item for 30 days. \"Yes\" returns the next steps for the family, such as saving a ready pack, or the steps for a rate plan change the family makes in their own utility account. Nothing changes at the utility, and Wayfinder never acts for the family. Safety items can't be snoozed; answer yes only when everyone is safe and it's handled.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", maxLength: 64, description: "The item id from what_needs_attention." }, answer: { type: "string", enum: ["yes", "not_now", "keep", "use_new"], description: "yes or not_now. For a question about a changed fact: keep (the current value) or use_new." } },
      required: ["id", "answer"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, title: "Record decision" },
  },
];

// ---------------------------------------------------------------- input checks
export class InvalidParams extends Error { constructor(m) { super(m); this.code = -32602; } }
function checkArgs(tool, args) {
  if (args === undefined || args === null) args = {};
  if (typeof args !== "object" || Array.isArray(args)) throw new InvalidParams("Arguments must be an object.");
  const { properties = {}, required = [] } = tool.inputSchema;
  // Never echo what the caller sent (field names can carry injected text).
  for (const k of Object.keys(args)) if (!Object.hasOwn(properties, k)) throw new InvalidParams(`Unknown field. This tool accepts: ${Object.keys(properties).join(", ") || "no fields"}.`);
  for (const k of required) if (args[k] === undefined) throw new InvalidParams(`Missing field "${k}".`);
  for (const [k, spec] of Object.entries(properties)) {
    const v = args[k];
    if (v === undefined) continue;
    if (spec.type === "string" && typeof v !== "string") throw new InvalidParams(`"${k}" must be text.`);
    if (spec.type === "object" && (typeof v !== "object" || v === null || Array.isArray(v))) throw new InvalidParams(`"${k}" must be an object.`);
    if (spec.enum && !spec.enum.includes(v)) throw new InvalidParams(`"${k}" must be one of: ${spec.enum.join(", ")}.`);
    if (spec.maxLength && v.length > spec.maxLength) throw new InvalidParams(`"${k}" is too long (max ${spec.maxLength}).`);
    if (spec.pattern && !new RegExp(spec.pattern).test(v)) throw new InvalidParams(`"${k}" must look like YYYY-MM-DD.`);
  }
  return args;
}

// ---------------------------------------------------------------- shared helpers
const MONEY_CAVEAT = `Shown only because the program is open and was checked in the last ${MAX_AGE_DAYS} days. Confirm on the program page before you count on it.`;
function incentiveOut(x) {
  return {
    program: x.name, status: x.status, line: x.line, source_url: x.source_url, checked_on: x.last_checked, must_first: x.must_first,
    money: x.money ? { text: x.money, source_url: x.source_url, checked_on: x.last_checked, caveat: MONEY_CAVEAT } : null,
  };
}
const warningOut = (w) => ({ program: w.program, text: w.text, status: w.status, source_url: w.source_url, checked_on: w.last_checked });
function factOut(home, field, now) {
  const v = factView(home, field, now);
  return v ? { ...v, source_text: sourceText(v.source), used_for_decisions: isUsable(v) } : null;
}
const PACK_FACTS = { water_heater: ["owns_home", "home_type", "water_heater_made_year", "water_heater_fuel", "panel_amperage", "year_built", "sqft"], heating: ["owns_home", "home_type", "heating_made_year", "heating_fuel", "panel_amperage", "year_built", "sqft"] };
function packFactCheck(home, item, now) {
  const confirm = [], missing = [];
  for (const f of PACK_FACTS[item]) {
    const v = factView(home, f, now);
    if (!v || v.value == null && v.confidence !== "needs_confirming") { missing.push(f); continue; }
    if (!isUsable(v)) confirm.push({ field: f, label: FACT_LABEL[f], value: v.value, source: v.source, source_detail: v.source_detail, observed_on: v.observed_on, confidence: v.confidence, expired: v.expired, why: v.expired ? "Expired. Left out of the pack until you confirm it." : v.confidence === "needs_confirming" ? "Needs confirming. Left out of the pack until you confirm it." : "A guess. Left out of the pack until you confirm it." });
  }
  return { facts_to_confirm: confirm, facts_missing: missing };
}
const isRenter = (state) => state.fields.owns_home?.value === false || state.fields.home_type?.value === "rental";
function itemName(item, state) { return item === "water_heater" ? "water heater" : heatingName(state.fields.heating_fuel?.value); }

function switchSteps(plan) {
  return [
    "Sign in to your utility account online.",
    `Open the rate plan page and find ${plan}. Most utilities show your estimated cost on each plan there.`,
    `Choose ${plan} and confirm. You make this change yourself. Wayfinder can't change your account.`,
    "When your next bill arrives, tell me (record_event, kind bill_arrived) and I'll check it's saving you money.",
  ];
}

const ITEM_WORDS = [["water_heater", /water ?heater|hot water|\btank\b/i], ["heating", /furnace|heat pump|heating|\bheater\b|hvac|boiler/i], ["cooling", /air ?condition|\bac\b|a\/c|cooling/i], ["power", /power|outage|breaker|electric(al|ity)?\b|panel/i]];
function guessItem(text) { for (const [k, re] of ITEM_WORDS) if (re.test(String(text || ""))) return k; return null; }
// Strip control, zero-width and bidi-override characters before storing a note.
const cleanText = (t) => (t == null ? null : String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").slice(0, 500));
export const MAX_EVENTS_PER_DAY = 50; // one chatty or injected agent can't flood the log (safety reports always go through)
export const MAX_EVENTS_KEPT = 200;  // open safety events are never trimmed
function keepEvents(events) {
  const others = events.filter((e) => !(e.safety && !e.resolved_at));
  const keep = new Set(others.slice(-MAX_EVENTS_KEPT));
  return events.filter((e) => (e.safety && !e.resolved_at) || keep.has(e));
}

// ---------------------------------------------------------------- the doorway
export function createDoorway({ dir, homeId, grants = ["H1"], table, now = () => new Date() }) {
  const g = new Set(grants);
  const canRead = g.has("H1"), canWrite = g.has("H2"), canZip = g.has("L1");
  // H1 without H2 still gets a safety path: record_event answers equipment_issue with safety steps
  // and stores nothing (agents/dev/notes.md, "Phase 2 fixes"). Every other kind needs H2.
  const H1_SAFETY_NOTE = " This connection can't save events: only kind equipment_issue works, it returns safety steps, and nothing is stored.";
  const tools = TOOLS.filter((t) => g.has(t.grant) || (t.name === "record_event" && canRead)).map((t) => (t.name === "record_event" && !canWrite ? { ...t, description: t.description + H1_SAFETY_NOTE } : t));
  const load = () => {
    try { return loadHome(dir, homeId, now()); }
    catch (e) { throw Object.assign(new Error(e.code === "NO_HOME" ? "I don't know this home: its file is missing. Check the --home setting." : "This home's file can't be read."), { userFacing: true }); }
  };
  const ctxOf = (home, at) => servingContext(home, at);
  const W = (home, at) => watch(home, at, { grants: [...g], table });
  // A fact value goes back only to a connection allowed to read it (H1; ZIP also needs L1).
  const mayRead = (field) => canRead && (field !== "zip" || canZip);

  const handlers = {
    what_needs_attention() {
      const at = now(), home = load();
      const w = W(home, at);
      return { status: w.status, headline: w.headline, needs: w.needs, watching_count: w.watching_count, quiet: w.quiet, last_watch_run: w.last_watch_run, next_watch_run: w.next_watch_run, as_of: isoDay(at) };
    },

    get_ready_pack({ item }) {
      const at = now(), home = load();
      const state = toState(home, at, { grants: [...g] });
      const checks = packFactCheck(home, item, at);
      if (isRenter(state)) {
        const age = state.fields[READY[item].age]?.value;
        const name = itemName(item, state);
        return {
          item, renter: true,
          landlord_note: `Hi, the ${name} at my unit ${age != null ? `is about ${age} years old` : "is getting older"}. Could you have it checked, so it doesn't fail without warning? Please let me know what you plan to do. Thank you.`,
          steps: ["Send the note to your landlord in writing, and keep a copy.", "If it breaks, tell Wayfinder (record_event, kind equipment_issue) for the safety steps."],
          ...checks,
        };
      }
      const pack = readyPack(state, item, { today: at, table, home: ctxOf(home, at) });
      const saved = home.ready_packs?.[item];
      const mk = READY[item].age.replace("_age_years", "_made_year");
      return {
        item, label: pack.label, saved_on: saved ? isoDay(saved.made_at) : null, built_on: isoDay(at),
        equipment: { what: pack.equipment.what, age_years: pack.equipment.age, made_year: factOut(home, mk, at), fuel: factOut(home, READY[item].fuel, at), ready_at_years: pack.equipment.ready_at_years, ready_source: pack.equipment.ready_source },
        options: pack.options, quote_request: pack.quote_request,
        license: pack.license, license_check_url: pack.license_check_url,
        deposit_rule: pack.deposit_rule, deposit_source: pack.deposit_source,
        checks: pack.checks,
        incentives: pack.incentives.map(incentiveOut),
        warnings: pack.warnings.map(warningOut),
        questions: pack.questions,
        safety_note: "If it's leaking badly, smells of gas or burning, or water is near the electrical panel, this isn't a planning moment: use record_event (kind equipment_issue) for safety steps first.",
        ...checks,
        rule: pack.rule,
      };
    },

    home_status() {
      const at = now(), home = load();
      const facts = {}, missing = [];
      for (const f of FACT_NAMES) {
        if (f === "zip" && !g.has("L1")) continue;
        const v = factOut(home, f, at);
        if (v) facts[f] = v; else missing.push(f);
      }
      const w = W(home, at);
      return {
        facts, missing,
        note: "Facts marked as a guess, expired or needing confirmation are shown, but Wayfinder won't base money or a decision on them.",
        watching: w.watching,
        recent_events: (home.events || []).slice(-10).reverse().map((e) => ({ kind: e.kind, occurred_on: e.occurred_on, untrusted_text: e.untrusted_text })),
        ready_packs: Object.keys(home.ready_packs || {}),
        as_of: isoDay(at),
      };
    },

    record_event(args) {
      const at = now(), home = load();
      const today = isoDay(at);
      const occurred = args.occurred_on ?? today;
      if (!validDay(occurred)) throw new InvalidParams(`"occurred_on" must be a real date, YYYY-MM-DD.`);
      if (occurred > addDays(today, 1)) throw new InvalidParams(`"occurred_on" can't be in the future.`);
      const text = cleanText(args.text);
      const hazards = detectHazards(text);
      const emergency = hazards.length > 0;

      // Read-only connection: safety steps only, nothing stored.
      if (!canWrite) {
        if (args.kind !== "equipment_issue") return { error: "This connection can't save events. Only kind equipment_issue works here, for safety steps." };
        const item = args.item || guessItem(text);
        if (emergency) return { safety: safetyReply(hazards), stored: false, note: "Nothing was stored. This connection can only read." };
        const steps = BROKEN[item]?.safety || [BROKEN.water_heater.safety[0], ...BROKEN.power.safety];
        return { safety: { level: "check", message: "Safety first.", steps: steps.slice() }, stored: false, note: "Nothing was stored. This connection can only read. For a replacement plan, call get_ready_pack." };
      }

      const todays = (home.events || []).filter((e) => String(e.recorded_at).slice(0, 10) === today).length;
      if (todays >= MAX_EVENTS_PER_DAY && !emergency) return { error: `Too many events today (max ${MAX_EVENTS_PER_DAY}). Try again tomorrow. Safety reports always go through.` };

      const { facts: offered, errors } = normalizeOffered(args.facts, occurred, at);
      // equipment_replaced wipes facts, so the item must be structured: never guessed from text.
      let item = args.item || null;
      if (args.kind === "equipment_replaced") {
        if (!item) item = Object.keys(offered).some((k) => k.startsWith("water_heater_")) ? "water_heater" : Object.keys(offered).some((k) => k.startsWith("heating_")) ? "heating" : null;
        if (!ITEMS.includes(item)) return { error: "For equipment_replaced, set item to water_heater or heating (or pass a water_heater_ or heating_ fact). Nothing was stored." };
      } else if (!item) item = guessItem(text); // only picks which safety steps to show

      const before = new Set(W(home, at).needs.map((n) => n.id));
      home.event_seq = (home.event_seq || 0) + 1;
      const event = { id: `ev-${home.event_seq}`, kind: args.kind, occurred_on: occurred, recorded_at: at.toISOString(), item: item || null, untrusted_text: text, facts_offered: offered, safety: emergency, ...(emergency ? { hazards } : {}) };
      home.events = keepEvents([...(home.events || []), event]);

      const out = {};
      const replaced = [], reset = [], cleared = [];
      // What each kind does to memory. Only the structured fields count; text never does.
      if (args.kind === "equipment_replaced") {
        const r = READY[item];
        const mk = r.age.replace("_age_years", "_made_year");
        for (const f of [mk, r.fuel]) { markNeedsConfirming(home, f, `Replaced on ${fmtDate(occurred)}. Add the new label's details to confirm.`, at); reset.push(f); delete home.pending_confirmations?.[f]; }
        if (home.ready_packs?.[item]) { delete home.ready_packs[item]; cleared.push(`ready_pack:${item}`); }
        if (home.decisions?.[r.decision]) { delete home.decisions[r.decision]; cleared.push(`decision:${r.decision}`); }
        logDid(home, `Noted that the ${item === "water_heater" ? "water heater" : "heating"} was replaced on ${fmtDate(occurred)}. Its age now needs confirming.`, at);
      }
      if (args.kind === "moved") {
        reset.push(...expireFacts(home, PLACE_FACTS, occurred, "moved", at));
        for (const k of Object.keys(home.ready_packs || {})) cleared.push(`ready_pack:${k}`);
        home.ready_packs = {};
        for (const id of ["wh_ready", "heat_ready", "reserve_first", "confirm_facts"]) if (home.decisions?.[id]) { delete home.decisions[id]; cleared.push(`decision:${id}`); }
        if (home.usage_profile) cleared.push("usage_profile");
        home.usage_profile = null;
        home.moved_on = occurred;
        if (Object.keys(home.pending_confirmations || {}).length) cleared.push("pending_confirmations");
        home.pending_confirmations = {};
        logDid(home, `Noted a move on ${fmtDate(occurred)}. Facts about the old home are kept but marked expired.`, at);
      }
      if (args.kind === "fact_observed" && args.item === "panel") { markNeedsConfirming(home, "panel_amperage", `Panel work noted on ${fmtDate(occurred)}. Confirm the new size.`, at); reset.push("panel_amperage"); }
      // Ask first: a different value never overwrites a usable fact; it becomes a question for the family.
      const { applied, conflicts, pending } = applyFacts(home, offered, { source: "agent_reported", observedOn: occurred, now: at, source_detail: `record_event ${event.id}`, via: args.kind });
      if (args.kind === "bill_arrived") logDid(home, `Noted a bill from ${fmtDate(occurred)}.`, at);

      // Safety first. Any hazard: the safety reply ONLY (no product, quote, rebate or deposit content).
      if (emergency) {
        out.safety = safetyReply(hazards);
      } else if (args.kind === "equipment_issue") {
        if (BROKEN[item]) {
          const bf = brokeFlow(toState(home, at, { grants: [...g] }), item, null, at, { table, home: ctxOf(home, at) });
          out.safety = { level: "check", message: bf.title, steps: bf.safety };
          if (canRead) { // the rest is built from home facts
            out.next_steps = bf.steps;
            if (bf.landlord_note) out.landlord_note = bf.landlord_note;
            if (bf.pack) out.ready_pack = item;
            if (bf.prepared_at) out.prepared_on = isoDay(bf.prepared_at);
            if (bf.warnings?.length) out.warnings = bf.warnings.map(warningOut);
          }
        } else {
          out.safety = { level: "check", message: "Safety first.", steps: [BROKEN.water_heater.safety[0], ...BROKEN.power.safety] };
          out.ask = "Which part of the home is it? Call again with item: water_heater, heating, cooling or power.";
        }
      } else if (args.kind === "outage") {
        out.tips = BROKEN.power.safety;
      }

      saveHome(dir, home);
      const after = W(home, at);
      const newNeeds = after.needs.filter((n) => !before.has(n.id));
      Object.assign(out, {
        stored: true, event_id: event.id, facts_applied: applied,
        conflicts: conflicts.map((c) => ({ field: c.field, reason: c.reason, kept_source: c.kept_source, ...(mayRead(c.field) ? { kept: c.kept } : {}) })),
        ...(pending.length ? { asked_family: pending.map((f) => ({ field: f, question_id: `confirm_change_${f}`, note: "Not changed. The family will be asked which value is right." })) } : {}),
        ...(replaced.length ? { replaced: replaced.map((r) => ({ field: r.field, was_source: r.was_source, ...(mayRead(r.field) ? { was: r.was } : {}) })) } : {}),
        ...(reset.length ? { reset: reset.map((f) => ({ field: f, now: args.kind === "moved" ? "expired" : "needs_confirming" })) } : {}),
        ...(cleared.length ? { cleared } : {}),
        ...(errors.length ? { errors } : {}),
        ...(canRead ? { new_needs: newNeeds.map((n) => ({ id: n.id, kind: n.kind, title: n.title })) } : { new_needs_count: newNeeds.length }),
      });
      return out;
    },

    record_decision({ id, answer }) {
      const at = now(), home = load();
      const w = W(home, at);
      const need = w.needs.find((n) => n.id === id);
      if (!need) return { error: "No open item has that id. Call what_needs_attention for the current list." };
      if (need.kind === "confirm_change") {
        const field = id.slice("confirm_change_".length);
        if (answer === "yes") return { error: "Answer keep (the current value) or use_new (the new value), or not_now." };
        if (answer === "not_now") {
          home.decisions = { ...(home.decisions || {}), [id]: { answer, at: at.toISOString() } };
          saveHome(dir, home);
          return { next_steps: ["I'll keep using the current value and ask again in 30 days."], snoozed_until: addDays(isoDay(at), SNOOZE_DAYS) };
        }
        resolvePending(home, field, answer, at);
        delete home.decisions?.[id];
        logDid(home, answer === "use_new" ? `You chose the new value for your ${FACT_LABEL[field]}.` : `You kept your current ${FACT_LABEL[field]}.`, at);
        saveHome(dir, home);
        return { next_steps: [answer === "use_new" ? `Updated your ${FACT_LABEL[field]}.` : `Kept your ${FACT_LABEL[field]} as it was.`], fact_updated: answer === "use_new", utility_changed: false };
      }
      if (answer === "keep" || answer === "use_new") return { error: "keep and use_new are only for questions about a changed fact. Answer yes or not_now." };
      if (need.kind === "safety") {
        if (answer === "not_now") return { next_steps: ["This is a safety item, so it stays until it's handled.", ...need.steps], snoozed_until: null, still_open: true };
        const ev = home.events.find((e) => `safety_${e.id}` === id);
        ev.resolved_at = at.toISOString();
        logDid(home, "The family said the safety problem is handled.", at);
        saveHome(dir, home);
        return { next_steps: ["Glad everyone is safe. If anything still smells of gas or burning, leave and call 911 or your utility from outside."], still_open: false };
      }
      home.decisions = { ...(home.decisions || {}), [id]: { answer, at: at.toISOString() } };
      if (answer === "not_now") {
        saveHome(dir, home);
        return { next_steps: [], snoozed_until: addDays(isoDay(at), SNOOZE_DAYS) };
      }
      let next_steps = [];
      if (id === "wh_ready" || id === "heat_ready") {
        const item = id === "wh_ready" ? "water_heater" : "heating";
        const pack = readyPack(toState(home, at, { grants: [] }), item, { today: at, table, home: ctxOf(home, at) });
        home.ready_packs = { ...(home.ready_packs || {}), [item]: pack };
        logDid(home, `Made your ${item === "water_heater" ? "water heater" : "heating"} ready pack.`, at);
        next_steps = ["Your ready pack is saved. Call get_ready_pack to show it.", "Nothing needs to happen today. If the unit fails, the pack is ready."];
      } else if (id.startsWith("switch_")) {
        const plan = id.slice("switch_".length);
        logDid(home, `Gave you the steps to move to ${plan} in your utility account.`, at);
        next_steps = switchSteps(plan);
      } else if (id === "confirm_facts") {
        next_steps = ["Send a recent bill or a label photo, or tell me the values (record_event, kind fact_observed, with facts). I'll ask again in a week if I still can't confirm them."];
      } else {
        next_steps = ["Noted."];
      }
      saveHome(dir, home);
      return { next_steps, utility_changed: false };
    },
  };

  function call(name, args) {
    const tool = tools.find((t) => t.name === name);
    if (!tool) {
      if (TOOLS.some((t) => t.name === name)) return { ok: false, error: "This connection doesn't have permission for that tool. The family grants it when they start Wayfinder." };
      throw new InvalidParams("Unknown tool.");
    }
    const a = checkArgs(tool, args);
    let data;
    try { data = handlers[name](a); }
    catch (e) { if (e.userFacing) return { ok: false, error: e.message }; throw e; }
    if (data && data.error) return { ok: false, error: data.error };
    return { ok: true, data };
  }

  return { tools: tools.map(({ name, description, inputSchema, annotations }) => ({ name, description, inputSchema, annotations })), call };
}
