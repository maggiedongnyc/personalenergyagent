# Shared contract: specialist agent and utility door

Date: 2026-12-03. Version 0.1 (draft). For two builders: the **agent developer** (Wayfinder MCP server) and the **utility-side builder** (Example Utility door, `core.mjs`).

Marks: **[built]** exists in code today. **[new]** to build. **[unverified]** a claim about the outside world we haven't confirmed.

## 1. The three layers

```
General agent --(MCP, family-granted facts)--> Wayfinder tools --(Poppy-style door, customer OAuth)--> Example Utility
```

- The family grants the **general agent** access to Wayfinder (level H1 or H2 below).
- The customer grants **Wayfinder** access at the utility (scopes U1–U3).
- The **utility** decides which scopes and routes exist. It can say no to any call.

This mirrors the Personal Agent Protocol: customers decide what access their agent gets, companies set what agents may do, and the routes are website, APIs (OpenAPI/MCP), or the company's agent ([Sierra](https://sierra.ai/blog/poppy)).

## 2. Permission levels

| Level | Who grants | Lets the caller | Example tools |
|---|---|---|---|
| P0 Public | Nobody | Read public rules and prices | `list_rate_plans`, `check_incentives` |
| H1 Home read | Family, to the general agent | Read home facts and the review (no ZIP or identifiers unless granted) | `get_review`, `get_ready_pack` |
| H2 Home write | Family, to the general agent | Add facts, files and photos; record yes / not now | `add_home_facts`, `add_usage_file`, `record_decision` |
| U1 `usage:read` | Customer, on the utility's screen | Interval usage, current rate | `get_usage_summary` |
| U2 `enrollments:read` | Customer, on the utility's screen | Programs and prior approvals | `get_enrollments` |
| U3 `application:draft` | Customer, on the utility's screen | Prefilled drafts. Never submits | `draft_application` |
| NEVER | Nobody | Submit, switch a rate, enroll, pay, sign, touch shutoff / gas / reconnect, remove a protected program | No tool exists |

Rules:
- Every U-scope token is short-lived, scoped and revocable **[built: 1-hour simulated token]**. Real OAuth 2.1 + PKCE is **[new]**.
- A family "yes" in Wayfinder never becomes a utility action. It becomes a draft plus steps. The customer confirms in the utility's own channel **[built]**.

## 3. Wayfinder tools (specialist MCP server)

"Door?" means: does it need a utility door, or does it work from public data and family files?

| Tool | Purpose | Inputs | Outputs | Level | Door? | Status |
|---|---|---|---|---|---|---|
| `get_review` | What I did, what needs you, what I'm watching | none | `{headline, needs[{id,title,why,source?,yes,no}], did[], watch[]}` | H1 | No | [built] `brain.review` |
| `add_home_facts` | Record facts with where they came from | `{facts:{field:value}, provenance:"stated"}` | updated stage, next unknowns | H2 | No | [built] `update_state` |
| `read_photo` | Read a bill or equipment label into facts the family approves | image | proposed facts with provenance `read_from_photo`; identifiers dropped | H2 | No | [built] `intake.mjs` |
| `add_usage_file` | Load a Green Button CSV/XML | file | coverage, daily use, hourly shape, peak | H2 | No (U1 later replaces the download) | [built] `interval.mjs` |
| `compare_my_rates` | Price real usage on every published plan | optional `current_plan`, `territory` | cost per plan, best eligible, saving, worth switching, sources, tariff date | H1 | No | [built] `rates.mjs` |
| `what_if` | Re-price after adding HPWH / heat pump / EV | `{add:["hpwh"|"heat_pump"|"ev"], ev_kwh_per_day?}` | cost per plan before/after, one-line answer, load-shape source | H1 | No | [new] roadmap #2 |
| `estimate_panel_load` | Can the panel take the plan? | uses home facts | headroom, substitutions that avoid an upgrade | H1 | No | [built] |
| `check_incentives` | Programs that matter for this home, with status and date | uses home facts | `[{program, status:"open"|"reserved"|"waitlist"|"ended"|"unknown", checked_on, source_url, must_do_first[]}]` | P0 | No | [built: federal only]; state/utility [new] roadmap #3 |
| `get_ready_pack` | The ready-before-it-breaks pack | `{item:"water_heater"|"heating"}` | age, options, quote request, panel/space check, incentive lines, license + deposit rule | H1 | No | [partly built] roadmap #1 |
| `it_broke` | Safety first, then the pack | `{item:"water_heater"|"heating"|"cooling"|"power"}` | safety steps (always first), steps, landlord note for renters, kit for owners | H1 | No | [built] `brokeFlow` |
| `check_quote` | Find problems in a contractor quote | quote image(s) | `[{issue, why, ask_this}]`; never a price verdict | H2 | No | [new] roadmap #5 |
| `record_decision` | Yes / not now on a "needs you" item | `{id, answer:"yes"|"no"}` | next steps; "not now" snoozes 30 days | H2 | No | [built] `decide` |
| `connect_utility` | Start the customer's consent at the utility | `{scopes[]}` | consent screen URL / status | U-handshake | **Yes** | [built: simulated] `request_customer_consent` |
| `get_utility_usage` | Usage + current rate without a download | none | as `get_usage_summary` | U1 | **Yes** | [built: synthetic] |
| `get_enrollments` | Programs and approvals | none | enrollments, approvals | U2 | **Yes** | [built: synthetic] |
| `check_program_conflicts` | Clashes before joining | `{proposed[]}` | conflicts, ok_to_proceed | P0 rules + U2 data | Partly | [built] |
| `draft_application` | Prefilled draft, never submits | `{application_type, fields}` | draft id, prefilled fields, `requires_human_confirmation:true` | U3 | **Yes** | [built: simulated] |

