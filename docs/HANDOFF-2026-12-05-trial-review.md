# Handoff: trial review and fixes, 2026-12-05

Branch `fix/trial-findings-2026-12-05` (from origin/main 747925b). Nothing deployed, nothing sent to any customer.
All production reads were GET-only (PostgREST with the service key, Vercel API, launchd logs). The trial org is referred to by id only: this repo is public.

## What is true today (checked, 2026-12-05 ~10:30 UTC)

- **Production is on Vercel, not the Mac.** `www.franchisetech.ro` and `franchisetech.ro` answer `server: Vercel`; DNS points at Vercel. Latest production deploy `dpl_EwoYbiJMjHMVfu5njHWgjD4aWsAo` = 747925b (3 Dec). The Vercel team is on **Pro** (billing line "Pro", USD 0.67/day on 2–3 Dec). So the Hobby pause that "ends on Dec 12" no longer applies.
- Public routes `/ /pricing /signup /login /help` 200, `/app/pos` 307.
- **The trial org** (`720e1669…`, signed up 2026-12-03 08:39 UTC, a wine/drinks seller, 25 products imported at 08:54, real CIF verified, FiscalNet API mode, trial ends 2026-12-18):
  - 3 Dec only: 17 sales, 2 voided with reason "TEST", 15 completed = 435 lei. 14 fiscal receipts confirmed by FiscalNet (receipt numbers 1–14, first at 12:15 UTC). Z report run from the till at 20:23 UTC.
  - Nothing since: no sale, no login, no token refresh after 3 Dec 20:23 UTC (auth `updated_at`). Their next trading day is unknown.
  - The till session opened at signup (3 Dec 08:39) is **still open**; never closed in the app.
  - Sale KO-MX7CJ75A (10 lei cash, 09:22 UTC) is completed with fiscal status `pending`: made while FiscalNet was still in test mode, so **no fiscal receipt exists for it**, and the owner dashboard's attention list does not show `pending` (only failed/timeout/ambiguous/stuck api_pending).
  - `onboarding_step` stuck at `first_sale` (they did not press "Vezi rezultatul"); only affects the /admin signup stage, not the customer.
- **"Emerald Bites Café — 0.00 lei" daily mail is a real zero**, not a bug: it is the owner's own demo org, last sale 2026-11-11, digest enabled to the owner's address (pg_cron, `owner_digest_send_log`).
- **The Mac still runs the old copy.** launchd agents `ro.franchisetech.app` (build of 75eb69b, 12 Nov), `.tunnel`, `.awake` and five `.sched.*` jobs are loaded. The tunnel gets no traffic (DNS is on Vercel), but the five scheduled jobs call the Mac's stale build, which writes to the production database, at the same times as Vercel's crons (`vercel.json`). `analytics_health_checks.last_attempt_at` = 03:30:24 while the Mac's run logged 03:30:03, so the job ran twice. Today's Mac `first-receipt-watch` run failed (DNS error on the Mac).

## Ranked findings

### A. What stands between this trial and a paying customer
1. **Their second trading day breaks the till's day logic (bug, fixed on branch).** The session from 3 Dec is still open. Next time they sell, sales join the 3 Dec session, and the till's "Raport Z" item stays disabled ("Raport Z efectuat") for the whole session, so they cannot run the day's Z from the app. Nothing told them to close the till after the Z. Evidence: `pos_sessions` row open, `fiscal_z_report_done=true`; `components/app/PosRegister.tsx` disables the item on `zReportDone`; `app/actions/fiscalnet.ts` refuses a second Z per session.
2. **One completed cash sale with no fiscal receipt** (10 lei, 3 Dec 09:22 UTC). If it was real money, they owe a receipt; if a test, it should be voided, otherwise app totals exceed the register's Z by 10 lei. Needs a message to the customer (draft in the shared notes folder, not sent).
3. **They have gone quiet for two days** with 13 days of trial left. Nobody has spoken to them. Abdi's call whether and how to reach out (draft ready).

