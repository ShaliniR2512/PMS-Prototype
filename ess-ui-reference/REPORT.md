# ESS Web – Static UI Reference (v2, CSS-exact)

Open `index.html` in any browser. No build step. Everything is static mock data.
Nothing under `src/` was changed and nothing was committed.

## How the CSS now matches the app exactly
The pages no longer use look-alike CSS. They load the application's **own compiled stylesheet**:

| File | What it is |
|---|---|
| `assets/app/style.css` | Copy of `dist/assets/style-*.css`: PrimeReact lara-light-blue theme + core, `index.css` tokens (`--primary-color:#008B8B` etc.), `App.css` (topbar, sidebar), `main.scss`, all TA/Core SCSS and CSS modules. Only `url(/assets/…)` was made relative. |
| `assets/app/bootstrap.min.css` | Bootstrap 5.3.8, loaded after the app CSS, same order as the app (`bootstrapEss.tsx`). |
| `assets/app/*` | The app's fonts (primeicons, Inter), logos, header GIF and the 10 TA sidebar SVG icons. |
| `assets/css/ref.css` | Tiny reference-only helpers (the "UI reference" ribbon, a few mock panels) plus PrimeReact core list/calendar resets. |
| `assets/js/ess.js` | Emits the app's **real DOM and class names** (topbar, sidebar, DataTable, dropdown, calendar, dialog, tabview, stepper, toast…) and wires static behaviour. |

Matched against the app: base styles, header (gradient strip + hero GIF background, logo, module switcher, bell, profile pill), the floating sidebar (64px collapsed, 248px on hover or pin, same item, active, hover and flyout styles, same icons), breadcrumb, status tabs, table header/rows/paginator/column chooser, form inputs, buttons (`apply-btn`, `cancel-btn`, `ws-action-btn`), cards, dialogs, steppers, badges.
The sidebar pin state is kept in `sessionStorage`; the module switcher and sidebar items navigate between pages.

## Screens converted (7 + index)
| Page | Source screen | Patterns covered |
|---|---|---|
| `workspace.html` | TA › Workspace (Recruiter workspace) | scope + status tabs, search, DataTable with sort, column chooser, expandable rows, status badges, row actions, view dialog, action dialog with validation, candidates grid |
| `workbench.html` | TA › Recruitment Workbench | tabview (Overview / Workbench / Internal Talent), KPI cards, SVG charts, expandable table, assign dialog with validation |
| `ta-dashboard.html` | TA › Dashboard | KPI + chart cards, filter overlay panel (calendar + dropdown), nested tabs, recruiter cards |
| `job-requisitions.html` | TA › Job Requisition list | status tabs, table, toolbar buttons, history / approve / reject / delete, confirm dialog, comment dialog |
| `job-requisition-create.html` | TA › Create Requisition | stepper, full form (dropdown, multiselect, calendar, input group, textarea, radio, checkbox, switch), accordion, upload, validation, toast |
| `leave-request.html` | Core › Leave Request | balance cards, form with date pickers (range logic, holidays), leave records list, approval history dialog |
| `employee-profile.html` | Core › Employee Profile | profile card, side navigation, info cards, edit dialog |
| `index.html` | – | hub linking all pages |

## Known differences / limits
- Fonts (DM Sans) and `bi bi-*` icons load from Google Fonts / jsDelivr, so the first open needs internet (the app does the same). Offline falls back to system fonts.
- Charts are inline SVG instead of ECharts.
- The Job Requisition list is a simplified table. The real page uses role/job card lists. The table pattern is the same one used app-wide.
- The Workspace page has no filter panel, matching the real screen. The filter overlay pattern is shown on the TA Dashboard.
- Not pixel-compared against a running instance of the app. Verified in headless Chrome (1440×900): all 8 pages load with no JS or console errors and the interactions above work.
- `assets/css/ess.css` is an obsolete stub from the first version. It can be deleted.
