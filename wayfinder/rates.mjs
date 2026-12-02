// Wayfinder: real rate comparison on the homeowner's own interval data.
// Published PG&E residential tariffs (total bundled rates). No LLM in this file.
// Update RATES when tariffs change; every number below is copied from the tariff sheets in `source`.

const TARIFF = (name) => `https://www.pge.com/tariffs/assets/pdf/tariffbook/${name}`;
export const RATES = {
  utility: "PG&E",
  effective: "2026-06-01",
  advice_letter: "7921-E",
  last_verified: "2026-12-02",
  // Base Services Charge, $/day by income tier. The same on every plan below, so it never changes the ranking.
  base_services_per_day: { tier1: 0.19713, tier2: 0.39688, tier3: 0.79343 },
  summer_months: [6, 7, 8, 9],
  plans: {
    "E-1": {
      name: "Tiered (E-1)", kind: "tiered", source: TARIFF("ELEC_SCHEDS_E-1.pdf"),
      tier1: 0.32561, tier2: 0.40702,
    },
    "E-TOU-C": {
      name: "Time-of-Use, peak 4–9 p.m. every day (E-TOU-C)", kind: "tou", source: TARIFF("ELEC_SCHEDS_E-TOU-C.pdf"),
      periods: { peak: { hours: [16, 21], days: "all" } },
      summer: { peak: 0.5224, off: 0.3994 }, winter: { peak: 0.39757, off: 0.36757 },
      baseline_credit: 0.0814,
    },
    "E-TOU-D": {
      name: "Time-of-Use, peak 5–8 p.m. weekdays (E-TOU-D)", kind: "tou", source: TARIFF("ELEC_SCHEDS_E-TOU-D.pdf"),
      periods: { peak: { hours: [17, 20], days: "weekdays" } },
      summer: { peak: 0.47708, off: 0.34212 }, winter: { peak: 0.38747, off: 0.34886 },
    },
    "EV2-A": {
      name: "Home Charging (EV2-A)", kind: "tou", source: TARIFF("ELEC_SCHEDS_EV2%20(Sch).pdf"),
      periods: { peak: { hours: [16, 21], days: "all" }, part: { hours: [[15, 16], [21, 24]], days: "all" } },
      summer: { peak: 0.53809, part: 0.4276, off: 0.22558 }, winter: { peak: 0.41099, part: 0.39428, off: 0.22558 },
      requires: ["ev", "battery", "heat_pump"],
    },
    "E-ELEC": {
      name: "Electric Home (E-ELEC)", kind: "tou", source: TARIFF("ELEC_SCHEDS_E-ELEC.pdf"),
      periods: { peak: { hours: [16, 21], days: "all" }, part: { hours: [[15, 16], [21, 24]], days: "all" } },
      summer: { peak: 0.55214, part: 0.39026, off: 0.33358 }, winter: { peak: 0.32063, part: 0.29854, off: 0.28468 },
      requires: ["ev", "battery", "heat_pump"],
      // Eval 2026-12-02: one home matched PG&E's Rate Plan Analyzer within 2% on four plans, but E-ELEC came out ~11% below it. Cause unknown.
      caution: "In testing, this estimate ran lower than PG&E's own rate analyzer. Check E-ELEC in your PG&E account before switching.",
    },
  },
  // Baseline allowance, kWh per day: [summer, winter] for basic (gas heat) and all-electric homes.
  baseline: {
    P: { basic: [13.5, 11.0], all_electric: [15.2, 26.0] },
    Q: { basic: [9.8, 11.0], all_electric: [8.5, 26.0] },
    R: { basic: [17.7, 10.4], all_electric: [19.9, 26.7] },
    S: { basic: [15.0, 10.2], all_electric: [17.8, 23.7] },
    T: { basic: [6.5, 7.5], all_electric: [7.1, 12.9] },
    V: { basic: [7.1, 8.1], all_electric: [10.4, 19.1] },
    W: { basic: [19.2, 9.8], all_electric: [22.4, 19.0] },
    X: { basic: [9.8, 9.7], all_electric: [8.5, 14.6] },
    Y: { basic: [10.5, 11.1], all_electric: [12.0, 24.0] },
    Z: { basic: [5.9, 7.8], all_electric: [6.7, 15.7] },
  },
};

const ALIASES = { E1: "E-1", ETOUC: "E-TOU-C", ETOUD: "E-TOU-D", EV2A: "EV2-A", EV2: "EV2-A", EELEC: "E-ELEC" };
export function planIdFrom(text) {
  if (!text) return null;
  const k = String(text).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (ALIASES[k]) return ALIASES[k];
  for (const [a, id] of Object.entries(ALIASES)) if (k.startsWith(a)) return id; // e.g. "ETOUC3" or "E1XB"
  return null;
}

function inRange(h, r) { return Array.isArray(r[0]) ? r.some((x) => h >= x[0] && h < x[1]) : h >= r[0] && h < r[1]; }
function periodOf(plan, h, weekend) {
  for (const [name, p] of Object.entries(plan.periods)) {
    if (p.days === "weekdays" && weekend) continue;
    if (inRange(h, p.hours)) return name;
  }
  return "off";
}

