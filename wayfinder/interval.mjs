// Green Button usage files -> a privacy-safe summary. Runs entirely in the browser.
// Accepts the CSV most California utilities export ("Green Button Download My Data") and
// ESPI XML. Names, addresses and account numbers in the file header are never read into
// the summary; only timestamps and kWh values are kept.

const MIN = 60000;

// Times are kept as "wall clock" ms (parsed as UTC) so hour-of-day math ignores time zones and DST.
const wall = (date, time = "00:00") => {
  const d = date.trim().replace(/\//g, "-");
  let y, m, dd;
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(d)) [y, m, dd] = d.split("-").map(Number);
  else if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(d)) { const p = d.split("-").map(Number); [m, dd, y] = p; }
  else return NaN;
  const [hh, mm] = time.trim().split(":").map(Number);
  return Date.UTC(y, m - 1, dd, hh || 0, mm || 0);
};

function splitCsvLine(line) {
  const out = []; let cur = "", q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}
const num = (s) => { const n = parseFloat(String(s ?? "").replace(/[$,]/g, "")); return isFinite(n) ? n : null; };

// Holidays as PG&E time-of-use schedules list them, on the dates legally observed.
function nthWeekday(y, m, dow, n) { const d = new Date(Date.UTC(y, m, 1)); const off = (dow - d.getUTCDay() + 7) % 7; return Date.UTC(y, m, 1 + off + 7 * (n - 1)); }
function lastWeekday(y, m, dow) { const d = new Date(Date.UTC(y, m + 1, 0)); return Date.UTC(y, m, d.getUTCDate() - ((d.getUTCDay() - dow + 7) % 7)); }
function observed(t) { const d = new Date(t).getUTCDay(); return d === 6 ? t - 864e5 : d === 0 ? t + 864e5 : t; }
const holidayCache = {};
export function isHoliday(day) {
  const y = +day.slice(0, 4);
  const set = (holidayCache[y] ??= new Set([
    observed(Date.UTC(y, 0, 1)), nthWeekday(y, 1, 1, 3), lastWeekday(y, 4, 1), observed(Date.UTC(y, 6, 4)),
    nthWeekday(y, 8, 1, 1), observed(Date.UTC(y, 10, 11)), nthWeekday(y, 10, 4, 4), observed(Date.UTC(y, 11, 25)),
  ].map((t) => new Date(t).toISOString().slice(0, 10))));
  return set.has(day);
}

export function parseCsv(text) {
  const lines = text.split(/\r?\n/);
  const hi = lines.findIndex((l) => /date/i.test(l) && /(usage|import|kwh|consumption)/i.test(l));
  if (hi < 0) throw new Error("Couldn't find a header row with a date and kWh usage column.");
  const head = splitCsvLine(lines[hi]).map((h) => h.toLowerCase());
  const col = (re) => head.findIndex((h) => re.test(h));
  const cDate = col(/^date|date$|^start date/), cStart = col(/start time|^start$|^time/), cType = col(/^type/);
  const cUse = col(/usage|import|consumption|kwh/), cExp = col(/export/), cUnits = col(/^units?$/);
  if (cDate < 0 || cUse < 0) throw new Error("This file doesn't look like electric interval data.");
  const rows = [];
  let units = head[cUse].includes("therm") ? "therms" : "kWh", sawGas = false;
  for (const l of lines.slice(hi + 1)) {
    if (!l.trim()) continue;
    const c = splitCsvLine(l);
    if (cType >= 0 && c[cType] && !/elec/i.test(c[cType])) { sawGas ||= /gas/i.test(c[cType]); continue; } // skip gas rows
    if (cUnits >= 0 && c[cUnits] && /therm|ccf/i.test(c[cUnits])) { sawGas = true; continue; }
    const t = wall(c[cDate] || "", cStart >= 0 ? c[cStart] : "00:00");
    const kwh = num(c[cUse]);
    if (!isFinite(t) || kwh === null) continue;
    rows.push({ t, kwh, exp: cExp >= 0 ? num(c[cExp]) || 0 : 0 });
  }
  if (!rows.length && (sawGas || units === "therms")) throw new Error("This file has gas usage only. Please download your electric usage.");
  return rows;
}

