// Wayfinder: incentive watch. A short, sourced table of programs that matter to a California
// (PG&E-area) homeowner replacing a gas water heater or furnace with a heat pump.
// Every status below is copied from the source page on the date in last_checked. No LLM in this file.
//
// HARD RULE (money): a program's money (amount_text) is shown only when status is "open" AND
// last_checked is within MAX_AGE_DAYS of today. Otherwise we show the status and the date, and
// tell the family to confirm. Money never comes from anywhere but this table: not from chat,
// a quote, a photo or a usage file.
//
// WEEKLY CHECK-IN (what to re-check; see agents/dev/notes.md):
// - Re-open every source_url below. Compare the page with status, status_note and must_first.
// - Flag any change (for example "waitlisted" to "open", a new Phase II, a new end date).
// - The table lives in code, so a person updates it and bumps last_checked. Until then,
//   anything older than 14 days loses its money line on its own.

export const MAX_AGE_DAYS = 14;
export const STATUSES = ["open", "waitlisted", "closed", "unknown"];

// items: which "ready before it breaks" path a program matters for.
export const PROGRAMS = [
  {
    id: "heehra_single_family",
    serves: { state: "CA", label: "California homes" },
    name: "HEEHRA heat pump rebate (state, income-qualified)",
    runs: "California Energy Commission, through TECH Clean California",
    items: ["water_heater", "heating"],
    status: "waitlisted",
    reservation_first: true,
    status_note: "Single-family rebates are fully reserved statewide (Feb 24, 2026). In Northern California, new reservations go on a waitlist. The state says Phase I is fully reserved as of Aug 31, 2026; Phase II will be announced later.",
    last_checked: "2026-12-03",
    source_url: "https://techcleanca.com/incentives/single-family-incentives",
    also_see: "https://www.energy.ca.gov/programs-and-topics/programs/inflation-reduction-act-residential-energy-rebate-programs",
    must_first: [
      "Get the rebate reservation approved before you buy or install. Waitlisted projects only qualify if the heat pump is installed after the reservation is approved.",
      "The state says rebates are not retroactive: don't buy before the rebate is reserved.",
    ],
    amount_text: null,
  },
  {
    id: "tech_statewide_single_family",
    serves: { state: "CA", label: "California homes" },
    name: "TECH Clean California heat pump and heat pump water heater incentives (statewide, single-family)",
    runs: "TECH Clean California",
    items: ["water_heater", "heating"],
    status: "closed",
    status_note: "Nov 14, 2025 was the last day to reserve statewide single-family heat pump and heat pump water heater incentives.",
    last_checked: "2026-12-03",
    source_url: "https://techcleanca.com/about/news/last-day-to-reserve-statewide-heat-pump-hvac-and-hpwh-incentives/",
    must_first: [],
    amount_text: null,
  },
  {
    id: "federal_25c",
    serves: { label: "US taxpayers" },
    name: "Federal Energy Efficient Home Improvement Credit (25C)",
    runs: "IRS",
    items: ["water_heater", "heating"],
    status: "closed",
    status_note: "Only for equipment placed in service before Dec 31, 2025. It has ended for new installs.",
    last_checked: "2026-12-03",
    source_url: "https://www.irs.gov/credits-deductions/energy-efficient-home-improvement-credit",
    must_first: [],
    amount_text: "Up to $2,000 a year for heat pumps",
  },
  {
    id: "bayren_home_plus",
    serves: { region: "bay_area", label: "homes in the 9 Bay Area counties" },
    name: "BayREN Home+ rebates (Bay Area)",
    runs: "Bay Area Regional Energy Network (BayREN)",
    items: ["water_heater", "heating"],
    status: "closed",
    status_note: "All Home+ incentives ended Oct 18, 2024.",
    last_checked: "2026-12-03",
    source_url: "https://www.bayren.org/news/home-sunset",
    must_first: [],
    amount_text: null,
  },
  {
    id: "bayren_hpwh_contractor",
    serves: { region: "bay_area", label: "homes in the 9 Bay Area counties" },
    name: "BayREN heat pump water heater contractor incentive (Bay Area)",
    runs: "Bay Area Regional Energy Network (BayREN)",
    items: ["water_heater"],
    status: "closed",
    status_note: "The program has ended (BayREN news post, Aug 14, 2025).",
    last_checked: "2026-12-03",
    source_url: "https://abag.ca.gov/news/bayrens-electric-water-heating-program-winds-down",
    must_first: [],
    amount_text: "$1,000 per heat pump water heater that replaced a gas unit",
  },
  {
    id: "sgip_hpwh",
    serves: { state: "CA", label: "California homes" },
    name: "SGIP heat pump water heater incentive (state)",
    runs: "California Public Utilities Commission program",
    items: ["water_heater"],
    status: "unknown",
    status_note: "The CPUC set this program up in 2022. We could not find a current status page. PG&E's SGIP page lists only batteries.",
    last_checked: "2026-12-03",
    source_url: "https://www.cpuc.ca.gov/news-and-updates/all-news/cpuc-provides-additional-incentives-and-framework-for-electric-heat-pump-water-heater-program",
    must_first: ["Requires a thermostatic mixing valve and joining a demand response program (CPUC, 2022). Check the current rules before you buy."],
    amount_text: "Up to $3,800 for a single-family home ($4,885 for low-income), per the CPUC in 2022",
  },
  {
    id: "pge_esa",
    serves: { utilities: ["PG&E"], label: "PG&E customers" },
    name: "Energy Savings Assistance (PG&E, income-qualified)",
    runs: "PG&E",
    items: ["water_heater", "heating"],
    status: "open",
    status_note: "Taking applications online. For households that meet the income guidelines (valid through May 31, 2027). Owners and renters. Gas furnaces or water heaters may be repaired or replaced if found inoperable or unsafe.",
    last_checked: "2026-12-03",
    source_url: "https://www.pge.com/en/save-energy-and-money/energy-saving-programs/energy-savings-assistance-program.html",
    must_first: ["Apply and get the home assessment before any work. The program does the work; it doesn't pay you back for your own installer."],
    amount_text: "No cost to households that qualify by income",
  },
  {
    id: "ebd_direct_install",
    serves: { state: "CA", label: "selected California communities" },
    name: "Equitable Building Decarbonization Direct Install (state, low-income areas)",
    runs: "California Energy Commission; Northern Region: Association for Energy Affordability",
    items: ["water_heater", "heating"],
    status: "unknown",
    status_note: "No-cost heat pumps or heat pump water heaters for households up to 80% of area median income, but only in chosen community areas. A public application process is expected in late 2026.",
    last_checked: "2026-12-03",
    source_url: "https://www.energy.ca.gov/programs-and-topics/programs/equitable-building-decarbonization-program/ebd-statewide-direct",
    must_first: ["Only in selected communities. Ask the regional administrator before you replace anything yourself."],
    amount_text: null,
  },
  {
    id: "homes_p4p",
    serves: { state: "CA", label: "California homes" },
    name: "HOMES Pay for Performance rebates (state)",
    runs: "California Energy Commission",
    items: ["water_heater", "heating"],
    status: "closed",
    status_note: "Not open yet. The state says this program has not been approved to launch.",
    last_checked: "2026-12-03",
    source_url: "https://www.energy.ca.gov/programs-and-topics/programs/inflation-reduction-act-residential-energy-rebate-programs",
    must_first: [],
    amount_text: null,
  },
];

