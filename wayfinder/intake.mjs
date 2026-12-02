// Wayfinder: photo intake. Claude reads a bill or equipment-label photo and returns JSON;
// this file decides what becomes a fact. Only whitelisted, non-identifying keys survive.
// No LLM in this file.

export const PHOTO_PROMPT = `You are reading ONE photo a homeowner took for their home-energy agent. It is usually a utility bill or the label on a water heater, furnace, heat pump, air conditioner or electrical panel.

Return ONLY a JSON object, no other text, in exactly this shape:
{
  "kind": "bill" | "equipment_label" | "other",
  "readable": true | false,
  "bill": {
    "utility": string | null,
    "rate_plan": string | null,
    "baseline_territory": string | null,
    "service_zip": string | null,
    "billing_days": number | null,
    "electric_kwh": number | null,
    "gas_therms": number | null,
    "has_gas_service": true | false | null,
    "solar_net_metering": true | false | null
  } | null,
  "label": {
    "equipment": "water_heater" | "furnace" | "heat_pump" | "air_conditioner" | "electrical_panel" | "other",
    "fuel": "gas" | "propane" | "electric" | "heat_pump" | "unknown",
    "brand": string | null,
    "model": string | null,
    "manufacture_date": "YYYY-MM" | "YYYY" | null,
    "date_source": "printed" | "serial_decoded" | "none",
    "capacity": string | null,
    "panel_amps": number | null
  } | null,
  "confidence": "high" | "medium" | "low",
  "notes": string
}

Rules:
- Copy only what you can read. Use null when a value is missing, blurry or cut off. Never guess a number.
- NEVER include names, street addresses, account numbers, serial numbers, meter numbers or phone numbers anywhere, including notes.
- service_zip: only the 5-digit ZIP of the service address.
- rate_plan: the plan code or name exactly as printed, such as "E-TOU-C".
- baseline_territory: the single baseline territory letter if printed (often near "Baseline Territory"), else null.
- manufacture_date: use a printed manufacture date if there is one (date_source "printed"). If only a serial number is visible and you know how this brand encodes dates, decode it (date_source "serial_decoded"). Otherwise null and "none".
- fuel for a water heater or furnace: "gas" if it shows gas input (BTU/h, natural gas), "electric" if it shows only watts or kW elements, "heat_pump" if it says heat pump.
- panel_amps: the main breaker or panel rating in amps, only for an electrical panel.
- notes: at most one short sentence about anything unclear.`;

const EQUIPMENT = ["water_heater", "furnace", "heat_pump", "air_conditioner", "electrical_panel", "other"];
const FUELS = ["gas", "propane", "electric", "heat_pump", "unknown"];
const str = (v, max = 60) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const num = (v, lo, hi) => (typeof v === "number" && isFinite(v) && v >= lo && v <= hi ? v : null);
// Anything that looks like an ID (long digit runs) is dropped, even from free text.
const scrub = (s) => (s && /\d{6,}/.test(s.replace(/[\s-]/g, "")) ? null : s);

