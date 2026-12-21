# Performance Management System (PMS): High-Level UI Design

**EPIC:** Goal Setting, Check-in & Year-End Review
**Applications:** ERP (Admin Settings) · ESS (Employee Self Service)
**Source:** *PMS Goal Setting Blueprint_Nov'26.xlsx* (BRD Part 1) · *PMS Goal Review Blueprint_Nov'26.xlsx* (BRD Part 2)
**Version:** 0.3 (Prototype) · **Date:** 18-Dec-2026 · 0.2 adds §4.5 Implementation principles · 0.3 adds §11 Goal Review & Compensation (BRD Part 2)

---

## Contents

1. [Purpose & Scope](#1-purpose--scope)
2. [Design Principles](#2-design-principles)
3. [Personas & Portal Access](#3-personas--portal-access)
4. [Common UI Patterns & Components](#4-common-ui-patterns--components)
5. [ERP Portal (Admin Settings)](#5-erp-portal-admin-settings)
6. [ESS Portal (Employee Self Service)](#6-ess-portal-employee-self-service)
7. [Statuses, Transitions & Notifications](#7-statuses-transitions--notifications)
8. [Business Rules & Validation Messages](#8-business-rules--validation-messages)
9. [Screen Inventory & Traceability](#9-screen-inventory--traceability)
10. [Assumptions & Open Points](#10-assumptions--open-points)
11. [Part 2: Goal Review & Compensation Integration](#11-part-2-goal-review--compensation-integration)

---

## 1. Purpose & Scope

This document defines the menu structure, screens, functions, key components and in-app guidance for the PMS prototype. It is the basis for wireframes and the clickable prototype. Visual styling will follow the existing Core HR / TA ERP and ESS screens once they are shared.

| In scope | Out of scope (later EPICs) |
|---|---|
| Cycle set-up, phase launch, eligibility | 360° / peer feedback |
| Masters: UOM, Target Direction, Goal Category, Rating Criteria | Calibration / normalisation (bell curve) |
| Goal Library, Admin Configuration, Personas & Access | Increment / bonus linkage |
| ESS: My Goals, My Team Goals | Competency assessment |
| Check-in (Mid-Year) and Year-End Review (self and manager) | Mobile-native app (responsive web only) |

---

## 2. Design Principles

These come from the BRD and apply to every screen.

| # | Principle | UI implication |
|---|---|---|
| P1 | **Two tabs, nothing more** (ESS) | ESS Performance has only **My Goals** and **My Team Goals** (the second shows only for users with reportees). Check-in and Year-End appear *inside* these tabs when the phase is active. |
| P2 | **Library first** | "From Library" is the recommended card. Picking a goal fills title, description, category, KPI, UOM, direction and suggested target. The employee only sets weight and target. |
| P3 | **Goals come to the employee** | Assigned goals appear on the sheet automatically. Shared and suggested goals wait in one **Suggestions** drawer with a count badge. |
| P4 | **Copy, don't retype** | Previous-year goals can be copied in 2 clicks (select, then Copy to current year). |
| P5 | **One KPI, one target per goal** | The goal form has one Measure block. This makes year-end achievement % automatic. |
| P6 | **Validate before submit** | A live weight meter, inline errors and a pre-submit checklist mean managers never receive an incomplete sheet. |
| P7 | **One approval level by default** | Level 2 (HOD / skip-level) is a configuration switch. |
| P8 | **Feedback per goal** | Per-goal OK / Needs revision with comment chips; manager edits shown as old → new. |
| P9 | **Admin controls phases with switches** | Phases tab: checkbox, dates, **Launch** button for Goal Setting, Mid-Year Check-in and Year-End Review. |
| P10 | **Guidance everywhere** | Instruction panel, info tooltips, empty-state hints, SMART helper, step indicators (see §4.3). |

---

## 3. Personas & Portal Access

| Persona | Portal | Menus / tabs used | Key permissions |
|---|---|---|---|
| **PMS Admin** | ERP | All of Performance Management | Full configuration; view all sheets; launch / close phases; reopen; change approver; bulk remind |
| **HR Business Partner** (optional) | ERP (Admin-lite) | Cycle Tracker (own population only) | View only; send reminders; request reopen; receives no-manager routing and escalations |
| **Employee** | ESS | My Goals | Create / edit own goals in Draft / Sent Back; submit; share; check-in; self-assessment |
| **Manager** | ESS | My Goals + My Team Goals | Assign / suggest goals; approve / send back / edit and approve; check-in comments; manager rating |
| **Second-level approver** (optional) | ESS | My Team Goals (Level 2 queue) | Approve / send back; view-only edits (configurable) |
| **System** | n/a | n/a | Opens / closes windows, applies eligibility, routes approvals, sends notifications, locks sheets, keeps the audit trail |

---

## 4. Common UI Patterns & Components

### 4.1 Layout

- **ERP:** left navigation (module → menu → sub-menu), breadcrumb, page header with primary action on the right, content area. List pages use a data grid; create / edit uses a **side drawer** for simple masters and a **tabbed full page** for complex set-ups (Cycle).
- **ESS:** top-level *Performance* menu with two tabs. Sticky page header (period selector, status, deadline) and a **sticky action footer** (Submit / Approve).

### 4.2 Component library (modern, few clicks)

| Component | Where used | Behaviour |
|---|---|---|
| **Data grid** | All lists | Search, column filters, saved views, column chooser, row actions (⋮), multi-select bulk actions, export, pagination |
| **Side drawer** | Masters, Goal Library add / edit, Goal preview | Editing without leaving the list; Save / Save & add another |
| **Stepper / wizard** | Cycle creation, Assign / Cascade goal, Bulk upload | Step indicator, Back / Next, step validation |
| **Tabs** | Cycle Set-up, My Goals / My Team Goals | Each tab shows a completion tick (✓) or warning (!) |
| **Status badge / chip** | Sheet status, phase status, goal source tag | Colour-coded (see §7) |
| **Weight meter** | Goal sheet, manager review | Progress bar "x% of 100%": green at 100%, amber below, red above |
| **Goal card** | Goal sheet, review | Title, category chip, KPI · UOM · target, weight, source tag, quick actions |
| **Toggle / checkbox matrix** | Admin Configuration, Personas | Grouped settings with descriptions and a default indicator |
| **Notification drawer and toasts** | Global | In-app notifications; success / error toasts after actions |
| **Empty state** | All lists | Illustration, one-line guidance and a primary CTA |
| **Audit / history timeline** | Sheet, cycle, master records | Who did what and when; old → new values |
| **KPI tiles and charts** | Cycle Tracker, Team List | Status counts (clickable as filters), completion % by department / manager |
| **Rich text editor** | Instructions, notification templates | Placeholders inserted from a dropdown (e.g. `{cycle}`, `{deadline}`) |

### 4.3 Guidance & instruction pattern

| Guidance type | Description | Example placement |
|---|---|---|
| **Instruction panel** | Collapsible banner at the top of a page; admin-authored text for ESS, static help for ERP | My Goals (admin text and help links); Cycle Set-up |
| **Info tooltip (ⓘ)** | Hover / tap help beside a field label | Target Direction, Weight, Threshold / Stretch |
| **Inline hint** | Grey helper text under a field | "Pick the unit first; only valid directions are shown." |
| **SMART helper** | Side hint card beside the goal title (Specific, Measurable, Achievable, Relevant, Time-bound) | Goal Form (custom goal) |
| **Pre-submit checklist** | Modal listing the validation results before submit, each linked to its goal | Submit goal sheet, manager Edit & Approve |
| **Contextual banners** | Status-driven messages | "Sent back by Ravi: 2 goals need revision." / "Goal setting closes in 5 days." |
| **First-time walkthrough** | 3–4 step coach marks on first visit (dismissible, replayable from ? Help) | My Goals, My Team Goals, Cycle Set-up |
| **Empty-state guidance** | What to do next | "No goals yet. Start from the library, it is faster." |

### 4.4 Click-reduction rules

- Default the review period to the current cycle and pre-filter the library to the employee's job family and grade.
- Allow multi-select in the library picker, Suggestions, Copy previous year and Bulk approve.
- Edit inline where safe (weight, target on the goal card); open the full form only when needed.
- Keep primary actions in a sticky footer; show secondary actions in a ⋮ menu.
- Let every notification deep-link to the exact screen and record (for example, Review → that employee's sheet).

### 4.5 Implementation principles for further development

These rules apply to every new screen in the prototype (`pms-app`). They record what the first build taught us, so that new ERP, Check-in and Year-End screens match the existing ones without rework.

**A. Look and feel**

| # | Principle | How to apply |
|---|---|---|
| I1 | **Reuse the app's CSS; never restyle it** | Each portal loads its own app's compiled CSS (ESS: app CSS, then Bootstrap; ERP: vendor, prime-vendor, bootstrap-vendor, index, app-delta), then `pms.css` (ERP also `pms-erp.css`). Only one portal's set is active in a tab. Never edit the copied app CSS. Use the app's own class names (`apply-btn`, `cancel-btn`, `ws-action-btn`, `custom-input`, `custom-status`, `ws-status-tabs`, `analytics-kpi`…). |
| I2 | **PMS styles are scoped** | New styles go only in `pms.css`, with a `pms-` prefix. Do not write global rules on PrimeReact or app classes. If an app rule gets in the way, add a scoped class to the component instead. |
| I3 | **Scope child selectors** | Use direct-child selectors (`.pms-pick > span`), not descendant selectors (`.pms-pick span`). Otherwise the rule also hits nested chips, badges and inputs. |
| I4 | **Use the app's tokens** | Primary `#008B8B` (`--primary-color`), 16px card radius, card shadow `0 2px 16px rgba(0,0,0,.08)`, dd/mm/yyyy dates, DM Sans (from the app CSS). Status colours come from `StatusBadge`. |

**B. Pop-ups and spacing**

| # | Principle | How to apply |
|---|---|---|
| I5 | **Every dialog uses the portal's dialog component** | ERP: `ErpModal` (react-bootstrap markup, as in the ERP app) and PrimeReact `ConfirmDialog` for confirmations. ESS: always `AppDialog`; the ESS CSS sets `.p-dialog .p-dialog-content { padding: 0 }` for all dialogs, so a raw PrimeReact `Dialog` has no body padding. `AppDialog` (`.pms-dialog`) gives a 24px side padding, a header and footer with dividers, and `sm / md / lg / xl` widths. The only exception is the confirmation dialog, which reproduces the app's own `delete-confirmation-dialog`. |
| I6 | **Dialog actions are consistent** | Footer buttons are right-aligned: Cancel (`cancel-btn`), then the primary action (`apply-btn`) last. An optional hint sits on the left (`pms-dialog__hint`). The primary button is disabled, with a reason shown, until the action is valid. |
| I7 | **Pick the container by task size** | Confirmation: confirm dialog. One short decision or up to 3 fields: `AppDialog`. A form, a list to act on, or a wizard: right drawer (`Sidebar` + `pms-drawer`, sticky `pms-drawer__foot`). Pages never open a drawer from inside a dialog. |
| I8 | **Use the app's panel markup** | Where the app has a component that drops down in place (column chooser `.column-toggle-panel`, filter panel), render it as the app does: an inline, absolutely positioned div that closes on outside click or Esc. Don't wrap it in a floating OverlayPanel. |
| I9 | **Spacing rhythm** | 14px between page sections, 12px between cards, 16–24px inside containers. Every pop-up is checked at 1440×900 and at about 800px wide before it is called done. |

**C. Components and behaviour**

| # | Principle | How to apply |
|---|---|---|
| I10 | **Use the shared components first** | Use `CustomDataTable`, the field components (`TextField`, `SelectField`, `DateField`…), `BreadcrumbHeader`, `AppStepper`, `StatusBadge`, `AppDialog`, `GoalCard`, `WeightMeter`, `InstructionPanel`, `KpiTiles` and `EmptyState`. Extend a shared component rather than copying markup into a screen. |
| I11 | **Guidance on every screen** | Each new screen has an instruction panel (text set by the admin where relevant), ⓘ tooltips on rule-driven fields, an empty state with a next step, and a contextual banner for each status (see §4.3). |
| I12 | **Validate live, explain blocked actions** | Show rule errors next to the field as the user works. A blocked button says why (title or hint); it is never disabled with no explanation. |
| I13 | **Number inputs commit on blur** | PrimeReact `InputNumber` fires `onBlur` before it updates its value. Read the typed value from the event's input element when saving on blur. |

**D. Data and logic**

| # | Principle | How to apply |
|---|---|---|
| I14 | **Business logic stays out of screens** | Status changes, routing, validation (R1–R18), scoring and notifications live in `src/domain` as pure functions. Screens call them through `run()` and show the result with `toast.result()`. |
| I15 | **One shared store** | ERP and ESS read and write the same persisted store. Data from one portal is never copied into the other. When the data shape changes, bump `SCHEMA_VERSION` and update the seed data. |
| I16 | **Safe store selectors** | Zustand v5 selectors must not return new arrays or objects (this causes render loops). Read the store, then derive with `useMemo`. |
| I17 | **Seed every new scenario** | Each new feature adds seeded data and a persona that shows it (listed in the README), so it can be tested straight after a reset. |
| I18 | **Verify before hand-off** | Type check (`tsc -b`) and build must pass. Click the flow through in a browser with no console errors, and look at each new pop-up. |

---

## 5. ERP Portal (Admin Settings)

### 5.1 Menu structure

```
Performance Management
├── Dashboard
├── Personas & Access
├── Cycle Setup
│   ├── Performance Cycles               (list)
│   ├── Create / Edit Cycle              (tabbed set-up + Phases)
│   └── Cycle Tracker                    (monitor, remind, reopen)
├── Goal Library
├── Masters
│   ├── Unit of Measure (UOM)
│   ├── Target Direction
│   ├── Goal Category
│   └── Rating Criteria
└── Admin Configuration
    ├── Goal Rules (defaults)
    ├── Approval Workflow
    ├── Check-in & Year-End Settings
    ├── Notifications & Templates
    └── Instructions & Help
```

> **Configuration model:** *Admin Configuration* holds organisation-level **defaults**. When a cycle is created, these defaults are copied into the cycle (or copied from the previous cycle) and can be **overridden per cycle** in Cycle Set-up. Masters are shared across cycles.

---

### 5.2 Dashboard

**Purpose:** Landing page for the PMS Admin and HRBP.

| Section | Content / functions |
|---|---|
| Active cycle card | Cycle name, review period, phase badges (Goal Setting / Mid-Year / Year-End: Not started · Active · Closed), days left in the current window |
| KPI tiles | Eligible employees · Not Started · Draft · Pending Approval · Sent Back · Approved (each tile filters the Cycle Tracker) |
| Alerts | Employees without a manager, sheets pending longer than X days, escalations, inactive library goals linked to the cycle |
| Quick actions | Create Cycle · Launch next phase · Send reminders · Upload Library |
| Guidance | Set-up checklist for a new cycle: *Masters ✓ → Library ✓ → Cycle details → Eligibility → Rules → Launch* |

---

### 5.3 Personas & Access

**Purpose:** Define who plays which PMS role and what they can do.

| Sub-section | Functions |
|---|---|
| **Persona list** | Grid: Persona, description, portal, users mapped, status. Fixed personas: PMS Admin, HRBP, Employee, Manager, Second-level Approver |
| **Permission matrix** | Rows: features (Cycle set-up, Library, Masters, Tracker, Reopen, Change approver, Bulk remind, Export). Columns: View / Create / Edit / Delete / Approve. Checkbox matrix with defaults from the BRD |
| **User mapping** | PMS Admin and HRBP: assign users. HRBP: map to a population (Legal entity / BU / Department / Location). Employee and Manager are derived from Core HR (eligibility and reporting line), shown read-only |
| **Second-level approver rule** | Rule builder: *If Grade in [..] or Function in [..] → Level 2 = HOD / Skip-level / Named user* |
| **Actions** | Add user, Remove, Edit permissions, View audit |
| **Guidance** | Tooltip: "Employees and Managers come from Core HR reporting lines; you don't need to map them here." |

---

### 5.4 Cycle Setup

#### 5.4.1 Performance Cycles (list) · *S-A1*

| Element | Details |
|---|---|
| Grid columns | Cycle name, Review period, Start–End, Phase badges (GS / MY / YE), Eligible count, Completion %, Status (Draft / Active / Closed / Archived) |
| Filters | Status, Review period, Legal entity |
| Actions | **+ Create Cycle**, Open, Copy (clone the cycle with rules and library links), Archive |
| Empty state | "No cycles yet. Create your first performance cycle. Tip: set up Masters and the Goal Library first." |

#### 5.4.2 Create / Edit Cycle (tabbed) · *S-A2*

Tabs carry completion indicators. **Save Draft** is always available. **Launch** is enabled only when the mandatory tabs are complete.

| Tab | Fields / controls | Validations & guidance |
|---|---|---|
| **1. Details** | Cycle name; Review period (FY Apr–Mar / Calendar year); Cycle start / end dates; Goal plan name; ☐ Copy settings from previous cycle (default On) with a cycle selector | Dates must not overlap another active cycle. Hint: "Goal plan name is the title employees see on their goal sheet." |
| **2. Eligibility** | Multi-select filters: Legal entity, BU, Department, Location, Grade, Employee type; Date-of-joining cut-off; Exclusions (notice period, long leave, interns, upload list) | **Live preview:** eligible count, a **View list** link, and a warning card listing *employees without a manager* (routed to HRBP) |
| **3. Goal Rules** | Pre-filled from Admin Configuration (§5.7.1), editable for this cycle; optional **by grade band** override grid | Banner: "Inherited from defaults. Changes apply to this cycle only." |
| **4. Approval** | Pre-filled from Approval Workflow (§5.7.2), editable | Shows a mini flow diagram: Employee → Manager → (L2) → Approved |
| **5. Check-in & Review** | Pre-filled from §5.7.3: check-in options, year-end steps, rating criteria to use | Link to the Rating Criteria master |
| **6. Notifications** | Channels, reminder schedule, escalation; template overrides | "Preview email" button |
| **7. Instructions** | Rich-text instruction panel text for My Goals, Check-in and Year-End; help links (guide / video / FAQ) | Live **ESS preview** pane shows how the text will appear |
| **8. Library & Org Goals** | Link library goals to this cycle (all active, or filtered by job family / grade); add **Organisation goals** to be pushed at launch (weight-only editable) | Count of linked goals; warning if zero |
| **9. Phases** | One row per phase (table below) | Launch confirmation modal shows impact: "Goal sheets will be created for 1,240 employees. N1 will be sent." |

**Phases tab:**

| Phase | ☐ Enable | Window start | Window end | Extra dates / options | Status badge | Action |
|---|---|---|---|---|---|---|
| Goal Setting | ☑ | 01-Apr | 30-Apr | Manager approval till 15-May | Not started / Active / Closed | **Launch** / **Close** / **Extend** |
| Mid-Year Check-in | ☐ | — | — | Update progress, actual to date, comments, request goal change | Not started | **Launch** |
| Year-End Review | ☐ | — | — | Actual value, self-assessment, manager rating | Not started | **Launch** |

- On Goal Setting launch, the system creates sheets for eligible employees, adds organisation goals, sets cycle = Active and sends N1.
- On close, unsubmitted sheets are flagged. Optional auto-approve after X days (default Off). N11 is sent.
- Mid-Year launch enables check-in on approved goals (N12). Year-End launch makes goals read-only except actuals and assessment (N13).

#### 5.4.3 Cycle Tracker · *S-A4*

| Section | Functions |
|---|---|
| Header | Cycle selector, phase selector (Goal Setting / Check-in / Year-End) |
| Status tiles | Goal Setting: Not Started · Draft · Pending · Pending L2 · Sent Back · Approved · Change Requested. Check-in: Not Started · Submitted · Manager Reviewed. Year-End: Self-assessment pending · Manager review pending · Completed |
| Breakdown | Charts by Department and by Manager (completion %), overdue list |
| Employee grid | Employee, department, manager, sheet status, goals, total weight, submitted on, days pending, check-in / review status |
| Row actions | View sheet (read-only), **Reopen sheet** (reason required), **Change approver**, Send reminder |
| Bulk actions | Send reminder (N10), Export (Excel), Change approver |
| HRBP view | Same screen, filtered to their population; Reopen becomes **Request reopen** |
| Guidance | Tooltip on Reopen: "Moves an Approved sheet back to Draft. Employee and manager will be notified. Audit is kept." |

---

### 5.5 Goal Library · *S-A3*

| Element | Details |
|---|---|
| Grid | Goal code, Title, Category, KPI, UOM, Target direction, Suggested target, Job family, Grade band, Department, Status (Active / Inactive), Linked cycles |
| Filters / search | Category, job family, grade, department, UOM, status; free-text search |
| Add / Edit (side drawer) | **Goal:** Title*, Description*, Category*. **Measure:** KPI*, UOM*, Target direction* (filtered by UOM), Suggested target, Baseline (optional), Threshold / Stretch (if enabled). **Mapping:** Job family, Grade band, Department (multi-select). **Employee edit rights:** per-field lock toggles (default: Title, Description, Target editable; KPI, UOM locked). **Status** |
| Actions | Add, Edit, Duplicate, Deactivate / Activate, **Bulk Upload** (3-step wizard: Download template → Upload → Validate and preview errors → Import), Download template, Export |
| Validations | Duplicate titles flagged; target format must match the UOM; inactive goals are hidden from employees |
| Guidance | Inline hint in the drawer: "Pick the unit first; only valid directions are offered." SMART hint beside the title. Empty state: "Build your library once and reuse it every year. Upload in bulk using the template." |

---

### 5.6 Masters

All masters share one pattern: **grid + side drawer**, Active / Inactive status, audit history, and in-use protection (a value used in a live cycle can be deactivated but not deleted).

#### 5.6.1 Unit of Measure (UOM)

| Field | Control | Notes |
|---|---|---|
| UOM name* | Text | Number, Percentage (%), Currency (₹), Time (days / hours), Date (deadline), Milestone, Rating (1–5), Yes / No |
| Data type* | Dropdown | Numeric / Percentage / Currency / Duration / Date / Milestone / Scale / Boolean (drives the target input control in ESS) |
| Allowed target directions* | Multi-select (from the Target Direction master) | e.g. Time → Lower; Date → Achieve by date; Yes / No → Exact |
| Decimal places / currency symbol / scale range | Conditional fields | Shown based on data type |
| Example KPI, example target | Text | Shown as a hint to employees |
| Status | Toggle | |

*Guidance:* the grid shows a seeded list (from the BRD) with a "System default" tag.

#### 5.6.2 Target Direction

| Field | Control | Notes |
|---|---|---|
| Direction name* | Text | Higher is better, Lower is better, Meet exact, Achieve by date, Milestone |
| Achievement formula* | Dropdown (system formulas) | Actual ÷ Target × 100; Target ÷ Actual × 100; Tolerance band; Date slab; Milestone % |
| Tolerance band (±%) | Number | For Meet exact (e.g. ±5%) |
| Delay slabs | Repeater: *Delay up to (days)* → *Achievement %* | For Achieve by date (e.g. ≤30 days late = 75%) |
| Milestone scoring | Radio: 0 / 50 / 100 or % of milestones done | For Milestone |
| Achievement cap % | Number | e.g. 120% or 150% |
| Description / example | Text | Shown as a tooltip in the ESS goal form |

*Guidance:* a "Test formula" mini-calculator (enter target and actual to see achievement %).

#### 5.6.3 Goal Category

| Field | Control | Notes |
|---|---|---|
| Category name* | Text | Business / Financial; Customer; Operational / Process; People; Learning & Development |
| Code, description | Text | |
| Colour | Colour picker | Used for category chips in ESS |
| Min / Max weight % (optional) | Number | e.g. L&D max 10%; enforced only if "Category weight limits" is On |
| Mandatory category | Toggle | Sheet must contain at least one goal of this category (optional rule) |
| Display order, status | Number, toggle | |

#### 5.6.4 Rating Criteria

Used in Year-End Review for self and manager ratings, and to convert the weighted achievement score to a final rating.

| Section | Fields |
|---|---|
| **Rating scale header** | Scale name*, Scale type (3 / 4 / 5-point), Applies to (Goal rating / Overall rating), Status |
| **Rating levels (repeater)** | Rating value* (e.g. 1–5), Label* (e.g. *Exceptional*, *Exceeds*, *Meets*, *Partially Meets*, *Does Not Meet*), Description / behavioural anchor, Achievement % from–to (e.g. ≥ 110% = 5), Colour |
| **Rules** | ☐ Comment mandatory for top / bottom ratings; ☐ Allow decimal ratings; Rounding method |
| **Preview** | Visual scale (as employees will see it) |

*Validation:* achievement % bands must be continuous with no gaps or overlaps.
*Guidance:* "The rating is suggested automatically from achievement %; the manager can override it with a comment."

---

### 5.7 Admin Configuration

Organisation-level defaults, grouped in collapsible cards. Every setting shows its description, its control and a **"Default"** marker. Footer actions: Save · Reset to recommended defaults · View change history.

#### 5.7.1 Goal Rules (defaults)

| Setting | Control | Recommended default |
|---|---|---|
| Minimum / maximum goals | Number range | Min 3, Max 8 |
| Weightage enabled | Toggle | On |
| Total weightage | Number | 100% |
| Weight per goal: min / max | Number range | 10%–30% |
| KPIs per goal | Number | 1 |
| Target value mandatory | Toggle | On |
| Threshold & stretch targets | Toggle | Off |
| Category weight limits | Toggle (uses the Goal Category master) | Off |
| Allowed goal sources | Checkboxes: Library, Custom, Copy previous year, Shared, Suggested | All On |
| Library fields editable by employee | Checkbox per field | Title & description editable; KPI & UOM locked; target editable |
| Copy previous year: weight handling | Radio: Keep / Reset to 0 | Reset to 0 |
| Alignment to parent goal | Hidden / Optional / Mandatory | Optional |
| Goal visibility | Radio | Employee, manager chain, HR |
| Rules by grade band | Toggle and override grid | Off |

#### 5.7.2 Approval Workflow

| Setting | Control | Default |
|---|---|---|
| Approval required | Toggle | On |
| Approval levels | Dropdown | 1 level: line manager (option: + HOD for selected grades, rule from Personas) |
| Manager can edit goals | Toggle | On |
| Manager can add / delete goals | Toggles | Add: On; Delete: assigned goals only |
| Comment mandatory on send-back | Toggle | On |
| Employee acknowledgement after manager edit | Toggle | Off |
| Employee can withdraw submission | Toggle | On |
| Bulk approve | Toggle | On |
| Auto-approve after X days | Toggle + days | Off |
| No-manager routing | Dropdown | HRBP |
| Mid-year goal change requests | Toggle | On (manager re-approval required) |

#### 5.7.3 Check-in & Year-End Settings *(assumption-based, see §10)*

| Setting | Control | Default |
|---|---|---|
| Check-in frequency | Dropdown: Mid-year only / Quarterly / Monthly | Mid-year only |
| Check-in fields | Checkboxes: Progress %, Actual to date, RAG status, Employee comment, Manager comment, Attachments, Request goal change | All On |
| Manager check-in comment | Optional / Mandatory | Optional |
| Year-end steps | Checkboxes: Actual value, Self-assessment (rating + comment), Manager rating, Employee acknowledgement | All On |
| Rating criteria used | Dropdown (Rating Criteria master) | 5-point scale |
| Auto-calculate achievement % | Toggle | On (from UOM + direction) |
| Achievement cap | Number | 120% |
| Overall score method | Radio: Weighted average of achievement % / Weighted average of manager ratings | Weighted achievement % |
| Self-rating visible to manager | Before / after manager rates | Before |
| Final rating visible to employee | On manager submit / On admin release | On admin release |

#### 5.7.4 Notifications & Templates

| Element | Details |
|---|---|
| Channels | Checkboxes: Email, In-app, Mobile push, Teams (default: Email + In-app) |
| Reminder schedule | Employee: days before close (7, 2); Manager: days after submission (3, 6) |
| Escalation | After X days → recipient (HRBP after 7 days) |
| Template grid | Code (N1–N13 and new check-in / year-end events), Event, Recipient, Channel, Active toggle |
| Template editor (drawer) | Subject, rich-text body, placeholder picker (`{cycle}`, `{deadline}`, `{manager}`, `{goal}`, `{n}`…), CTA button label / deep-link, **Send test** |

#### 5.7.5 Instructions & Help

| Element | Details |
|---|---|
| Default instruction text | Rich text for My Goals, My Team Goals, Check-in and Year-End (SMART guidance, weight rules, deadline) |
| Help links | User guide, video, FAQ URLs |
| Walkthrough | ☐ Enable first-time coach marks in ESS |
| Preview | ESS preview pane |

---

## 6. ESS Portal (Employee Self Service)

### 6.1 Menu structure

```
Performance
├── My Goals                         (every eligible employee)
│   ├── Goal Sheet                   (default view; period selector)
│   ├── Add Goal  → Library | Create my own
│   ├── Suggestions                  (drawer with badge)
│   ├── Previous Year Goals          (via period selector)
│   ├── Check-in                     (appears when Mid-Year is active)
│   └── Year-End Review              (appears when Year-End is active)
└── My Team Goals                    (only users with reportees)
    ├── Team List                    (default view)
    ├── Review Goal Sheet            (approve / send back / edit)
    ├── Assign / Cascade Goal
    ├── Team Check-in
    └── Team Year-End Review
```

> **Phase-aware page:** My Goals stays one page. A **phase stepper** at the top (*Goal Setting → Check-in → Year-End*) shows the active phase. Each phase opens the same goal list with phase-specific columns and actions. This keeps the BRD rule of two tabs.

---

### 6.2 My Goals

#### 6.2.1 Goal Sheet · *S-E1*

| Region | Content |
|---|---|
| **Header (sticky)** | Review period selector (defaults to current) · Goal plan name · Manager (avatar) · **Sheet status badge** · Deadline countdown ("12 days left") · Phase stepper |
| **Instruction panel** | Admin-authored text and help links; collapsible; remembers the collapsed state |
| **Status banner** | Contextual: Sent Back (manager comment), Approved – Edited (view changes), Window closed, Change Requested |
| **Weight meter** | "85% of 100%" with colour state; goal count "5 of 3–8" |
| **Suggestions button** | Badge with count (e.g. 🔔 3) and a drawer |
| **Goal list (cards / table toggle)** | Title, category chip, KPI · UOM · target, weight (inline editable), source tag (*Library / Custom / Assigned by X / Shared by X / Copied from FY / Organisation*), per-goal marker (OK / Needs revision / Edited) |
| **Card actions (⋮)** | Edit, Delete (own goals only), Share, View history |
| **Sticky footer** | **+ Add Goal** · **Submit for Approval** (shows the error count if blocked) · Withdraw (when Pending) · Request Change (when Approved) |
| **Empty state** | "No goals yet. Start from the library, it is the quickest way." [From Library] [Create my own] [Copy last year] |

**Functions:** add, edit, delete, inline weight / target edit, share, submit (pre-submit checklist modal), withdraw, request change, view history.
**Editable when:** Goal Setting is active and the sheet is Not Started / Draft / Sent Back; otherwise read-only (R7, R13).

#### 6.2.2 Add Goal: choose source · *S-E2*

- Modal with **two large cards**: **From Library** (tag "Recommended · fastest") and **Create my own** (hidden if custom goals are disabled).
- A secondary link, *Copy from previous year*, jumps to §6.2.6.

#### 6.2.3 Goal Library Picker · *S-E3*

| Element | Details |
|---|---|
| Layout | Split view: list on the left, preview panel on the right |
| Search & filters | Free-text search; Category, Job family, Grade (pre-filtered to the employee's own) |
| List item | Title, KPI, UOM, suggested target, category chip; checkbox for **multi-select** |
| Preview | Full description, direction, baseline, which fields are locked |
| Actions | **Add selected (n)**, Back |
| Validation | Duplicate warning if the goal is already on the sheet (R9) |
| Guidance | "Selected goals are added with their details filled in. You only need to set weight and target." |

With multi-select, goals land on the sheet as Draft with **weight pending** highlighted, so the employee sets weights inline. No form opens per goal.

#### 6.2.4 Goal Form (create / edit) · *S-E4*

Single-page form in a large drawer, split into four sections.

| Section | Fields | Guidance |
|---|---|---|
| **Goal** | Title*, Description*, Category*, Aligned to (parent goal: optional / mandatory per config) | SMART helper card; "From library" badge on auto-filled fields; locked fields greyed with a 🔒 tooltip |
| **Measure** | KPI*, UOM*, Target direction* (filtered by UOM), Baseline, Target value* (input control matches the UOM: number / % / ₹ / date picker / milestone list / Yes-No), Threshold / Stretch (if enabled) | ⓘ tooltip explaining each direction with an example; inline hint "Baseline helps your manager see how stretching the target is." |
| **Plan** | Weight %* (slider and input, shows the running total), Start / End date (default: cycle dates) | Live message: "Remaining weight: 15%" |
| **Notes & attachments** | Comments, file upload | |

**Actions:** Save · Save & add another · Cancel. **Validations on save:** R3, R4, R5, R6.

#### 6.2.5 Suggestions (drawer) · *S-E5*

| Element | Details |
|---|---|
| Tabs | **Shared with me** (colleagues) · **Suggested for me** (manager / HR) |
| Item | Goal title, KPI · target, from whom (avatar), date, message |
| Actions | **Add as my goal** (single or multi-select), Preview, Dismiss (optional reason) |
| Result | Goal copied to the sheet with source tag and sharer name; weight to be set |
| Empty state | "Nothing here yet. Goals shared or suggested to you will appear here." |

#### 6.2.6 Previous Year Goals · *S-E6*

- Switch the **Review period** selector to a past year to see the read-only list with final actual, achievement % and rating.
- Select goals with checkboxes, then **Copy to current year** (2 clicks).
- On copy: actuals and ratings cleared, dates reset, weight reset to 0 (configurable), tag *Copied from FY xx*. Copied goals are flagged until weight and target are confirmed (R10).

#### 6.2.7 Share Goal

- Small modal: colleague picker (multi-select, search by name / department), message, **Share**. Triggers N3.

#### 6.2.8 Sent Back / Updated View · *S-E7*

| Scenario | UI |
|---|---|
| **Sent Back** | Red banner with the manager's overall comment; flagged goals pinned on top with a **comment chip**; filter "Show only goals needing revision"; reply comment per goal; **Resubmit** |
| **Approved – Edited by Manager** | Blue banner "Ravi updated and approved your goals: 3 changes. [View changes]"; changed fields highlighted **old → new**; **Acknowledge** (if enabled) |

#### 6.2.9 Request Change (after approval)

- From an approved sheet: **Request change**, select goals, give a reason, **Submit**. The sheet moves to *Change Requested*; the manager re-approves (N9). Hidden if mid-year changes are disabled.

#### 6.2.10 Check-in (Mid-Year) *(phase-driven)*

Visible when Mid-Year Check-in is launched. Applies to approved goals.

| Element | Details |
|---|---|
| Header | Check-in window dates, check-in status (Not started / Draft / Submitted / Reviewed by manager) |
| Instruction panel | Admin text for check-in |
| Goal list (check-in mode) | Per goal: target (read-only), **Actual to date** (UOM-aware input), **Progress %** (auto-calculated from actual and direction, or a slider for milestone goals), **RAG status** (On track / At risk / Off track), comment, attachment |
| Summary bar | Overall weighted progress %, count of goals at risk |
| Actions | Save draft · **Submit check-in** · Request goal change (per goal, if enabled) |
| After manager review | Manager comments shown per goal; history timeline of check-ins |
| Guidance | Tooltip: "Progress % is calculated from your actual and the target direction. You can add a comment to explain." |

#### 6.2.11 Year-End Review: Self-Assessment *(phase-driven)*

Visible when Year-End Review is launched. Goals are read-only except actuals and the assessment fields.

| Element | Details |
|---|---|
| Header | Review window, review status (Self-assessment pending → Submitted → Manager reviewed → Released → Acknowledged) |
| Goal cards (review mode) | Target, mid-year actual (reference), **Final actual value*** (UOM-aware), **Achievement %** (auto, capped), **Self-rating** (from Rating Criteria, with the suggested rating shown), **Self-comment** (mandatory for extreme ratings if configured), evidence attachment |
| Overall summary | Weighted achievement score, suggested overall rating (from achievement bands), overall self-comment |
| Actions | Save draft · **Submit self-assessment** (pre-submit checklist: all actuals and ratings filled) |
| After release | Manager rating and comments per goal, final overall rating, **Acknowledge** (optional comment) |
| Guidance | Rating scale legend with labels and descriptions in a side panel; tooltip "Your achievement % is calculated automatically; choose the rating you believe reflects your performance." |

---

### 6.3 My Team Goals

#### 6.3.1 Team List · *S-M1*

| Element | Details |
|---|---|
| Status tiles | Not Started · Draft · Pending my approval · Sent Back · Approved (click to filter). The phase switcher changes the tiles to check-in / year-end statuses |
| Filters | Direct / All reports, status, department, search |
| Grid | Employee (avatar, designation), sheet status, goals count, total weight, submitted on, **days pending** (highlighted when overdue), check-in / review status |
| Row actions | **Review** (primary), Remind, View history |
| Toolbar | **Assign Goal**, **Suggest Goal**, **Bulk Approve** (multi-select Pending rows; only sheets passing validation), Remind selected |
| L2 approver | Separate *Level 2 queue* filter chip |
| Guidance | Coach mark: "Start with sheets waiting for you; they're pinned on top." Empty state for no pending items: "All caught up 🎉" |

#### 6.3.2 Review Goal Sheet · *S-M2*

| Region | Content |
|---|---|
| Employee header | Name, designation, department, submitted on, employee's submission comment |
| Weight meter | Total weight and goal count against the rules |
| Goal cards | Source tag, KPI · UOM · target, weight, baseline; **per-goal decision toggle: OK / Needs revision**; comment box (mandatory when Needs revision); ✏️ Edit icon (inline edit; old values kept) |
| Side panel | History log, previous-year goals of the employee (reference) |
| Overall comment | Text area |
| Sticky footer | **Approve** · **Send Back** (enabled when at least one goal is flagged with a comment, R11) · **Edit & Approve** (appears once any edit is made; runs R1–R6) · Add goal (if allowed) |
| Navigation | **Previous / Next employee** arrows to review the next pending sheet without returning to the list |
| Guidance | Info line: "Approve as-is, send back with comments per goal, or edit and approve directly. The employee sees every change." |

#### 6.3.3 Assign / Cascade Goal · *S-M3*

Four-step wizard in a drawer.

| Step | Fields | Notes |
|---|---|---|
| **1. Goal** | Source: My own goal / Library / Create new (opens the goal form) | Own goals list shows the manager's approved goals for cascading |
| **2. Recipients** | Direct / All reports, department, grade, individuals; ☐ Include myself | Shows the eligible count; warns for recipients whose sheet is not editable (Pending / Approved) |
| **3. Rules** | Mode: **Assign** (auto-added) / **Suggest** (to Suggestions); Editable fields: Weight only / Weight + Target / All; Suggested weight; ☐ Mandatory (cannot be deleted); Message | Tooltip explaining Assign vs Suggest |
| **4. Confirm** | Summary card | **Assign / Suggest** triggers N2 / N4; copies are linked to the parent goal for alignment |

#### 6.3.4 Team Check-in

| Element | Details |
|---|---|
| List | Reportees with check-in status, overall progress %, goals at risk (RAG count) |
| Detail | Employee's check-in per goal (actual, progress, RAG, comment); **manager comment per goal**; overall comment |
| Actions | **Mark reviewed** / Save; approve / reject goal change requests raised in check-in; Remind |
| Guidance | "Focus on goals marked At risk or Off track; they're sorted first." |

#### 6.3.5 Team Year-End Review

| Element | Details |
|---|---|
| List | Reportees with review status, self-rating, suggested rating, manager rating |
| Review screen | Split view per goal: **Employee** (actual, achievement %, self-rating, comment) next to **Manager** (agree with actual or adjust it with a reason, **manager rating**, comment). Suggested rating shown from achievement bands; override requires a comment |
| Overall | Weighted score, suggested overall rating, **final manager rating**, overall comment, development notes |
| Actions | Save draft · **Submit review** (pre-submit checklist) · Previous / Next employee |
| L2 (if configured) | Read-only view with Approve / Send back |
| Guidance | Rating legend panel; warning when the manager rating differs from the suggested rating by 2 or more levels: "Please add a justification." |

---

## 7. Statuses, Transitions & Notifications

### 7.1 Goal sheet statuses (badge colours)

| Status | Badge | Next actor |
|---|---|---|
| Not Started | Grey | Employee |
| Draft | Blue-grey | Employee |
| Pending Approval | Amber | Manager |
| Pending Approval – Level 2 | Amber (L2) | Second-level approver |
| Sent Back | Red | Employee |
| Approved | Green | — |
| Approved – Edited by Manager | Green with ✏️ | Employee (acknowledge, if enabled) |
| Change Requested | Purple | Employee / Manager |

**Check-in (assumed):** Not Started → Draft → Submitted → Reviewed.
**Year-End (assumed):** Self-assessment Pending → Self Submitted → Manager Reviewed → (L2 Approved) → Released → Acknowledged.

### 7.2 Transitions

| From | Action | By | To |
|---|---|---|---|
| Not Started | Add first goal / assigned goal arrives | Employee / System | Draft |
| Draft | Submit (validations pass) | Employee | Pending Approval |
| Pending Approval | Withdraw (if enabled) | Employee | Draft |
| Pending Approval | Approve | Manager | Approved / Pending L2 |
| Pending Approval | Edit & submit | Manager | Approved – Edited by Manager |
| Pending Approval | Send back | Manager | Sent Back |
| Sent Back | Resubmit | Employee | Pending Approval |
| Pending L2 | Approve / Send back | L2 approver | Approved / Sent Back |
| Approved | Request change / Reopen | Employee, Manager / Admin | Change Requested / Draft |
| Change Requested | Approve changes | Manager | Approved |

### 7.3 Notifications

| Code | Event | Recipient | Deep-link target |
|---|---|---|---|
| N1 | Goal setting launched | Eligible employees | My Goals |
| N2 | Goal assigned | Recipients | My Goals (goal highlighted) |
| N3 | Goal shared | Colleagues | Suggestions › Shared |
| N4 | Goal suggested | Recipients | Suggestions › Suggested |
| N5 | Goals submitted / resubmitted | Manager | Review Goal Sheet |
| N6 | Goals approved | Employee | My Goals |
| N7 | Goals sent back | Employee | My Goals (flagged filter) |
| N8 | Edited & approved | Employee | Changes view |
| N9 | Change requested / approved | Manager / Employee | Sheet |
| N10 | Reminders | Employees / Managers | My Goals / Team List |
| N11 | Window closing / closed; escalation | Employees, Managers, HRBP | My Goals / Cycle Tracker |
| N12 | Mid-year check-in open | Employees, Managers | Check-in |
| N13 | Year-end review open | Employees, Managers | Year-End Review |
| N14* | Check-in submitted / reviewed | Manager / Employee | Team Check-in / Check-in |
| N15* | Self-assessment submitted | Manager | Team Year-End Review |
| N16* | Final rating released | Employee | Year-End Review |

\* Proposed additions for Check-in and Year-End (not in the BRD).

---

## 8. Business Rules & Validation Messages

Shown inline (field level), in the weight meter, and in the pre-submit checklist.

| Rule | Check | When | Message |
|---|---|---|---|
| R1 | Goal count within min / max | Submit | You need between {min} and {max} goals. You have {n}. |
| R2 | Total weight = 100% | Live + submit | Total weight is {x}%. It must be 100%. |
| R3 | Weight per goal in range | Save | Weight must be between {min}% and {max}%. |
| R4 | KPI, UOM, direction and target filled | Save | Add a KPI and target value to this goal. |
| R5 | Target matches the UOM | Save | Target must be a date for deadline goals. |
| R6 | Dates inside the cycle; end after start | Save | Dates must fall within {cycle dates}. |
| R7 | Goal Setting window active | Open | Goal setting is closed. Contact HR. |
| R8 | Mandatory assigned goals can't be deleted | Edit / delete | This goal was assigned by {manager} and cannot be removed. |
| R9 | Duplicate library goal | Add | This goal is already on your sheet. |
| R10 | Copied goals need weight and target | Submit | Set a weight for copied goal '{goal}'. |
| R11 | Send back needs flagged goal(s) with a comment | Send back | Add a comment to the goals that need revision. |
| R12 | Manager edits follow R1–R6 | Submit | As R1–R6 |
| R13 | Approved sheet locked | Always | Your goals are approved. Request a change to edit. |
| R14 | Only eligible employees get a sheet | Launch | — |
| R15 | Manager change moves pending approvals | HR change | — |
| R16 | No manager routes to HRBP | Submit | — |
| R17* | All actuals and self-ratings filled before submitting the self-assessment | Submit | Enter the final actual and rating for '{goal}'. |
| R18* | Manager rating override needs a comment | Submit | Add a reason for changing the suggested rating. |

\* Proposed for Year-End.

---

## 9. Screen Inventory & Traceability

| Screen ID | Portal | Screen | Menu path | BRD steps |
|---|---|---|---|---|
| A0 | ERP | Dashboard | Performance › Dashboard | E3 |
| A-P1 | ERP | Personas & Access | Performance › Personas & Access | Personas sheet |
| S-A1 | ERP | Performance Cycles | Cycle Setup › Performance Cycles | A1 |
| S-A2 | ERP | Cycle Set-up & Phases | Cycle Setup › Create / Edit | A1–A6, E4, F1, F2 |
| S-A4 | ERP | Cycle Tracker | Cycle Setup › Cycle Tracker | E2, E3 |
| S-A3 | ERP | Goal Library | Goal Library | A4 |
| M1–M4 | ERP | UOM, Target Direction, Goal Category, Rating Criteria | Masters › … | KPI, UoM & Targets sheet |
| C1–C5 | ERP | Admin Configuration | Admin Configuration › … | Admin Configuration sheet |
| S-E1 | ESS | Goal Sheet | My Goals | B1, B5, B9, B10 |
| S-E2 | ESS | Add Goal: source | My Goals › Add Goal | B2, B4 |
| S-E3 | ESS | Library Picker | Add Goal › Library | B2 |
| S-E4 | ESS | Goal Form | Add Goal › Form | B3, B4 |
| S-E5 | ESS | Suggestions | My Goals › Suggestions | B6 |
| S-E6 | ESS | Previous Year Goals | My Goals › Period selector | B7 |
| S-E7 | ESS | Sent Back / Updated view | My Goals | D5, D6 |
| S-E8 | ESS | Share / Request change modals | My Goals | B8, E1 |
| S-E9* | ESS | Check-in | My Goals › Check-in | F1 |
| S-E10* | ESS | Year-End Self-Assessment | My Goals › Year-End | F2 |
| S-M1 | ESS | Team List | My Team Goals | C1 |
| S-M2 | ESS | Review Goal Sheet | My Team Goals › Review | D1–D4, D7 |
| S-M3 | ESS | Assign / Cascade Goal | My Team Goals › Assign | C2 |
| S-M4* | ESS | Team Check-in | My Team Goals › Check-in | F1 |
| S-M5* | ESS | Team Year-End Review | My Team Goals › Year-End | F2 |

\* New screens beyond the BRD's minimum screen list.

---

## 10. Assumptions & Open Points

| # | Item | Assumption made | To confirm with |
|---|---|---|---|
| 1 | Check-in and Year-End detail | The BRD covers these only at enablement level (F1, F2). Screens S-E9/E10 and S-M4/M5, statuses, N14–N16 and R17–R18 are proposed. | Business / PMS owner |
| 2 | Rating Criteria | No Rating Criteria sheet in the BRD; a configurable 5-point scale with achievement % bands is assumed. | Business |
| 3 | Check-in frequency | Mid-year by default; quarterly / monthly offered as configuration. | Business |
| 4 | Personas screen | Employee and Manager roles are derived from Core HR; only Admin, HRBP and the L2 rule are configured in PMS. | Core HR team |
| 5 | Admin Configuration vs Cycle | Org-level defaults that each cycle inherits and can override. | Product |
| 6 | Final rating release | Released by the Admin (not instantly on manager submit) to allow calibration later. | Business |
| 7 | Visual style | To be aligned with the existing ERP / ESS screens (to be shared). | UX |
| 8 | BRD sheets referenced but missing | Overview mentions a "Goal Library" sheet; the library fields here are derived from the Process Flow, Screens and Admin Configuration sheets. | BA |

---

## 11. Part 2: Goal Review & Compensation Integration

**Source:** *PMS Goal Review Blueprint_Nov'26.xlsx* (BRD Part 2). Step IDs G1–S3, screens S-A5–S-A7, S-E8–S-E11, S-M4–S-M6, S-C1, S-CB1–S-CB4, notifications N14–N34 and rules R17–R36 continue from Part 1. This section **supersedes** the assumption-based §5.7.3, §6.2.10–6.2.11, §6.3.4–6.3.5 and open points 1–3 and 6 in §10.

### 11.1 Scope and design principles

Starts where Part 1 ends (an approved, locked goal sheet) and runs to the payroll hand-off: check-ins → mid-year → year-end launch → self-assessment → 360 (optional) → manager assessment → second-level review (optional) → calibration → release, discussion, acknowledgement, appeal → compensation (merit, bonus, promotion) → approvals → letters → payroll.

| BRD principle | How the UI applies it |
|---|---|
| Review what was agreed | Every review screen opens with the approved goals filled in; the employee types only actuals and comments. |
| System calculates, people judge | Achievement %, calculated goal rating, goal / competency / overall scores and the calculated final rating are shown live. Manager overrides need a reason (R21, R22). |
| Few inputs per person | One card per goal: actual · self-rating · comment. The manager table puts the calculated rating, self-rating and 360 average side by side. |
| Calibrate before anyone sees a rating | Employees see no rating until HR releases (R23, R26). The ESS shows "Your review is with your manager / in calibration" instead. |
| One rating, used everywhere | Compensation reads the released final rating; a resolved appeal updates it automatically (R30). |
| Guidelines, not hard-coding | Merit matrix, ranges, bonus multipliers and promotion rules are Admin Configuration; out-of-range values ask for a justification and add an approval level (R31). |
| Transparent to the employee | My Review shows rating, goal achievement, comments, development plan, acknowledgement and appeal; My Letters shows the outcome. |

### 11.2 Personas (additions)

| Persona | Portal | Access |
|---|---|---|
| Feedback provider | ESS › Feedback | Answers 360 requests; never sees ratings. |
| Second-level reviewer | ESS › My Team › Team Reviews (L2 queue) | Approve / send back manager assessments for configured grades. |
| Calibration committee | ERP › Year-End Review › Calibration (facilitated by the HRBP / Admin) | Move ratings in their pool with a reason; lock the pool. |
| C&B team | ERP › Compensation | Set-up, budgets, approvals, finalise, letters, payroll. |
| Finance / CHRO approver | ERP › Compensation › Approvals | Approves exceptions (out-of-guideline, over budget). |
| HOD | ESS › My Team › Compensation (Approvals tab) | First approval level for the team's recommendations. |

### 11.3 ERP additions

**Menu**

```
Dashboard                      + year-end progress, calibration and compensation cards (C&B / Finance see a compensation dashboard)
Personas & Access              + C&B team and Finance approver mapping; new permission rows
Cycle Setup
  Performance Cycles           tab "Check-in & Review" = per-cycle copy of the 5 review sections; Phases tab adds year-end step windows
  Cycle Tracker                Goal Setting · Check-ins segments
Year-End Review                (new)
  Review Tracker & Release     S-A7
  Calibration                  S-A6 pools + S-C1 board
  Appeals                      P2
Compensation                   (new)
  Compensation Set-up          S-CB1
  Approvals & Budget           S-CB3
  Letters & Payroll            S-CB4
Goal Library
Masters                        + Competencies
Admin Configuration            + Check-ins & Mid-year · Review Template · Calibration & Release · Compensation Link
```

**Admin Configuration (BRD "Admin Configuration", defaults in brackets)**

| Section | Settings |
|---|---|
| Check-ins & Mid-year | Frequency [Quarterly] · manager response required [On] · continuous feedback [On, visible to manager only] · mid-year fields [actual, status, comment, summary, change request] · indicative mid-year rating [Off] |
| Review Template (S-A5) | Components & weights [Goals 70 / Competencies 30] · rating scale [5-point] · half ratings [Off] · rating method [Hybrid, override ±1 with reason] · achievement-to-rating bands (from the scale's % bands) · achievement cap [150%] · overall rounding [≥4.5=5, 3.5=4, 2.5=3, 1.5=2] · justification for ratings [1, 2, 5] · steps: self-assessment [On], 360 [Off; 3–5 providers, anonymous at 3+], second level [On for G5+], potential [On], promotion [On], self-rating visible to manager [On] · rating visibility [after release and discussion] |
| Calibration & Release | Calibration [On] · pools [by BU and grade band, min 15] · guideline [1: 2–5%, 2: 10–15%, 3: 50–60%, 4: 20–30%, 5: 5–10%] · enforcement [Warning only] · reason mandatory [On] · release managers first [On] · discussion before acknowledgement [On] · acknowledgement [On] · appeal window [7 days, one per cycle] · appeal reviewers [HRBP + HOD] · rating eligibility cut-off [joined on or before 31-Dec of the cycle's first year] · proration [On] · compensation exclusions [notice, separated, long leave] · mid-year transfers [previous manager gives input] |
| Compensation Link | Rating source [final released] · merit matrix (rating × compa-ratio band) · merit range [±2 pts] · budget [9% of eligible fixed pay] · budget tolerance · company factor [1.0] · bonus multipliers [0 / 0.5 / 1 / 1.25 / 1.5] · promotion [rating 4–5, 2 years in grade, 8–12%] · approval chain [Manager › HOD › C&B › Finance for exceptions] · effective date [1 April] · rating 1 = no merit, no bonus, PIP [On] · letter templates (increment, bonus, promotion) |

**Screens**

| Screen | Purpose | Key elements | Actions |
|---|---|---|---|
| Competencies (master) | 4–6 competencies by job family | Name, behaviours, job families (blank = all), people-leaders only, active | CRUD with in-use protection |
| Review Tracker & Release (S-A7) | Track every review step and release ratings | Status tiles per step, completion by BU / manager, overdue list, release panel per pool: *Release to managers* → *Release to employees* | Remind, Reopen (Admin, reason; R29), Release, Export |
| Calibration: pools (S-A6) | Group employees and schedule sessions | Pool list (members, facilitator, participants, session date, distribution); *Auto-build by BU / grade band*; members not in a pool are flagged | Create, Auto-build, Schedule (N25), Open board |
| Calibration board (S-C1) | Agree final ratings | Distribution vs guideline bars (outside guideline in red); columns per rating with employee cards, or the 9-box; manager pattern table (average vs pool); employee drawer (goals, achievement, comments, 360, history) | Move (with reason, R25), set potential, Lock pool (N26), Export |
| Appeals (P2) | Resolve rating appeals | Appeal list (employee, reason, days open); decision form: Uphold / Change rating + resolution note | Resolve (N30); a changed rating flows to compensation |
| Compensation Set-up (S-CB1) | Open the compensation cycle | Cycle details, effective date, salary bands per grade (min / mid / max, target bonus %), merit matrix, bonus multipliers, budget pools per BU, loaded population with eligibility | Load ratings, Save, Open to managers (N31) |
| Approvals & Budget (S-CB3) | Approve recommendations | Budget by BU (pool, allocated, remaining), % out of guideline, merit by rating; rows waiting for C&B / Finance with drill-down | Approve, Edit, Send back, Finalise (C&B) |
| Letters & Payroll (S-CB4) | Issue letters and send data | Letter generation by type with preview; payroll interface status (sent, accepted, error) | Generate & publish (N33), Send to payroll (N34), Close cycle |

### 11.4 ESS additions

**Menu**

```
My Goals
  Goal Sheet           (Part 1)
  Check-ins            S-E8: periodic check-in and mid-year update
My Review              S-E9 self-assessment → S-E10 final review (acknowledge / appeal)
Feedback               give / request feedback; answer 360 requests
My Letters             S-E11
My Team (managers)
  Team Goals           (Part 1)
  Team Check-ins       S-M4
  Team Reviews         S-M6 ratings summary · L2 queue · 360 nominations
  Compensation         S-CB2 worksheet · HOD approvals
```

| Screen | Purpose | Key elements | Actions |
|---|---|---|---|
| Check-ins (S-E8) | Update progress on approved goals | Period selector (quarters + mid-year); per goal: target, actual to date, progress bar, suggested status (from progress vs time elapsed), comment, blockers, support; mid-year overall summary; manager response shown inline | Save, Submit (N17 at mid-year), Request goal change |
| Team Check-ins (S-M4) | Follow team progress | Team list with on track / at risk / behind counts and last check-in; per person: goal updates and comment box; mid-year conversation date and development actions | Comment, Mark discussed (N15 / N18), Approve goal change |
| My Review: Self-assessment (S-E9) | Results and self-rating | Goal cards (target, actual input, achievement % and suggested rating live, self-rating defaulted to suggested, comment, evidence); competency cards (behaviours, self-rating, example); overall (achievements, challenges, development needs, aspiration); 360 nominations (if on) | Save, Submit (R17, R19; N21) |
| My Review: Final review (S-E10) | See the outcome and respond | Final rating with label; goal-wise achievement and manager comments; competencies; strengths, development areas, plan; acknowledgement comment; appeal (within window) | Acknowledge (R27, N28), Appeal (R28, N29), Download PDF (print) |
| Feedback | Continuous and 360 feedback | Give feedback (person, linked goal / competency, visibility); request feedback; 360 requests to answer (competency 1–5, continue / start / stop) | Send (N16), Submit 360 |
| My Letters (S-E11) | Compensation outcome | Letters by cycle: increment / bonus / promotion with old → new pay and effective date | View, Download |
| Team Reviews (S-M6) | Team distribution before calibration | Team list with status, calculated score, proposed rating; team distribution vs guideline; tabs for the L2 queue and pending 360 nominations | Open, Remind, Approve nominations, L2 approve / send back (N24) |
| Manager Assessment (S-M5) | Rate and comment | Header with employee and status; goal table (target, actual, achievement %, calculated, self, manager rating, override reason, comment); competency table (self, 360 avg, manager rating, comment); overall panel (goal score, competency score, overall score, calculated rating, proposed rating, justification, strengths, development areas, potential, promotion, flight risk); history drawer (check-ins, mid-year, feedback); after release: discussion record | Save, Submit (N23), Send back to employee, Record discussion |
| Compensation (S-CB2) | Recommend merit, bonus, promotion | Budget tracker (pool, allocated, remaining); row per employee: rating, current fixed, compa-ratio, guideline min / target / max, recommended %, increment, new fixed, bonus guideline / recommended, promotion, justification; Approvals tab for HODs | Apply guideline to all, Save, Submit (N32), Approve / Send back (HOD) |

### 11.5 Review form statuses

| Status | Who acts next | Badge |
|---|---|---|
| Not Started | Employee | grey |
| Self-Assessment In Progress | Employee | blue |
| Self-Assessment Submitted | Manager | amber |
| Manager Review In Progress | Manager | blue |
| Manager Review Submitted | HRBP / calibration | amber |
| Pending Second-Level | L2 reviewer | amber |
| In Calibration | Committee | purple |
| Calibrated | PMS Admin (release) | purple |
| Released | Manager (discussion) | teal |
| Discussion Completed | Employee | teal |
| Acknowledged | (done) | green |
| Appealed | HRBP + HOD | red |
| Appeal Resolved | (done) | green |
| Closed | (read-only) | grey |

Compensation: Not Started → Manager In Progress → Manager Submitted → Pending Approval (HOD › C&B › Finance) ↔ Sent Back → Approved → Finalised → Letter Issued → Sent to Payroll.

### 11.6 Calculations (BRD "Rating & Scoring", "Compensation Integration")

- Achievement % per goal follows the target direction, capped at the template cap (R18). Calculated goal rating = the scale band containing the achievement %.
- Goal score = Σ(weight × manager goal rating) / Σ weight. Competency score = average of manager competency ratings. Overall = goals weight × goal score + competency weight × competency score, rounded by the rounding table to the calculated final rating.
- Compa-ratio = current fixed / band midpoint. Guideline merit % = merit matrix (rating × compa-ratio band); allowed range = target ± merit range. Increment = fixed × merit % × proration; promotion increase on top.
- Bonus = annual fixed × target bonus % × company factor × individual multiplier × months / 12.
- Budget pool = Σ eligible fixed × budget %. Allocation over pool + tolerance needs Finance approval (R32).

### 11.7 Business rules implemented

R17 actual required for every goal · R18 achievement cap · R19 self-rating + comment per goal / competency · R20 step windows, Admin can extend · R21 override ±1 with reason · R22 justification for 1, 2, 5 and overrides · R23 ratings hidden until release; 360 only with 3+ responses · R24 previous-manager input shown on transfers · R25 calibration change needs a reason, manager notified · R26 release managers first · R27 acknowledgement = receipt · R28 one appeal, within window · R29 reopen released review by Admin with reason · R30 only released ratings to compensation · R31 out-of-range merit needs justification and extra approval · R32 budget tolerance · R33 promotion eligibility · R34 eligibility and proration · R35 rating 1 = no merit, no bonus · R36 letters and payroll only after finalisation.

### 11.8 Notifications N14–N34

As in the BRD sheet "Statuses & Notifications". Part 1 used N14–N16 for placeholder check-in / year-end events; they are replaced by the BRD definitions and editable in Notifications & Templates.

### 11.9 Prototype seeding

| Cycle | State | What to try |
|---|---|---|
| FY 2026-27 | Goal setting (Part 1) + mid-year check-in open | Priya, Neha, Pooja (approved sheets) update check-ins; Rahul and Ravi respond in Team Check-ins |
| FY 2025-26 | Year-end review, each BU at a different step | Commercial: released (Sneha acknowledges or appeals) and compensation open (Priya's worksheet, Rahul's approvals, C&B, Finance). Digital: in calibration (Admin / HRBP on the board). Corporate: self-assessment (Divya), manager assessment (Rohit for Sanjay, with 360), second level (Vikram for Rohit) |

The FY 2025-26 review windows are seeded late (Nov 2026 – Jan 2027) so every step can be tried on the prototype's current date.