const DAY = 864e5;
const toDate = (d) => (d instanceof Date ? d : new Date(d ?? Date.now()));
export function daysSince(iso, today = new Date()) {
  const t = Date.parse(String(iso) + "T00:00:00Z");
  if (!isFinite(t)) return Infinity;
  return Math.floor((toDate(today).getTime() - t) / DAY);
}
export function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return String(iso || "unknown date");
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m[2] - 1]} ${+m[3]}, ${m[1]}`;
}

// Who a program serves. ctx = { electric_utility, gas_utility, zip } from usable home facts.
// Returns "yes", "no" (the home is clearly outside) or "unknown" (we can't tell). No ctx = legacy callers = "yes".
const UTIL_ALIASES = { "PG&E": ["pge", "pacificgasandelectric", "pacificgaselectric", "pacificgasandelectriccompany"] };
const normUtil = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
export function appliesTo(p, ctx) {
  if (!ctx || !p?.serves) return "yes";
  const s = p.serves;
  if (s.utilities) {
    const known = [ctx.electric_utility, ctx.gas_utility].filter(Boolean).map(normUtil);
    if (!known.length) return "unknown";
    return s.utilities.some((u) => (UTIL_ALIASES[u] || [normUtil(u)]).some((a) => known.includes(a))) ? "yes" : "no";
  }
  if (s.state === "CA" || s.region) {
    if (!ctx.zip) return "unknown";
    if (!/^9[0-6]\d{3}$/.test(ctx.zip)) return "no";
    return s.region ? "unknown" : "yes"; // we can't map a ZIP to a Bay Area county from checked data
  }
  return "yes";
}

// The money rule. Fixed code; nothing upstream can override it.
export function canShowMoney(p, today = new Date()) {
  if (!p || !STATUSES.includes(p.status) || p.status !== "open") return false;
  const age = daysSince(p.last_checked, today);
  return age >= 0 && age <= MAX_AGE_DAYS;
}

const STATUS_WORD = { open: "Open", waitlisted: "Waitlist only", closed: "Not available", unknown: "Status unknown" };

// One program as the family sees it. Unknown ids are refused: money only comes from the table.
export function programView(idOrProgram, today = new Date(), table = PROGRAMS, ctx) {
  const p = typeof idOrProgram === "string" ? table.find((x) => x.id === idOrProgram) : table.find((x) => x === idOrProgram);
  if (!p) throw new Error("Not in the incentive table. Wayfinder only shows programs it has checked.");
  const fresh = daysSince(p.last_checked, today) <= MAX_AGE_DAYS;
  const applies = appliesTo(p, ctx);
  const money = canShowMoney(p, today) && applies === "yes" ? p.amount_text : null;
  const status = fresh || p.status === "closed" ? p.status : "unknown"; // a stale "open" is not open
  const checked = `checked ${fmtDate(p.last_checked)}`;
  let line;
  if (status === "closed") line = `${p.name}: not available. ${p.status_note} Don't count on it. (${checked})`;
  else if (money) line = `${p.name}: open. ${money}. ${p.status_note} (${checked})`;
  else if (!fresh) line = `${p.name}: status unknown, last checked ${fmtDate(p.last_checked)}. Confirm on the program page before you count on any money.`;
  else line = `${p.name}: ${STATUS_WORD[status].toLowerCase()}. ${p.status_note} Confirm on the program page before you count on any money. (${checked})`;
  if (applies === "unknown") line = `May not apply to you: only for ${p.serves.label}. ${line}`;
  return {
    id: p.id, name: p.name, runs: p.runs, status, listed_status: p.status, applies, last_checked: p.last_checked, stale: !fresh,
    source_url: p.source_url, money, must_first: status === "closed" ? [] : p.must_first, line,
    available: status === "open" && !!money,
  };
}

