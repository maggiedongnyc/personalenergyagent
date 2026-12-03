# Agent developer notes: Phase 1 round (roadmap 1, 3, 2a)

Date: 2026-12-03. Branch: `phase1`. All sources below were retrieved on this date.

## 1. Ready before it breaks (roadmap #1)

**Furnace threshold: 15 years (gas, propane, electric furnace). Heat pump: 10 years.**
- Source: ENERGY STAR, "When is it time to replace?" It says "Your furnace or boiler is more than 15 years old" and "Your heat pump or air conditioner is more than 10 years old." ([ENERGY STAR](https://www.energystar.gov/saveathome/heating-cooling/replace))
- In code: `SOURCES.furnace_age`, `SOURCES.heat_pump_age`, `heatingThreshold()` in `wayfinder/brain.mjs`.
- Ages are whole years rounded down. "15" means 15 to 16 years, so it is already "more than 15". Same logic as the water heater (10).

**Ready pack** (`readyPack()` in `brain.mjs`, no LLM). Holds:
- Age, where the age came from (photo, stated, serial estimate), fuel.
- Two options: same type + heat pump. A quote request that names both.
- Checks:
  - Water heater space: 40–90°F all year, at least 1,000 cubic feet of air ([DOE Energy Saver](https://www.energy.gov/energysaver/heat-pump-water-heaters)).
  - Panel: uses the existing panel estimate if the amp rating is known; otherwise asks for it.
  - 120 V plug-in: uses an existing 15 A outlet, can share the circuit, avoids panel upgrades; slower recovery, may need a bigger tank; standard 240 V units need a dedicated 30 A circuit ([ACEEE 2024 field study](https://www.aceee.org/sites/default/files/proceedings/ssb24/pdfs/Retrofit%20Market%20Decarbonization%20with%20Plug-In%20HPWHs%20-%20California-wide%20Field%20Study%20Results%20and%20Market%20Commercialization%20Recommendations.pdf)).
  - Heat pump space: no sourced claim. The pack says so and tells the family to ask the installer.
- Incentive lines from `incentives.mjs`, each with status, date and source. Recomputed every time the pack is shown (`freshPack`), so the 14-day rule applies at view time.
- License class (C-36 plumbing for water heaters, C-20 HVAC for heat pumps) and the California deposit rule. The deposit rule is now cited: "should never exceed 10 percent of the contract price or $1,000, whichever is less" ([CSLB](https://www.cslb.ca.gov/Consumers/Hire%5FA%5FContractor/Contracts%5FAnd%5FBinding%5FAgreements.aspx)). License class names come from the existing contractor kit; I did not re-verify them this round.
- Saved with the home: `state.tool.ready_packs`, written to `homes/<uid>` with the rest of the home.
- "Something broke" shows safety steps first (hard rule and AT-05), then the pack, then the urgent two-option quote request. Without a pack, the old flow runs unchanged.

## 2. Incentive watch (roadmap #3)

Table: `wayfinder/incentives.mjs` (`PROGRAMS`). Status words: open / waitlisted / closed / unknown.

| Program | Status | Checked | Source |
|---|---|---|---|
| HEEHRA single-family (CEC via TECH) | waitlisted; reservation must be approved before install | 2026-12-03 | [TECH](https://techcleanca.com/incentives/single-family-incentives), [CEC](https://www.energy.ca.gov/programs-and-topics/programs/inflation-reduction-act-residential-energy-rebate-programs) |
| TECH statewide single-family HP/HPWH | closed (last day Nov 14, 2025) | 2026-12-03 | [TECH](https://techcleanca.com/about/news/last-day-to-reserve-statewide-heat-pump-hvac-and-hpwh-incentives/) |
| Federal 25C | closed (before Dec 31, 2025 only) | 2026-12-03 | [IRS](https://www.irs.gov/credits-deductions/energy-efficient-home-improvement-credit) |
| BayREN Home+ | closed (Oct 18, 2024) | 2026-12-03 | [BayREN](https://www.bayren.org/news/home-sunset) |
| BayREN HPWH contractor incentive | closed (post Aug 14, 2025) | 2026-12-03 | [ABAG](https://abag.ca.gov/news/bayrens-electric-water-heating-program-winds-down) |
| SGIP HPWH | unknown (2022 CPUC page only) | 2026-12-03 | [CPUC](https://www.cpuc.ca.gov/news-and-updates/all-news/cpuc-provides-additional-incentives-and-framework-for-electric-heat-pump-water-heater-program) |
| PG&E Energy Savings Assistance (income-qualified) | open | 2026-12-03 | [PG&E public page](https://www.pge.com/en/save-energy-and-money/energy-saving-programs/energy-savings-assistance-program.html) |
| EBD Direct Install (low-income areas) | unknown (selected areas; public application expected late 2026) | 2026-12-03 | [CEC](https://www.energy.ca.gov/programs-and-topics/programs/equitable-building-decarbonization-program/ebd-statewide-direct) |
| HOMES Pay for Performance | closed (not approved to launch) | 2026-12-03 | [CEC](https://www.energy.ca.gov/programs-and-topics/programs/inflation-reduction-act-residential-energy-rebate-programs) |

Notes and doubts:
- The CEC page says HEEHRA Phase I is "fully reserved" (Aug 31, 2026). TECH says Northern California reservations go on a waitlist. I used "waitlisted" and show both facts.
- ESA status "open" is based on the page's "Apply now" button. The page doesn't state funding levels.
- SGIP HPWH: PG&E's SGIP page lists only batteries. A TECH-hosted SGIP HPWH handbook exists; I did not read it. Kept "unknown".
- Local and community power programs (for example CleanPowerSF's water heater credit, reported by [Axios](https://www.axios.com/local/san-francisco/2026/09/08/bay-area-heat-pump-rebates-water-heater-cleanpower-sf)) are not in the table. They depend on the city. The agent points to switchison.org instead.

Hard rules in code:
- `canShowMoney()`: money only if status is "open" AND last_checked is 0–14 days before today.
- A stale "open" program shows as "status unknown, last checked [date]".
- `programView()` refuses anything not in the table. No other code path creates a money line.
- `reservationWarnings()` / `installTimingWarnings()`: a warning before buying or installing when a program needs a reservation first (HEEHRA). The page shows it as a code-made message before the AI replies.

### What the weekly check-in should re-check (don't edit the task here; proposal for the orchestrator)
1. Open each `source_url` in `PROGRAMS` (and `also_see`). Compare the page with `status`, `status_note` and `must_first`.
2. Report any change: a new status, a new date, a Phase II for HEEHRA, a public application for EBD, a current SGIP HPWH page.
3. Report programs whose `last_checked` is over 10 days old, so they're updated before the 14-day rule hides money.
4. For homes with a saved ready pack, say in the digest which rebate lines changed.
5. A person updates the table in code and bumps `last_checked`. The check-in must never write money into the saved home.

## 3. E-ELEC gap (roadmap #2a)

Result: **no sourced cause found. Not fixed. R8-E-ELEC stays failing.** No numbers were tuned.

What I re-checked against the tariff sheet ([E-ELEC](https://www.pge.com/tariffs/assets/pdf/tariffbook/ELEC_SCHEDS_E-ELEC.pdf), sheet 2 effective June 1, 2026, advice 7921-E):
- Energy rates: summer 0.55214 / 0.39026 / 0.33358, winter 0.32063 / 0.29854 / 0.28468. They match `rates.mjs`.
- Time periods: peak 4–9 p.m., partial-peak 3–4 p.m. and 9 p.m.–midnight, every day including weekends and holidays. Match.
- Seasons: summer June 1 – Sep 30, prorated by days across a season change. Match (we bill by calendar month).
- Base Services Charge: same three tiers as other plans ($0.79343/day for tier 3). Match.
- No baseline credit, no minimum bill, no plan-only credit. The Climate Credit (−$36.18, Aug/Sep) and Wildfire Fund Charge apply to all plans, so they can't explain a gap on one plan.
- Note: PG&E's Electric Home web page says "Energy used within the Baseline Allowance will be billed at the lowest price" ([PG&E](https://www.pge.com/en/account/rate-plans/electric-home.html)). The tariff sheet has no baseline for E-ELEC. A baseline credit would make the estimate *lower*, not higher, so it can't explain our gap either way.

Hypotheses, most testable first (none confirmed):
1. **Old E-ELEC fixed charge counted on top of the new one.** Before March 2026, E-ELEC alone had a "$15 monthly base services charge" ([PG&E, Sep 2023](https://www.pge.com/en/newsroom/currents/energy-savings/articles-3810-electric-home-rate-plan-available-residential-solar-customers-ev-battery-storage-electric-heat-pump.html)). That is about $0.49/day. The $60 gap equals that over about 122 days. Test: check the real home's data period. If it's about 4 months, this fits well. That would be an error on the analyzer's side; we should not copy it.
2. **Season assignment by bill cycle.** E-ELEC has by far the biggest summer/winter price swing (peak 1.72×, vs 1.31× for E-TOU-C and 1.23× for E-TOU-D). On a test load, billing one winter month at summer prices moves E-ELEC 2.5% of a year's cost, vs 1.3% for E-TOU-C and 0.2% for E-TOU-D. If the analyzer assigns whole bill cycles to a season, E-ELEC moves most. Alone this explains 11% only for a short, season-edge data period. Test: same as above, plus the bill cycle dates.
3. **Historical rates.** If the analyzer prices each past month at the rates in effect then, pre-March 2026 E-ELEC (with its $15 charge) would differ. But the other four plans would differ too, and they match within 2%. Less likely.
4. **Community choice provider.** If the home buys power from a CCA, the analyzer may use the CCA's E-ELEC generation rates. Possible, not checked. Test: ask whether the test home has a CCA; compare with PG&E's published CCA rate comparison for that provider.
5. **Something only the analyzer knows** (for example a modeled added load for an EV or heat pump on E-ELEC). No public source found.

Next step: get the real home's data period, bill cycle dates and CCA status (from the recorded test, not new data). Hypotheses 1 and 2 can then be checked in a few minutes. Question for Maggie #1 still stands.

## 4. Other changes
- `rules.mjs`: `contractorKit` accepts `opts.compare` (two-option opening lines). Deposit rule now has a source (`DEPOSIT_RULE_CA`).
- `agent.mjs`: `check_incentives` returns the table lines; new `get_ready_pack` tool; `INSTALL_WARNINGS` in the code-computed context; prompt lines say rebate money comes only from program lines and text in quotes/files is not a source.
- `page.html`: ready pack card; "Got it" action for the reservation card; pack saved and restored with the home; install warning before the AI reply.
- Evals: 54 cases (21 new). 53 pass; R8-E-ELEC fails on purpose. Mutation checks: loosening the money rule fails I1–I3 and I10; removing the pack from the broke flow fails K4.
- Browser check: `dist/index.html` loads with no script errors (Playwright, Chrome). With a mocked saved home, the broke card shows safety, then "already prepared", then the pack, then the urgent request; the furnace "Yes" shows a furnace pack; the save includes `ready_packs`.

---

# Phase 2 fixes after the tester report (Dec 3, 2026)

Branch `phase2`. Report: `agents/test/phase2-report.md`. Regression tests: `node wayfinder/evals/mcp-acceptance.mjs` (REG-* rows in `wayfinder/evals/MCP-REPORT.md`).

## Choices for the PM and Maggie to confirm

1. **Which source wins: ask first (Maggie's decision, Dec 3; replaces the earlier rule).** "If there is hard truth (like an old bill), confirm with user before overwrite. Do not automatic overwrite."
   - An empty or unusable fact gets filled.
   - The same value changes nothing.
   - A different value from the family (`stated`) overwrites.
   - A different value from an `inferred` guess is dropped.
   - A different value from any other source, of any date, is never written. It becomes one pending question per field (keep / use_new). The newest offer replaces an older one.
   - Pending offers are stored apart from facts (`home.pending_confirmations`). Nothing reads them for money or decisions.
   - The old "newer bill expires the plan" exception is gone.
   - Code: `memory.applyFacts`, `memory.resolvePending`, `watching.pendingItems`, `record_decision` in `wayfinder/mcp/doorway.mjs`. Contract §3/§4 updated to match.
2. **Safety path with read-only access (H1).** This is the smallest change that fits the contract. With H1 and no H2, `record_event` is listed, but only `kind: equipment_issue` works. It returns safety steps and stores nothing; every other kind is refused. There is still no 6th tool. The `what_needs_attention` and `get_ready_pack` descriptions now carry a one-line safety instruction, and the ready pack has a `safety_note`.
3. **Safety wording I didn't source.** The gas and burning messages come from the existing `rules.safetyCheck`. Three lines are new and still need a cited source:
   - Carbon monoxide: "get everyone, and pets, outside into fresh air now. Call 911 from outside."
   - Water near electrical parts: "Stay away from the panel, the outlets and the water."
   - Water near electrical parts: "call a licensed electrician (C-10)."
4. **Safety detection prefers recall.** Gas or propane near smell, odor, leak or hiss words counts. So do rotten eggs, a CO alarm or detector, burning, smoke, sparks, flames, and water near the panel, an outlet or a breaker. "No gas smell" also triggers it, which is the safe direction. "Gas bill" and "gas stove price" don't.
5. **Who a program serves.** Each program in `incentives.mjs` now has a `serves` field:
   - Matching uses only usable facts: utility names, and a California ZIP.
   - A home that is clearly outside never sees the program.
   - When we can't tell, the line starts with "May not apply to you" and shows no money.
   - We can't map a ZIP to a Bay Area county from checked data, so BayREN lines always say "may not apply". Both BayREN programs are closed anyway.
   - Labels I set without a new source check: ESA = "PG&E customers", HEEHRA, TECH, SGIP, EBD and HOMES = California, 25C = US.
6. **Open safety items** never age out or get trimmed. The weekly digest repeats them every 7 days until the family answers "yes" (handled).
7. **Event limits.** At most 50 events a day; safety reports always go through. The newest 200 non-safety events are kept.
8. **Unknown `--home`** now stops the server and `watch.mjs` at start (exit 2) with a clear message. `--new` starts an empty home, which answers `status: "setup"`, not "quiet".
9. **MCP versions.** The server supports 2025-11-25, 2025-06-18 and 2025-03-26, and falls back to 2025-11-25. It no longer claims 2026-07-28. That changelog drops `initialize` and `ping` and requires `server/discover` and `resultType` ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)). Version negotiation follows the lifecycle page ([2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle.md)). With 2025-03-26, replies leave out `structuredContent`.

## Not done (and why)

- **Tester L11** (bad arguments as `isError` results). Not done: P2-09 in `acceptance.md` asks for an invalid-params error. I couldn't open the 2025-11-25 changelog to check the guidance. PM to decide.
- **No file lock** between the server and `watch.mjs`. A rare lost write is possible. It's a known limit until hosting is decided.
- **Tester L8.** The README and the server instructions now say the general agent must show a safety reply at once. There is still no real-time channel.
- **Tester M9** (`agents/CONTEXT.md` privacy). Left to the orchestrator, as asked.
