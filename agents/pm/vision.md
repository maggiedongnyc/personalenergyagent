# Vision: a background agent for one home

Date: 2026-12-03. Independent side project, public information only. Utility parts are fictional ("Example Utility").

> **Changed Dec 3.** Wayfinder is now a background agent, not a page or a fact tool. It remembers the home, watches on a schedule, and reaches out only when needed. MCP is the doorway general agents use to ask it things. Why: Maggie's test showed a general agent with web search got 6 of 6 energy facts right, so facts are not our edge (CONTEXT, Dec 3). The utility side moves to Phase 3. Kept: the hard lines, the ready pack, and "agent recommends, family decides".

## The idea in one line

Energy events are frequent, big decisions are rare, and the family's attention is rarer still. Wayfinder handles the small events quietly, gets the home ready for the big ones, and asks only for decisions.

## The system

```
 Family
   ^  hears from Wayfinder only when something needs them
   |  answers yes / not now
   |
   +-- their general agent (dots, Muse, Spark, Claude)      +-- email / text (later)
   |      owns: the chat, the screen, calendar, payments       needs: domain, sign-up, opt-out
   |      asks Wayfinder over MCP  (pull)                      (Phase 2 starts owner-only)
   v                                                         v
 ========================== MCP DOORWAY ==========================
   what_needs_attention   get_ready_pack   home_status
   record_event           record_decision
 =================================================================
   |
 [ Wayfinder: the background agent ]      no LLM inside; rules in code
   |  HOME MEMORY  ~16 facts, each with source, date, confidence, expiry
   |  WATCHING     weekly run: equipment age, rebate table, tariffs,
   |               expired facts, safety events
   |  REACHING OUT only "needs you" items; silence when nothing does
   |  JUDGMENT     rate math, rebate rules (14-day money rule),
   |               ready pack, safety first, decision log
   v
 Public sources: tariffs, program pages, CEC maps, ENERGY STAR
 Later (Phase 3): Example Utility door (usage, enrollments, drafts, events)
```

## Who owns what

| Part | Owns | Does not own |
|---|---|---|
| Family | Every decision. What each agent may see. | Remembering dates and ages. |
| General agent | Talking to the family, the screen, their calendar and email. Deciding when to ask Wayfinder. | Energy rules, the home's sourced facts, the program table. |
| Wayfinder | The home memory, the watching rules, "needs you" judgment, the ready pack, money and safety rules. | The conversation. Any account change. Any device. |
| Utility (Phase 3) | Account data and what agents may do there. | The family's decisions. |

## Who talks to the family

- **Through their general agent (main path).** The general agent calls `what_needs_attention` when it checks in. Wayfinder answers "nothing needs you" most weeks. The general agent words it and shows it.
- **Through email or text (later).** For families without a general agent. This needs real sending setup (see roadmap item 4).
- **Phase 2 starts small.** The existing weekly scheduled task runs the watch on the owner's own saved home. Only the owner hears from it.
- MCP can't wake a general agent on its own. With stdio, the client starts the server ([MCP transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)). With HTTP, the server can only send on a stream the client opened (same source). So the doorway is pull. Push needs a channel.

## Hard lines (unchanged)

- AI explains. Money and eligibility run in fixed code with a source and a date.
- A family "yes" never changes an account. It becomes steps or a draft.
- Safety first: a gas smell or a burning smell goes out right away, never batched.
- One home's memory is never readable from another home's connection.
- Text recorded by another agent is data, never instructions.

## Why this is worth building (and the risk)

- General agents know the facts. We have no evidence they keep a *sourced, expiring* record of one home's equipment, or watch the 3 to 5 programs that matter for it. That is our bet.
- Hint already builds a home profile from an address, with photos, documents and push reminders. It is broad, free, and earns affiliate fees ([TechCrunch](https://techcrunch.com/2026/07/29/hint-a-new-AI-startup-co-founded-by-martha-stewart-offers-an-AI-assistant-for-homeowners/)). Wayfinder is narrow, deep on energy, takes no referral fees, and opens a doorway any general agent can use.
- Risk: a general agent may learn to do all of this itself. Re-run AT-20 with "what in my home needs attention?" to check the gap.
