# Vision: four parts, one family

Date: 2026-12-03. Independent side project, public information only. Utility parts are fictional ("Example Utility").

## The idea in one line

The family talks to one general assistant. For home energy, that assistant calls a specialist (Wayfinder) for correct, home-specific judgment. Later, the specialist reaches the utility through a standard door, and sometimes talks to the utility's own agent.

## The system

```
 Family
   |  talks, approves (yes / not now)
   v
 [1] General personal agent  (dots, Muse, Gemini Spark ...)
   |  owns: the chat, the screen, the family's calendar/email/payments
   |  calls tools over MCP; passes only what the job needs
   v
 [2] Specialist energy agent  (Wayfinder)
   |  owns: the home profile, rate math, rebate rules, safety stops,
   |        "ready before it breaks", the decision log
   |  works today from PUBLIC data + files the family hands over
   v
 [3] Utility door  (Phase 2; fictional Example Utility)
   |  owns: account data, applications, events; sets the limits
   |  routes: website / API (MCP, OpenAPI) / company agent
   v
 [4] Utility agent  (Phase 2)
      owns: the conversational jobs (a dispute, a move, a payment plan)
```

## What each part does, and who owns it

| Part | Does | Owner | Today |
|---|---|---|---|
| 1. General agent | Talks with the family, keeps their memory and calendar, shows the UI, asks before sensitive steps | Big labs | Shipped. dots: always-on, runs on its own cloud computer, connects to 4,000+ apps ([OpenAI](https://openai.com/index/introducing-dots/)). Muse: keeps working after the app closes and checks before sending email or buying ([Meta](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/)). Spark: runs on cloud VMs and connects to services over MCP ([TechCrunch](https://techcrunch.com/2026/05/19/google-introduces-gemini-spark-a-24-7-agentic-assistant-with-gmail-integration/)). None of the launch pages mention home energy or utilities. Muse lists "lowering a bill" as one example ([Meta](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/)). |
| 2. Specialist (Wayfinder) | Knows the home. Does the rate math and rebate rules in fixed code. Prepares the family before equipment fails. Never changes an account without a yes | This project | Built as a page. 32 of 33 evals pass (`wayfinder/evals/REPORT.md`). Not yet callable by a general agent. |
| 3. Utility door | Lets an agent read account data and prepare drafts, within limits the utility sets and access the customer grants | Utility | Simulated in `core.mjs` (public tools, scoped consent, draft-only). Real utilities offer data sharing to authorized third parties ([PG&E Data Access Tools](https://PGE.com/assets/pge/docs/save-energy-and-money/energy-usage-tips/PGE-Data-Access-Tools.pdf)), not agent actions. |
| 4. Utility agent | Handles jobs that need back-and-forth | Utility (or its vendor) | Vendors sell utility-side AI, e.g. [Bidgely Agentic CX](https://www.utilitydive.com/press-release/20260921-bidgely-launches-energy-industrys-first-agentic-ai-customer-experience-sui-1/). No public route for a customer's agent to reach one. |

## How the parts connect

- **1 to 2: MCP tools.** The general agent calls Wayfinder's tools (see `contract.md`). The family grants which home facts the general agent may pass. Wayfinder returns plain answers with sources. The general agent draws the screen.
- **2 to 3: the Personal Agent Protocol (Poppy) pattern.** The customer signs in with OAuth and decides what access to give. The company sets what agents may do and picks the routes: website, APIs (OpenAPI, MCP), or its own agent. It publishes one file at `/.well-known/poppy.json` ([Sierra, Poppy draft](https://sierra.ai/blog/poppy)). Over 100 companies have joined, and no utility is listed ([Sierra, Poppy 1.0](https://sierra.ai/blog/releasing-poppy)).
- **2 to 4: the company-agent route** in the same protocol, for conversational jobs ([Sierra](https://sierra.ai/blog/poppy)).
- **Hard line everywhere:** AI explains. Eligibility and money math run in fixed code. Account changes stop at a draft the customer confirms in the utility's own channel.

## Where Wayfinder fits

- **Now (Phase 1):** A specialist that is useful with no utility door at all. It uses public tariffs, public program rules, the family's downloaded usage file, and photos. Its two jobs: get the family ready before the water heater or furnace fails, and price their real usage on every plan. Ship it as a page **and** as an MCP tool server, so any general agent can call it.
- **Later (Phase 2):** The same tools, with a utility door behind some of them (usage without a download, enrollments, drafts, events). We build that door for the fictional Example Utility, as a reference a real utility could copy.

## Why the specialist still matters when general agents are everywhere

General agents can browse and click. They do not come with the rules that cost families money when wrong: which plan wins on *this* usage, which rebate is closed, which step must come first, what to do when you smell gas. That is a hypothesis, not a proven fact. Acceptance test AT-20 checks it directly.
