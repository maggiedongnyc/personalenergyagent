# Shared contract: Wayfinder doorway, home memory, utility door

Date: 2026-12-03. Version 0.2 (draft). For two builders: the **agent developer** (Wayfinder background agent + MCP doorway) and the **utility-side builder** (Example Utility door, `core.mjs`, Phase 3).

> **Changed Dec 3 (later).** §3/§4: one "ask first" rule for changing a fact replaces the old contradiction (§3 "kept as conflict" vs §4 "a bill expires `rate_plan` at once").
>
> **Changed Dec 3.**
> - §3 rewritten: the MCP doorway is now **5 tools** (`what_needs_attention`, `get_ready_pack`, `home_status`, `record_event`, `record_decision`). The old 17-tool list is no longer exposed over MCP; it stays as page tools (§7).
> - §4 new: home memory schema (fields, provenance values, expiry rules).
> - §2: new grant **L1 location**. New provenance `agent_reported` and `public_data`.
> - §6 events: Wayfinder-to-general-agent events are now pull (`what_needs_attention`), not push.
> - Transport: **local stdio first**, one process per home. Hosting is a later decision.
> - Kept: permission levels, the "never" list, the utility door spec (§5), the Phase 3 events.

Marks: **[built]** exists in code today. **[new]** to build. **[unverified]** a claim about the outside world we haven't confirmed.

## 1. The layers

```
General agent --(MCP doorway, family-granted)--> Wayfinder (memory + watch) --(Poppy-style door, Phase 3)--> Example Utility
```

