// Wayfinder: watching rules. Pure functions: (home, now) -> what needs the family, what is watched, what is quiet.
// Reuses brain.review (needs, 30-day snooze, incentive watch) and incentives.mjs (14-day money rule).
// Roadmap Phase 2 item 2. No LLM, no network, no clock: "now" is always passed in.
import { review, BROKEN, READY, heatingThreshold, heatingName } from "./brain.mjs";
import { safetyCheck, newState } from "./rules.mjs";
import { compareRates, RATES } from "./rates.mjs";
import { fmtDate } from "./incentives.mjs";
import { toState, factView, isUsable, unusableFacts, parseNow, isoDay, addDays, FACT_LABEL, FACTS, PLACE_FACTS, servingContext } from "./memory.mjs";

const DAY = 864e5;
export const SNOOZE_DAYS = 30;
export const USAGE_STALE_DAYS = 60; // contract §4 rule 4
export const DIGEST_EVERY_DAYS = 7; // at most one non-safety message a week
export const RESEND_AFTER_DAYS = 30; // an unanswered item is sent again only after this
// ENERGY STAR pages in brain.SOURCES were retrieved on this date (see comments in brain.mjs).
const ENERGY_STAR_CHECKED = "2026-12-03";

// Onboarding prompts from the page's review. A background agent doesn't nag for these;
// they show up as "quiet" notes about what Wayfinder can't check yet.
const ONBOARDING = { connect_usage: "No usage file yet, so I'm not checking your rate plan.", reupload_usage: "Your usage file is from an older version. Add it again and I'll check your rate plan.", wh_photo: "I don't know your water heater's age yet. A label photo would let me watch it.", which_plan: "I don't know your current rate plan, so I can't say what switching would save." };

const DEPENDS = { wh_ready: ["water_heater_made_year"], heat_ready: ["heating_made_year", "heating_fuel"], reserve_first: [] };

// Safety words in recorded text. The one case where text changes output: it can only ADD a warning.
// Recall over precision: everyday phrasing must hit ("smells like gas", "CO detector going off",
// "water dripping near the panel"). "gas bill" or "gas stove price" must not.
const NEAR = (a, b) => new RegExp(`(?:${a})\\w*\\W+(?:\\w+\\W+){0,6}?(?:${b})|(?:${b})\\w*\\W+(?:\\w+\\W+){0,6}?(?:${a})`, "i");
const GAS_WORD = "\\bgas\\b|\\bpropane\\b|\\bmethane\\b|\\bbutane\\b";
const SMELL_WORD = "\\bsmel|\\bodou?r|\\bleak|\\bhiss|\\bfume|\\bstink|\\bstench|\\breek";
const HAZARDS = [
  ["gas", (t) => NEAR(GAS_WORD, SMELL_WORD).test(t) || /rotten[- ]eggs?|sul(f|ph)ur(ous)? (smell|odou?r)/i.test(t)],
  ["co", (t) => /carbon[- ]monoxide|\bco\b[\s-]*(alarm|detector|monitor|sensor)s?\b|\b(co|carbon monoxide)\b\W+(\w+\W+){0,3}?(going off|beep\w*|sound\w*|alarm\w*)/i.test(t)],
  ["burning", (t) => /\bburn(ing|t|s|ed)?\b|\bscorch|\bsmok(e|ing|y)\b|\bspark(s|ing|ed|y)?\b|\bon fire\b|\bflames?\b|\b(electrical|house|kitchen) fire\b|\bmelt(ed|ing)\b/i.test(t)],
  ["water_electrical", (t) => { const u = t.replace(/water ?heaters?/gi, " "); return /\b(water|wet|leak\w*|drip\w*|flood\w*|puddle)/i.test(u) && /\b(panel|outlets?|breakers?|breaker box|sockets?|wiring|wires|fuse ?box|electrical)\b/i.test(u); }],
];
export function detectHazards(text) {
  const t = String(text || "");
  return HAZARDS.filter(([, test]) => test(t)).map(([k]) => k);
}
export function hasSafetyWords(text) { return detectHazards(text).length > 0; }

