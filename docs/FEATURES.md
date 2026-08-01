# Upside — Feature roadmap

A prioritized feature list, produced from the Wave 7 audit. It is filtered
through Upside's three hard constraints (see [`HANDOFF.md`](../HANDOFF.md) →
*Things to keep honest*):

1. **Keep the simulation honest.** No real money moves; the "demo / simulated"
   disclosure stays visible. Anything that would touch real funds is a
   product/legal decision, not a feature (see [`docs/BACKEND.md`](BACKEND.md)).
2. **Never add friction-for-betting or weaken the safety tools.** The pause
   flow, limits, cool-offs, and support resources are load-bearing.
3. **No pay-to-win.** Monetization is the transparent 5% loss fee + a benign
   Plus teaser only.

Each item notes **value**, **effort**, and whether it's **frontend-only** or
needs the **backend** track.

---

## ✅ Shipped in this pass (Wave 7)

These landed alongside the audit fixes because they were high-value and fully
frontend-feasible:

- **Withdraw winnings.** Completes the money loop (fund → predict → win →
  **withdraw** back to your funding source). The `WITHDRAW_BALANCE` reducer
  action already existed but had **no UI** — now reachable from Connect Accounts.
  *Frontend-only.*
- **Invested growth projection.** The whole thesis is "a loss becomes money
  working for your future." The Invested page now projects that money's
  compounded value (illustrative rates over 10/20/30 years), making the reframe
  tangible. Purely presentational — no rates promised, clearly labeled
  illustrative. *Frontend-only.*
- **Route-level code-splitting.** Pages are lazy-loaded so the initial JS chunk
  drops well under the 500 kB warning and first paint is faster. *Frontend-only.*

---

## P0 — do next (high value, frontend-only)

| # | Feature | Value | Effort | Notes |
| - | --- | --- | --- | --- |
| 1 | **Playwright e2e smoke test** | High | M | Onboarding → connect → fund → predict → settle (win + loss) → withdraw → urge. The one real testing gap. Reconcile the `playwright-core` dependency drift (declared in `package.json`, absent from `node_modules`) and add an `npm run e2e` script. Skips gracefully when no browser binary is present. |
| 2 | **Data import / restore** | High | S | Settings already **exports** JSON/CSV; add a matching **import** (validate → `migrateState` → `HYDRATE`) so a user can move devices without cloud sync. Round-trips the existing export. |
| 3 | **Deposit / funding limit** | High | S | A self-imposed cap on how much you can **fund** per day/week — harm-reduction depth that pairs with the existing stake limit. New `settings.fundingLimit` + a guard in `FUND_BALANCE`, surfaced in Settings. |
| 4 | **Date-based auto-settle (opt-in)** | Med | S | Closed markets currently wait for a manual "Settle result." Offer an opt-in that auto-resolves positions on markets past `closeDate` on load (deterministic seeded outcome), so the portfolio doesn't accrue stale closed positions. |

## P1 — strong follow-ups

| # | Feature | Value | Effort | Notes |
| - | --- | --- | --- | --- |
| 5 | **Full accessibility pass** | High | M | Screen-reader labels, `aria-live` regions for balance/settle updates, focus management on the Connect flow and the guided-tour spotlight. Known gap; partly done (focus trap, Escape, focus ring). |
| 6 | **Session reality-check** | Med | S | A gentle, dismissible "you've been here N minutes / staked $X today" nudge — a standard responsible-gambling control. Never blocks the pause tools. |
| 7 | **Stronger self-exclusion** | Med | S | Extend cool-off with longer/opt-in "lock me out" windows (30d) and a clearer end-of-break summary. |
| 8 | **Richer "Meet Sam" demo (`?demo=1`)** | Med | M | A shareable, no-signup seeded account showing a lived-in six-week journey — a sales/onboarding asset (see [`docs/WALKTHROUGH.md`](WALKTHROUGH.md)). Currently only `?tour=1` exists. |
| 9 | **TypeScript migration** | Med | L | Types are documented (JSDoc + IMPLEMENTATION.md) but not enforced. Start with `reducer.js` + the data models. |

## P2 — needs the backend track

These require server-authoritative state (see [`docs/BACKEND.md`](BACKEND.md)).

| # | Feature | Value | Effort | Notes |
| - | --- | --- | --- | --- |
| 10 | **Server-authoritative money (Phase 2)** | High | L | Normalize the `app_state` JSONB snapshot into tables; validate balance/position/destination/challenge writes server-side. |
| 11 | **Real-time social (Phase 3)** | Med | L | Presence, invites, and matched challenge settlement between real users. |
| 12 | **Real funded product** | — | XL | Plaid funding, custody + ledger, brokerage/IRA integrations, real market settlement, KYC/AML, and money-transmission / broker-dealer / robo-advisory licensing. A serious product/legal decision, **not** a drop-in feature. Until then, the simulation disclosure stays. |

---

## Explicitly out of scope (by design)

- Anything that makes it **easier to chase losses** or **harder to reach the
  pause tools**.
- **Selling an edge** / pay-to-win, VIP odds, or removing limits for payment.
- Quietly implying **real money** is involved.
