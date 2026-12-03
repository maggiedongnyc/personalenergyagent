# Context pack: Personal Energy Agent project

Read this fully before starting. It replaces the long chat history.

## Who and why
- Owner: Maggie Dong. Independent side project. Never name her employer or employer's teams in this repo.
- This is an INDEPENDENT side project on her own time, from public information only. It is not PG&E work and must never look like it.
- Goals: (1) build a real agent side project; (2) show it in her portfolio (agent / AI product roles in general, not one company).

## Hard rules for every agent
- Write in English, in plain, short sentences. No jargon. Scannable.
- Never make things up. Every factual claim about the world needs a source you actually retrieved (link it). If unsure, say so, and list it as an open question for Maggie.
- Build only because it solves a REAL customer problem that no good solution solves today. Never "because we can".
- Fictional utility only for anything simulated (no PG&E systems, accounts, branding or credentials). Public tariffs and public rules are fine.
- Don't edit Maggie's docs or the live artifact. Write your outputs as files in your own folder. Propose doc edits as a list; the orchestrator applies them after Maggie approves.

## Decisions so far
- Phase 1 (now): finish and improve the homeowner-side **specialist energy agent** (Wayfinder) so it's genuinely useful. Phase 2 (later): the utility side (utility "doors" and utility agents).
- Agent recommends; the family decides. Nothing that changes an account (rate switch, enrollment, spending) happens without the family's yes.
- Big labs now ship always-on general personal agents (OpenAI "dots", launched Sep 29 2026; Meta "Muse", Sep 8 2026; Google "Gemini Spark"). Likely future: the general agent talks to the family and draws the UI; specialists like ours supply correct, domain-specific judgment. Sierra describes the open Personal Agent Protocol ("Poppy") as co-led by Sierra and Meta (sierra.ai/product/personal-agents). Announced Oct 6 2026, draft Oct 9, v1.0 about five weeks later (mid-November 2026; sierra.ai/blog/releasing-poppy). Customers decide what access their personal agent gets; companies set what agents may do; routes = website, APIs (MCP/OpenAPI), or the company's own agent. Sierra lists push notifications and payments as possible future extensions. 100+ companies joined; none found is a utility.
- Strongest product idea: "ready before it breaks" (prepare the water heater/furnace replacement before failure), plus real rate comparison on the family's own usage.

## Evidence already gathered (use it; research only gaps)
Top 5 homeowner pains (doc "Homeowner Energy Pain: Top 5 Problems"):
1. Bill keeps rising and nobody can say why. 2. Equipment dies and the decision is made in panic (~90% of water heater replacements are emergencies per ACEEE). 3. No way to tell if a contractor or quote is fair. 4. Incentives move, run out, or get lost on a technicality (CA HEEHRA fully reserved Feb 24 2026; federal 25C ended for installs after Dec 31 2025). 5. Panel/utility service upgrade wall (improving per PG&E).
Weak spots in that evidence: much Reddit evidence came via The Cool Down (commercial interest); no Facebook; little Amazon.

## What exists (code in /home/claude/utilityhandshake, git repo)
- `core.mjs`, `server.mjs`: an MCP server ("Agent Handshake") for a SIMULATED utility: public tools, consent-scoped data tools (scopes usage:read, enrollments:read, application:draft), draft-only actions. Synthetic customers C-1001/C-1002.
- `wayfinder/`: the homeowner agent (single-page artifact).
  - `rules.mjs`: field schema with provenance (stated / read_from_photo / tool / inferred; stated always wins), safety checks, stage logic, panel load estimate (NEC 220.83 / 220.87), contractor kit (CA license classes, deposit rule).
  - `interval.mjs`: parses Green Button CSV/XML; usage analysis incl. per-month hourly buckets.
  - `rates.mjs`: published PG&E residential tariffs (effective 2026-06-01, advice 7921-E) for E-1, E-TOU-C, E-TOU-D, EV2-A, E-ELEC; prices real usage per plan.
  - `intake.mjs`: reads bill and equipment-label photos (via Claude) into approved facts; drops identifiers.
  - `brain.mjs`: the agent's own review: "Needs you" decisions (yes / not now, 30-day snooze), "What I did" log, "Watching"; "It broke" flow (safety first; owner gets urgent quote request; renter gets landlord message).
  - `agent.mjs`: chat agent instructions and 14 tools (chat is now secondary).
  - `evals/run.mjs` + `evals/REPORT.md`: 33 cases, 32 pass. Only failure: E-ELEC estimate is 11% below PG&E's Rate Plan Analyzer on one real home (other 4 plans within 2%).
  - Build: `node wayfinder/build.mjs`; evals: `node wayfinder/evals/run.mjs`.
