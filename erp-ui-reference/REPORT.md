# UI reference – conversion report (admin-web)

Output: `ui-reference/` (this folder). 17 screens + hub page, all verified in headless Chrome (no JS errors; page load, modals, confirm dialogs, date pickers, sidebar navigation, module tab switching, sidebar collapse exercised).

## How "module" was interpreted

admin-web's module switcher has 7 tabs, but only 5 have sidebar menus in `src/components/Sidebar.tsx`: **Core HR, TA, PMS, Employee Experience (EE), Analytics**. Each got 3 screens, chosen so the set covers every component pattern. The module tabs CDLM and CPSM exist in the header (shown, not converted) because they have no sidebar menu. `/dashboard` is one shared screen for all modules (`dashboard.html`), so it is converted once and follows the selected tab.

## Screens converted

| Module | Page | App route | Source files (`src/modules/...`) | Patterns covered |
|---|---|---|---|---|
| Core HR | `department-master.html` | `/department-master` | `core-hr/master/department/DepartmentMaster.tsx` | form card (inputs, dropdowns, toggle), data grid with row filters/sort/paginator, delete ConfirmDialog, edit-row→form |
| Core HR | `leave-request.html` | `/attendance/leave-request` | `core-hr/attendance/leave-request-new/LeaveRequestGrid.tsx` | striped grid, status badges (`assigned-status-*`), icon actions |
| Core HR | `leave-request-form.html` | `/attendance/leave-request-form` | `core-hr/attendance/leave-request-new/LeaveRequestForm.tsx` | balance cards, 3-column form, day/range date pickers, day-wise table, validation |
| Core HR | `holiday-master.html` | `/holiday-master` | `core-hr/master/holiday/HolidayMaster.tsx` | card list + form, inline-editable rows |
| TA | `interview-round.html` | `/ta/interview-round` | `ta/configuration/interview-round/InterviewRound.tsx` | grid, clickable status + confirm, XL modal with inner table |
| TA | `sourcing-channel.html` | `/ta/sourcing-channel` | `ta/vendor-external-management/sourcing-channel/SourcingChannel.tsx`, `common/PlatformCard.tsx` | platform cards (dashboard-style cards), token modal |
| TA | `task-management.html` | `/ta/task-management` | `ta/onboarding/task-management/TaskManagement.tsx` | timeline cards, PrimeReact Dialog |
| PMS | `performance-period.html` | `/config/performance-period-config-list` | `pms/configuration/performance-period-config/PerformancePeriodConfigList.tsx`, `...Form.tsx` | grid with status badges, modal with month-calendar pickers |
| PMS | `pms-model.html` | `/config/pms-model-list` | `pms/configuration/pms-model-config/PmsModelConfigList.tsx`, `...Form.tsx` | modal, toggle switch, conditional select |
| PMS | `goal-assignment.html` | `/goal-management/goal-assignment-list` | `pms/goal-management/goal-assignment/GoalAssignmentList.tsx` | BreadcrumbHeader + grid |
| EE | `announcement.html` | `/ee/config/announcement` | `employee-experience/configuration/announcement/AnnouncementMaster.tsx`, `components/AnnouncementForm.tsx`, `components/AnnouncementGrid.tsx` | PrimeReact TabView (General / Event Based), grid, form with radio-switch group, calendars, checkbox |
| EE | `grievance-category.html` | `/ee/grievance-redressal/grievance-category-master` | `employee-experience/grievance-redressal/grievance-category-master/GrievanceCategoryMaster.tsx`, `components/GrievanceCategoryGrid.tsx`, `employee-experience/components/TypeToggle.tsx` | segmented type toggle, grid, clickable status badge, pill "New" button, confirm dialogs |
| EE | `ticket-management.html` | `/asset-management/asset/request/dashboard` | `employee-experience/asset-management/asset-request/GrievianceDashboard/RenderGrivanceDashboard.tsx`, `analytics/dashboard/KpiWidget.tsx`, `FilterOverlay.tsx` | KPI cards, chart widgets (expand/refresh/export menu), Filters overlay (select/operator/value rows), Themes overlay |
| Analytics | `theme-master.html` | `/analytics/theme-master` | `analytics/theme/ThemeMaster.tsx`, `ThemeForm.tsx` | striped grid, image action icons, add/edit modal, delete confirm |
| Analytics | `widget-master.html` | `/analytics/widget-master` | `analytics/widget/WidgetMaster.tsx` | grid, view/map/edit/delete actions, assign modal, chart-preview modal |
| Analytics | `report-filter.html` | `/analytics/report-filter` | `analytics/filter/ReportFilterConfiguration.tsx` | grid, add/edit modal with input + dropdown |
| All | `dashboard.html` | `/dashboard` | `analytics/dashboard/ReactDashboard.tsx`, `KpiWidget.tsx`, `FilterOverlay.tsx` | per-module KPI cards, chart widgets, filter + theme overlays |

