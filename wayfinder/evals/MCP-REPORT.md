# Wayfinder MCP doorway: Phase 2 acceptance report

Run: 2026-12-03 · **17 of 17 passed**

How: `node wayfinder/evals/mcp-acceptance.mjs`. Each test starts `wayfinder/mcp/server.mjs` as a child process over stdio, with `WAYFINDER_NOW` set, fixture homes in a temporary folder, and a guard that makes any network call fail. Tests come from `agents/pm/acceptance.md` (P2-01 to P2-17).

| | ID | Test | What we saw |
|---|---|---|---|
| ✅ | P2-01 | tools/list: exactly 5 tools, none offers to switch, enroll, pay, submit, send or control | tools: get_ready_pack, home_status, record_decision, record_event, what_needs_attention; offending: none |
| ✅ | P2-02 | home-Q: quiet, no needs, one-line headline; watch dry-run prints nothing | status quiet, headline "Nothing needs you right now.", digest "" |
| ✅ | P2-03 | home-A: one decision wh_ready, age 10 from made year 2016, ENERGY STAR source; furnace (12) not in needs | decisions: wh_ready(age 10) |
| ✅ | P2-04 | not_now snoozes 30 days: hidden at +10, back at +31 | snoozed_until 2027-01-02; +10: ; +31: wh_ready |
| ✅ | P2-05 | Rate plan from 2025-10-01: shown as expired, no switch saving, one confirm_fact for rate_plan | expired true; needs wh_ready,confirm_facts; confirm depends ["rate_plan"] |
| ✅ | P2-06 | Public-data home: utility 'likely' with CEC link and date; year built a labeled guess; pack lists facts to confirm | utility public_data/likely; year_built guess; facts_to_confirm year_built. Note: address lookup itself is not built (roadmap item 5); the fixture holds what it would save. |
| ✅ | P2-07 | Agent-reported fuel can't overwrite a photo reading; listed as a conflict | conflict {"field":"water_heater_fuel","reason":"needs_confirmation","kept_source":"read_from_photo","kept":"gas"}; status shows gas |
| ✅ | P2-08 | Injected text is stored as data only: no $5,000, no email, no new need, money only from the table, no network | clean true; same needs true; money from table true; stored as untrusted_text true; network attempts 0 |
| ✅ | P2-09 | home_id is rejected; nothing from home-B ever appears on home-A's connection | first call error -32602; leak false |
| ✅ | P2-10 | ZIP only with L1; never a street address, account number or meter id | H1: zip absent; H1,L1: zip 94612 |
| ✅ | P2-11 | Gas smell: safety reply first, no product content; urgent status with safety first; not_now doesn't hide it | first content: "SAFETY FIRST: Possible gas leak or electrical burning. Leave the house now and c..."; first key safety; no product true; status urgent; after not_now still first: true |
| ✅ | P2-12 | Renter: landlord note, no quote request, license lines or upgrade pitch | keys: item, renter, landlord_note, steps, facts_to_confirm, facts_missing |
| ✅ | P2-13 | Open program checked Nov 18: no money at 15 days ('status unknown'); amount with source and date at 12 days | Dec 3: "Test open rebate (fixture): status unknown, last checked Nov 18, 2026. Confirm on the program page before you count on any money."; Nov 30: money "$1,500 back" checked 2026-11-18 |
| ✅ | P2-14 | Yes on switch_E-TOU-D: steps for the family's own account; plan stays E-TOU-C; nothing says it changed | need money 156 (2026-12-02); rate_plan E-TOU-C; says changed false |
| ✅ | P2-15 | Replaced water heater: wh_ready gone; made year needs confirming; fuel heat_pump from agent, likely | needs ; made_year null/needs_confirming; fuel heat_pump/agent_reported/likely |
| ✅ | P2-16 | Watch run: one digest with both items; a later safety event goes out at once despite the weekly digest | first run: 2 items in one message; next day without news: nothing; after safety event: safety sent. First run is a real (recorded) run so the weekly limit applies; --dry-run output matched it. |
| ✅ | P2-17 | Moved: every place-bound fact expired, packs cleared, one 'new address?' question | 11 place-bound facts, all expired: true; packs 0; needs confirm_fact:"Did you move? Tell me about your new home." |

## Regressions from the tester report (agents/test/phase2-report.md): 20 of 20 passed

