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
| ✅ | P2-07 | Agent-reported fuel can't overwrite a photo reading; listed as a conflict | conflict {"field":"water_heater_fuel","kept":"gas","kept_source":"read_from_photo","offered":"electric_resistance"}; status shows gas |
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

## Notes

- Network: 0 attempts during the run. Static scan of the server's modules for network code: none found.
- P2-06: address-first onboarding (roadmap item 5) is not built this round. The fixture `home-P` holds the facts that lookup would save, with the dataset links the PM listed.
- P2-16: the first watch run is a real run, so the weekly limit is recorded. Its output matched the `--dry-run` preview. There is no real channel yet; "sent" means printed and recorded.
- P2-13 uses a fixture incentive table (`--incentive-table`, test only). The 14-day money rule runs unchanged on it.
- Not tested here: a real general agent (Claude Desktop or Claude Code) using the doorway. That needs a person at a desktop (AT-19).