export function parseModelJson(text) {
  const t = String(text || "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("The reader didn't return JSON.");
  return JSON.parse(t.slice(a, b + 1));
}

export function ageYears(date, today = new Date()) {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(String(date || ""));
  if (!m) return null;
  const y = +m[1], mo = m[2] ? +m[2] : 6;
  if (y < 1950 || mo < 1 || mo > 12) return null;
  const months = (today.getFullYear() - y) * 12 + (today.getMonth() + 1 - mo);
  if (months < 0) return null;
  return Math.floor(months / 12);
}

const PHOTO = "read_from_photo";

// raw (model JSON) -> { kind, facts[], details, warnings[] }
export function normalizeReading(raw, today = new Date()) {
  const out = { kind: "other", facts: [], details: {}, warnings: [] };
  if (!raw || typeof raw !== "object") { out.warnings.push("Couldn't read this photo."); return out; }
  const conf = ["high", "medium", "low"].includes(raw.confidence) ? raw.confidence : "low";
  out.confidence = conf;
  if (raw.readable === false) { out.warnings.push("This photo is too blurry or cut off to read. Try again in better light."); return out; }
  const add = (field, value, note, prov = PHOTO) => out.facts.push({ field, value, note, provenance: prov, checked: conf !== "low" && prov === PHOTO });

  if (raw.kind === "bill" && raw.bill && typeof raw.bill === "object") {
    out.kind = "bill";
    const b = raw.bill;
    const d = {
      utility: scrub(str(b.utility)),
      rate_plan: scrub(str(b.rate_plan, 30)),
      billing_days: num(b.billing_days, 20, 40),
      electric_kwh: num(b.electric_kwh, 0, 20000),
      gas_therms: num(b.gas_therms, 0, 2000),
      has_gas_service: typeof b.has_gas_service === "boolean" ? b.has_gas_service : null,
    };
    out.details = d;
    if (d.utility) add("utility_name", d.utility, "from your bill");
    if (d.rate_plan) add("rate_plan", d.rate_plan, "from your bill");
    const zip = typeof b.service_zip === "string" && /^\d{5}$/.test(b.service_zip.trim()) ? b.service_zip.trim() : null;
    if (zip) add("zip", zip, "service address ZIP only");
    const terr = typeof b.baseline_territory === "string" && /^[PQRSTVWXYZ]$/i.test(b.baseline_territory.trim()) ? b.baseline_territory.trim().toUpperCase() : null;
    if (terr) add("baseline_territory", terr, "baseline territory on your bill");
    if (b.solar_net_metering === true) add("has_solar", true, "your bill shows net metering");
    if (d.billing_days && d.electric_kwh != null) d.avg_daily_kwh = Math.round((d.electric_kwh / d.billing_days) * 10) / 10;
    if (!out.facts.length) out.warnings.push("I couldn't find the rate plan or ZIP on this bill. The first page usually has both.");
    return out;
  }

  if (raw.kind === "equipment_label" && raw.label && typeof raw.label === "object") {
    out.kind = "equipment_label";
    const l = raw.label;
    const eq = EQUIPMENT.includes(l.equipment) ? l.equipment : "other";
    const fuel = FUELS.includes(l.fuel) ? l.fuel : "unknown";
    const dateSrc = ["printed", "serial_decoded"].includes(l.date_source) ? l.date_source : "none";
    const age = dateSrc === "none" ? null : ageYears(l.manufacture_date, today);
    const d = { equipment: eq, fuel, brand: scrub(str(l.brand, 40)), model: scrub(str(l.model, 40)), capacity: scrub(str(l.capacity, 40)), manufacture_date: age == null ? null : l.manufacture_date, date_source: dateSrc };
    out.details = d;
    const ageProv = dateSrc === "printed" ? PHOTO : "inferred";
    const ageNote = dateSrc === "printed" ? "date printed on the label" : "decoded from the serial number, please check";
    if (eq === "water_heater") {
      const f = { gas: "gas", electric: "electric_resistance", heat_pump: "heat_pump" }[fuel];
      if (f) add("water_heater_fuel", f, "from the label");
      if (age != null) add("water_heater_age_years", age, ageNote, ageProv);
    } else if (eq === "furnace" || eq === "heat_pump") {
      const f = eq === "heat_pump" ? "heat_pump" : { gas: "gas", propane: "propane", electric: "electric_resistance" }[fuel];
      if (f) add("heating_fuel", f, "from the label");
      if (eq === "heat_pump") add("has_central_ac", true, "heat pumps also cool");
      if (age != null) add("heating_age_years", age, ageNote, ageProv);
    } else if (eq === "air_conditioner") {
      add("has_central_ac", true, "from the label");
    } else if (eq === "electrical_panel") {
      const amps = num(l.panel_amps, 30, 400);
      if (amps) add("panel_amperage", amps, "panel rating on the label");
      if (age != null) add("panel_age_years", age, ageNote, ageProv);
    }
    if (age == null && eq !== "air_conditioner" && eq !== "other") out.warnings.push("No manufacture date was readable. A close photo of the sticker with the serial number often has it.");
    return out;
  }

  out.warnings.push("This doesn't look like a bill or an equipment label.");
  return out;
}