- A weekly scheduled check-in (cloud) reads the saved home and checks forecast, rate changes, renter programs.

## Known limits
- The page only runs while open. Proactivity today = the weekly scheduled task (owner only). No email ingestion yet (future: read utility emails with consent).
- No real utility write access anywhere. Customers can download Green Button data themselves.

## Docs (Claude Docs connector; read-only for you)
- Concept brief: "Personal Energy Agents: Concept" — project id 2bcb8bb3-b1e8-48de-b41b-5c7dd3ba8b76
- Pain evidence: project id 395e1596-3b9d-4d99-8208-f0e28cdb1abc
- Interview guide: project id 78e29d2c-26e0-47f4-94fa-e96ee682258d

## Update (Dec 3, 2026): new decisions — read these; they override older lines above
- General-agent test (Maggie ran it): a general agent with web search answered 6 of 6 energy questions correctly (rate plan on her real file, federal credit ended, CA rebates and waitlist, leaking water heater safety, reservation-before-install, 100 A panel). So: facts are NOT our moat. "Wayfinder as a fact tool for general agents" (old roadmap item 4) is dropped in that form.
- Reframe: energy EVENTS are frequent (monthly bills, several rate changes a year, 9–15 peak days, ~1–2 outages, seasons, daily device use); big DECISIONS are rare (move ~every 8–9 years, water heater ~10+ years, furnace 15+); homeowner ATTENTION is rare (Accenture: ~8 min/yr digital + ~11 min with a rep; half had no digital interaction). An agent fits this gap: handle small events quietly, get ready for big ones, ask only for decisions. Success = things handled, not app opens.
- Architecture decision: Wayfinder is a BACKGROUND AGENT that remembers the home (~15 facts with source/date), WATCHES on a schedule, and REACHES OUT only when needed through channels the family already uses (their general agent, email/text). MCP is the DOORWAY that lets general agents (OpenAI dots, Meta Muse, Claude, Gemini Spark) ask Wayfinder things only it knows. The agent is the product; MCP is the doorway.
- Learning the home, from a blank page: start from the jobs (~15 facts). Sources by effort: (1) address → public data; (2) consented access to things already in their life (utility emails, receipts, warranty registrations, utility account, device apps); (3) documents they have (inspection report); (4) quick photos; (5) ask only what can't be found, at the moment it matters. Guess first (labeled), confirm when a decision depends on it. Facts expire.
- Competition: Hint (Martha Stewart co-founder, $10M seed, launched Jul 2026; broad home management; started in 2024 as a home decarbonization-incentives tool and broadened; free, affiliate fees) aims at the same "before it breaks" moment but is broad; Wayfinder is deep on energy and neutral. Casa ($27M, $199/mo, people do the work). Device monitors (Nest HVAC alerts, Reservoir). Doc: "Proactive Home Agents: Competitive Scan" (project id 9c0cc335-16c2-44bb-9b03-523a1b2ccd5d).
- Phase 1 status: done — furnace path, ready pack, Something broke (asks own/rent first), incentive watch (money only if open and checked within 14 days), evals 57/58 (E-ELEC gap unexplained). Code is in a private GitHub repo, branch main (local remote name "pea").
- Hosting reality: the workspace can't host a public server. Build and test the MCP server locally (stdio) first; hosting is a later decision.
