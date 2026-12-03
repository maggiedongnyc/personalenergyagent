// Wayfinder: the agent's own review. Runs in code every time something changes, with no chat.
// Turns what it knows into: what it did, what needs the homeowner (yes/no), and what it's watching.
// No LLM in this file.

export const SOURCES = {
  water_heater_age: { url: "https://www.energystar.gov/products/ask-the-experts/when-should-you-replace-your-water-heater", text: "ENERGY STAR suggests planning a replacement once a water heater is over 10 years old, before it becomes an emergency." },
};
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

export function review(state, now = Date.now()) {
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
    if (!rc.current_plan) {
      need({ id: "which_plan", kind: "choice", title: "Which rate plan are you on?", why: `Then I can tell you exactly what switching would save. It's printed on your bill, or add a bill photo and I'll read it. Right now ${PLAN_LABEL[best.id]} looks cheapest for you.`, choices: Object.keys(PLAN_LABEL), yes: { label: "Add bill photo", action: "pick_file" }, no: { label: "Not sure" } });
    } else if (rc.worth_switching && rc.best_eligible !== rc.current_plan) {
      const amt = rc.saving_annual ?? rc.saving_vs_current;
      need({ id: `switch_${rc.best_eligible}`, title: `Switch to ${PLAN_LABEL[rc.best_eligible]} and save about $${amt}${rc.saving_annual ? " a year" : ` over ${period}`}?`, why: `I priced your own usage on every plan. ${PLAN_LABEL[rc.current_plan]} would cost $${rc.plans.find((p) => p.id === rc.current_plan).cost} and ${PLAN_LABEL[rc.best_eligible]} $${best.cost} over ${period}. You make the switch in your utility account; I'll walk you through it.`, yes: { label: "Yes, show me how", action: "switch_steps", plan: rc.best_eligible }, no: { label: "Stay on my plan" } });
    } else {
      watch.push({ text: `Your rate plan. ${PLAN_LABEL[rc.current_plan]} is already your best option; I'll check again when you add newer usage.` });
    }
    const cheaperLocked = rc.plans.filter((p) => !p.eligible && p.cost < (rc.plans.find((x) => x.id === rc.current_plan) || best).cost);
    if (cheaperLocked.length) {
      const c = cheaperLocked[0], base = rc.plans.find((x) => x.id === rc.current_plan) || best;
      watch.push({ text: `If you get an EV, home battery or heat pump, ${PLAN_LABEL[c.id]} becomes an option and would cost about $${base.cost - c.cost} less over ${period}.` });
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
    } else if (wh >= 10) {
      need({ id: "wh_ready", title: `Your water heater is about ${wh} years old. Get ready before it breaks?`, why: `${SOURCES.water_heater_age.text} I'll prepare a quote request and the questions to ask now, so if it fails it's one decision, not a week of calls.`, source: SOURCES.water_heater_age.url, yes: { label: "Yes, get me ready", action: "readiness_kit", measure: f("water_heater_fuel") === "gas" || !f("water_heater_fuel") ? "hpwh" : "hpwh", age: wh }, no: { label: "Not now" } });
    } else {
      watch.push({ text: `Your water heater, about ${wh} years old. I'll start getting you ready when it reaches 10.` });
    }
    const ht = f("heating_age_years");
    if (ht != null) watch.push({ text: `Your heating system, about ${ht} years old.` });
  }

  const headline = needs.length === 0
    ? (did.length ? "All caught up. Nothing needs you right now." : "Add your data and I'll get to work.")
    : `${needs.length} thing${needs.length > 1 ? "s" : ""} need${needs.length > 1 ? "" : "s"} you.`;
  return { headline, needs, did, watch };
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
    label: "Water heater", measures: ["replace_like_for_like", "hpwh"], decision: "wh_ready", age: "water_heater_age_years",
    safety: [GAS, "If it's leaking, turn off the cold-water valve on the pipe going into the top of the tank.", "Turn the unit off: the breaker for an electric heater, or the gas control to OFF for a gas heater."],
  },
  heating: {
    label: "Furnace or heating", measures: ["replace_like_for_like", "heat_pump"], age: "heating_age_years",
    safety: [GAS, "Never heat the home with an oven, stove, grill or outdoor heater. They can cause carbon monoxide poisoning.", "In freezing weather, open the cabinet doors under sinks so pipes don't freeze."],
  },
  cooling: {
    label: "Air conditioning", measures: ["replace_like_for_like", "heat_pump"],
    safety: ["In extreme heat, move to a cooler place: a cooler room, a friend's home or a public cooling center.", "Drink water, and check on older family members and neighbors."],
  },
  power: {
    label: "Power or electrical", measures: [],
    safety: ["Check your utility's outage map first. If the whole street is out, it's not your home.", "If a breaker keeps tripping or you smell burning, leave it off and call a licensed electrician.", "Never run a generator indoors or in a garage."],
  },
};

export function brokeFlow(state, item, kitFn) {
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
  out.steps = [
    "Ask each installer for two prices: the same type of unit, and a heat pump. Ask how many days each one takes.",
    "Get at least 2 quotes if you can, even in a rush. Check each license number yourself.",
    "In California, a deposit can't be more than $1,000 or 10% of the price, whichever is less.",
  ];
  if (kitFn) out.kit = kitFn(state, { planning: true, emergency: true, measures: b.measures, age });
  return out;
}