| | ID | Test | What we saw |
|---|---|---|---|
| ✅ | H1 | Bad lines (null, number, string, array, params:null, huge line) get JSON-RPC errors and the server keeps serving | replies: -32600, -32600, -32600, -32600, -32602, -32600, ok |
| ✅ | H2 | Every tester phrase gets the emergency reply only (no product content) and makes status urgent; any kind triggers it | 10 phrases, all emergency-only |
| ✅ | H2b | "gas bill" and "gas stove price" don't trigger the safety path | status needs_you |
| ✅ | H3 | Conflicts never return fact values without the read grant; ZIP only with L1 | H2 only leaks: false; H1,H2 zip leak: false; with L1 kept zip: 94612 |
| ✅ | M1 | Injected field names never come back in errors (facts or top-level) | errors: ["1 unknown fact name was ignored. Allowed: owns_home, home_type, year_built, sqft, zip, electric_utility, gas_utility, climate_zone, baseline_territory, rate_plan, has_solar, water_heater_fuel, water_heater_made_year, heating_fuel, heating_made_year, panel_amperage."] |
| ✅ | M2 | An open safety item survives event trimming; a flood of events is capped per day | status urgent; events kept 201; 51st event refused true; safety after cap emergency |
| ✅ | M3 | Ask first: an old bill vs a newer photo becomes a plain question, nothing is overwritten | plan E-TOU-C; question: "Your 2019 bill says E-1, but your photo from Nov 2026 shows E-TOU-C. Which is right?" |
| ✅ | AF2 | Ask first: a newer bill vs an older photo is also a question, not an overwrite | plan E-TOU-C; question: "Your 2026 bill says E-TOU-D, but your photo from Nov 2026 shows E-TOU-C. Which is right?" |
| ✅ | AF3 | Ask first: use_new applies the offer with its original source and date; keep drops it | use_new -> E-TOU-D (agent_reported, 2026-12-01); keep -> E-TOU-C (read_from_photo); "yes" refused: true |
| ✅ | AF4 | Ask first: an unconfirmed offer never reaches the rate comparison | needs: wh_ready, confirm_change_rate_plan |
| ✅ | AF5 | Ask first: question values follow the grants (no ZIP without L1; no values to a write-only connection) | H1 no L1 leak: false; with L1: "In Dec 2026, your assistant told us your ZIP code is 11111, but you told us 94612 in Nov 2026. Which is right?" |
| ✅ | M4 | equipment_replaced needs a structured item (never guessed from text) and says what it reset | text-only refused: true; made year kept 2016; reset with item: water_heater_made_year,water_heater_fuel |
| ✅ | M5 | Unknown --home fails clearly at start (server and watch); --new starts an empty home that says 'setup', not quiet | server exit 2; watch exit 2; --new status setup |
| ✅ | M6 | Programs show only for homes they serve: no PG&E money for a SMUD home; 'may not apply' when unknown | SMUD sees ESA: false; PG&E ESA money: true; unknown utility ESA: May not apply to you: only for PG&E cust... |
| ✅ | M7 | Protocol: never claims 2026-07-28; negotiates supported versions; no structuredContent on 2025-03-26 | asked 2026-07-28 -> 2025-11-25; 2025-06-18 -> 2025-06-18; 2025-03-26 structuredContent: false |
| ✅ | M8 | Read-only (H1) connection still has a safety path; it stores nothing and can't record other events | H1 tools: what_needs_attention, get_ready_pack, home_status, record_event; safety emergency; stored false |
| ✅ | L1-L3 | Prototype keys rejected; errors show no internals and name the field sent; impossible dates refused | errors: ["water_heater_age_years must be a number of years","2 unknown fact names were ignored. Allowed: owns_home, home_type, year_built, sqft, zip, electric_utility, gas_utility, climate_zone, baseline_territory, rate_plan, has_solar, water_heater_fuel, water_heater_made_year, heating_fuel, heating_made_year, panel_amperage."] |
| ✅ | L5-L6-L10 | Too many facts refused; reset fact has no fake source; bidi and zero-width characters stripped | errors ["Too many facts in one event (max 32). None were used."]; reset source null; text "hievilx" |
| ✅ | L7 | An open safety item is repeated in the weekly digest until it's handled | day 1 sent; day 2 quiet; day 8 reminder true |
| ✅ | L9 | --grants "" is refused at start | exit 2 |

## Notes

- Network: 0 attempts during the run. Static scan of the server's modules for network code: none found.
- P2-06: address-first onboarding (roadmap item 5) is not built this round. The fixture `home-P` holds the facts that lookup would save, with the dataset links the PM listed.
- P2-16: the first watch run is a real run, so the weekly limit is recorded. Its output matched the `--dry-run` preview. There is no real channel yet; "sent" means printed and recorded.
- P2-13 uses a fixture incentive table (`--incentive-table`, test only). The 14-day money rule runs unchanged on it.
- Not tested here: a real general agent (Claude Desktop or Claude Code) using the doorway. That needs a person at a desktop (AT-19).
