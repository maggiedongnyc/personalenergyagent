# Wayfinder phase 1: independent tester report

Date: 2026-12-03. Branch `phase1`, page `wayfinder/dist/index.html`, Chrome via Playwright, outside claude.ai (no AI, no saving). Saved by the orchestrator from the tester's final reply (subagents can't write report files).

**Summary: 3 pass, 3 fail, 14 blocked (need claude.ai). Not run: AT-17 to AT-20, AT-22 (need MCP or a general agent).** Evals at test time: 53/54 (only R8-E-ELEC fails). No browser console errors.

## Failures
| ID | Finding |
|---|---|
| AT-09 | Plan costs had no visible date; the tariff date was hidden in a closed footnote. |
| AT-10 | The switch card's dollar amounts had no source or date. Behavior (recommend, family switches) was right. |
| AT-13 | E-ELEC is 11% below PG&E's analyzer; cause unknown. |

## Top problems found (ranked by harm) and what was done
| # | Problem | Status after orchestrator fixes |
|---|---|---|
| 1 | "Something broke" never asked own vs. rent; renters got contractor quotes; license lines mixed trades | Fixed: asks own/rent first; trade-specific replacements (plumber C-36 for water heaters, HVAC C-20 for furnaces and AC). Evals T1, T2. |
| 2 | Wrong file or offline photo failed silently | Fixed: visible error card with how to get the right file; photo-unavailable card. |
| 3 | Money numbers without date or source; "Links checked" shown with no links | Fixed: rate card, decision cards and Watching show "published PG&E rates effective June 1, 2026, checked December 2, 2026" with a Source link; "Links checked" only when links exist; plan-change limit attributed to PG&E's Rate Plan Analyzer page. Eval T3. |
| 4 | "Remove my data" left usage-based dollars and guesses on screen | Fixed: removes the rate comparison, its card and usage-based guesses. |
| 5 | 20 winter days gave "cheapest for you" with no season warning | Fixed: warning under 180 days of data. Eval T4. E-ELEC gap still open. |

## Not yet fixed (minor)
- Duplicate "Read your usage file" log line on double upload.
- "Copy request" shows no "Copied" sign.
- "Forget my home" button is small (32 px) on phones.
- "I remember your home" shows even when saving isn't possible (offline only).
- Chat chip label "Used compare my rates".

Screenshots: AT-09-rate-card-no-date-per-plan.png, AT-10-switch-card-no-date.png, X-broke-no-home-no-links.png, X-remove-my-data-numbers-stay.png, X-wrong-csv-silent.png (this folder).