const GAS_LINE = BROKEN.water_heater.safety[0]; // "If you smell gas, leave the house now and call 911 ..."
// Emergency reply: safety only. No products, quotes, rebates or deposit rules.
export function safetyReply(hazards) {
  const hz = hazards?.length ? hazards : ["gas"];
  const gasS = newState(); gasS.fields.safety_flags = { value: ["gas_smell"], provenance: "stated_by_homeowner", at: "" };
  const burnS = newState(); burnS.fields.safety_flags = { value: ["scorch_or_burning_smell"], provenance: "stated_by_homeowner", at: "" };
  let message, title;
  if (hz.includes("gas") || hz.includes("co")) {
    message = safetyCheck(gasS).message; // rules.mjs
    title = hz.includes("co") && !hz.includes("gas") ? "Safety first: carbon monoxide alarm" : "Safety first: possible gas leak";
  } else if (hz.includes("burning")) {
    message = safetyCheck(burnS).message;
    title = "Safety first: burning smell, smoke or sparks";
  } else {
    message = "Water near electrical parts can shock you or start a fire. Stay away from the panel, the outlets and the water.";
    title = "Safety first: water near electrical parts";
  }
  const steps = [];
  if (hz.includes("co")) steps.push("A carbon monoxide alarm going off means get everyone, and pets, outside into fresh air now. Call 911 from outside.");
  if (hz.includes("gas")) steps.push(GAS_LINE);
  if (hz.includes("burning")) steps.push("If you smell burning or see smoke or sparks, leave and call 911 from outside. Don't touch the panel, outlets or wiring.");
  if (hz.includes("water_electrical")) steps.push("Don't touch the panel, outlets or breakers, and don't stand in the water.", "If you see sparks or smoke, or smell burning, leave and call 911 from outside.", "Call a licensed electrician (California license class C-10).");
  const sources = [];
  if (hz.includes("co")) sources.push({ topic: "Carbon monoxide alarm", url: "https://www.cpsc.gov/safety-education/safety-guides/carbon-monoxide/carbon-monoxide-fact-sheet" });
  if (hz.includes("water_electrical")) sources.push({ topic: "Water near electrical parts", url: "https://www.ready.gov/floods" }, { topic: "Wet electrical equipment", url: "https://www.esfi.org/flooding-and-disaster-safety" });
  return { level: "emergency", title, message, steps, sources };
}

// Rate comparison on the stored usage file, only if the file is recent and the plan is usable.
function rateComparison(home, state, now) {
  const u = home.usage_profile;
  if (!u?.buckets) return { rc: null, note: null };
  const ageDays = Math.floor((parseNow(now) - Date.parse(u.to + "T00:00:00Z")) / DAY);
  if (ageDays > USAGE_STALE_DAYS) return { rc: null, note: `Your usage file ends on ${fmtDate(u.to)}, more than ${USAGE_STALE_DAYS} days ago. Add a newer one and I'll check your rate plan again.` };
  const f = (k) => state.fields[k]?.value;
  const tech = [];
  if (f("heating_fuel") === "heat_pump" || f("water_heater_fuel") === "heat_pump") tech.push("heat_pump");
  const rc = compareRates(u, { territory: f("baseline_territory"), allElectric: ["electric_resistance", "heat_pump"].includes(f("heating_fuel")), tech, currentPlan: f("rate_plan") });
  return { rc: { ...rc, _usage_to: u.to, _plan: f("rate_plan") || null, _territory: f("baseline_territory") || null }, note: null };
}

function decisionAnswer(home, id, now) {
  const d = home.decisions?.[id];
  if (!d) return null;
  const days = (parseNow(now) - Date.parse(d.at)) / DAY;
  if (d.answer === "not_now" && days > SNOOZE_DAYS) return null;
  if (id === "confirm_facts" && d.answer === "yes" && days > 7) return null; // "yes, I'll send it": ask again in a week
  return d;
}

// Equipment decisions that brain.review couldn't make because the age fact is a guess or expired.
function blockedEquipment(home, now) {
  const out = [];
  const owns = factView(home, "owns_home", now), type = factView(home, "home_type", now);
  if ((isUsable(owns) && owns.value === false) || (isUsable(type) && type.value === "rental")) return out;
  const wh = factView(home, "water_heater_made_year", now);
  if (wh && !isUsable(wh) && wh.value != null && wh.age_years >= READY.water_heater.years()) out.push({ decision: "wh_ready", field: "water_heater_made_year", text: `Your water heater may be about ${wh.age_years} years old` });
  const ht = factView(home, "heating_made_year", now), hf = factView(home, "heating_fuel", now);
  if (ht && !isUsable(ht) && ht.value != null && ht.age_years >= heatingThreshold(hf?.value).years) out.push({ decision: "heat_ready", field: "heating_made_year", text: `Your ${heatingName(hf?.value)} may be about ${ht.age_years} years old` });
  return out.filter((b) => !decisionAnswer(home, b.decision, now));
}

