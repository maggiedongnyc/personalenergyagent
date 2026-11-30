# Agent Handshake (utilityhandshake)

A prototype of how a utility could let customers' personal AI agents help with life events (buying an EV, moving, renovating) without handing over the keys.

- **Public tools** need no login (rebate rules, rate plans, program conflicts, panel triage).
- **Customer data** needs a consent token with named scopes (`usage:read`, `enrollments:read`).
- **Actions** need `application:draft` and still stop at a draft. The customer confirms in the utility's own channel.

Personal project. Not affiliated with any utility. Rules are modeled on public California utility programs as of Nov 2026; prices are illustrative; customers are synthetic.

## Files

| File | What it is |
|---|---|
| `core.mjs` | Rule engine + tool registry (shared by server and page) |
| `server.mjs` | Zero-dependency MCP server over stdio (JSON-RPC 2.0) |
| `demo-client.mjs` | Scripted agent that runs the full handshake |
| `page.html` | Case-study page template |
| `build.mjs` | Inlines `core.mjs` into the page → `dist/index.html` |
| `dist/index.html` | Self-contained page, drop into any static host |

## Run

```bash
node demo-client.mjs      # full handshake in the terminal
node server.mjs           # stdio MCP server
node build.mjs            # rebuild dist/index.html after edits
```

Connect from Claude Desktop (`claude_desktop_config.json`):

```json
{ "mcpServers": { "utility-gateway": { "command": "node", "args": ["/absolute/path/to/server.mjs"] } } }
```

Then ask: "I bought a used EV last month. I'm customer C-1001. What should I do?"

## Put it on the portfolio (Vercel)

Copy `dist/index.html` to `public/agent-handshake/index.html` in the site repo (or `agent-handshake.html`) and deploy. It loads only Google Fonts.

## What's real vs simulated

| Layer | Real standard | In this prototype |
|---|---|---|
| Discovery | MCP `tools/list`; A2A agent card | Real MCP; agent card not yet |
| Agent identity | Web Bot Auth / HTTP message signatures | Agent sends an id |
| Consent | OAuth 2.1 (MCP authorization spec) | Scoped, expiring token, auto-approved |
| Data | Green Button Connect | Synthetic usage |
| Actions | Human confirmation | Draft-only, no submit tool exists |

## Next

1. Real OAuth 2.1 consent screen (authorization code + PKCE).
2. Signed agent identity check.
3. A2A agent card at `/.well-known/agent-card.json`.
4. More life events: new home, renovation, new business service.