### B. Bugs
4. **Z report is marked done before the register answers (fiscal, NOT changed).** `app/actions/fiscalnet.ts` lines ~338–340: in live API mode, `markSessionZDone()` runs before the browser calls FiscalNet. If the register is off or the browser blocks the local call, the till shows "Raport Z efectuat" and refuses a retry. Breaks the rule "command sent is not success". Proposed fix: mark done from a new server action called only after `fiscalBrowserZReport` returns ok; keep a short in-flight guard against double clicks. Needs Abdi's yes (fiscal code).
5. **Cookie banner covers the signup button on phones (fixed on branch).** At 375px the fixed banner overlapped "Creați contul" and the "15 zile gratuit, fără card" line on `/signup`, and the hero CTA on `/`.
6. **Help centre looks empty (fixed on branch).** `/help` showed "0 ghiduri" on 7 of 8 categories although `/help/romania-fiscalnet` exists.
7. **Mac scheduled jobs duplicate Vercel's crons using a 3-week-old build** (ops, not changed). Unload the five `ro.franchisetech.sched.*` agents (and, if the Mac fallback is not wanted, `.app/.tunnel/.awake`). Abdi's yes needed: it changes his machine's services.
8. `/signup?plan=starter` shows "franchisetech Core", a plan not on /pricing (not changed).
9. Sales made in FiscalNet test mode stay `pending` forever and never appear in the dashboard's attention list (not changed; needs a product decision on how to show them without flagging every test sale).

### C. Nice to have
10. Copy: `/demo` and `/login` use "tu" and "FranchiseTech" while the site uses "dumneavoastră" and "franchisetech"; `/login` says "Înregistrare gratuită"; FiscalNet price "checked" date differs between /pricing (21 Nov) and /intrebari (3 Dec).
11. `onboarding_step` can stay at `first_sale` after real sales; /admin then shows the signup as unfinished. Could treat `growth_first_sale_at` as done in `lib/admin/metrics.ts`.
12. Turn off the demo org's daily digest if the 0.00 lei mail is noise (Settings, one switch, Abdi's account).

## On the branch

| Commit content | Files | Risk |
|---|---|---|
| Till warns when the open session began in an earlier business day (cutoff 04:00 Romania time, per org `business_day_cutoff_time`), with an "Închide casa" button for managers; after a successful Z report the close-till dialog opens. Display only: nothing is closed automatically; sale, payment and fiscal logic untouched. | `lib/pos/stale-session.ts` (+ test), `app/app/pos/page.tsx`, `components/app/PosRegister.tsx`, `lib/owner-digest/schedule.ts` (two helpers exported) | low |
| Cookie banner: smaller on phones, and its height is reserved at the page bottom while open | `components/consent/CookieConsent.tsx` | low |
| Help index hides empty categories and links the FiscalNet guide | `app/help/page.tsx` | low |

Checks: see the PR / commit message for test, tsc, lint and build results.

## Hosting: what must happen before 12 Dec

Nothing breaks on 12 Dec: the site already runs on Vercel Pro. What matters instead:
- The Pro plan bills monthly (USD 20 plus usage, about USD 0.12/day usage on 2–3 Dec). If the card fails, Vercel can pause the team again and the till goes down; keep the card valid and Vercel emails in the inbox (the 12 Nov outage happened because warnings sat under a Gmail label).
- Stop the Mac's duplicate scheduled jobs (finding 7).
- Decide whether the Mac stays as a fallback. If yes, rebuild it from current main, because its build is from 12 Nov.

## Exact next steps
1. Abdi reviews the branch preview, then says "yes, deploy" (production deploy rule: 22:00–07:00 Romania time, till idle).
2. Abdi decides on the customer message (draft in the session notes folder).
3. Abdi says yes or no to unloading the Mac's five scheduled jobs.
4. Separate approval for finding 4 (fiscal Z marking).