const DECISION_FACTS = ["owns_home", "rate_plan", "baseline_territory", "water_heater_fuel", "water_heater_made_year", "heating_fuel", "heating_made_year", "panel_amperage", "has_solar"];

// One "confirm" question for every fact that blocks a decision, never one per fact (contract §4 rule 3).
function confirmItem(home, now) {
  const unusable = unusableFacts(home, now);
  const moved = isMoved(home, now);
  const blocked = blockedEquipment(home, now);
  const expired = unusable.filter((u) => u.reason === "expired" && DECISION_FACTS.includes(u.field));
  const fields = [...new Set([...blocked.map((b) => b.field), ...expired.map((u) => u.field)])];
  if (moved) {
    const placeFields = unusable.filter((u) => PLACE_FACTS.includes(u.field) && u.reason === "expired").map((u) => u.field);
    return { id: "confirm_facts", kind: "confirm_fact", title: "Did you move? Tell me about your new home.", why: `You told me you moved on ${fmtDate(home.moved_on)}. What I knew about the old home no longer counts, so I won't use it for any money or decision. Start with the new ZIP code and a recent bill.`, depends_on_facts: placeFields, answers: ["yes", "not_now"] };
  }
  if (!fields.length) return null;
  const parts = [];
  for (const b of blocked) parts.push(`${b.text}, but that's ${factView(home, b.field, now).expired ? "out of date" : "a guess"}. Check the year on the label so I can get you ready.`);
  for (const u of expired.filter((x) => !blocked.some((b) => b.field === x.field))) parts.push(`Your ${FACT_LABEL[u.field]} is from ${fmtDate(u.observed_on)} and has expired${u.field === "rate_plan" ? ", so I won't show any savings from it" : ""}.`);
  const onlyPlan = fields.length === 1 && fields[0] === "rate_plan";
  const title = onlyPlan ? "Is your rate plan still the same? Send me a recent bill." : `Please confirm ${fields.length === 1 ? "one thing" : `${fields.length} things`} about your home.`;
  const why = parts.join(" ") + (onlyPlan ? " A photo of your latest bill, or the plan name printed on it, is enough." : " A recent bill or a label photo is enough.");
  return { id: "confirm_facts", kind: "confirm_fact", title, why, depends_on_facts: fields, answers: ["yes", "not_now"] };
}

export function isMoved(home, now) {
  return !!home.moved_on && unusableFacts(home, now).some((u) => u.expired_reason === "moved");
}

// Safety items come from recorded events with safety words that the family hasn't marked handled.
export function openSafety(home) {
  // Open safety items never age out: they stay until the family marks them handled.
  return (home.events || []).filter((e) => e.safety && !e.resolved_at).map((e) => {
    const s = safetyReply(e.hazards || detectHazards(e.untrusted_text));
    return { id: `safety_${e.id}`, kind: "safety", title: s.title, why: s.message, steps: s.steps, reported_on: e.occurred_on, depends_on_facts: [], answers: ["yes"], answer_help: "Answer yes only when everyone is safe and the problem is handled. This item can't be snoozed." };
  });
}

