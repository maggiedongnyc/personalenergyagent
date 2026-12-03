// Synthetic homes for tests and the local demo. All fictional. No real addresses, accounts or meters.
// Rate plan codes are public tariff names (rates.mjs); the utility is the fictional "Example Utility".
import { emptyHome, makeFact } from "../memory.mjs";

const REC = "2026-11-10T12:00:00.000Z";
const F = (field, value, source, observed, opts = {}) => [field, makeFact(field, value, source, observed, { recorded_at: REC, ...opts })];
const home = (id, facts, extra = {}) => ({ ...emptyHome(id, REC), facts: Object.fromEntries(facts), ...extra });

// Public datasets named in the roadmap (item 5), as the address lookup would record them.
const CEC_ELECTRIC = "CEC Electric Load Serving Entities (IOU & POU), updated Nov 17, 2026: https://catalog.data.gov/dataset/electric-load-serving-entities-iou-pou";
const CEC_GAS = "CEC California Natural Gas Service Area, updated Dec 2020: https://catalog.data.gov/dataset/california-natural-gas-service-area";
const CEC_CZ = "CEC California Building Climate Zones, updated 2021: https://catalog.data.gov/dataset/california-building-climate-zones";
const CENSUS_YB = "Neighborhood median, not your home. Census table B25035 (median year built): https://censusreporter.org/tables/B25035/";

// A load shape where E-TOU-D beats E-TOU-C by more than the "worth switching" bar (used by P2-14).
export function usageFavoringTouD() {
  const months = ["2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
  const dim = [31, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30];
  const buckets = {};
  months.forEach((m, i) => {
    const d = dim[i], wdD = Math.round((d * 5) / 7), weD = d - wdD;
    const shape = (we) => Array.from({ length: 24 }, (_, h) => (h === 16 || h === 20 ? 4 : h >= 17 && h < 20 ? (we ? 2 : 0.3) : 0.5));
    buckets[m] = { days: d, wd: shape(false).map((x) => +(x * wdD).toFixed(3)), we: shape(true).map((x) => +(x * weD).toFixed(3)) };
  });
  return { source: "synthetic test profile", interval_minutes: 60, from: "2025-12-01", to: "2026-11-30", days_covered: 365, full_year: true, buckets };
}

export function fixtures() {
  return {
    // Owner, Oakland-like ZIP. Water heater 2016 and furnace 2014 from label photos. E-TOU-C from a bill on Nov 10.
    "home-A": home("home-A", [
      F("owns_home", true, "stated", "2026-11-10"),
      F("home_type", "single_family", "stated", "2026-11-10"),
      F("zip", "94612", "stated", "2026-11-10"),
      F("electric_utility", "Example Utility", "read_from_photo", "2026-11-10"),
      F("baseline_territory", "X", "read_from_photo", "2026-11-10"),
      F("rate_plan", "E-TOU-C", "read_from_photo", "2026-11-10"),
      F("water_heater_fuel", "gas", "read_from_photo", "2026-11-10"),
      F("water_heater_made_year", 2016, "read_from_photo", "2026-11-10"),
      F("heating_fuel", "gas", "read_from_photo", "2026-11-10"),
      F("heating_made_year", 2014, "read_from_photo", "2026-11-10"),
      F("panel_amperage", 100, "read_from_photo", "2026-11-10"),
    ]),
    // A different owner. Its data must never show up on home-A's connection.
    "home-B": home("home-B", [
      F("owns_home", true, "stated", "2026-10-01"),
      F("zip", "95814", "stated", "2026-10-01"),
      F("water_heater_fuel", "gas", "read_from_photo", "2026-10-01"),
      F("water_heater_made_year", 2010, "read_from_photo", "2026-10-01"),
    ], { events: [{ id: "ev-1", kind: "fact_observed", occurred_on: "2026-10-02", recorded_at: "2026-10-02T12:00:00.000Z", item: null, untrusted_text: "B-SECRET-MARKER", facts_offered: {}, safety: false }], event_seq: 1 }),
    // Renter.
    "home-R": home("home-R", [
      F("owns_home", false, "stated", "2026-11-01"),
      F("home_type", "rental", "stated", "2026-11-01"),
      F("heating_fuel", "gas", "stated", "2026-11-01"),
      F("heating_made_year", 2008, "read_from_photo", "2026-11-01"),
      F("water_heater_fuel", "gas", "stated", "2026-11-01"),
      F("water_heater_made_year", 2012, "read_from_photo", "2026-11-01"),
    ]),
    // Owner, water heater 2019, every fact fresh, nothing pending: should be quiet.
    "home-Q": home("home-Q", [
      F("owns_home", true, "stated", "2026-11-20"),
      F("home_type", "single_family", "stated", "2026-11-20"),
      F("zip", "94110", "stated", "2026-11-20"),
      F("rate_plan", "E-TOU-C", "read_from_photo", "2026-11-20"),
      F("water_heater_fuel", "gas", "read_from_photo", "2026-11-20"),
      F("water_heater_made_year", 2019, "read_from_photo", "2026-11-20"),
      F("heating_fuel", "heat_pump", "read_from_photo", "2026-11-20"),
      F("heating_made_year", 2022, "read_from_photo", "2026-11-20"),
      F("panel_amperage", 200, "read_from_photo", "2026-11-20"),
    ]),
    // What an address-first lookup would save (roadmap item 5 is not built yet): public data only.
    "home-P": home("home-P", [
      F("zip", "94612", "stated", "2026-12-01"),
      F("electric_utility", "Example Utility", "public_data", "2026-12-01", { confidence: "likely", source_detail: CEC_ELECTRIC }),
      F("gas_utility", "Example Gas Utility", "public_data", "2026-12-01", { confidence: "guess", source_detail: CEC_GAS }),
      F("climate_zone", 3, "public_data", "2026-12-01", { confidence: "likely", source_detail: CEC_CZ }),
      F("year_built", 1952, "public_data", "2026-12-01", { confidence: "guess", source_detail: CENSUS_YB }),
    ]),
  };
}

// The one synthetic demo home for trying the server locally (same as home-A).
export function demoHome(id = "demo") {
  const h = fixtures()["home-A"];
  return { ...h, home_id: id };
}
