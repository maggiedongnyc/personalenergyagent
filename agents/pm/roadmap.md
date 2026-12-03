# Roadmap

Date: 2026-12-03. The gate for every item:
1. A **real customer problem**, with evidence.
2. **No good existing solution** (checked).
3. We can **build it from outside** with public information.

An item that fails any gate is cut. Pain numbers refer to the doc "Homeowner Energy Pain: Top 5 Problems".

---

## Phase 1: homeowner specialist agent (buildable now)

Ranked by value.

### 1. Ready before it breaks, finished (water heater and furnace)

- **Problem.** Equipment dies and the decision is made in panic. About 90% of water heater replacements are emergencies ([ACEEE](https://www.aceee.org/sites/default/files/proceedings/ssb24/pdfs/Retrofit%20Market%20Decarbonization%20with%20Plug-In%20HPWHs%20-%20California-wide%20Field%20Study%20Results%20and%20Market%20Commercialization%20Recommendations.pdf), via pain doc #2). Under time pressure people pick like-for-like gas ([VEIC / CalNEXT](https://www.veic.org/our-impact/reports/emergency-replacement-heat-pump-water-heater-market-study)).
- **Why existing solutions fail.**
  - Home-maintenance apps flag appliances "due for replacement before they fail", but don't prepare quotes, rebates or the panel check ([House.IQ](https://apps.apple.com/us/app/id6758587960)).
  - Enervee's utility marketplace serves failure-driven buyers, but only where a utility runs it. Its example program's incentive budget was fully subscribed by Feb 24, 2026 (vendor-reported, [Enervee](https://www.enervee.com/programs/water-heaters)).
  - Reservoir sells its own predictive water heater in metro Boston. That is a product, not a neutral helper ([ACP](https://www.acp.vc/post/bring-water-heaters-into-the-ai-era-announcing-our-investment-in-reservoir)).
- **What to build (small).** Most of it exists (`brain.mjs` `wh_ready`, `brokeFlow`, `contractorKit`). Finish it:
  - (a) A furnace path to match the water heater path (age from label, ready at 15+ years; **threshold unverified**, see questions).
  - (b) A one-page "ready pack" the family keeps. It holds: age and fuel, the two-option quote request (same type + heat pump), the panel/space/120 V plug-in check, the incentive status with a date, the license and deposit rules.
  - (c) "It broke" opens the pack in one tap.
- **How we'll know.** In a test home with a 13-year-old unit, the ready pack exists before the simulated failure. On "it broke", the family sees safety steps, then the pack, in under 30 seconds. Real-user signal: at least 5 of 8–10 interviewees say they would keep the pack.
- **Effort:** M.

### 2. Running-cost answer for the replacement and the rate

- **Problem.** The bill keeps rising and nobody can say why (pain #1). 47% of people weren't sure of their rate plan ([Energy News Network](https://energynews.us/2019/12/02/survey-customer-education-needed-for-time-of-use-rates-to-be-successful/)). And the March 2026 PG&E bill change added a ~$24/month Base Services Charge and lowered per-kWh prices. PG&E itself says that "may or may not lead to a lower total bill" ([PG&E](https://www.pge.com/en/newsroom/currents/energy-savings/pg-e-s-restructured-electric-bill-debuts-in-march-2026-.html)). A family choosing a heat pump water heater can't see what it does to *their* bill.
- **Why existing solutions fail.**
  - PG&E's account tools compare bills and explain month-to-month changes ([PG&E](https://www.pge.com/en/account/billing-and-assistance/understand-your-bill/compare-bills-and-view-usage-history.html)).
  - PG&E has an EV rate calculator ([PG&E rate resources](https://www.pge.com/en/account/rate-plans/rate-resources.html)).
  - We found no public tool that prices *the family's own usage plus a new heat pump water heater or heat pump* on every plan, including plans that only open once you electrify (EV2-A, E-ELEC).
- **What to build (small).**
  - (a) Fix or explain the E-ELEC 11% gap (the only failing eval).
  - (b) Add a "what if" input: add an HPWH, a heat pump or an EV to the real hourly usage, then re-price every plan.
  - (c) Feed the result into the ready pack as one line, e.g. "On your usage, a heat pump water heater adds about $X a year on E-TOU-C, or saves $Y if you move to E-ELEC."
  - Load shapes must come from a cited public source (**not yet chosen**).
- **How we'll know.** All 5 plans within 3% of PG&E's own tool on the real test home (R8). The what-if direction matches a hand calculation on 2 test homes. The family-facing answer is one sentence, with a source.
- **Effort:** M.

### 3. Incentive watch with the order of steps

- **Problem.** Incentives move, run out, or get lost on a technicality (pain #4).
  - HEEHRA single-family rebates were fully reserved statewide as of Feb 24, 2026. Waitlisted projects qualify only if the heat pump is installed after the reservation is approved ([TECH Clean California](https://techcleanca.com/incentives/single-family-incentives)).
  - Statewide TECH single-family HPWH and heat pump HVAC reservations ended Nov 14, 2025 ([TECH](https://techcleanca.com/about/news/last-day-to-reserve-statewide-heat-pump-hvac-and-hpwh-incentives/)).
  - Pages online still list ended federal credits (pain doc).
- **Why existing solutions fail.**
  - Rewiring America's API covers federal incentives. It says state, local and utility incentives are "being rolled out on varying timelines". Its page doesn't mention funding status or waitlists ([Rewiring America](https://www.rewiringamerica.org/tools/incentive-api)).
  - TECH's budget report is addressed to contractors ([TECH](https://techcleanca.com/about/news/heat-pump-water-heater-incentive-funding-updates-for-pge-smud-and-municipality-service-areas)).
  - Nobody watches the 3–5 programs that matter for *one* home and warns before a wrong step.
- **What to build (small).**
  - (a) A short list of programs per home: id, status, last checked date, source URL, "must happen first" steps.
  - (b) The weekly check-in re-reads the source pages and flags any change.
  - (c) A hard rule in code: never show money from a program whose status isn't "open" with a check date within 14 days.
  - (d) A warning before the contractor buys or installs, when a program requires a reservation first.
- **How we'll know.** No ended or reserved program is ever presented as available (eval). A status change on a source page shows up in the next weekly digest. Every money claim has a source and a date.
- **Effort:** M.

### 4. Wayfinder as a tool server for general agents

- **Problem.** The same pains #1, #2 and #4, but the family now lives inside a general assistant. Asking them to open one more page fights "context has to cost the family almost nothing" (concept brief).
- **Why existing solutions fail.** The dots, Muse and Spark launch pages don't mention home energy, tariffs or rebates ([OpenAI](https://openai.com/index/introducing-dots/), [Meta](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/), [TechCrunch on Spark](https://techcrunch.com/2026/05/19/google-introduces-gemini-spark-a-24-7-agentic-assistant-with-gmail-integration/)). Spark connects to services over MCP (same TechCrunch source), and Poppy routes are built on MCP and OpenAPI ([Sierra](https://sierra.ai/blog/poppy)). So a specialist MCP server is the natural plug.
- **Evidence caveat.** We have no direct evidence that general agents give *wrong* energy answers. AT-20 tests it. If they don't, this item drops in rank.
- **What to build (small).** Expose the Phase 1 tools in `contract.md` as an MCP server (reuse the zero-dependency `server.mjs` pattern). The home profile stays in Wayfinder. The general agent gets only the facts the family allowed.
- **How we'll know.** One general agent (Claude Desktop is enough for the first test) completes the "water heater is 13" and "compare my rates" jobs through the tools. The answers match the page. Not one account-changing call is possible.
- **Effort:** M.

### 5. Quote check (not a price verdict)

- **Problem.** No way to tell if a contractor or quote is fair (pain #3). Bids for basically the same scope can be $5,000 apart ([EnergySage](https://www.energysage.com/heat-pumps/heat-pumps-expensive-moneys-worth)). Contractors steer people away from heat pumps and use pressure tactics (pain doc, mostly via The Cool Down: **weaker evidence**).
- **Why existing solutions fail.**
  - QuoteScore reviews HVAC quotes with human experts. It was a free beta in Dec 2024; current status is unknown, and it doesn't cover water heaters ([HVAC.com](https://www.hvac.com/expert-advice/QuoteScore/)).
  - Quote-matching services like 3HVACQuotes (Fresno) find contractors, not problems in a quote ([WBOC](https://www.wboc.com/online_features/press_releases/3hvacquotes-launches-ai-powered-hvac-price-comparison-service-in-fresno/article_896de614-3858-561d-9a47-96c6b8712dba.html)).
  - None checks a quote against what the agent already knows about the home and the rebate rules.
- **What to build (small).** The family adds 1–3 quote photos. Fixed code checks each one:
  - License class matches the job, plus a link to verify the number.
  - Deposit is within the California limit.
  - Permit included.
  - Model and size named.
  - Electrical work listed if the panel check says it's needed.
  - A heat pump option offered.
  - Rebate steps don't conflict with item 3.

  Output: "3 things to ask before you sign". **No price verdict.** We have no reliable public price data.
- **How we'll know.** On 5 sample quotes (made-up, realistic), it catches every planted problem with no false alarms on a clean quote. It never says a price is "fair" or "too high".
- **Effort:** M.

(Five items. A sixth slot is left open on purpose, for whatever the interviews rank first.)

---

## Considered and cut

| Idea | Gate failed | Why |
|---|---|---|
| Stand-alone "why did my bill change" explainer | 2 | PG&E's account already explains why a bill was higher or lower ([PG&E](https://www.pge.com/en/account/billing-and-assistance/understand-your-bill/compare-bills-and-view-usage-history.html)). We'd add little without the bill itself. Revisit if interviews say the utility's answer doesn't help. |
| Automatic rate switch or program enrollment | 3 | There is no utility write access, and the project rule is "agent recommends, family decides". Phase 2 drafts only. |
| Contractor marketplace or booking | 2 | EnergySage, Thumbtack, 3HVACQuotes and Enervee exist. Referral fees also conflict with neutrality (concept brief §7). |
| "Is this price fair?" verdict | 3 | No reliable public price data. A wrong verdict costs real money. |
| Device control: charging schedules, heat-wave pre-cooling | 2 | Device makers and utility programs already do this, e.g. [Tesla Opticaster](https://electrek.co/2026/07/08/tesla-home-opticaster-ai-energy-platform/). It also needs device access we don't have. |
| Reading forwarded utility emails | 1 | No evidence yet that families miss notices. It carries a high privacy cost. Ask in interviews first. |
| Moving: stop/start service, fix a wrong bill, payment plan | 3 | All need account access. Moved to Phase 2. |
| Panel upgrade wall as its own flow | 1 (weakening) | PG&E reports the queue for new service fell nearly 97% from mid-2023 to Dec 2025 (pain doc #5). The panel check stays inside item 1. |
| Solar / net-metering pricing | 3 | Tariff complexity. Wayfinder already refuses instead of guessing (eval R6). Keep refusing. |

---

## Phase 2: utility side (fictional Example Utility)

Build only after Phase 1 items 1–4 ship. Each item is a door that removes a step the family does by hand today.

| # | Door | Removes this manual step | Notes |
|---|---|---|---|
| 1 | `/.well-known/poppy.json` + real OAuth 2.1 (PKCE) consent screen | Picking scopes inside a demo | Poppy discovery file and OAuth ([Sierra](https://sierra.ai/blog/poppy)); MCP auth spec already cited in the brief |
| 2 | `usage:read` returns real-format Green Button interval data | Downloading the usage file | Same format Wayfinder already parses (`interval.mjs`) |
| 3 | `enrollments:read` + `check_program_conflicts` with real enrollments | Family remembering what they're enrolled in | Already simulated in `core.mjs` |
| 4 | `application:draft` for rate change, load evaluation, rebate preapproval | Filling forms | Already draft-only; the confirm step stays in the utility's channel |
| 5 | Events: `bill_issued`, `rate_changing`, `application_status_changed`, `outage_started` | Checking weekly | Poppy push notifications **not confirmed** in the Sierra posts read; see `contract.md` |
| 6 | Utility agent route for disputes and moves | Calling the call center | Company-agent route in Poppy ([Sierra](https://sierra.ai/blog/poppy)) |