Every money output carries: `source_url`, `effective_or_checked_on`, and a `caveat`. AI wording may explain these numbers. AI may not compute them.

## 4. Example Utility door (utility-side builder)

Keep the `core.mjs` tool names. To add:

| Item | Spec | Status |
|---|---|---|
| Discovery | `/.well-known/poppy.json` listing routes, sign-in, scopes, limits | [new]. File path from the [Sierra draft](https://sierra.ai/blog/poppy); exact schema **[unverified]** (not read) |
| Consent | OAuth 2.1 auth code + PKCE; consent screen lists scopes and the "never" list | [built: simulated, auto-approve] → [new] |
| Agent identity | Agent identifies itself on each call | [built: plain `agent_id`]; signed requests [new] |
| Limits the utility sets | Per scope: allowed tools, rate limit, token life, which drafts | [new] |
| Audit log | Every call: agent, customer, scope, tool, result | [new] |
| Company-agent route | Conversational jobs (dispute, move) | [new], Phase 2 |

## 5. Events

| Event | From → to | Payload | Status |
|---|---|---|---|
| `needs_decision` | Wayfinder → general agent | review item `{id,title,why,source}` | [new] (today: weekly check-in) |
| `deadline_soon` | Wayfinder → general agent | program, date, what to do | [new] |
| `incentive_status_changed` | Wayfinder → general agent | program, old → new status, source, checked_on | [new] roadmap #3 |
| `safety_alert` | Wayfinder → general agent | always shown, never batched | [new] |
| `bill_issued`, `rate_changing`, `application_status_changed`, `outage_started` | Utility → Wayfinder | ids and dates only; agent fetches details with its token | [new] Phase 2 |

How events are delivered is **[unverified]**. The Sierra posts read here ([draft](https://sierra.ai/blog/poppy), [1.0](https://sierra.ai/blog/releasing-poppy)) don't mention push notifications. The draft says company-agent requests "can stay open until there's an update". Until push is confirmed, Wayfinder polls on a schedule.

## 6. Public data vs. door, at a glance

- **Works now from public data or family files:** rates, what-if, panel, incentives, ready pack, it broke, quote check, review, decisions.
- **Needs a door:** usage without a download, enrollments, conflicts with real enrollments, drafts, utility events.

## 7. Open items in this contract

1. Context file says Poppy v1.0 was Oct 30, 2026. Sierra's own posts show a draft on Oct 9 and v1.0 published Nov 13, 2026 ([draft](https://sierra.ai/blog/poppy), [1.0](https://sierra.ai/blog/releasing-poppy)). Please fix CONTEXT.md.
2. "Roadmap has push notifications and payments" (CONTEXT.md) is **[unverified]**. Not in the two Sierra posts read.
3. "Sierra and Meta co-lead" is **[unverified]**. Meta is listed as a design partner; the authors are Sierra's.
4. Whether a customer's own agent counts as an authorized third party under California energy-data rules: open (brief §8).