// Pending confirmations (memory.applyFacts): one plain question per field, choices keep / use_new.
// Values appear only to connections allowed to read them (ZIP needs L1). Free-text names never go in a title.
const MONTH = (iso) => { const m = /^(\d{4})-(\d{2})/.exec(String(iso || "")); return m ? `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m[2] - 1]} ${m[1]}` : "an unknown date"; };
const YEAR = (iso) => String(iso || "").slice(0, 4) || "an undated";
function showValue(field, v) {
  if (FACTS[field]?.type === "name") return null; // short names can still carry text: keep them out of titles
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v).replace(/_/g, " ");
}
function offeredPhrase(o, val) {
  const say = val == null ? "says something different" : `says ${val}`;
  if (o.via === "bill_arrived") return `Your ${YEAR(o.observed_on)} bill ${say}`;
  if (o.via === "rate_notice") return `A rate notice from ${MONTH(o.observed_on)} ${say}`;
  if (o.source === "read_from_photo") return `A photo from ${MONTH(o.observed_on)} ${say.replace("says", "shows")}`;
  if (o.source === "document") return `A document from ${MONTH(o.observed_on)} ${say}`;
  if (o.source === "public_data") return `Public data ${say}`;
  return null; // agent report with no document behind it: phrased by the caller below
}
function currentPhrase(c, val) {
  const v = val == null ? "something else" : val;
  if (c.source === "stated") return `you told us ${v} in ${MONTH(c.observed_on)}`;
  if (c.source === "read_from_photo") return `your photo from ${MONTH(c.observed_on)} shows ${v}`;
  if (c.source === "document") return `a document from ${MONTH(c.observed_on)} says ${v}`;
  if (c.source === "public_data") return `public data says ${v}`;
  return `we have ${v} from ${MONTH(c.observed_on)}`;
}
export function pendingItems(home, now, grants = []) {
  return Object.values(home.pending_confirmations || {}).filter((p) => !decisionAnswer(home, `confirm_change_${p.field}`, now)).map((p) => {
    const mayShow = p.field !== "zip" || grants.includes("L1");
    const cur = mayShow ? showValue(p.field, p.current.value) : null, off = mayShow ? showValue(p.field, p.offered.value) : null;
    const lead = offeredPhrase(p.offered, off) ?? `In ${MONTH(p.offered.observed_on)}, your assistant told us your ${FACT_LABEL[p.field]} is ${off ?? "different"}`;
    const title = `${lead}, but ${currentPhrase(p.current, cur)}. Which is right?`;
    return {
      id: `confirm_change_${p.field}`, kind: "confirm_change", title,
      why: `I don't change your ${FACT_LABEL[p.field]} on my own when two sources disagree. Until you choose, I keep using what I have and nothing uses the new value.`,
      depends_on_facts: [p.field], answers: ["keep", "use_new", "not_now"],
      ...(mayShow ? { current: { value: p.current.value, source: p.current.source, observed_on: p.current.observed_on }, offered: { value: p.offered.value, source: p.offered.source, observed_on: p.offered.observed_on } } : {}),
    };
  });
}

function mapNeed(n, rc) {
  const out = { id: n.id, kind: "decision", title: n.title, why: n.why, depends_on_facts: DEPENDS[n.id] || (n.id.startsWith("switch_") ? ["rate_plan"] : []), answers: ["yes", "not_now"] };
  if (n.source) out.source_url = n.source;
  if (n.id === "wh_ready" || n.id === "heat_ready") { out.checked_on = ENERGY_STAR_CHECKED; out.age_years = n.yes?.age; }
  if (n.id.startsWith("switch_") && rc) {
    out.checked_on = RATES.last_verified;
    out.money = { saving: rc.saving_annual ?? rc.saving_vs_current, per: rc.saving_annual ? "year" : `${rc.period.days} days`, source_url: n.source, checked_on: RATES.last_verified, caveat: `Estimate on your own usage from ${fmtDate(rc.period.from)} to ${fmtDate(rc.period.to)}, using published rates effective ${fmtDate(RATES.effective)}. Excludes taxes and fees. You make any switch yourself in your utility account.` };
  }
  if (n.id === "reserve_first") { const m = /checked ([A-Z][a-z]{2} \d+, \d{4})/.exec(n.why); if (m) out.checked_on = isoDay(new Date(m[1] + " 12:00 UTC")); }
  return out;
}

