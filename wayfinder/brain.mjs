// Wayfinder: the agent's own review. Runs in code every time something changes, with no chat.
// Turns what it knows into: what it did, what needs the homeowner (yes/no), and what it's watching.
// No LLM in this file.
import { contractorKit, estimatePanelLoad, TRADE, DEPOSIT_RULE_CA } from "./rules.mjs";
import { incentiveLines, reservationWarnings, fmtDate, MAX_AGE_DAYS } from "./incentives.mjs";

export const SOURCES = {
  water_heater_age: { url: "https://www.energystar.gov/products/ask-the-experts/when-should-you-replace-your-water-heater", text: "ENERGY STAR suggests planning a replacement once a water heater is over 10 years old, before it becomes an emergency." },
  // ENERGY STAR "When is it time to replace?", retrieved 2026-12-03: "Your furnace or boiler is more than 15 years old." /
  // "Your heat pump or air conditioner is more than 10 years old."
  furnace_age: { url: "https://www.energystar.gov/saveathome/heating-cooling/replace", text: "ENERGY STAR says to consider replacing a furnace or boiler that is more than 15 years old." },
  heat_pump_age: { url: "https://www.energystar.gov/saveathome/heating-cooling/replace", text: "ENERGY STAR says to consider replacing a heat pump that is more than 10 years old." },
  // DOE Energy Saver, retrieved 2026-12-03.
  hpwh_space: { url: "https://www.energy.gov/energysaver/heat-pump-water-heaters", text: "Heat pump water heaters need a spot that stays between 40°F and 90°F all year, with at least 1,000 cubic feet of air space around the unit." },
  // ACEEE 2024 California field study of plug-in units, retrieved 2026-12-03.
  plug_in_hpwh: { url: "https://www.aceee.org/sites/default/files/proceedings/ssb24/pdfs/Retrofit%20Market%20Decarbonization%20with%20Plug-In%20HPWHs%20-%20California-wide%20Field%20Study%20Results%20and%20Market%20Commercialization%20Recommendations.pdf", text: "A 120 V plug-in heat pump water heater can use an existing 15 A outlet and share the circuit, so it often avoids a panel upgrade. A standard 240 V unit needs its own 30 A circuit. Plug-in units refill hot water more slowly, so a plumber may suggest a bigger tank." },
};
const DAY = 864e5;
const PLAN_LABEL = { "E-1": "E-1 (tiered)", "E-TOU-C": "E-TOU-C", "E-TOU-D": "E-TOU-D", "EV2-A": "EV2-A", "E-ELEC": "E-ELEC" };
const SNOOZE_DAYS = 30;

// What the agent should run on its own right now (the page executes these, then calls review again).
export function pendingWork(state) {
  const work = [];
  const u = state.tool.usage_profile;
  const rc = state.tool.rate_comparison;
  const plan = state.fields.rate_plan?.value || null;
  if (u?.buckets && (!rc || rc._usage_to !== u.to || rc._plan !== plan || rc._territory !== (state.fields.baseline_territory?.value || null))) work.push("compare_rates");
  return work;
}

function answered(state, id, now) {
  const d = state.tool.decisions?.[id];
  if (!d) return null;
  if (d.answer === "no" && now - Date.parse(d.at) > SNOOZE_DAYS * 864e5) return null; // ask again after a snooze
  return d;
}

