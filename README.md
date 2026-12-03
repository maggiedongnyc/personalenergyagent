# Personal Energy Agent

An independent side project by Maggie Dong, built on personal time from public information. Not affiliated with any utility.

**The idea:** a homeowner's agent that knows the home and gets it ready *before* something breaks. It compares rate plans on the family's own usage, prepares a water heater or furnace replacement before the unit fails, and watches rebates over time. The agent recommends; the family decides.

## What's here

| Folder | What it is |
|---|---|
| `wayfinder/` | The homeowner agent (a single web page). Rules for money, safety and eligibility live in code, not in prompts. |
| `wayfinder/evals/` | The eval set and its latest report (`REPORT.md`). |
| `core.mjs`, `server.mjs`, `demo-client.mjs` | "Agent Handshake": an MCP server for a fictional utility, showing how a customer's agent could connect with consent and draft-only actions. |
| `agents/` | Outputs of the agent workflow: product vision, roadmap, shared contract and acceptance tests (`pm/`), utility door inventory (`doors/`), and the independent tester's report (`test/`). |

## Run it

Needs Node.js 18 or newer. No dependencies.

```bash
node wayfinder/build.mjs        # builds wayfinder/dist/index.html
node wayfinder/evals/run.mjs    # runs the eval set and writes evals/REPORT.md
node demo-client.mjs            # scripted handshake with the fictional utility server
```

The page's photo reading and chat use Claude and run only when the page is published on claude.ai. Everything else (usage upload, rate comparison, readiness, "Something broke") runs in any browser.

## Data and privacy

No real customer data is stored in this repository. Sample usage files are synthetic. Rates come from published PG&E residential tariffs (effective June 1, 2026); anything that acts like a utility uses a fictional "Example Utility".