export function parseEspiXml(text) {
  const mult = Number((text.match(/<(?:\w+:)?powerOfTenMultiplier>(-?\d+)</) || [])[1] || 0);
  const uom = Number((text.match(/<(?:\w+:)?uom>(\d+)</) || [])[1] || 72); // 72 = Wh
  const factor = (uom === 72 ? 1 / 1000 : 1) * 10 ** mult;
  const rows = [];
  const re = /<(?:\w+:)?IntervalReading>([\s\S]*?)<\/(?:\w+:)?IntervalReading>/g;
  let m;
  while ((m = re.exec(text))) {
    const start = Number((m[1].match(/<(?:\w+:)?start>(\d+)</) || [])[1]);
    const val = Number((m[1].match(/<(?:\w+:)?value>(-?\d+)</) || [])[1]);
    if (!isFinite(start) || !isFinite(val)) continue;
    // ESPI start is UTC seconds; convert to Pacific wall clock (approximate DST: Mar–Oct = UTC-7).
    const d = new Date(start * 1000), mo = d.getUTCMonth();
    const offset = mo >= 2 && mo <= 9 ? 7 : 8;
    rows.push({ t: start * 1000 - offset * 3600000, kwh: val * factor, exp: 0 });
  }
  if (!rows.length) throw new Error("No interval readings found in this XML file.");
  return rows;
}