// Energy cost of one plan over the covered months. territory/allElectric only matter for E-1 and the E-TOU-C credit.
function planCost(plan, buckets, territory, allElectric) {
  let total = 0, kwh = 0;
  for (const [month, b] of Object.entries(buckets)) {
    const summer = RATES.summer_months.includes(+month.slice(5, 7));
    const monthKwh = b.wd.reduce((a, x) => a + x, 0) + b.we.reduce((a, x) => a + x, 0);
    kwh += monthKwh;
    const base = territory ? RATES.baseline[territory][allElectric ? "all_electric" : "basic"][summer ? 0 : 1] * b.days : 0;
    if (plan.kind === "tiered") {
      const t1 = Math.min(monthKwh, base);
      total += t1 * plan.tier1 + (monthKwh - t1) * plan.tier2;
      continue;
    }
    const prices = summer ? plan.summer : plan.winter;
    for (let h = 0; h < 24; h++) {
      total += b.wd[h] * prices[periodOf(plan, h, false)];
      total += b.we[h] * prices[periodOf(plan, h, true)];
    }
    if (plan.baseline_credit) total -= Math.min(monthKwh, base) * plan.baseline_credit;
  }
  return { energy: total, kwh };
}

const money = (n) => Math.round(n);

// usage: summary from analyzeUsage. opts: { territory, allElectric, tech: ["ev","heat_pump","battery"], currentPlan, incomeTier }
export function compareRates(usage, opts = {}) {
  if (!usage) throw new Error("No usage data yet. Upload the usage file from the utility account first.");
  if (!usage.buckets || !Object.keys(usage.buckets).length) throw new Error("This usage summary is from an older version. Upload the usage file again.");
  if (usage.has_solar_export && usage.exported_kwh > 50)
    return { supported: false, reason: "This home sends solar power to the grid. Solar billing (net metering) needs a different calculation that this tool doesn't do yet." };
  const days = Object.values(usage.buckets).reduce((a, b) => a + b.days, 0);
  const fullYear = days >= 360;
  const tier = ["tier1", "tier2", "tier3"].includes(opts.incomeTier) ? opts.incomeTier : "tier3";
  const fixed = RATES.base_services_per_day[tier] * days;
  const tech = new Set(opts.tech || []);
  const territory = RATES.baseline[opts.territory] ? opts.territory : null;
  const terrs = territory ? [territory] : Object.keys(RATES.baseline);

  const plans = Object.entries(RATES.plans).map(([id, p]) => {
    const costs = terrs.map((t) => planCost(p, usage.buckets, t, !!opts.allElectric).energy + fixed);
    const lo = Math.min(...costs), hi = Math.max(...costs);
    const eligible = !p.requires || p.requires.some((r) => tech.has(r));
    const scale = fullYear;
    return {
      id, name: p.name, eligible,
      eligibility: p.requires ? (eligible ? "You qualify (EV, battery or heat pump)." : "Needs an EV, home battery or heat pump.") : "Any home.",
      cost_low: money(lo), cost_high: money(hi),
      cost: money((lo + hi) / 2),
      annual: scale ? money((lo + hi) / 2) : null,
      source: p.source,
      ...(p.caution ? { caution: p.caution } : {}),
    };
  }).sort((a, b) => a.cost - b.cost);

  const eligiblePlans = plans.filter((p) => p.eligible);
  const best = eligiblePlans[0];
  // Does not knowing the baseline territory change which plan is best? Check both extremes.
  let territoryMatters = false;
  if (!territory) {
    const bestAt = (pick) => eligiblePlans.slice().sort((a, b) => a[pick] - b[pick])[0].id;
    territoryMatters = bestAt("cost_low") !== bestAt("cost_high");
  }
  const currentId = planIdFrom(opts.currentPlan);
  const current = plans.find((p) => p.id === currentId) || null;
  const saving = current && best && current.id !== best.id ? current.cost - best.cost : 0;
  const pct = current ? Math.round((saving / current.cost) * 100) : null;
  const worthIt = current ? saving >= Math.max(40 * (days / 365), current.cost * 0.03) : null;

  return {
    supported: true,
    best_caution: best?.caution ?? null,
    period: { from: usage.from, to: usage.to, days, full_year: fullYear },
    plans,
    best_eligible: best?.id ?? null,
    current_plan: current?.id ?? null,
    current_plan_text: opts.currentPlan || null,
    saving_vs_current: current ? money(saving) : null,
    saving_pct: pct,
    saving_annual: current && fullYear ? money(saving) : null,
    worth_switching: worthIt,
    territory: territory,
    territory_matters: territoryMatters,
    ask_territory: !territory && territoryMatters ? "The best plan depends on the baseline territory, a letter (P to Z) printed on the bill." : null,
    assumptions: [
      `Published ${RATES.utility} bundled rates effective ${RATES.effective} (advice letter ${RATES.advice_letter}), checked ${RATES.last_verified}.`,
      `Includes the Base Services Charge (${tier === "tier3" ? "standard" : "income-discounted"} level), which is the same on every plan. Excludes taxes, fees and the climate credit.`,
      territory ? `Baseline territory ${territory}, ${opts.allElectric ? "all-electric" : "basic (gas heat)"} allowance.` : "Baseline territory unknown, so tiered and E-TOU-C costs are shown as a range.",
      "If a community choice provider supplies your power, its generation prices differ from PG&E's, so totals shift a little.",
      fullYear ? "Based on a full year of your data." : `Based on ${days} days of your data, not a full year, so seasonal differences may be missing.`,
    ],
  };
}
