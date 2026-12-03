# Personal Energy Agent

An independent research project by Maggie Dong.

**The idea:** a homeowner's agent that knows the home and gets it ready *before* something breaks. It compares rate plans on the family's own usage, prepares a water heater or furnace replacement before the unit fails, and watches rebates over time. The agent recommends; the family decides.

## What's here

| Folder | What it is |
|---|---|
| `wayfinder/` | The homeowner agent (a single web page). Rules for money, safety and eligibility live in code, not in prompts. |
| `wayfinder/evals/` | The eval set and its latest report (`REPORT.md`), plus the Phase 2 doorway tests (`MCP-REPORT.md`). |
| `wayfinder/memory.mjs`, `wayfinder/watching.mjs`, `wayfinder/mcp/` | Phase 2: home memory, watching rules, and the MCP doorway server for general agents. |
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

## Wayfinder as a background agent (Phase 2, local)

Wayfinder remembers one home (about 16 facts, each with a source, date, confidence and expiry), watches it, and speaks up only when something needs the family. General agents reach it through a small MCP server with 5 tools: `what_needs_attention`, `get_ready_pack`, `home_status`, `record_event`, `record_decision`. No AI runs inside the server; every answer is built in code. No tool can change a utility account, pay, enroll or contact anyone.

### Run it locally

```bash
# Start the server for one home. --seed-demo creates a synthetic demo home if the file doesn't exist yet.
node wayfinder/mcp/server.mjs --home demo --grants H1,H2 --seed-demo

# The weekly watch for that home. Prints the message it would send, or nothing when nothing needs the family.
node wayfinder/mcp/watch.mjs --home demo --dry-run

# Phase 2 acceptance tests (P2-01 to P2-17). Writes wayfinder/evals/MCP-REPORT.md.
node wayfinder/evals/mcp-acceptance.mjs
```

- One process serves exactly one home, chosen at start with `--home`. No tool takes a home id.
- Home files live in `wayfinder/homes/<id>.json` (git-ignored), or in the folder given with `--homes <dir>`.
- `--grants` sets what the connected agent may do: `H1` read, `H2` record events and answers, `L1` see the ZIP code. Default is `H1` only.
- The server stops at start if the home file doesn't exist, so a typo can't look like "nothing needs you". Add `--new` to start an empty home on purpose.
- `WAYFINDER_NOW=2026-12-03` fixes the date (for tests).
- Safety: if anything smells of gas or burning, a CO alarm goes off, or water is near the panel, `record_event` (kind `equipment_issue`) answers with safety steps only. The general agent must show that reply to the family right away. Even a read-only (`H1`) connection gets these steps; nothing is stored.

### Connect it to Claude Desktop

From the MCP docs ([Connect to local MCP servers](https://modelcontextprotocol.io/docs/develop/connect-local-servers)): open Claude Desktop's Settings, go to the Developer tab, and click "Edit Config". That opens `claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/`; Windows: `%APPDATA%\Claude\`). Add Wayfinder under `mcpServers`, using absolute paths:

```json
{
  "mcpServers": {
    "wayfinder": {
      "command": "node",
      "args": ["/absolute/path/to/repo/wayfinder/mcp/server.mjs", "--home", "demo", "--grants", "H1,H2", "--seed-demo"]
    }
  }
}
```

Then quit Claude Desktop completely and start it again. Server logs go to stderr, which Claude Desktop writes to its MCP log files (see the same page).

### Connect it to Claude Code

From the Claude Code docs ([MCP](https://code.claude.com/docs/en/mcp)): everything after `--` is the command that starts the server.

```bash
claude mcp add --transport stdio wayfinder -- node /absolute/path/to/repo/wayfinder/mcp/server.mjs --home demo --grants H1,H2 --seed-demo
```

Add `--scope user` to use it in every project. For other clients, see the client's docs.

Then ask: "Anything I need to know about my home?"

## Data and privacy

No real customer data is stored in this repository. Sample usage files are synthetic. Rates come from published PG&E residential tariffs (effective June 1, 2026); anything that acts like a utility uses a fictional "Example Utility".