export function review(state, now = Date.now(), opts = {}) {
  const table = opts.table; // optional incentive table (tests); defaults to incentives.mjs PROGRAMS
  const f = (k) => state.fields[k]?.value;
  const needs = [], watch = [], did = [...(state.tool.agent_log || [])].reverse();
  const u = state.tool.usage_profile, rc = state.tool.rate_comparison;
  const renter = f("owns_home") === false || f("home_type") === "rental";
  const need = (n) => { if (!answered(state, n.id, now)) needs.push(n); };

  // 1. Usage and rates
  if (!u) {
    need({ id: "connect_usage", title: "Let me check your rate plan with your real usage", why: "Download your usage file from your utility account and add it here. I'll price every plan on your actual usage right away.", yes: { label: "Add usage file", action: "pick_file" }, no: { label: "Not now" }, help: "download" });
  } else if (!u.buckets) {
    need({ id: "reupload_usage", title: "Add your usage file again", why: "I've learned to compare rate plans since you last added it, and I need the file once more to do that.", yes: { label: "Add usage file", action: "pick_file" }, no: { label: "Not now" } });
  } else if (rc && rc.supported) {
    const best = rc.plans.find((p) => p.id === rc.best_eligible);
    const period = rc.period.full_year ? "a year" : `your ${rc.period.days} days of data`;
    const rateSrc = best.source;
    const basis = " Based on published PG&E rates effective June 1, 2026, checked December 2, 2026.";
    const short = rc.period.days < 180 ? ` This uses only ${rc.period.days} days of your data, so summer or winter could change the answer.` : "";
    if (!rc.current_plan) {
      need({ id: "which_plan", kind: "choice", title: "Which rate plan are you on?", why: `Then I can tell you exactly what switching would save. It's printed on your bill, or add a bill photo and I'll read it. Right now ${PLAN_LABEL[best.id]} looks cheapest for you.${short}${basis}`, source: rateSrc, choices: Object.keys(PLAN_LABEL), yes: { label: "Add bill photo", action: "pick_file" }, no: { label: "Not sure" } });
    } else if (rc.worth_switching && rc.best_eligible !== rc.current_plan) {
      const amt = rc.saving_annual ?? rc.saving_vs_current;
      need({ id: `switch_${rc.best_eligible}`, title: `Switch to ${PLAN_LABEL[rc.best_eligible]} and save about $${amt}${rc.saving_annual ? " a year" : ` over ${period}`}?`, why: `I priced your own usage on every plan. ${PLAN_LABEL[rc.current_plan]} would cost $${rc.plans.find((p) => p.id === rc.current_plan).cost} and ${PLAN_LABEL[rc.best_eligible]} $${best.cost} over ${period}. You make the switch in your utility account; I'll walk you through it.${short}${basis}`, source: rateSrc, yes: { label: "Yes, show me how", action: "switch_steps", plan: rc.best_eligible }, no: { label: "Stay on my plan" } });
    } else {
      watch.push({ text: `Your rate plan. ${PLAN_LABEL[rc.current_plan]} is already your best option; I'll check again when you add newer usage.${short}${basis}`, source: rateSrc });
    }
    const cheaperLocked = rc.plans.filter((p) => !p.eligible && p.cost < (rc.plans.find((x) => x.id === rc.current_plan) || best).cost);
    if (cheaperLocked.length) {
      const c = cheaperLocked[0], base = rc.plans.find((x) => x.id === rc.current_plan) || best;
      watch.push({ text: `If you get an EV, home battery or heat pump, ${PLAN_LABEL[c.id]} becomes an option and would cost about $${base.cost - c.cost} less over ${period} than ${rc.current_plan ? `your ${PLAN_LABEL[rc.current_plan]}` : PLAN_LABEL[best.id]}.${basis}`, source: c.source });
    }
  } else if (rc && !rc.supported) {
    watch.push({ text: rc.reason });
  }

  // 2. Equipment: ready before it breaks
  if (renter) {
    watch.push({ text: "Your water heater and heating belong to your landlord. If one breaks, I can draft the message to them." });
  } else {
    const wh = f("water_heater_age_years");
    if (wh == null) {
      need({ id: "wh_photo", title: "Add a photo of your water heater label", why: "I'll read its age and fuel. That's how I get you ready before it breaks, instead of rushing when it fails.", yes: { label: "Add photo", action: "pick_file" }, no: { label: "Not now" } });
    } else if (wh >= READY.water_heater.years(state)) {
      if (state.tool.ready_packs?.water_heater) watch.push({ text: `Your water heater, about ${wh} years old. Your ready pack is saved; "Something broke" opens it.` });
      else need({ id: "wh_ready", title: `Your water heater is about ${wh} years old. Get ready before it breaks?`, why: `${SOURCES.water_heater_age.text} I'll make a ready pack now: a quote request, the checks to do and the rebate status, so if it fails it's one decision, not a week of calls.`, source: SOURCES.water_heater_age.url, yes: { label: "Yes, get me ready", action: "ready_pack", item: "water_heater", age: wh }, no: { label: "Not now" } });
    } else {
      watch.push({ text: `Your water heater, about ${wh} years old. I'll start getting you ready when it reaches 10.` });
    }
    // Furnace path: mirrors the water heater. Threshold from ENERGY STAR (see SOURCES).
    const ht = f("heating_age_years"), hf = f("heating_fuel");
    if (ht != null && hf !== "none") {
      const t = heatingThreshold(hf), name = heatingName(hf);
      if (ht >= t.years) {
        if (state.tool.ready_packs?.heating) watch.push({ text: `Your ${name}, about ${ht} years old. Your ready pack is saved; "Something broke" opens it.` });
        else need({ id: "heat_ready", title: `Your ${name} is about ${ht} years old. Get ready before it breaks?`, why: `${t.source.text} I'll make a ready pack now: a quote request with two options, the checks to do and the rebate status.`, source: t.source.url, yes: { label: "Yes, get me ready", action: "ready_pack", item: "heating", age: ht }, no: { label: "Not now" } });
      } else {
        watch.push({ text: `Your ${name}, about ${ht} years old. I'll start getting you ready when it reaches ${t.years}.` });
      }
    }

    // Incentive watch: only for items the family is getting ready for.
    const active = ["water_heater", "heating"].filter((i) => isGettingReady(state, i, now));
    if (active.length) {
      const lines = [...new Map(active.flatMap((i) => incentiveLines(i, now, table, opts.home)).map((x) => [x.id, x])).values()];
      const live = lines.filter((x) => x.status !== "closed"), ended = lines.filter((x) => x.status === "closed");
      for (const x of live) watch.push({ text: `Rebate watch: ${x.line}`, source: x.source_url });
      if (ended.length) watch.push({ text: `Ended, so I won't count them: ${ended.map((x) => x.name).join("; ")}.` });
      if (lines.some((x) => x.stale)) watch.push({ text: `Some rebate checks are more than ${MAX_AGE_DAYS} days old. I show no money for those until they're checked again.` });
      // Ask for attention only once they've chosen to get ready (a saved pack); before that it's just watched.
      const packed = active.filter((i) => state.tool.ready_packs?.[i]);
      const warn = [...new Map(packed.flatMap((i) => reservationWarnings(i, now, table, { home: opts.home })).map((w) => [w.id, w])).values()][0];
      if (warn) need({ id: "reserve_first", title: "Before anyone installs: get the rebate reservation approved first", why: `${warn.text} If you might qualify by income, ask your installer to reserve it now. Status: ${warn.status === "waitlisted" ? "waitlist only" : warn.status}, checked ${fmtDate(warn.last_checked)}.`, source: warn.source_url, yes: { label: "Got it", action: "ack" }, no: { label: "Not now" } });
    }
  }

  const headline = needs.length === 0
    ? (did.length ? "All caught up. Nothing needs you right now." : "Add your data and I'll get to work.")
    : `${needs.length} thing${needs.length > 1 ? "s" : ""} need${needs.length > 1 ? "" : "s"} you.`;
  return { headline, needs, did, watch };
}