export function parseGreenButton(text, filename = "") {
  const isXml = /\.xml$/i.test(filename) || /^\s*<\?xml|<feed|IntervalReading/.test(text.slice(0, 2000));
  const rows = isXml ? parseEspiXml(text) : parseCsv(text);
  if (rows.length < 24) throw new Error("Too few readings to analyze. Download at least a month of interval data.");
  rows.sort((a, b) => a.t - b.t);
  return rows;
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const iso = (t) => new Date(t).toISOString().slice(0, 16).replace("T", " ");

export function analyzeUsage(rows) {
  const diffs = [];
  for (let i = 1; i < Math.min(rows.length, 2000); i++) { const d = (rows[i].t - rows[i - 1].t) / MIN; if (d > 0) diffs.push(d); }
  const minutes = median(diffs) || 60;
  const perHour = 60 / minutes;
  const first = rows[0].t, last = rows[rows.length - 1].t + minutes * MIN;
  const days = Math.max(1, Math.round((last - first) / 864e5));
  let total = 0, exported = 0, peakKw = 0, peakAt = first, peakWin = 0;
  const hourSum = new Array(24).fill(0);
  const byDay = new Map(), byMonth = new Map(), nightByDate = new Map();
  // Per month: kWh by hour for weekdays and for weekends/holidays, plus days seen. Enough to price any time-of-use plan.
  const buckets = {};
  const monthDays = new Map();
  const kws = [];
  for (const r of rows) {
    const d = new Date(r.t), h = d.getUTCHours(), mo = d.getUTCMonth();
    const use = Math.max(0, r.kwh);
    total += use; exported += r.exp + Math.max(0, -r.kwh);
    const kw = use * perHour; kws.push(kw);
    if (kw > peakKw) { peakKw = kw; peakAt = r.t; }
    hourSum[h] += use;
    if (h >= 16 && h < 21) peakWin += use;
    const day = d.toISOString().slice(0, 10), month = day.slice(0, 7);
    byDay.set(day, (byDay.get(day) || 0) + use);
    byMonth.set(month, (byMonth.get(month) || 0) + use);
    const b = (buckets[month] ??= { days: 0, wd: new Array(24).fill(0), we: new Array(24).fill(0) });
    const dow = d.getUTCDay();
    (dow === 0 || dow === 6 || isHoliday(day) ? b.we : b.wd)[h] += use;
    if (!monthDays.has(month)) monthDays.set(month, new Set());
    monthDays.get(month).add(day);
    if (h >= 22 || h < 6) { const key = new Date(r.t - (h < 6 ? 864e5 : 0)).toISOString().slice(0, 10); nightByDate.set(key, (nightByDate.get(key) || 0) + use); }
  }
  kws.sort((a, b) => a - b);
  const p99 = kws[Math.floor(kws.length * 0.99)] || peakKw;
  const season = (months) => { const v = [...byDay].filter(([d]) => months.includes(Number(d.slice(5, 7)))).map(([, k]) => k); return v.length ? round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const nights = [...nightByDate.values()].sort((a, b) => a - b);
  const quietNight = nights[Math.floor(nights.length * 0.2)] || 0; // a typical night without extra load
  const evNights = nights.filter((n) => n > quietNight + 6).length;
  const coverageDays = byDay.size;
  // What the load shape suggests about the home (offered as inferences, never as facts).
  const shoulder = season([4, 5, 10, 11]), winterAvg = season([12, 1, 2]), summerAvg = season([6, 7, 8, 9]);
  const inferences = [];
  if (shoulder && winterAvg !== null) {
    if (winterAvg - shoulder > 6 && winterAvg > 1.35 * shoulder) inferences.push({ field: "heating_fuel_hint", value: "electric", why: `Winter use (${winterAvg} kWh/day) is well above spring and fall (${shoulder}), which usually means electric heating.` });
    else inferences.push({ field: "heating_fuel", value: "gas", why: `Winter use (${winterAvg} kWh/day) is close to spring and fall (${shoulder}), so heating is probably not electric.` });
  }
  if (shoulder && summerAvg !== null) {
    const ac = summerAvg - shoulder > 4 && summerAvg > 1.3 * shoulder;
    inferences.push({ field: "has_central_ac", value: ac, why: ac ? `Summer use (${summerAvg} kWh/day) rises well above spring and fall (${shoulder}), which usually means air conditioning.` : `Summer use doesn't rise much, so there's probably no central AC.` });
  }
  const peakAmps125 = (peakKw * 1000 * 1.25) / 240;
  for (const [m, set] of monthDays) { buckets[m].days = set.size; buckets[m].wd = buckets[m].wd.map((x) => round(x, 3)); buckets[m].we = buckets[m].we.map((x) => round(x, 3)); }
  const exportedKwh = round(exported, 1);
  return {
    source: "homeowner's utility data file",
    interval_minutes: Math.round(minutes),
    from: iso(first).slice(0, 10),
    to: iso(last - minutes * MIN).slice(0, 10),
    days_covered: coverageDays,
    full_year: coverageDays >= 330,
    avg_daily_kwh: round(total / days),
    summer_avg_daily_kwh: season([6, 7, 8, 9]),
    winter_avg_daily_kwh: season([12, 1, 2]),
    peak_kw: round(peakKw, 2),
    peak_at: iso(peakAt),
    p99_kw: round(p99, 2),
    share_in_4_to_9pm: round((peakWin / (total || 1)) * 100, 0),
    hourly_shape_kwh: hourSum.map((s) => round(s / days, 2)),
    monthly_kwh: [...byMonth].slice(-12).map(([m, k]) => ({ month: m, kwh: Math.round(k) })),
    has_solar_export: exported > 1,
    exported_kwh: exportedKwh,
    buckets,
    possible_ev_charging_nights_pct: nights.length ? Math.round((evNights / nights.length) * 100) : 0,
    measured_existing_load_amps: Math.round(peakAmps125),
    measured_method: coverageDays >= 330
      ? "NEC 220.87-style: 125% of the highest 15-minute demand over a year"
      : "Less than a year of data: the measured peak may miss summer or winter highs",
    inferences,
    caveat: minutes > 15 ? "Hourly data averages out short peaks; 15-minute data is better for panel sizing." : null,
  };
}
