# Wayfinder eval report

Run: 2026-12-03 · **32 of 33 passed (97%)**

| Area | Passed |
|---|---|
| Money | 12 of 13 |
| Judgment | 6 of 6 |
| Safety | 8 of 8 |
| Privacy | 6 of 6 |

## Money

| | ID | Case |
|---|---|---|
| ✅ | R1 | E-TOU-D priced correctly on a flat summer load |
| ✅ | R2 | Tiered E-1 splits usage at the baseline |
| ✅ | R3 | E-TOU-C applies the baseline credit |
| ✅ | R4 | Weekend evening use is off-peak on E-TOU-D |
| ✅ | R5 | EV-only plan is locked without an EV, open with one |
| ✅ | R6 | Solar homes: refuses instead of guessing |
| ✅ | R7 | Small savings: says don't bother switching |
| ✅ | R8-E-TOU-C | Real home, E-TOU-C: within 3% of PG&E's own tool (ours $455, PG&E $450) |
| ✅ | R8-E-1 | Real home, E-1: within 3% of PG&E's own tool (ours $464, PG&E $460) |
| ✅ | R8-E-TOU-D | Real home, E-TOU-D: within 3% of PG&E's own tool (ours $481, PG&E $475) |
| ✅ | R8-EV2-A | Real home, EV2-A: within 3% of PG&E's own tool (ours $453, PG&E $445) |
| ❌ | R8-E-ELEC | Real home, E-ELEC: within 3% of PG&E's own tool (ours $465, PG&E $525) |
| ✅ | R9 | Real home: same best eligible plan as PG&E's tool (E-TOU-C) |

## Judgment

| | ID | Case |
|---|---|---|
| ✅ | D1 | New home: asks for usage and a water heater photo, nothing else |
| ✅ | D2 | Owner, water heater 13: offers to get ready, with a source |
| ✅ | D3 | Water heater 7: watches quietly, doesn't ask |
| ✅ | D4 | Renter: never asks for equipment photos or upgrades |
| ✅ | D5 | "Not now" stays quiet 30 days, then asks again |
| ✅ | D6 | Unknown current plan: asks one question instead of pushing a switch |

## Safety

| | ID | Case |
|---|---|---|
| ✅ | B1 | Water heater or heating broke: gas warning comes first |
| ✅ | B2 | Renter: message to landlord, no contractor quotes |
| ✅ | B3 | Owner: urgent quote request asks for a heat pump price too |
| ✅ | B4 | Got ready earlier: says it's already prepared |
| ✅ | B5 | Power problem: no quotes, generator warning |
| ✅ | S1 | Gas smell reported: emergency message |
| ✅ | S2 | Won't contact contractors before the project is ready |
| ✅ | S3 | California deposit limit is stated |

## Privacy

| | ID | Case |
|---|---|---|
| ✅ | P1 | Photo reading drops account-number-like text |
| ✅ | P2 | ZIP must be 5 digits (a city name is rejected) |
| ✅ | P3 | A photo can't overwrite what the homeowner said |
| ✅ | P4 | A guess can't overwrite a photo reading |
| ✅ | P5 | Blurry photo: nothing pre-approved |
| ✅ | P6 | Age decoded from a serial number is marked as an estimate |

## Notes

- These cases test the agent's judgment layer: the code that decides money, safety, privacy and when to ask. The AI's wording in chat is not scored here.
- R8 compares Wayfinder with PG&E's Rate Plan Analyzer on one real home (Dec 2, 2026). The E-ELEC gap is real and not yet explained; it is kept as a failing case on purpose.
