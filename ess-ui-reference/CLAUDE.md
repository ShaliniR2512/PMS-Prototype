# ESS UI Reference: guide for building UI with Claude

This folder is a **static, build-less copy of the ESS Web UI** (React 19 + PrimeReact 10 lara-light-blue + Bootstrap 5.3 + the app's SCSS). Open any page in a browser. Nothing here touches `src/`.

**Golden rule:** the CSS is the app's real compiled CSS. Never write look-alike CSS. Use the app's real class names and the PrimeReact DOM shown below. If a class works here it works in the app, and the other way round.

## 1. Folder structure
```
ui-reference/
  index.html                  hub page linking all screens
  workspace.html              TA Workspace (tabs, table, dialogs)
  workbench.html              TA Workbench (tabview, KPI cards, charts, expandable table)
  ta-dashboard.html           TA Dashboard (cards, charts, filter panel, nested tabs)
  job-requisitions.html       Job Requisition list (status tabs, table, row actions, confirm)
  job-requisition-create.html Create Requisition (stepper, full form, validation)
  leave-request.html          Core Leave Request (cards, date range, records list)
  employee-profile.html       Core Employee Profile (profile card, side nav, info cards)
  REPORT.md                   what was converted and which patterns each covers
  CLAUDE.md                   this guide
  assets/
    app/style.css             the app's compiled CSS (do NOT edit; replace from dist/ to refresh)
    app/bootstrap.min.css     Bootstrap, loaded AFTER style.css like in the app
    app/*.png|gif|woff*       fonts, logos, header background, menu-icons/*.svg
    css/ref.css               reference-only helpers (ref-*) and PrimeReact core resets. Safe to extend.
    css/ess.css               obsolete empty stub, can be deleted
    js/ess.js                 shared JS: shell (topbar + sidebar) and PrimeReact-DOM widgets (window.ESS)
    js/mock-data.js           window.MOCK static data (requisitions, candidates, leaves, employee ...)
```

## 2. Load order (every page, exactly this)
```html
<link rel="stylesheet" href="assets/app/style.css">
<link rel="stylesheet" href="assets/app/bootstrap.min.css">
<link rel="stylesheet" href="assets/css/ref.css">
...
<script src="assets/js/mock-data.js"></script>
<script src="assets/js/ess.js"></script>
```
Online-only assets: DM Sans (Google Fonts) and `bi bi-*` icons (jsDelivr) are `@import`ed by the app CSS. Offline falls back to system fonts.

## 3. New page template (copy this)
```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>My Screen | ESS UI Reference</title>
<link rel="stylesheet" href="assets/app/style.css">
<link rel="stylesheet" href="assets/app/bootstrap.min.css">
<link rel="stylesheet" href="assets/css/ref.css">
</head>
<body>
<div id="ess-topbar"></div>                       <!-- ESS.shell() fills topbar + sidebar -->
<div class="app-content-shift">
  <div class="container-padding">
    <div class="breadcrumb-header-container">
      <div class="breadcrumb-header-left" id="ess-breadcrumb"></div>
      <div class="breadcrumb-header-right"></div>  <!-- optional right-side actions -->
    </div>
    <!-- PAGE CONTENT HERE -->
  </div>
</div>
<script src="assets/js/mock-data.js"></script>
<script src="assets/js/ess.js"></script>
<script>
ESS.shell({module:'ta', page:'my-screen'});       // module: 'core' | 'ta'; page = key used for the active menu item
document.getElementById('ess-breadcrumb').innerHTML = ESS.breadcrumb([{label:'TA'},{label:'My Screen'}]);
// page logic here
</script>
</body></html>
```
`.app-content-shift > .container-padding` is the app's real content wrapper (left padding clears the collapsed sidebar). Keep it.

## 4. Topbar and sidebar
You do **not** hand-write them. `ESS.shell({module,page})` renders the real markup into `#ess-topbar` and inserts `aside.sidebar` before `.app-content-shift`.

Real DOM it emits (for reference when porting to React):
```html
<header class="topbar-wrapper">
  <div class="gradient-strip"><div class="strip-section"></div><div class="strip-divider"></div>...</div>
  <div class="app-header">
    <img class="app-logo"> 
    <div class="header-nav"><div class="nav-item active">...<span class="nav-item-label">..</span></div><div class="nav-item icon-only">..</div></div>
    <div class="header-right"> <div class="notification-icon"><div class="nav-icon">..</div></div>
      <div class="user-profile"><div class="profile-image profile-image--placeholder">A</div><div class="user-info"><span class="user-name"/><span class="user-role"/></div><div class="profile-chevron"/></div></div>
  </div>
</header>
<aside class="sidebar [sidebar--pinned]">
  <div class="sidebar-toggle-row"><button class="sidebar-toggle-btn">..</button></div>
  <nav class="sidebar-menu">
    <div class="sidebar-menu-entry">
      <div class="sidebar-item [sidebar-item--parent] [active]"><span class="sidebar-item-icon"/><span class="sidebar-item-label"/><i class="pi pi-angle-right sidebar-item-arrow"/></div>
      <div class="sidebar-flyout"><div class="sidebar-hover-menu"><div class="sidebar-hover-title"/><div class="sidebar-hover-item [active]"/></div></div>
    </div>
  </nav>
  <div class="sidebar-bottom"/>
</aside>
```
Behaviour: 64px collapsed, opens to 248px on hover (pure CSS), the toggle pins it (kept in `sessionStorage['ess-pinned']`). Parent items open a flyout.

### Sidebar menu content
The menus come from the app's `src/navigation/MenuConfig.tsx` (Core HR and TA). Hidden items (`hidden: true`) and vendor-only TA items (Assigned Task, Interview, Recruiter Workspace under "Vendor") are intentionally not listed. Items that have no converted page show a "Not part of this UI reference" toast when clicked.

### Registering a new page in the sidebar
Edit `MENUS` near the top of `assets/js/ess.js`:
1. Find the existing entry (e.g. TA `Candidates Pool`: `{ t: 'Candidates Pool', ic: img('menu-candidate-pool'), x: 1 }` or a child `X('Tracker')`).
2. Give it a target and key: `{ t: 'Candidates Pool', href: 'candidates-pool.html', ic: img('menu-candidate-pool'), key: 'candidates' }`. For children use `{ t: 'Tracker', href: 'tracker.html', key: 'tracker' }`.
3. In the new page call `ESS.shell({module:'ta', page:'candidates'})` with the **same key** so the item shows as active.
4. Add a card/link on `index.html`.
Do not add menu items that do not exist in `MenuConfig.tsx`.

## 5. ESS JS API (`window.ESS`)
| Call | Purpose |
|---|---|
| `ESS.shell({module,page})` | topbar + sidebar |
| `ESS.breadcrumb([{label,href?}])` | returns breadcrumb HTML (last item is highlighted) |
| `ESS.table(el, opts)` | PrimeReact DataTable with the app's `CustomDatatable` chrome (see 6.1) |
| `ESS.dialog(id).open()/.close()` | show/hide a `.p-dialog-mask` (also `data-open="id"` / `data-close` attributes) |
| `ESS.confirm({title,message,onAccept})` | the app's delete-confirmation dialog |
| `ESS.toast(severity,title,msg)` | PrimeReact toast. Declarative: `data-toast="success\|Title\|Message"` on any element |
| `ESS.badge('Open')` | `<span class="custom-status status-*">` for known statuses |
| `ESS.validate(form)` | required-field check, adds `p-invalid` + `<small class="p-error">`; returns boolean |
| `ESS.charts.bar/line/donut(el, ...)` | small SVG charts (ECharts stand-in) |
| `ESS.parseDate / iso / fmtDate` | dd/mm/yyyy helpers |
Auto-enhancements on load: `select[data-ess]` becomes a PrimeReact dropdown/multiselect; `input[data-date]` becomes a PrimeReact calendar. Clicks toggle `.p-checkbox`, `.p-radiobutton[data-radio]`, `.p-inputswitch`. `data-href="page.html"` navigates.

## 6. Component catalogue (copy-paste)
All snippets use the app's real class names. Wrappers with `data-field` are validated by `ESS.validate`.

### 6.1 Data table (search, sort, paginate, column chooser)
```html
<div class="main-table-container"><div id="tbl"></div></div>
<script>
var t = ESS.table(document.getElementById('tbl'), {
  rows: MOCK.requisitions, pageSize: 7, columnChooser: true, countLabel: 'Requisitions',
  searchPlaceholder: 'Search requisitions...',
  toolbar: '<button type="button" class="apply-btn"><i class="pi pi-plus"></i> New</button>',   // right side of header
  columns: [
    {field:'requisitionNo', header:'Requisition No.', body: r => '<a class="ws-link-cell" href="#">'+r.requisitionNo+'</a>'},
    {field:'role', header:'Role', align:'left'},
    {field:'approval', header:'Status', body: r => ESS.badge(r.approval)},
    {field:'action', header:'Action', body: r => '<button type="button" class="ws-action-btn" data-act="view"><i class="pi pi-eye"></i></button>'}
  ],
  onAction: (act, row) => { /* data-act clicks */ }
});
t.setFilter(r => r.approval === 'Draft');   // external filter (status tabs); t.setRows(newRows)
</script>
```
Options also: `paginate:false`, `expand` (expandable rows), `cls:'ws-table'` (Workspace look). Row-action classes: `ws-action-btn`, `ws-action-btn-approve`, `ws-action-btn-reject`.

### 6.2 Status tabs (Workspace / Requisition style)
```html
<div class="ws-status-tabs">
  <button type="button" class="ws-status-tab active">All<span class="ws-status-count">(26)</span></button>
  <button type="button" class="ws-status-tab">Draft<span class="ws-status-count">(05)</span></button>
</div>
```

### 6.3 Tabview (PrimeReact TabView)
```html
<div class="p-tabview p-component" data-tabs>
  <div class="p-tabview-nav-container"><div class="p-tabview-nav-content"><ul class="p-tabview-nav" role="tablist">
    <li class="p-tabview-header p-highlight"><a role="tab" class="p-tabview-nav-link p-tabview-header-action" data-tab="a"><span class="p-tabview-title">Overview</span></a></li>
    <li class="p-tabview-header"><a role="tab" class="p-tabview-nav-link p-tabview-header-action" data-tab="b"><span class="p-tabview-title">Details</span></a></li>
    <li class="p-tabview-ink-bar"></li></ul></div></div>
  <div class="p-tabview-panels">
    <div class="p-tabview-panel" data-panel="a">...</div>
    <div class="p-tabview-panel" data-panel="b">...</div></div>
</div>
```
Page-specific wrappers used in the app: `recruitment-workbench-list-tab` (workbench), `ta-dashboard` (forces 360px chart cards).

### 6.4 Form inputs
```html
<!-- text -->
<div class="custom-form-input" data-field><label class="custom-label">Job title <span class="text-danger">*</span></label>
  <input type="text" class="p-inputtext p-component custom-input" placeholder="e.g. Engineer" required></div>
<!-- dropdown (auto-enhanced). add multiple / data-filter / data-clear for multiselect, filter, clear -->
<div class="dropdown-input-wrapper" data-field><p class="input-label-name">Department</p>
  <select data-ess data-placeholder="Select department" required><option value=""></option><option>Finance</option><option>HR</option></select></div>
<!-- date picker (auto-enhanced, dd/mm/yyyy). data-min / data-max are YYYY-MM-DD -->
<div class="calendar-input-wrapper" data-field><p class="input-label-name">From date</p><input data-date placeholder="dd/mm/yyyy" required></div>
<!-- textarea -->
<div class="textarea-input-wrapper" data-field><p class="input-label-name">Reason</p>
  <textarea rows="4" class="p-inputtextarea p-inputtext p-component custom-input" placeholder="..."></textarea></div>
<!-- input group -->
<div class="custom-form-input"><label class="custom-label">Budget</label>
  <div class="p-inputgroup flex-1"><span class="p-inputgroup-addon">₹</span><input class="p-inputtext p-component custom-input-group-input"></div></div>
```
Layout uses Bootstrap: `<div class="row g-3"><div class="col-md-4">...</div></div>`. Validate with `ESS.validate(formEl)`.

Checkbox / radio / switch (PrimeReact 10 DOM):
```html
<div class="p-checkbox p-component custom-checkbox"><input type="checkbox" class="p-checkbox-input"><div class="p-checkbox-box"></div></div>
<div class="p-radiobutton p-component" data-radio="grp"><input type="radio" name="grp" class="p-radiobutton-input"><div class="p-radiobutton-box"><div class="p-radiobutton-icon"></div></div></div>
<div class="p-inputswitch p-component"><input type="checkbox" class="p-inputswitch-input" role="switch"><span class="p-inputswitch-slider"></span></div>
```

### 6.5 Buttons
- Primary teal pill: `<button class="apply-btn">Apply Filter</button>`. Text-style secondary: `cancel-btn`.
- PrimeReact: `<button class="p-button p-component"><span class="p-button-label p-c">Next</span></button>` (+ `p-button-outlined`, `p-button-icon-only`). Note the raw PrimeReact theme colour is blue; prefer `apply-btn`/`cancel-btn` or the form classes `btn-primary` / `btn-outline-secondary` as the real screens do.
- Round row action: `ws-action-btn` (see 6.1).

### 6.6 Cards and dashboard
```html
<div class="analytics-kpi">                       <!-- KPI row; each tile is a card with icon + label + value -->
  ...
</div>
<div class="analytics-grid">
  <div class="analytics-card"><div class="analytics-card__header"><h6 class="analytics-card__title">Trend</h6></div>
    <div class="analytics-card__body" id="trend"></div></div>
</div>
<script>ESS.charts.line(document.getElementById('trend'), MOCK.trend.labels, [{name:'Opened',data:MOCK.trend.opened}]);</script>
```
View the KPI tile markup in `ta-dashboard.html` (class `analytics-kpi`). Profile/info cards: `profile-card__*`, `hrp-infocard*` in `employee-profile.html`. Leave balance and record cards: `lr-*` in `leave-request.html`.

### 6.7 Filter overlay panel
```html
<button type="button" class="apply-btn" data-toggle-panel="flt"><i class="pi pi-filter"></i> Filter</button>
<div class="p-overlaypanel p-component filter-overlay-panel ref-panel" id="flt" style="display:none;width:580px">
  <h4 class="filter-title">Filter</h4>
  <!-- row of calendar-input-wrapper / dropdown-input-wrapper -->
  <div class="filter-actions"><button class="p-button p-component cancel-btn">Reset</button><button class="p-button p-component apply-btn">Apply Filter</button></div>
</div>
```

### 6.8 Dialog / confirm
```html
<button data-open="dlg1" class="apply-btn">Open</button>
<div class="p-dialog-mask p-component-overlay p-dialog-center" id="dlg1" style="display:none">
  <div class="p-dialog p-component" style="width:50vw" role="dialog">
    <div class="p-dialog-header"><span class="p-dialog-title">Title</span>
      <div class="p-dialog-header-icons"><button type="button" class="p-dialog-header-icon p-dialog-header-close p-link" data-close><span class="p-dialog-header-close-icon pi pi-times"></span></button></div></div>
    <div class="p-dialog-content p-3"> ...form... <div class="dialog-action-btn"><button class="p-button p-component p-button-outlined" data-close>Cancel</button><button class="p-button p-component">Submit</button></div></div>
  </div></div>
```
Confirm: `ESS.confirm({title:'Delete', message:'Delete this draft?', onAccept(){ ESS.toast('success','Deleted') }})`. Toast: `ESS.toast('success','Saved','Done')`.

### 6.9 Stepper, accordion, status badge
- Stepper: copy the `stepper-container` block from `job-requisition-create.html`.
- Accordion: `p-accordion` block in the same file; toggled by `.ref-acc-head`.
- Badge: `<span class="custom-status status-success">Approved</span>` (`status-danger`, `status-warning`, `status-info`...). Use `ESS.badge(text)`.

## 7. Conventions when adding or changing UI
1. Start from the page template (section 3) and an existing page with the closest pattern. Copy its markup.
2. Use app class names only. If you need a page-specific tweak, add it to `assets/css/ref.css` with a `ref-` prefix, and never edit `assets/app/*`.
3. Data goes in `assets/js/mock-data.js` (`window.MOCK`). No network calls, no build tools, no frameworks.
4. Keep PrimeReact DOM (`p-*` classes) intact, because the app CSS targets it.
5. Wire interactions with the `data-*` attributes (section 5) or small inline scripts per page.
6. Check the page loads without console errors at 1440×900 and at ~800px width.
7. Porting to React: the class names map 1:1 to the app's components (`CustomDataTable`, `SelectInputField`, `CalendarInputField`, `Dialog`, `ConfirmationDialogue`, `StatusBadge`, `BreadcrumbHeader`). Replace the static markup with those components and keep the same classNames.

## 8. Known differences from the real app
- Charts are inline SVG (the app uses ECharts).
- Sidebar icons for Core items are inline SVG stand-ins for the app's react-icons. TA icons are the app's real SVGs.
- Job Requisition list is a simplified table (the real page uses role/job card lists).
- Dropdown, calendar, dialog and toast are re-implemented in `ess.js` with the same DOM and CSS as PrimeReact, not the PrimeReact library itself. Behaviour is close but not identical (e.g. keyboard handling).
- The profile menu items are My Profile, Settings, Help & Support and Log Out, as in the app. Only My Profile navigates.
- PMS and EE modules are not converted. Their switcher tabs show a "not part of this reference" toast.
- Not pixel-compared to a running instance of the app.