// Lines for one item ("water_heater" | "heating"), open first, closed last.
export function incentiveLines(item, today = new Date(), table = PROGRAMS, ctx) {
  const order = { open: 0, waitlisted: 1, unknown: 2, closed: 3 };
  return table.filter((p) => (!item || p.items.includes(item)) && appliesTo(p, ctx) !== "no").map((p) => programView(p, today, table, ctx)).sort((a, b) => order[a.status] - order[b.status]);
}

// Warnings for programs that need a reservation approved before buying or installing, and could
// still pay (not closed). Other "must happen first" steps stay in the program lines.
export function reservationWarnings(item, today = new Date(), table = PROGRAMS, opts = {}) {
  const needsReservation = new Set(table.filter((p) => p.reservation_first).map((p) => p.id));
  return incentiveLines(item, today, table, opts.home).filter((v) => needsReservation.has(v.id) && v.status !== "closed" && v.must_first.length).map((v) => ({
    id: v.id, program: v.name, status: v.status, last_checked: v.last_checked, source_url: v.source_url,
    text: opts.emergency
      ? `${v.name}: ${v.must_first[0]} If you install today, you will likely lose this one. It may still be the right call when you have no hot water or heat.`
      : `${v.name}: ${v.must_first[0]}`,
  }));
}

// Deterministic check of what the family typed: are they about to buy or install?
const INSTALL_INTENT = /\b(install|installing|installed|put (it |one )?in|swap(ping)? (it|out)|replace (it|the)|buy(ing)?|purchas(e|ing)|order(ing)?|sign(ing)? the (quote|contract)|comes? (out )?tomorrow|start(s|ing)? (work|tomorrow))\b/i;
const ITEM_WORDS = { water_heater: /water ?heater|hot water|hpwh|tank/i, heating: /furnace|heat pump(?! water)|heating|hvac/i };
export function installTimingWarnings(text, opts = {}) {
  const t = String(text || "");
  if (!INSTALL_INTENT.test(t)) return [];
  const items = Object.keys(ITEM_WORDS).filter((k) => ITEM_WORDS[k].test(t));
  const which = items.length ? items : ["water_heater", "heating"];
  const seen = new Set();
  return which.flatMap((i) => reservationWarnings(i, opts.today, opts.table)).filter((w) => !seen.has(w.id) && seen.add(w.id));
}
