# What this means for the homeowner agent

Research date: 2026-12-03. Sources are in `inventory.md`.

## Now (Phase 1)

The agent can already do a lot with public doors plus things the family hands over:

- **Usage**: the family downloads a Green Button file. Real, works at all three CA IOUs. Already built.
- **Prices**: tariff PDFs (built), plus CEC MIDAS for hourly and dynamic prices and Flex Alerts (free sign-up). Add OpenEI URDB for other states.
- **Current rate and bill**: bill photo. The photo also carries the RIN at SCE and SDG&E (PG&E not verified).
- **Incentive discovery**: Rewiring America API (free key; CA utility coverage to be tested).
- **Outage and wildfire risk**: Cal OES outage feed and PG&E PSPS planning maps (public files).

What it cannot do for real: change a rate, enroll in a program, file a rebate, start or stop service, or get pushed events. Every one of these is "customer logs in" or a paper form. So the right Phase-1 pattern stays: **the agent prepares, the family clicks**. The agent should hand over a ready answer and a direct link, not pretend to act.

## Later (Phase 2)

- Automatic data (Green Button Connect / Share My Data) is real but gated. Simulate it in the fictional utility with the same shape (scoped consent, end date, revoke any time, daily data notice).
- No utility talks to outside agents today, and no utility is in Poppy. The fictional utility publishing a `poppy.json` and an agent endpoint is a clear, honest "here is what it could look like" demo.
- The statewide RIN tool is delayed to 2029, so "agent learns your exact rate automatically" stays a concept.

## The 2-3 doors that matter most

1. **Green Button usage data** (download now; Connect later). Without real usage, rate comparison and "why did my bill go up" are guesses. Watch PG&E Self-Access: it may let a family turn the download into an automatic feed.
2. **MIDAS prices + RIN**. Dynamic rates are due at large CA IOUs by Jan 1, 2027. A public, machine-readable price per rate is what lets the agent give hour-by-hour advice and keep rates current without hand-typing tariffs.
3. **Program and incentive status** (simulated for now). Pain #4 is incentives lost or run out. There is no real status door, so the agent can only watch public notices. This is the strongest case for what a utility door should offer in Phase 2.

## Proposed edits to CONTEXT.md (for the orchestrator, after Maggie approves)

- Poppy v1.0 date: the Sierra announcement we found is dated Nov 13, 2026, not Oct 30, 2026. "No utilities among partners" is now checked against lists up to Nov 13, 2026 (still none).
- Add: "PG&E Share My Data has a Self-Access user type for individuals (needs verification of real effort)."
