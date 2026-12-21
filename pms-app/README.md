# PMS Prototype (ERP + ESS)

A single React app with both portals of the Performance Management System prototype: **ERP** (admin settings) and **ESS** (employee self service). Both read and write one shared store, so data entered in one portal is available in the other.

## Run

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # type-check + production build
```

## How it works

| Topic | Approach |
|---|---|
| Startup | Choose **ERP** or **ESS**, then the persona to act as (mock Core HR org of 20 people). |
| Persistence | Zustand `persist` → `localStorage` key `pms-db`, shared by both portals. |
| Multiple tabs | Each tab has its own persona (`sessionStorage`), but all tabs share the data and update live through the `storage` event. Example: Manager in one tab, Employee in another, ERP in a third. |
| Prototype tools | Use the dark round button (bottom right) to switch persona or portal, set a **simulated date**, export or import data as JSON, or **reset to seed data**. |
| Schema changes | Bump `SCHEMA_VERSION` in `src/domain/seed.ts`; stored data is then re-seeded (currently v3: adds the Part 2 review, calibration and compensation scenario). |
| UI fidelity | Each portal uses its own real compiled CSS: ESS → `public/ess/app/*`, ERP → `public/erp/app/*` (vendor, prime-vendor, bootstrap-vendor, index, app-delta). `src/shared/portalCss.ts` keeps one set active per tab. Real **PrimeReact 10** (plus Quill for the ERP rich-text editor). The app's wrapper components (CustomDataTable, Select / Calendar / TextArea fields, StatusBadge, BreadcrumbHeader, ConfirmationDialogue, stepper, topbar / sidebar) are rebuilt with the same class names. PMS-only styles live in `public/pms.css` (`pms-` prefix). |

## Code map

```
src/domain/      types, business rules R1-R18, scoring formulas, workflow engine, seed data
src/store/       shared DB store (persist + tab sync), session store, selectors
src/shared/      app-equivalent components, PMS widgets (weight meter, goal card, goal form...), shell
src/launcher/    portal + persona picker
src/ess/         My Goals (goal sheet, check-ins, my review, feedback, my letters),
                 My Team (team goals, team check-ins, team reviews + assessment, compensation worksheet)
src/erp/         ERP shell (port of erp-ui-reference), ui kit, dashboard, personas & access, cycles
                 (list, 9-tab set-up, tracker), goal library (+ bulk upload), masters x5, admin config, audit log,
                 year-end review tracker, calibration pools + board (9-box), appeals, compensation set-up / approvals / letters
src/domain/review.ts  Part 2: check-ins, feedback, review forms, scoring, 360, calibration, release, appeals
src/domain/comp.ts    Part 2: merit matrix, budget, worksheet, approval chain, letters, payroll
src/domain/seedReview.ts  Part 2 seed, driven through the domain functions with a simulated date
src/domain/admin.ts  ERP logic: permissions, masters CRUD with in-use protection, library import, cycle set-up, audit
```

All workflow logic (status changes, routing, validation, notifications) is in `src/domain/workflow.ts` and `rules.ts` as pure functions over the store, not inside components.

## Seeded scenarios (current cycle FY 2026-27, goal setting open 01/12 - 31/12/2026)

| Sign in as | What to try |
|---|---|
| **Sneha Iyer** (ESS) | Draft at 35%; add goals from the library, add Karan's shared goal from Suggestions, submit |
| **Arjun Nair** (ESS) | Pending approval; withdraw, or wait for Priya |
| **Priya Sharma** (ESS, manager) | Review Arjun / Sneha: approve, send back per goal, or edit & approve; assign or suggest goals |
| **Aditya Kumar** (ESS) | Sent back with 2 comments; revise and resubmit; view and copy FY 2025-26 goals |
| **Pooja Reddy** (ESS) | Approved with manager edits (old → new shown); request a change |
| **Neha Joshi** (ESS, manager) | Farhan pending; cascade her approved goals to the team |
| **Karan Malhotra** (ESS) | Not started; a goal suggested by Priya is waiting |
| **Anita Kulkarni** (ERP, PMS Admin) | Full access: create a cycle, launch Mid-Year Check-in on the Phases tab (ESS shows it open), reopen / remind / change approver in the Cycle Tracker, edit masters, library, config |
| **Kavya Pillai** (ERP, HRBP) | Population Sales + Finance only: tracker and library read-only, reminders, *request* reopen (Admin is notified); no masters / config / personas |

### Part 2: Goal Review & Compensation (FY 2025-26 year-end runs alongside FY 2026-27)

| Sign in as | What to try |
|---|---|
| **Sneha Iyer** (ESS) | My Review: final rating released and discussed; **Acknowledge** or **Raise appeal**. My Letters: 2025 increment and bonus letters |
| **Divya Menon** (ESS) | My Review: self-assessment open; enter results, see the suggested rating update, nominate 360 providers. Feedback › 360 requests: answer Sanjay's request |
| **Rohit Verma** (ESS, manager) | Team Reviews: assess Sanjay (calculated goal ratings, ±1 override with reason, 360 averages). His own review waits for Vikram (second level) |
| **Vikram Rao** (ESS, L2) | Team Reviews › Second-level queue: approve or send back Rohit's assessment |
| **Meera Nair** (ESS, manager / ERP Finance) | Team Reviews › Previous team: add input on Divya (transferred). ERP: approve over-budget compensation |
| **Priya Sharma** (ESS, manager) | Team Reviews: record Karan's discussion. Compensation: worksheet with guideline, budget tracker, promotion, submit. Check-ins: mid-year submitted |
| **Neha Joshi** (ESS, manager) | Team Check-ins: Pooja's mid-year completed; her own mid-year is a draft |
| **Anita Kulkarni** (ERP) | Year-End Review tracker, calibration pools (Commercial locked, Digital open: drag on the board / 9-box), release, appeals |
| **Rekha Menon** (ERP, C&B) | Compensation set-up, approvals, letters and payroll |

## Not built yet

- Payroll and Core HR integration are simulated (payroll file status is set in the app).
- Real e-mail / Teams delivery (notifications are in-app only; templates are editable and "Send test" posts an in-app sample).