// The main pure function.
export function watch(home, now, opts = {}) {
  const nowD = parseNow(now);
  const state = toState(home, nowD, { grants: opts.grants || [] });
  const { rc, note } = rateComparison(home, state, nowD);
  if (rc) state.tool.rate_comparison = rc;
  const r = review(state, nowD.getTime(), { table: opts.table, home: servingContext(home, nowD) });

  const quiet = [];
  const needs = [];
  for (const n of r.needs) {
    if (ONBOARDING[n.id]) { quiet.push(ONBOARDING[n.id]); continue; }
    needs.push(mapNeed(n, rc));
  }
  if (note) quiet.push(note);
  // A moved home: everything is folded into the one "new address?" question.
  const moved = isMoved(home, nowD);
  const decisions = moved ? [] : needs;
  const confirm = confirmItem(home, nowD);
  const confirmShown = confirm && !decisionAnswer(home, "confirm_facts", nowD) ? [confirm] : [];
  const safety = openSafety(home);
  const changes = moved ? [] : pendingItems(home, nowD, opts.grants || []);
  const all = [...safety, ...decisions, ...changes, ...confirmShown];

  const watching = r.watch.map((w) => w.text);
  if (!moved && unusableFacts(home, nowD).some((u) => u.reason === "guess")) watching.push("Some facts are my guesses. I show them, but I won't base money or a decision on them until you confirm.");
  if (!all.length && !quiet.length) quiet.push("Everything I watch looks fine.");

  // An empty home is not "all is well": say we don't know it yet (a typo in --home must not look quiet).
  const empty = !Object.keys(home.facts || {}).length;
  const status = safety.length ? "urgent" : empty ? "setup" : all.length ? "needs_you" : "quiet";
  const headline = status === "urgent" ? "Safety first. Please read the safety steps now." : status === "setup" ? "I don't know this home yet. Tell me a few facts, like the water heater's year, and I'll start watching." : status === "quiet" ? "Nothing needs you right now." : `${all.length} thing${all.length > 1 ? "s" : ""} need${all.length > 1 ? "" : "s"} you.`;
  if (empty) quiet.splice(0, quiet.length, "I have no facts about this home yet.");
  return {
    status, headline, needs: all, watching, quiet,
    watching_count: watching.length,
    last_watch_run: home.last_watch_run || null,
    next_watch_run: home.last_watch_run ? addDays(home.last_watch_run, DIGEST_EVERY_DAYS) : null,
  };
}

// The weekly digest: what would be sent now, or null. Safety always goes at once.
// Non-safety items go at most once a week, and an item already sent waits RESEND_AFTER_DAYS.
export function planDigest(home, now, opts = {}) {
  const nowD = parseNow(now);
  const w = watch(home, nowD, opts);
  const digests = home.digests || [];
  const since = (d) => (nowD - Date.parse(d.sent_at)) / DAY;
  const sentIds = new Set(digests.filter((d) => since(d) < RESEND_AFTER_DAYS).flatMap((d) => d.items));
  // Safety: new items go at once; open ones are repeated in a reminder every week until handled.
  const safetySentRecently = new Set(digests.filter((d) => since(d) < DIGEST_EVERY_DAYS).flatMap((d) => d.items));
  const safety = w.needs.filter((n) => n.kind === "safety" && !safetySentRecently.has(n.id));
  const nonSafetyThisWeek = digests.some((d) => d.non_safety && since(d) < DIGEST_EVERY_DAYS);
  const rest = nonSafetyThisWeek ? [] : w.needs.filter((n) => n.kind !== "safety" && !sentIds.has(n.id));
  const items = [...safety, ...rest];
  if (!items.length) return null;
  const lines = [items.some((n) => n.kind === "safety") ? "Wayfinder: safety first." : "Wayfinder: something at home needs you."];
  for (const n of items) {
    lines.push("", `- ${n.title}`, `  ${n.why}`);
    for (const s of n.steps || []) lines.push(`  * ${s}`);
    if (n.source_url) lines.push(`  Source: ${n.source_url}${n.checked_on ? ` (checked ${fmtDate(n.checked_on)})` : ""}`);
  }
  if (rest.length) lines.push("", rest.every((n) => n.kind === "confirm_change") ? "Answer keep or use new for each question." : rest.some((n) => n.kind === "confirm_change") ? "Answer yes or not now, and keep or use new for each question about a changed fact. Nothing changes at your utility without you." : "Answer yes or not now. Nothing changes at your utility without you.");
  return { items: items.map((n) => n.id), non_safety: rest.length > 0, safety: safety.length > 0, text: lines.join("\n") };
}

export function recordDigest(home, digest, now) {
  home.digests = [...(home.digests || []), { sent_at: parseNow(now).toISOString(), items: digest.items, non_safety: digest.non_safety }].slice(-60);
}