// ---------------------------------------------------------------- ready before it breaks
const LIKE = { gas: "gas", propane: "propane", electric_resistance: "electric" };
export function heatingThreshold(fuel) {
  return fuel === "heat_pump" ? { years: 10, source: SOURCES.heat_pump_age } : { years: 15, source: SOURCES.furnace_age };
}
export function heatingName(fuel) {
  return fuel === "heat_pump" ? "heat pump" : fuel === "gas" || fuel === "propane" ? "furnace" : "heating system";
}
export const READY = {
  water_heater: {
    label: "Water heater", age: "water_heater_age_years", fuel: "water_heater_fuel", decision: "wh_ready", hp: "hpwh", trade: TRADE.hpwh,
    years: () => 10, source: () => SOURCES.water_heater_age,
    options(fuel) {
      const hp = "A heat pump water heater (a standard 240 V model, or a 120 V plug-in model if it fits)";
      if (fuel === "heat_pump") return { same: "A new heat pump water heater", heat_pump: null };
      return { same: LIKE[fuel] ? `A new ${LIKE[fuel]} water heater, the same type I have now` : "The same type of water heater I have now", heat_pump: hp };
    },
  },
  heating: {
    label: "Furnace or heating", age: "heating_age_years", fuel: "heating_fuel", decision: "heat_ready", hp: "heat_pump", trade: TRADE.heat_pump,
    years: (state) => heatingThreshold(state.fields.heating_fuel?.value).years, source: (state) => heatingThreshold(state.fields.heating_fuel?.value).source,
    options(fuel) {
      const hp = "A heat pump for heating and cooling";
      if (fuel === "heat_pump") return { same: "A new heat pump", heat_pump: null };
      return { same: LIKE[fuel] ? `A new ${LIKE[fuel]} furnace, the same type I have now` : "The same type of heating system I have now", heat_pump: hp };
    },
  },
};

function isGettingReady(state, item, now) {
  if (state.tool.ready_packs?.[item]) return true;
  const r = READY[item], age = state.fields[r.age]?.value;
  return age != null && age >= r.years(state) && !(state.tool.decisions?.[r.decision]?.answer === "no" && now - Date.parse(state.tool.decisions[r.decision].at) <= SNOOZE_DAYS * DAY);
}

const FROM = { stated_by_homeowner: "you told me", read_from_photo: "read from your label photo", inferred: "estimated from the serial number, please check", retrieved_from_tool: "from a tool" };