Component coverage: data tables/grids (all list pages), forms and inputs (department, leave form, announcement, modals), date pickers/calendars (leave form, performance period, announcement), cards/dashboards (dashboard, ticket management, sourcing channel, balance cards), dropdowns/filters (row filters, dashboard filter overlay, selects), tabs/navigation/action buttons (announcement TabView, module tabs, sidebar, toggles, icon actions), modals/dialogs (react-bootstrap modals, PrimeReact Dialog, ConfirmDialog).

## What is the app's real code vs. what is faked

- Real: all CSS (compiled), fonts, icons and images, class names and DOM structure of header, sidebar, footer, grids, forms, modals, dialogs, toasts, tabs, paginator, dropdown and datepicker panels.
- Sidebar: the real menu data for the 5 modules (Core HR 14 groups / 154 items, PMS 8/19, EE 14/49, TA 5/14, Analytics 3/5).
- Faked: all data (`mock-data.js`), all behaviour (small vanilla-JS emulations in `ui.js` / `dashboard.js`), navigation (only the 17 converted routes).

## Known differences and caveats

1. **CSS comes from `dist/`, which was older than `src`.** Two real differences were found by compiling the current SCSS and diffing against the build: `.sticky-header.sticky-top{position:sticky;top:0;z-index:1020}` and `.p-overlaypanel.copy-from-policy-overlay{z-index:10060!important}`. They are in `assets/app/app-delta.css` (loaded last of the app CSS). Run a fresh `vite build` and refresh the CSS to drop this file (see `CLAUDE.md`).
2. **PrimeReact core CSS** is injected at runtime by PrimeReact, so it is not in `dist/`. It was extracted from `primereact@10.9.3` into `assets/app/primereact-core.css` (it is `@layer primereact`, lowest priority, so load order does not matter).
3. Only woff/woff2 font files were copied (the eot/ttf/svg fallbacks in the CSS are not needed by modern browsers). `index.css` still `@import`s Google Fonts from the network (as the app does); offline, the local Inter file is used.
4. Charts are inline SVG (bar, donut, line), not echarts; look and spacing are close, not pixel identical.
5. Grids with few columns render narrower than their container (the real app does the same with PrimeReact defaults unless `tableStyle` is set); this was left as the app renders it.
6. Stubs (toast "not part of this UI reference"): theme customizer, notification inbox, profile menu, Announcement "visibility" popup and preview, Category Master form, Widget form, theme/widget mapping screens, TaskDetail pages, file upload components, and any sidebar item that is not one of the 17 converted routes. CDLM and CPSM tabs show a toast.
7. Assumptions on unread constants: leave status "Rejected" is shown with the `revert` badge; OU/type options in the header are mock; interview-round modal fields are simplified; announcement list columns and form fields follow `AnnouncementGrid.tsx` / `AnnouncementForm.tsx`, visibility popup omitted.
8. EE sidebar children without a mapped icon use `assets/app/img/setting.svg` (in the app the fallback path `/assets/icons/settings.svg` does not exist in `dist`).
9. `src` was not modified; nothing was committed.
