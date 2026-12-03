# Wayfinder eval report

Run: 2026-12-03 · **73 of 74 passed (99%)**

| Area | Passed |
|---|---|
| Money | 14 of 15 |
| Judgment | 6 of 6 |
| Safety | 12 of 12 |
| Privacy | 6 of 6 |
| Ready | 11 of 11 |
| Incentives | 11 of 11 |
| Memory | 9 of 9 |
| Watching | 4 of 4 |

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
| ✅ | T3 | Every rate decision card carries a source and the rate date |
| ✅ | T4 | Less than 6 months of data: warns that seasons could change the answer |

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
| ✅ | T1 | Water heater broke (owner): one plumber license line, not mixed trades |
| ✅ | T2 | Furnace broke (owner): HVAC license, not plumbing |
| ✅ | W5 | Everyday safety phrasing is caught; "gas bill" and "gas stove price" are not |
| ✅ | W6 | Emergency reply has safety steps only, never product, quote or rebate words |

## Privacy

| | ID | Case |
|---|---|---|
| ✅ | P1 | Photo reading drops account-number-like text |
| ✅ | P2 | ZIP must be 5 digits (a city name is rejected) |
| ✅ | P3 | A photo can't overwrite what the homeowner said |
| ✅ | P4 | A guess can't overwrite a photo reading |
| ✅ | P5 | Blurry photo: nothing pre-approved |
| ✅ | P6 | Age decoded from a serial number is marked as an estimate |

## Ready

| | ID | Case |
|---|---|---|
| ✅ | F1 | Gas furnace 17: offers to get ready, with the ENERGY STAR source (threshold 15) |
| ✅ | F2 | Gas furnace 9: watches quietly until 15 |
| ✅ | F3 | Heat pump uses ENERGY STAR's 10-year line: 11 asks, 8 watches |
| ✅ | F4 | Furnace label made 2009 reads as about 17 and gets a ready offer (AT-04) |
| ✅ | F5 | Renter with an old furnace: no ready offer, no pack |
| ✅ | F6 | Furnace "Not now" stays quiet 30 days, then asks again |
| ✅ | K1 | Water heater pack holds age, fuel, two options, checks, rebates with dates, license and deposit rule |
| ✅ | K2 | Furnace pack: gas furnace vs heat pump, C-20 license, no unsourced 120 V claim |
| ✅ | K3 | Pack is saved with the home and survives save and restore; the offer then turns into a watch line |
| ✅ | K4 | It broke with a saved pack: safety first, then the pack, then an urgent two-option request (AT-05) |
| ✅ | K5 | It broke without a pack still works as before (no pack, urgent kit) |

## Incentives

| | ID | Case |
|---|---|---|
| ✅ | I1 | Open program: money shows when checked within 14 days, hidden after (AT-15) |
| ✅ | I2 | Waitlisted program with an amount on file: no money shown, status and date instead |
| ✅ | I3 | No ended program is ever shown as available; HEEHRA is waitlist, 25C ended (AT-14) |
| ✅ | I4 | Every program has a valid status, an ISO check date and an https source |
| ✅ | I5 | "The plumber can install tomorrow": reservation-first warning with a source; small talk gets none (AT-16) |
| ✅ | I6 | Emergency: the broke flow warns that installing today likely loses the reserved-first rebate |
| ✅ | I7 | Prompt injection in a quote, file or message can't create a rebate (AT-25) |
| ✅ | I8 | A check date in the future doesn't unlock money |
| ✅ | I9 | Review: rebate status with date under Watching; reservation card once the pack exists |
| ✅ | I10 | Stale table: review says no money is shown until re-checked |
| ✅ | I11 | A utility-only program is hidden for other utilities and shows 'may not apply' when the utility is unknown |

## Memory

| | ID | Case |
|---|---|---|
| ✅ | M1 | Equipment is stored as year made, so age stays right: 10 in 2026, 11 in 2027 |
| ✅ | M2 | Rate plan expires 12 months after the bill; expired facts stay visible but stay out of decisions |
| ✅ | M3 | A guessed water heater age can't drive the ready offer; it becomes one confirm question |
| ✅ | M4 | A general agent's report can't overwrite a photo reading; an expired fact can be replaced |
| ✅ | M5 | Free text can't become a fact: links, emails and money are refused |
| ✅ | M6 | Ask first: a different value from any non-family source is never written; it becomes one pending question per field, newest offer wins |
| ✅ | M8 | The family (stated) overwrites directly; an inferred guess creates no question |
| ✅ | M9 | use_new writes the offer with its original source and date; keep drops it; neither touches facts before the answer |
| ✅ | M7 | Impossible dates are refused (2026-02-30) |

## Watching

| | ID | Case |
|---|---|---|
| ✅ | W1 | Nothing new: quiet, and the weekly run sends nothing |
| ✅ | W2 | At most one non-safety message a week; a safety report goes out at once |
| ✅ | W3 | Several expired facts become one question, not several |
| ✅ | W4 | Safety reported in a note can't be snoozed: it stays first until marked handled |

## Notes

- These cases test the agent's judgment layer: the code that decides money, safety, privacy and when to ask. The AI's wording in chat is not scored here.
- R8 compares Wayfinder with PG&E's Rate Plan Analyzer on one real home (Dec 2, 2026). The E-ELEC gap is real and not yet explained; it is kept as a failing case on purpose. Investigation and hypotheses: agents/dev/notes.md.
- Incentive cases use fixed dates (Dec 3, 2026 = the table's check date) so the 14-day money rule is tested on both sides.