function packChecks(state, item) {
  const f = (k) => state.fields[k]?.value;
  const checks = [];
  const panel = f("panel_amperage");
  const fit = (measure) => { try { return estimatePanelLoad(state, { intended_measures: [measure] }); } catch { return null; } };
  if (item === "water_heater") {
    checks.push({ topic: "Space", text: SOURCES.hpwh_space.text + " Measure the room, or ask the installer to.", source: SOURCES.hpwh_space.url });
    const r = panel ? fit("hpwh") : null;
    if (r) {
      const room = r.primary === "measured" ? r.measured.headroom_amps : r.headroom_after_plan_amps;
      const fits = r.primary === "measured" ? r.measured.fits : r.fits;
      checks.push({ topic: "Panel", text: fits ? `Your ${panel} A panel looks like it has room for a 240 V heat pump water heater (about ${room} A left, rough estimate). An electrician must confirm.` : `A 240 V heat pump water heater may not fit your ${panel} A panel (rough estimate). Ask about a 120 V plug-in model first. An electrician must confirm.`, source: null });
    } else {
      checks.push({ topic: "Panel", text: "Find the amp rating on your main breaker (for example 100 A) and add a photo. It tells us if a 240 V unit fits.", source: null });
    }
    checks.push({ topic: "120 V plug-in option", text: SOURCES.plug_in_hpwh.text, source: SOURCES.plug_in_hpwh.url });
  } else {
    const r = panel ? fit("heat_pump") : null;
    if (r) {
      const room = r.primary === "measured" ? r.measured.headroom_amps : r.headroom_after_plan_amps;
      const fits = r.primary === "measured" ? r.measured.fits : r.fits;
      checks.push({ topic: "Panel", text: fits ? `Your ${panel} A panel looks like it has room for a heat pump (about ${room} A left, rough estimate). An electrician must confirm.` : `A heat pump may not fit your ${panel} A panel without changes (rough estimate). Ask each installer about the electrical work, and get it in the quote.`, source: null });
    } else {
      checks.push({ topic: "Panel", text: "Find the amp rating on your main breaker (for example 100 A) and add a photo. It tells us if a heat pump fits.", source: null });
    }
    checks.push({ topic: "Space", text: "I don't have a checked source on space needs for heat pumps. Ask each installer where the indoor and outdoor parts would go.", source: null });
  }
  return checks;
}

// The ready pack: one card the family keeps. Built in code from facts, sources and the incentive table.
export function readyPack(state, item, opts = {}) {
  const r = READY[item];
  if (!r) throw new Error("Ready packs exist for the water heater and heating only.");
  const f = (k) => state.fields[k]?.value;
  if (f("owns_home") === false || f("home_type") === "rental") throw new Error("This belongs to your landlord. If it breaks, I can draft the message to them.");
  const today = opts.today ?? new Date();
  const age = f(r.age), fuel = f(r.fuel);
  const o = r.options(fuel);
  const what = item === "water_heater" ? "water heater" : heatingName(fuel);
  const kit = contractorKit(state, { planning: true, measures: [r.hp], age, compare: o.heat_pump ? { what, same: o.same, heat_pump: o.heat_pump } : null });
  const zip = f("zip") || "";
  const inCA = !zip || /^9[0-6]\d{3}$/.test(zip);
  const src = r.source(state);
  return {
    item, label: r.label, made_at: new Date(today).toISOString(),
    equipment: { what, age: age ?? null, age_from: age != null ? FROM[state.fields[r.age].provenance] || "" : null, fuel: fuel ?? "unknown", ready_at_years: r.years(state), ready_source: src.url },
    options: [o.same, o.heat_pump].filter(Boolean),
    quote_request: kit.quote_request,
    license: `${r.trade.license} license (${r.trade.trade}). Check the number yourself on the state license site.`,
    license_check_url: "https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/CheckLicense.aspx",
    deposit_rule: inCA ? DEPOSIT_RULE_CA.text : null,
    deposit_source: inCA ? DEPOSIT_RULE_CA.url : null,
    checks: packChecks(state, item),
    incentives: incentiveLines(item, today, opts.table, opts.home),
    warnings: reservationWarnings(item, today, opts.table, { home: opts.home }),
    questions: kit.questions,
    rule: "Wayfinder doesn't rank or recommend companies. Money lines come only from programs it has checked, with dates.",
  };
}
// Incentive lines depend on today's date (the 14-day money rule), so recompute them whenever a pack is shown.
export function freshPack(pack, today = new Date(), opts = {}) {
  return { ...pack, incentives: incentiveLines(pack.item, today, opts.table, opts.home), warnings: reservationWarnings(pack.item, today, opts.table, opts) };
}
export function saveReadyPack(state, pack) {
  state.tool.ready_packs = { ...(state.tool.ready_packs || {}), [pack.item]: pack };
  return pack;
}

