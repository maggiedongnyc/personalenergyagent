# Gaps where public info runs out (questions for Maggie)

Research date: 2026-12-03. Please answer only from public or general industry knowledge, not from anything internal to your employer. "I don't know" is a fine answer; we will mark it unverified.

1. **Can a regular homeowner really finish PG&E Share My Data "Self-Access" registration?**
   PG&E's page says individuals can register for their own data, but the steps read like they are written for companies (EIN, CA-signed client certificate, connectivity tests).
   Why it matters: if a homeowner can do it in an afternoon, our agent gets real automatic usage and bill data with no company in the middle. That changes "simulate" to "use" for the most important door.

2. **Do SCE or SDG&E have anything like Self-Access for individuals?**
   We found none. SCE asks for an organization tax ID; SDG&E asks for a business form and co-branding review.
   Why it matters: decides whether "automatic data" is a PG&E-only feature or a California feature.

3. **Is any California utility publishing a public OpenADR 3.0 price feed (no login) today?**
   A 2025 industry webinar says PG&E and SCE use OpenADR 3 for dynamic pricing and that 3.0 allows public price signals. We found no public feed URL.
   Why it matters: with dynamic rates due by Jan 1, 2027, a public price feed would let the agent time EV charging and water heating to the hour.

4. **How complete is MIDAS today for big-IOU residential rates?**
   The rule says large IOUs upload time-varying rates. We did not test the API.
   Why it matters: if MIDAS is complete, it can replace our hand-typed tariff tables (`rates.mjs`) and stay current on its own.

5. **Does the PG&E bill show a RIN (Rate Identification Number) and QR code?**
   SCE and SDG&E say yes. PG&E's public bill guide does not mention it.
   Why it matters: the RIN is the cheapest way for the agent to know the exact rate from one bill photo.

6. **In practice, is there any utility path where a customer's chosen helper can change a rate plan without the customer logging in?**
   We found only old paper agent forms (PG&E USP 23; SCE CISR 14-796, with fees).
   Why it matters: tells us whether "agent prepares, family clicks" is the ceiling for years, or whether an industry-accepted delegated path is close. Shapes the Phase-2 story.

7. **What would make a utility comfortable letting outside personal agents in?** (Your view of the industry, not any company.)
   Likely issues: identity proofing, liability, CPUC privacy rules (covered entity at 11+ customers), call-center load.
   Why it matters: the Phase-2 "handshake" demo should answer the real objections, not invented ones.

8. **Is the Rule 27 "10 or fewer customers" carve-out real in the final rules, and does a customer's own AI agent count as a third party at all?**
   We only found a summary of the 2011 proposed decision for the carve-out. Rule 27 itself ties "covered entity" to 11+ customers.
   Why it matters: decides whether a family-run agent sits outside the third-party rules entirely, which is our cleanest legal story.

9. **How do rebate programs actually report status back to customers and contractors?**
   We found no status API for any CA IOU or TECH Clean California; only web forms and dated "fully reserved" news posts.
   Why it matters: "incentive got lost on a technicality" is pain #4. Knowing where status lives tells us what the agent can watch.

10. **Are utilities likely to join the Personal Agent Protocol (Poppy), or wait for regulators?**
    No utility or energy company appears in any partner list we found (100+ partners as of Nov 13, 2026).
    Why it matters: decides whether our fictional utility's `poppy.json` is a realistic preview or a long-shot concept, and how to pitch it in the portfolio.
