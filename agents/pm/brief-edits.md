# Proposed edits to "Personal Energy Agents: Concept"

Date: 2026-12-03. For Maggie to approve. The orchestrator applies them. Only changes the new thinking requires: general agents now exist, Wayfinder is the specialist, Phase 1 works without a utility door, and incentive facts have changed.

---

### E1. Opening paragraph: say where the agent sits

**Current:**
> A personal energy agent that knows the home can find the best rate, book the electrician, file and chase the rebate, and schedule the car's charging.

**New:**
> A personal energy agent that knows the home can find the best rate, line up the electrician, track the rebate, and get the family ready before equipment fails. It can work inside the general assistant a family already uses: the assistant talks to the family, and the energy agent supplies the judgment.

**Why:** dots, Muse and Gemini Spark shipped as general personal agents in 2026 ([OpenAI](https://openai.com/index/introducing-dots/), [Meta](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/), [TechCrunch](https://techcrunch.com/2026/05/19/google-introduces-gemini-spark-a-24-7-agentic-assistant-with-gmail-integration/)). "Book" and "file" need doors that don't exist yet. "Line up" and "track" are what Phase 1 can honestly do. Charging schedules were cut (device makers already do it).

### E2. Section 1 "The shift": add the 2026 launches

**Current:**
> Customers are already beginning to ask AI assistants to check their tariff, switch if it pays, and dispute a wrong bill (Roland Berger).

**New (add after it):**
> In 2026 the big labs shipped always-on personal agents: Google's Gemini Spark, Meta's Muse and OpenAI's dots. They run in the background, connect to apps, and check with the person before sensitive steps. None of their launch pages mention home energy.

**Why:** This is the biggest change since the brief was written. It sets up the specialist role. Sources as in E1.

### E3. Section 2 "Every player is a silo": name the new player

**Current:**
> Nobody works across all of them for the homeowner.

**New:**
> General personal agents can now work across apps, but they bring no energy rules of their own. Nobody yet brings the home's energy judgment to work across all of them for the homeowner.

**Why:** Otherwise a reader will say "Muse does that". The claim stays honest: the launch pages show no energy features (sources in E1).

### E4. Section 4 table, water heater row: fix two claims

**Current:**
> Same-day options, already knows the panel, has the rebate ready, flags an upsell

**New:**
> A quote request and questions ready months earlier, already knows the panel, knows which rebates are still open, spots a needless upsell

**Why:** Many California rebates are closed or waitlisted. HEEHRA single-family was fully reserved as of Feb 24, 2026 ([TECH Clean California](https://techcleanca.com/incentives/single-family-incentives)), and TECH's statewide HPWH reservations ended Nov 14, 2025 ([TECH](https://techcleanca.com/about/news/last-day-to-reserve-statewide-heat-pump-hvac-and-hpwh-incentives/)). "Has the rebate ready" over-promises. "Flags an upsell" reads as if the agent sells; it means the opposite.

### E5. Section 6, "The utility" bullet: name the likely door

**Current:**
> An agent can read public rates and rules, and the customer can share usage data, but nothing lets an agent file, switch or hear about changes.

**New:**
> An agent can read public rates and rules, and the customer can share usage data, but nothing lets an agent file, switch or hear about changes. An open standard for this now exists in other industries: the Personal Agent Protocol lets customers grant their agent access while the company sets the limits. More than 100 companies have joined; no utility is among them.

**Why:** It turns "the door" from an idea into a real pattern a utility could adopt ([Sierra, Poppy 1.0](https://sierra.ai/blog/releasing-poppy); [Sierra, draft](https://sierra.ai/blog/poppy)).

### E6. Section 9, testing: add the specialist test

**Current:**
> The first question is "what would you hand off right now if you could?"

**New (add after it):**
> 7. **Specialist or not.** Ask a general assistant the same rate and rebate questions with and without the energy agent's tools, and count wrong plans, ended rebates and missing dates.

**Why:** The specialist role is a bet. This is the cheapest way to prove or kill it (acceptance test AT-20).

### E7. Appendix, "Agent-to-agent": add the discovery file

**Current:**
> a published agent card so customer agents can find and talk to the utility's own agent (A2A).

**New:**
> a published agent card so customer agents can find and talk to the utility's own agent (A2A), or one discovery file at /.well-known/poppy.json that lists routes, sign-in and limits (Personal Agent Protocol).

**Why:** It keeps the appendix current with the standard most consumer brands are joining ([Sierra](https://sierra.ai/blog/poppy)).

### E8. Section 7, business model: add one risk

**Current:**
> The user tests should check whether families would pay at all.

**New:**
> The user tests should check whether families would pay at all, given that general assistants are bundled into subscriptions they already pay for.

**Why:** dots launched for ChatGPT Pro and Business Premium users ([TechCrunch](https://techcrunch.com/2026/09/29/openai-launches-dots-its-bubbly-agentic-avatar/)), and Spark for AI Ultra subscribers ([TechCrunch](https://techcrunch.com/2026/05/19/google-introduces-gemini-spark-a-24-7-agentic-assistant-with-gmail-integration/)). A separate energy subscription now competes with those.

---

**Not changed on purpose:** the four-test principle, "recommends; the family decides", "Ready before it breaks", the capability ladder, and the risks list. They still hold.