- The family grants the **general agent** access to Wayfinder (H1, H2, L1 below).
- The customer grants **Wayfinder** access at the utility (U1–U3, Phase 3).
- The **utility** decides which scopes and routes exist ([Sierra](https://sierra.ai/blog/poppy)).

## 2. Permission levels

| Level | Who grants | Lets the caller | Doorway tools |
|---|---|---|---|
| P0 Public | Nobody | Read public rules and prices | none on the doorway |
| H1 Home read | Family, to the general agent | Read "needs you", the ready pack, home facts. No ZIP, address or identifiers. | `what_needs_attention`, `get_ready_pack`, `home_status` |
| L1 Location | Family, separately | See the ZIP in `home_status`. Never the street address. | `home_status` (adds `zip`) |
| H2 Home write | Family, to the general agent | Report events and facts; pass on yes / not now | `record_event`, `record_decision` |
| U1–U3 | Customer, on the utility's screen | Usage, enrollments, drafts (Phase 3) | none on the doorway yet |
| NEVER | Nobody | Submit, switch a rate, enroll, pay, sign, control a device, touch shutoff / gas / reconnect, send a message to anyone, read another home | No tool exists |

Rules:
- **Local stdio:** the grant is the launch config. The family (today: the owner) starts `node wayfinder/mcp/server.mjs --home <id> --grants H1,H2` from their MCP client. With stdio, the client launches the server as a subprocess ([MCP transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)). One process sees exactly one home file.
- **Hosted (later):** one OAuth token per home and grant. Streamable HTTP servers should bind to localhost when local, check `Origin`, and authenticate every connection (same source). **[new, later]**
- A family "yes" never becomes an account action. It becomes steps or a draft **[built]**.

## 3. MCP doorway (Wayfinder server)

Server: `wayfinder/mcp/server.mjs` **[new]**. Copies the zero-dependency stdio JSON-RPC loop in `server.mjs` (`initialize`, `tools/list`, `tools/call`, newline-delimited). **No LLM inside.** All outputs are built in code.

Shared rules for every tool:
- No tool takes a `home_id`. Unknown input fields are rejected (`additionalProperties: false`).
- Every money line carries `source_url`, `checked_on` and `caveat`, and obeys the 14-day rule (`canShowMoney`).
- Every fact in an output carries `source`, `observed_on`, `confidence`, and `expired`.
- Safety items always come first in any list, and are never snoozed.
- Text that another agent recorded is returned only inside fields named `untrusted_text`. It never appears in `title`, `why` or any instruction-like field.
- Time comes from the system clock, or from `WAYFINDER_NOW` for tests.

| Tool | Purpose | Inputs | Outputs | Level | Reuses |
|---|---|---|---|---|---|
| `what_needs_attention` | The one call a general agent makes when it checks in. Usually says "nothing needs you". | `{}` | `{status: "quiet"\|"needs_you"\|"urgent", headline, needs:[{id, kind:"safety"\|"decision"\|"confirm_fact", title, why, source_url?, checked_on?, depends_on_facts[], answers:["yes","not_now"]}], watching_count, last_watch_run, next_watch_run}`. When quiet: `needs: []` and a one-line headline. | H1 | `brain.review` (needs, snooze), `incentives.canShowMoney`, `rules.safetyCheck`, new `memory.blockingFacts` |
| `get_ready_pack` | The ready-before-it-breaks pack for one item | `{item: "water_heater"\|"heating"}` | The pack: equipment (age from year made, source), two options, quote request, license class + check link, CA deposit rule, panel/space checks, incentive lines (recomputed at call time), reservation warnings, `facts_to_confirm[]` (guessed or expired facts the pack used). Renter: `{landlord_note}` and no quotes. | H1 | `brain.readyPack`, `brain.freshPack`, `rules.contractorKit`, `rules.estimatePanelLoad` |
| `home_status` | What Wayfinder knows about the home, and how sure it is | `{}` | `{facts:{field:{value, source, source_detail, observed_on, confidence, expires_on, expired}}, watching:[text], recent_events:[{kind, occurred_on, untrusted_text}], ready_packs:[item]}`. `zip` only with L1. Never street address, account number or meter id. | H1 (+L1) | `rules.FIELDS`, `rules.SAFE_FIELDS_FOR_LOG`, `brain.review().watch`, new `memory.mjs` |
| `record_event` | Tell Wayfinder something happened. This is how a general agent passes on what the family said or what arrived in their inbox. | `{kind: "bill_arrived"\|"rate_notice"\|"equipment_issue"\|"equipment_replaced"\|"moved"\|"fact_observed"\|"outage", occurred_on: date, text?: string ≤500, facts?: {field: value}}` | `{stored: true, facts_applied[], conflicts[{field, kept, kept_source, offered}], safety?: {message, steps[]}, new_needs[]}`. `equipment_issue` returns safety steps first, then the ready pack id if one exists (the old "it broke" flow). | H2 | `rules.applyUpdates` (stated always wins), `rules.safetyCheck`, `brain.brokeFlow`, `incentives.installTimingWarnings`, `brain.logDid` |
| `record_decision` | Pass on the family's yes / not now for a "needs you" item, or keep / use_new for a changed-fact question | `{id: string, answer: "yes"\|"not_now"\|"keep"\|"use_new"}` | `{next_steps[], snoozed_until?}`. "Yes" on a switch returns steps to do in the utility account. `use_new` / `keep` settle a pending confirmation (§4). Nothing at any utility changes. | H2 | `brain.decide`, `brain.review` (30-day snooze) |

**Why `record_decision` passes the gate:** without it, a "needs you" item can never be closed through the general agent, and it would ask again every week. That fights the attention problem the whole phase is for. **Only one extra tool was added;** `compare_my_rates`, `check_incentives` and `it_broke` were cut (roadmap, "Considered and cut").

`record_event` details:
- `text` is stored as data with `source: agent_reported`. The server never acts on it. It never creates money, never changes a stated fact, and is never copied into a `why`.
- `facts` are saved with provenance `agent_reported` and follow the "ask first" rule in §4. A different value never overwrites a fact Wayfinder already uses; the family is asked.
- Safety words (gas smell, burning smell, sparks, water on the panel) in `text` trigger the safety reply. This is the one case where `text` changes the output, and it can only add a warning, never remove one.
- `equipment_replaced` resets that item's `made_year` and `fuel` to "needs confirming" and removes its age-based need.
- `moved` expires every place-bound fact (§4) and the ready packs.

## 4. Home memory schema

File per home: `wayfinder/homes/<id>.json` (git-ignored) **[new]**. Built on `rules.FIELDS` and the existing provenance rules **[built]**.

**Each fact:**

```
{ value, source, source_detail, observed_on, recorded_at, confidence, expires_on | null }
```

**Provenance (`source`), strongest first.** The order sets default confidence. It does not decide overwrites: see "ask first" below.

| `source` | Meaning | Default `confidence` | Status |
|---|---|---|---|
| `stated` | The family said it, in Wayfinder or confirmed a guess | confirmed | [built] as `stated_by_homeowner` |
| `read_from_photo` | Read from a label or bill photo the family approved | confirmed | [built] |
| `document` | Read from a document they gave (inspection report, receipt) | confirmed | [new] |
| `agent_reported` | Passed in by a general agent via `record_event` | likely | [new] |
| `public_data` | Looked up from a public dataset (§ roadmap item 5); `source_detail` holds the dataset URL and date | likely or guess | [new]; replaces `retrieved_from_tool` for home facts |
| `inferred` | Estimated by Wayfinder (e.g., age from a serial number) | guess | [built] |

**The facts (16):**

| Field | Typical source | Expires |
|---|---|---|
| `owns_home` | stated | on `moved` |
| `home_type` | stated | on `moved` |
| `year_built` | stated / document / public_data (neighborhood median = guess) | on `moved` |
| `sqft` | stated / document | on `moved` |
| `zip` (L1 only) | stated / geocoder | on `moved` |
| `electric_utility` | public_data → confirmed by bill | on `moved` |
| `gas_utility` | public_data → confirmed by bill | on `moved` |
| `climate_zone` (CEC 1–16) | public_data | on `moved` |
| `baseline_territory` | read_from_photo (bill) | 12 months, or on `moved` |
| `rate_plan` | read_from_photo (bill) / stated | 12 months. A bill or notice showing a different plan doesn't expire it: it becomes a question (ask first) |
| `has_solar` | stated / usage file | 12 months |
| `water_heater_fuel` | read_from_photo / stated | on `equipment_replaced` (water heater) or `moved` |
| `water_heater_made_year` | read_from_photo / inferred | same as above. Age is computed, never stored. |
| `heating_fuel` | read_from_photo / stated | on `equipment_replaced` (heating) or `moved` |
| `heating_made_year` | read_from_photo / inferred | same as above |
| `panel_amperage` | read_from_photo / stated | on `fact_observed` about panel work, or `moved` |

**Migration from today's fields:** `utility_name` → `electric_utility`. `water_heater_age_years` and `heating_age_years` → `*_made_year` (made year = observed year − age). `gas_utility` and `climate_zone` are new. Other `rules.FIELDS` entries (goal, budget, income, measures) stay in the page state; they are not part of the 16.

**One rule for changing a fact: ask first** (Maggie, Dec 3, 2026: "if there is hard truth (like an old bill), confirm with user before overwrite. do not automatic overwrite.")
- Empty, expired, guessed or "needs confirming" fact: the new value fills it.
- Same value: nothing changes. A stronger or newer source may refresh the date and source.
- Different value from a usable fact:
  - `stated` (the family) overwrites directly. The family decides.
  - `inferred` is dropped. It shows as a conflict and asks no question.
  - Any other source (`read_from_photo`, `document`, `agent_reported`, `public_data`) **never overwrites**, whatever its date or rank. It is saved as a pending confirmation: one per field, and a newer offer replaces an older one for the same field. `what_needs_attention` shows it as one plain question (`kind: "confirm_change"`, answers `keep` / `use_new` / `not_now`), for example "Your 2019 bill says E-1, but your photo from Nov 2026 shows E-TOU-C. Which is right?"
- `record_decision` with `use_new` writes the offer with its original source and date. The old fact goes to history. `keep` drops the offer.
- Until then, nothing about money or a decision uses the offered value.
- Values in the question follow the grants: H1 to see them, and L1 as well for the ZIP code.

**Expiry rules:**
1. An expired fact stays visible with `expired: true`. It is never deleted silently.
2. A fact with `confidence: guess` or `expired: true` may be **shown**, but may not be the basis of a money line or a "needs you" decision. Wayfinder asks to confirm it first, as one `confirm_fact` item.
3. Many expired facts become **one** question, not many.
4. Usage-based answers (the rate comparison) are dated "as of" the usage file's last day. Over 60 days old, they are shown as stale.
5. Program statuses are not home facts. They follow the 14-day rule in `incentives.mjs` **[built]**.

**Also stored per home (not facts):** `events[]` (kind, date, `untrusted_text`), `decisions{}` **[built]**, `ready_packs{}` **[built]**, `agent_log[]` **[built]**, `usage_profile` **[built]**.

## 5. Example Utility door (utility-side builder, Phase 3)

Unchanged. Keep the `core.mjs` tool names. To add:

| Item | Spec | Status |
|---|---|---|
| Discovery | `/.well-known/poppy.json` listing routes, sign-in, scopes, limits | [new]. Path from the [Sierra draft](https://sierra.ai/blog/poppy); exact schema **[unverified]** |
| Consent | OAuth 2.1 auth code + PKCE; consent screen lists scopes and the "never" list | [built: simulated, auto-approve] → [new] |
| Agent identity | Agent identifies itself on each call | [built: plain `agent_id`]; signed requests [new] |
| Limits the utility sets | Per scope: allowed tools, rate limit, token life, which drafts | [new] |
| Audit log | Every call: agent, customer, scope, tool, result | [new] |
| Company-agent route | Conversational jobs (dispute, move) | [new] |

## 6. Events

| Event | From → to | How | Status |
|---|---|---|---|
| "Needs you", deadline, rebate change, safety | Wayfinder → general agent | **Pull.** The general agent calls `what_needs_attention`. MCP can't start a conversation: stdio servers are launched by the client, and HTTP servers send only on a stream the client opened ([MCP transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)). | [new] |
| Same | Wayfinder → owner | Weekly scheduled task; digest sent only when not quiet | [built: weekly check-in] → [new: uses `watch`] |
| Same | Wayfinder → family email / text | Needs sender setup and registration (roadmap item 4) | later |
| Bill, rate notice, equipment issue, move | General agent → Wayfinder | `record_event` | [new] |
| `bill_issued`, `rate_changing`, `application_status_changed`, `outage_started` | Utility → Wayfinder | Ids and dates only; maps onto `record_event` kinds | Phase 3 |

## 7. Page tools (Phase 1, not on the doorway)

The page keeps its chat tools in `agent.mjs` [built]: `update_state`, `estimate_panel_load`, `check_incentives`, `get_ready_pack`, `compare_my_rates`, `prepare_contractor_kit`, the simulated utility tools, and others. `what_if` and `check_quote` stay [parked] (roadmap Phase 1 table).

## 8. Open items

1. Poppy dates and the "co-led by Sierra and Meta" line were updated in CONTEXT (Dec 3). Not re-checked by PM this round.
2. Poppy push notifications: CONTEXT now says Sierra lists them as a possible future extension. Not re-checked. Until then, pull.
3. Whether dots, Muse or Spark let a third-party MCP tool run on their own schedule: **[unverified]**. This decides whether the general-agent path can be proactive.
4. Whether a customer's own agent counts as an authorized third party under California energy-data rules: open (brief §8). Matters in Phase 3.
