# Roadmap

Date: 2026-12-03.

> **Changed Dec 3.**
> - Phase 1 is mostly done. Status table below.
> - Old item 4, "Wayfinder as a tool server for general agents", is **dropped in that form**. A general agent with web search got 6 of 6 energy facts right (CONTEXT, Dec 3). Facts are not our edge.
> - New **Phase 2: background agent + MCP doorway** (5 items). It replaces old item 4.
> - The old "Phase 2: utility side" is now **Phase 3**. Its table is unchanged.
> - Phase 1 items 2b/2c (what-if) and 5 (quote check) are **parked**, not cut. Reasons below.

The gate for every item:
1. A **real customer problem**, with evidence.
2. **No good existing solution** (checked).
3. We can **build it from outside**, now, with public information.

An item that fails any gate is cut. Pain numbers refer to the doc "Homeowner Energy Pain: Top 5 Problems".

---

## Phase 1 status: homeowner specialist agent

| # | Item | Status | Proof |
|---|---|---|---|
| 1 | Ready before it breaks (water heater + furnace) | **Done.** Furnace path (15 years; heat pump 10, [ENERGY STAR](https://www.energystar.gov/saveathome/heating-cooling/replace)). Ready pack. "Something broke" asks own or rent first, then safety, then the pack. | `brain.mjs` `readyPack`, `brokeFlow`; evals T1, T2 |
| 2a | Fix the E-ELEC gap | **Open.** Still 11% below PG&E's Rate Plan Analyzer on one home. Cause unknown. | evals R8 (the only failure, 57/58) |
| 2b–c | What-if (add HPWH / heat pump / EV, re-price every plan) | **Parked.** No cited public load shape chosen. And a general agent priced Maggie's real file correctly, so the rate answer alone is weak as an edge. Revisit if interviews rank the bill first. | — |
| 3 | Incentive watch, with steps in order | **Done.** 9 programs, each with status, check date and source. Money only if "open" and checked within 14 days. Reservation-first warning. | `incentives.mjs`; agents/dev/notes.md |
| 4 | Tool server for general agents | **Dropped in this form.** Replaced by Phase 2 items 1–3. | CONTEXT, Dec 3 |
| 5 | Quote check (no price verdict) | **Parked.** The decision is rare (every 10+ years). A general agent can already read a quote. Our only edge would be checking it against home memory and the rebate steps, which needs Phase 2 item 1 first. | — |
| — | Tester fixes (dates on money, own/rent, silent errors, data removal) | **Done.** 5 minor items left. | agents/test/report.md |

---

## Phase 2: background agent + MCP doorway

Ranked by value. Build in this order: each item uses the one above it.

The shared problem: energy **events** are frequent (bills, rate changes, peak days, outages), big **decisions** are rare (water heater 10+ years, furnace 15+), and the family's **attention** is rarest (CONTEXT, Dec 3, Accenture figures). Nobody keeps the record of one home and watches it on the family's behalf.

How the existing options fall short, checked once for all five items:
- **Hint** builds a home profile from an address (property records, weather, utility information), adds documents and photos, and sends push reminders from a maintenance schedule. It is iOS only, free, and earns affiliate revenue from service providers ([TechCrunch](https://techcrunch.com/2026/07/29/hint-a-new-AI-startup-co-founded-by-martha-stewart-offers-an-AI-assistant-for-homeowners/)). It started as a decarbonization-incentives tool (same source). It is the closest rival. It reaches people through its own app only (that article mentions no other channel), so a general agent can't ask it anything.
- **Casa** is a membership with on-call handymen and a "curated team" of pros ([Pulse 2.0](https://pulse2.com/casa-raises-27-million-to-automate-home-maintenance-for-monthly-members/)). That article doesn't mention energy, utilities or rebates. Price is in the competitive scan doc.
- **Nest System Health Monitor** alerts by email or app when a forced-air HVAC system misbehaves. It says nothing about replacement age, decisions or rebates, and says it is no substitute for a pro ([Google](https://support.google.com/googlenest/answer/9984225?hl=en)).
- **Reservoir** sells its own heat pump water heater ($5,000 / $6,500 installed) in the Boston area ([TechCrunch](https://techcrunch.com/2026/08/12/reservoir-raises-8m-to-make-water-heaters-that-people-and-the-grid-will-actually-want/)). It sells a product. It doesn't plan the replacement of a unit you already own (not mentioned).
- **General agents** got the facts right (CONTEXT, Dec 3). Muse "keeps working after the app closes" ([Meta](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/)), so a general agent *could* watch. We found no evidence that any of them keeps sourced, expiring home facts or a checked program table. **This is our main bet and is unproven.**

### 1. Home memory model

- **Problem.** Every useful answer depends on a few home facts (age, fuel, plan, panel). Today Wayfinder stores facts with a source, but no date, confidence or expiry. A rate plan from last year or a water heater that was replaced still looks true.
- **Why existing solutions fail.** Hint keeps a profile, but inside its own app. General-agent memory is general: no field-level source, no expiry, no "confirm before deciding". Nest and Reservoir know one device each.
- **What to build (small).** About 16 facts, each with value, source, observed date, confidence and expiry (schema in `contract.md` §4). Built on the existing field schema and provenance rules in `rules.mjs` (stated always wins). Store equipment *year made*, not age, so age stays right. A decision that depends on a guessed or expired fact asks to confirm first.
- **How we'll know.** Acceptance P2-05, P2-06, P2-07, P2-15. A 14-month-old rate plan is shown as expired, and no saving is shown from it.
- **Effort:** S–M.

### 2. Watching rules

- **Problem.** Attention is rare (see above). Equipment ages, rebates change status (HEEHRA moved to waitlist, [TECH](https://techcleanca.com/incentives/single-family-incentives)), tariffs change. The family won't track any of it.
- **Why existing solutions fail.** Hint sends maintenance reminders, not rebate or tariff changes (not mentioned in the article). Nest watches run time, not decisions. Nobody re-checks the programs for one home.
- **What to build (small).** A `watch` run in code, reusing `brain.review`, `incentives.mjs` and the existing weekly scheduled task.

  | What is checked | How often | Becomes "needs you" when |
  |---|---|---|
  | Equipment age vs. threshold (water heater 10, furnace 15, heat pump 10) | Every run (age is computed from year made) | It crosses the threshold and there is no ready pack. Once; "not now" snoozes 30 days. |
  | Rebate table (status, date, steps) | Weekly re-check of source pages (existing task) | A change alters what this family should do (for example waitlist to open, for a home with a ready pack). Otherwise it is only "watched". |
  | Table freshness | Every run | Never to the family. A row older than 10 days alerts the maintainer. Older than 14 days, money hides itself. |
  | Published tariffs | Weekly | A new tariff changes the cheapest plan for this home by more than the "worth switching" bar. |
  | Fact expiry | Every run | An expired or guessed fact blocks a pending decision. Asked as one question, in the same message. |
  | Safety events (gas or burning smell reported) | On every `record_event` | Always, at once, never batched or snoozed. |

  Limit: at most one non-safety message a week. **If nothing needs the family, nothing is sent.**
- **How we'll know.** P2-02 (quiet), P2-03, P2-04, P2-11, P2-16.
- **Effort:** M.

### 3. MCP doorway (5 tools)

- **Problem.** The family increasingly talks to one general agent (dots, Muse, Spark). Gemini Spark connects to services over MCP ([TechCrunch](https://techcrunch.com/2026/05/19/google-introduces-gemini-spark-a-24-7-agentic-assistant-with-gmail-integration/)). If Wayfinder's memory and "needs you" list sit in a page, the general agent can't see them.
- **Why existing solutions fail.** Hint, Casa, Nest and Reservoir reach people through their own app or email (sources above). None of them is described as offering an MCP doorway.
- **What to build (small).** A stdio MCP server, `wayfinder/mcp/server.mjs`, copying the zero-dependency pattern of `server.mjs`. Tools: `what_needs_attention`, `get_ready_pack`, `home_status`, `record_event`, `record_decision`. Specs in `contract.md` §3. One server process is bound to one home at launch. No tool takes a home id. No LLM inside the server. Local stdio first; hosting later.
- **Cut from the doorway:** `compare_my_rates`, `check_incentives`, `it_broke` as separate tools. A general agent already answers those facts. "It broke" arrives as a `record_event` and returns safety first plus the pack.
- **How we'll know.** P2-01, P2-08, P2-09, P2-10, P2-12, P2-13, P2-14. One real general agent (Claude Desktop is enough) completes "anything I need to know about my home?" through the doorway.
- **Effort:** M.

### 4. Reaching the family

- **Problem.** A background agent that can't reach anyone is a page again. MCP is pull only: with stdio the client starts the server, and with HTTP the server can only send on a stream the client opened ([MCP transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)).
- **Why existing solutions fail.** Hint reaches people by its own app's push. Nest by email or its app. Neither reaches a family's general agent.
- **What to build now (small).** Extend the existing weekly scheduled task: run `watch` on the owner's saved home. Send the owner a digest **only** when `what_needs_attention` is not quiet. Owner only. No new channel.
- **What a real channel needs (not built in Phase 2):**
  - General agent: it must call `what_needs_attention` on its own schedule. Whether dots, Muse or Spark let a third-party tool run on a schedule is **unverified**.
  - Email: a sending domain with SPF or DKIM, valid DNS, TLS, spam complaints below 0.3% ([Google sender guidelines](https://support.google.com/a/answer/81126)). Plus opt-out and a verified family address.
  - Text: in the US, app-to-person texting over a 10-digit number must be registered (brand + campaign, with opt-in, opt-out and help) ([Twilio](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc)). That means registering as a business.
  - A hosted server and real family accounts. Both are later decisions (CONTEXT: the workspace can't host a public server).
- **How we'll know.** In a test week where nothing changed, no digest goes out (P2-02). In a week where the water heater crosses 10, exactly one digest goes out.
- **Effort:** S.

### 5. Address-first onboarding, with labeled guesses

- **Problem.** A blank form costs attention the family doesn't spend. The CONTEXT plan: address first, then guess, then confirm only when a decision depends on it.
- **Why existing solutions fail.** Hint already does address-first from property records ([TechCrunch](https://techcrunch.com/2026/07/29/hint-a-new-AI-startup-co-founded-by-martha-stewart-offers-an-AI-assistant-for-homeowners/)). So this is **not new**. We copy the pattern because the memory model needs it, not as a feature to sell. Kept small for that reason.
- **What free public data can do in California (checked Dec 3):**

  | Fact | Source | Usable? |
  |---|---|---|
  | Coordinates, county, census tract | [Census Geocoder](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html). The docs show plain URL requests with no key. Coordinates are approximate ([Census](https://www.census.gov/programs-surveys/geography/technical-documentation/complete-technical-documentation/census-geocoder.html)). | **Yes.** But the address leaves the device. Tell the family. |
  | Electric utility (IOU or city utility) | CEC "Electric Load Serving Entities (IOU & POU)", CC BY, updated Nov 17, 2026. Boundaries are approximate ([data.gov](https://catalog.data.gov/dataset/electric-load-serving-entities-iou-pou)). | **Yes, as "likely".** Confirm from a bill. Download once, look up locally. |
  | Community choice provider | CEC "Electric Load Serving Entities (Other)", CC BY, Aug 2025. Approximate, and not every provider is included ([data.gov](https://catalog.data.gov/dataset/electric-load-serving-entities-other)). | **Yes, as "guess".** |
  | Gas utility | CEC "California Natural Gas Service Area", CC BY, last updated Dec 2020 ([data.gov](https://catalog.data.gov/dataset/california-natural-gas-service-area)). | **Yes, as "guess"** (old file). |
  | Building climate zone (1–16) | CEC "California Building Climate Zones", CC BY, updated 2021 ([data.gov](https://catalog.data.gov/dataset/california-building-climate-zones)). | **Yes.** Stable. |
  | Baseline territory (for tiered rates) | We found no public address lookup. | **No.** Read it from the bill. |
  | Year built, square feet | No free statewide source found. County by county: Alameda sells characteristics for a fee; owners get their own free with ID ([Alameda County Assessor](https://acgovd.alamedacountyca.gov/assessor/resources/records.htm)). LA County roll data with year built and size is published openly, but only for 2006–2016 ([Santa Monica Open Data](https://data.santamonica.gov/dataset/assessor-parcels-data---2015/resource/195cff5e-bfe4-4f62-af8a-33ae7c2d239d)). | **No, not statewide.** At most a neighborhood guess: Census table B25035, median year built ([Census Reporter](https://censusreporter.org/tables/B25035/)). The Census data API needs a free key (it answered "Missing Key" when we tried). Label it "neighborhood median, not your home". |

- **What to build (small).** Address → geocode → local lookups in the four CEC files → facts saved with `source: public_data`, confidence "likely" or "guess", and the dataset link and date. Keep only the ZIP after lookup unless the family opts in. Then ask for the two things that matter most: a bill photo (plan, territory, confirms utility) and a water heater label photo.
- **How we'll know.** P2-06. On 5 test addresses, the utility guess matches the bill on every one, or is marked wrong and fixed by the bill.
- **Effort:** S–M.

(Five items. The sixth slot stays open for what interviews rank first.)

---

## Considered and cut

| Idea | Gate failed | Why |
|---|---|---|
| **Wayfinder as a fact tool for general agents** (old item 4) | 2 | **New Dec 3.** A general agent with web search answered 6 of 6 energy questions correctly (CONTEXT). |
| **Device control:** charging schedules, heat-wave pre-cooling, water heater scheduling | 2, 3 | **Still cut, re-checked Dec 3.** Device makers already do it: Tesla Opticaster ([Electrek](https://electrek.co/2026/07/08/tesla-home-opticaster-ai-energy-platform/)); Nest watches HVAC health ([Google](https://support.google.com/googlenest/answer/9984225?hl=en)); Reservoir plans to pool its own water heaters for utility programs ([TechCrunch](https://techcrunch.com/2026/08/12/reservoir-raises-8m-to-make-water-heaters-that-people-and-the-grid-will-actually-want/)). We have no device access and found no evidence of an unmet need. It would also break "nothing changes without a yes". |
| More doorway tools (`compare_my_rates`, `check_incentives`, `it_broke`) | 2 | **New Dec 3.** General agents answer these facts. Kept inside Wayfinder; not exposed as their own tools. |
| Email or text channel in Phase 2 | 3 (now) | **New Dec 3.** Needs a domain, sender setup, 10DLC registration as a business, and hosting (item 4). Owner-only digest first. |
| Stand-alone "why did my bill change" explainer | 2 | PG&E's account already explains why a bill was higher or lower ([PG&E](https://www.pge.com/en/account/billing-and-assistance/understand-your-bill/compare-bills-and-view-usage-history.html)). |
| Automatic rate switch or program enrollment | 3 | No utility write access; "agent recommends, family decides". Phase 3 drafts only. |
| Contractor marketplace or booking | 2 | EnergySage, Thumbtack, 3HVACQuotes and Enervee exist. Referral fees conflict with neutrality. Hint takes affiliate fees; we won't. |
| "Is this price fair?" verdict | 3 | No reliable public price data. |
| Reading forwarded utility emails | 1 | Still no evidence that families miss notices. High privacy cost. Ask in interviews. |
| Moving: stop/start service, fix a bill, payment plan | 3 | Needs account access. Phase 3. |
| Panel upgrade wall as its own flow | 1 (weakening) | PG&E reports the new-service queue fell nearly 97% (pain doc #5). Panel check stays inside the ready pack. |
| Solar / net-metering pricing | 3 | Wayfinder refuses instead of guessing (eval R6). |

---

## Phase 3: utility side (fictional Example Utility)

Was "Phase 2" before Dec 3. Unchanged. Build only after Phase 2 items 1–4 work. Each item is a door that removes a step the family does by hand today.

| # | Door | Removes this manual step | Notes |
|---|---|---|---|
| 1 | `/.well-known/poppy.json` + real OAuth 2.1 (PKCE) consent screen | Picking scopes inside a demo | Poppy discovery file and OAuth ([Sierra](https://sierra.ai/blog/poppy)) |
| 2 | `usage:read` returns real-format Green Button interval data | Downloading the usage file | Same format Wayfinder already parses (`interval.mjs`) |
| 3 | `enrollments:read` + `check_program_conflicts` with real enrollments | Family remembering what they're enrolled in | Already simulated in `core.mjs` |
| 4 | `application:draft` for rate change, load evaluation, rebate preapproval | Filling forms | Draft-only; confirm in the utility's own channel |
| 5 | Events: `bill_issued`, `rate_changing`, `application_status_changed`, `outage_started` | Checking weekly | These become `record_event` inputs from the utility side. Push delivery **unverified** |
| 6 | Utility agent route for disputes and moves | Calling the call center | Company-agent route in Poppy ([Sierra](https://sierra.ai/blog/poppy)) |