export function logDid(state, text, at = new Date().toISOString()) {
  state.tool.agent_log = [...(state.tool.agent_log || []), { text, at }].slice(-30);
}
export function decide(state, id, answer, at = new Date().toISOString()) {
  state.tool.decisions = { ...(state.tool.decisions || {}), [id]: { answer, at } };
}

// "It broke": safety first, then what was already prepared. Deterministic; no LLM.
const GAS = "If you smell gas, leave the house now and call 911 or your utility's emergency line from outside. Don't flip switches.";
export const BROKEN = {
  water_heater: {
    label: "Water heater", measures: ["replace_water_heater", "hpwh"], decision: "wh_ready", age: "water_heater_age_years",
    safety: [GAS, "If it's leaking, turn off the cold-water valve on the pipe going into the top of the tank.", "Turn the unit off: the breaker for an electric heater, or the gas control to OFF for a gas heater."],
  },
  heating: {
    label: "Furnace or heating", measures: ["replace_furnace", "heat_pump"], decision: "heat_ready", age: "heating_age_years",
    safety: [GAS, "Never heat the home with an oven, stove, grill or outdoor heater. They can cause carbon monoxide poisoning.", "In freezing weather, open the cabinet doors under sinks so pipes don't freeze."],
  },
  cooling: {
    label: "Air conditioning", measures: ["replace_ac", "heat_pump"],
    safety: ["In extreme heat, move to a cooler place: a cooler room, a friend's home or a public cooling center.", "Drink water, and check on older family members and neighbors."],
  },
  power: {
    label: "Power or electrical", measures: [],
    safety: ["Check your utility's outage map first. If the whole street is out, it's not your home.", "If a breaker keeps tripping or you smell burning, leave it off and call a licensed electrician.", "Never run a generator indoors or in a garage."],
  },
};

export function brokeFlow(state, item, kitFn, today = new Date(), opts = {}) {
  const b = BROKEN[item];
  if (!b) throw new Error("Unknown item");
  const f = (k) => state.fields[k]?.value;
  const renter = f("owns_home") === false || f("home_type") === "rental";
  const out = { item, title: `${b.label}: here's what to do`, safety: b.safety, renter, steps: [] };
  const age = b.age ? f(b.age) : null;
  if (renter) {
    const facts = [age != null ? `It's about ${age} years old.` : null].filter(Boolean).join(" ");
    out.steps = ["Tell your landlord in writing today, and keep a copy.", "Ask when someone will come, and write down the answer.", "Take a photo of the problem in case you need it later."];
    out.landlord_note = `Hi, the ${b.label.toLowerCase()} at my unit stopped working today. ${facts} Could you send someone to fix it as soon as possible? Please let me know when to expect them. Thank you.`.replace(/\s+/g, " ").trim();
    return out;
  }
  if (item === "power") {
    out.steps = ["If only your home is out, check the main breaker in your panel.", "If the problem continues, call a licensed electrician (California license class C-10)."];
    return out;
  }
  const prepared = b.decision ? state.tool.decisions?.[b.decision] : null;
  if (prepared?.answer === "yes") out.prepared_at = prepared.at;
  // The saved ready pack comes first, right after the safety steps.
  const pack = state.tool.ready_packs?.[item];
  if (pack) {
    out.pack = freshPack(pack, today, { emergency: true, table: opts.table, home: opts.home });
    out.prepared_at = out.prepared_at || pack.made_at;
    out.warnings = out.pack.warnings;
  } else if (READY[item]) {
    out.warnings = reservationWarnings(item, today, opts.table, { emergency: true, home: opts.home });
  }
  out.steps = [
    pack ? "Your ready pack is below. Send its quote request to 2 installers today and say it's urgent." : "Ask each installer for two prices: the same type of unit, and a heat pump. Ask how many days each one takes.",
    "Get at least 2 quotes if you can, even in a rush. Check each license number yourself.",
    DEPOSIT_RULE_CA.text,
  ];
  const r = READY[item];
  let compare = null;
  if (r) {
    const fuel = f(r.fuel), o = r.options(fuel);
    if (o.heat_pump) compare = { what: item === "water_heater" ? "water heater" : heatingName(fuel), same: o.same, heat_pump: o.heat_pump };
  }
  if (kitFn) out.kit = kitFn(state, { planning: true, emergency: true, measures: b.measures, age, compare });
  return out;
}
