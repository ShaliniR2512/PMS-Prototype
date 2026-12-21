# admin-web UI reference – guide

Standalone HTML/CSS/JS pages that look and behave (visually) like the real admin-web screens, so UI work can be done **without running the app or the API**. Open any `*.html` directly in a browser (double-click, no build, no server). Start at `index.html`.

**For UI development only.** Nothing here is imported by `src`. Do not edit `src` from this folder. Do not treat the JS here as application logic: it only fakes data and interactions.

## Golden rules

1. **Use the app's real classes and markup.** The pages use the app's own compiled CSS. Copy the DOM structure React renders (react-bootstrap, PrimeReact, app classes). Never write look-alike CSS.
2. **Never edit `assets/app/*.css`** (except by regenerating, see "Refreshing CSS"). Put anything extra in `assets/css/ref.css`, and keep it tiny.
3. **Keep the CSS load order** (below). Order matters.
4. **Only the app's real sidebar items.** Sidebars come from `assets/js/menus.js` (generated from `src/components/Sidebar.tsx`). Do not invent menu items.
5. **Mock data lives in `assets/js/mock-data.js`**, never inline in page HTML, unless it is one-off sample text.

## Folder structure

```
ui-reference/
  index.html              hub with links to all pages
  <page>.html             one file per converted screen (see REPORT.md)
  assets/
    app/
      primereact-core.css PrimeReact core component CSS (the app gets this injected at runtime)
      vendor.css          \ copies of dist/assets/*.css from `vite build`,
      prime-vendor.css    | url(/assets/..) rewritten to url(..)
      bootstrap-vendor.css|
      index.css           /  (the app's own SCSS, compiled)
      app-delta.css       2 rules that exist in src but not in the (older) dist build
      *.woff / *.woff2    fonts (primeicons, bootstrap-icons, Inter)
      img/                logos, sidebar icons, action icons copied from src/assets
    css/ref.css           tiny helpers only
    js/
      icons.js            window.REF_ICONS / REF_MODULES (react-icons + TopbarIcons rendered to SVG)
      menus.js            window.REF_MENUS: sidebar menu per module (GENERATED)
      pages.js            window.REF_PAGES: app route -> html file (sidebar navigation)
      mock-data.js        window.MOCK: all fake data
      ui.js               window.UI: shell + component helpers (see catalogue)
      dashboard.js        window.REF_DASH: shared dashboard (KPI cards, chart widgets, overlays)
```

## Load order (every page)

CSS, in `<head>`, same as `dist/index.html` of the app:

```html
<link rel="stylesheet" href="assets/app/primereact-core.css">   <!-- @layer primereact, lowest priority -->
<link rel="stylesheet" href="assets/app/vendor.css">
<link rel="stylesheet" href="assets/app/prime-vendor.css">
<link rel="stylesheet" href="assets/app/bootstrap-vendor.css">
<link rel="stylesheet" href="assets/app/index.css">
<link rel="stylesheet" href="assets/app/app-delta.css">
<link rel="stylesheet" href="assets/css/ref.css">
```

JS, at the end of `<body>`: `icons.js`, `menus.js`, `pages.js`, `mock-data.js`, `ui.js` (+ `dashboard.js` on dashboard pages). The page then defines `window.__refInit = function () { ... }`; `ui.js` calls it on `DOMContentLoaded`.

## Page skeleton (copy this)

```html
<body>
<div id="page">
  <div class="container-fluid px-0">          <!-- screen content only: shell is injected -->
    <div id="hdr"></div>
    <div class="costcenter-grid mb-4"><div id="grid"></div></div>
  </div>
</div>
<script src="assets/js/icons.js"></script> ... <script src="assets/js/ui.js"></script>
<script>
window.__refInit = function () {
  var U = UI, M = MOCK;
  U.shell({ module: 'core-hr', link: '/department-master' });   // module key + the app route of THIS page
  U.$('#hdr').outerHTML = U.titleRow('Department Master', ['Master Management', 'Department Master']);
  // ...build screen with the helpers below...
  U.init();                                                     // enhances selects/date inputs/tabs
};
</script>
```

`U.shell` builds the real layout around `#page`: `div.theme-light-cyan` root > `.gradient-strip`, `nav.sticky-header` (logo, hamburger, 7 module tabs, OU select, theme/notification/profile), fixed `.sidebar`, `main.bgMain`, `footer.custom-footer`. Module keys: `core-hr`, `ta`, `pms`, `ee`, `analytics` (`clm`/`cpsm` tabs exist but have no screens). The module tab chosen is stored in `localStorage.selectedModule`.

## Sidebar

Markup (rendered by `ui.js`, from `menus.js`):

```
.sidebar[.collapsed]
  .sidebar-header > .sidebar-filter (search icon + input.filter-input)
  ul.menu > li.menu-item(.active) > div.menu-item-content(.has-children)
              > .menu-item-icon + span.menu-item-name + .chevron-icon
         ul.submenu(.expanded) > li.submenu-item(.active) > .submenu-item-content > span.menu-item-name
```

Clicking an item navigates only if its route is in `REF_PAGES`; otherwise a toast says it is not part of the reference. Search filter, expand/collapse and the hamburger collapse all work.

## Component catalogue (`UI.*`, in `assets/js/ui.js`)

| Pattern | Helper / markup | App classes |
|---|---|---|
| Title + breadcrumb row | `U.titleRow('Title', ['A','B'])` | `d-flex justify-content-between align-items-center mb-4`, `h4`, `.custom-breadcrumb` |
| Breadcrumb above title | `U.breadcrumbHeader('Title', [{label:'A'},{label:'B', href}], actionsHtml)` | `.custom-breadcrumb .breadcrumb` |
| Data grid | `U.table(el, {columns, rows, header, striped, cls, onAction})` returns `{setRows, redraw, setTab}`. Column: `{field, header, width, filter:false, sortable:false, body:function(row){return html}}` | `.p-datatable .no-hover-effect .table-none-style`, row filter, sort icons, `.p-paginator` + GridPaginator ("Showing X to Y of N Records" + rows dropdown) |
| Grid header | `U.listHeader(rightHtml)` | `h5 List` + right slot |
| Row actions | `U.actions({view, settings, edit, del})`, `U.iconActions()` (data-act="view/edit/delete" → `onAction(act,row)`) | `.actions-column`, `table-action-btn`, `table-action-icon-view`, `table-action-icon-danger` |
| Status badge | `U.badge('Approved','approved')` | `.assigned-status-badge.assigned-status-{approved,pending,completed,draft,inprogress,revert,resigned,exceptional}` |
| StatusBadge | `U.statusBadge('active',{clickable})` | `.badge-status.status-{success,warning,danger,info,default}` |
| Text input / textarea | `U.f.input(label,name,{required,placeholder,value})`, `U.f.textarea(...)` | `.form-label`, `.form-control`, `.invalid-feedback` |
| Dropdown | `U.f.select(label,name,options,{required,placeholder})` (native `<select data-ref>` upgraded to PrimeReact Dropdown markup by `U.init`) | `.p-dropdown`, `ps-field`, `.p-dropdown-panel` |
| Date picker | `U.f.date(label,name,{required,view:'month'})` (`input[data-date]`) | `.p-calendar`, `.p-datepicker` (day and month views) |
| Checkbox / radio / switch | `U.f.check`, `U.f.radio`, `U.f.toggle` | `.checkbox-wrapper`, `.formik-radio-group`, `custom-toggle-lg radio-switch-cs-size form-check form-switch` |
| Radio switch group | see `announcement.html` | `.radio-switch-group > .radio-switch-label` |
| Form buttons | `U.f.buttons('Clear','Submit')` | `.form-buttons`, `btn btn-outline-secondary`, `btn btn-primary submit-button` |
| Validation | `U.validate(formEl)` → bool, marks `.is-invalid` + `.invalid-feedback` | |
| Modal (react-bootstrap) | `var m = U.modal({id,title,body,size:'xl',backdrop:'static'}); m.open(); m.close(); m.title(t)` | `.modal.fade.show`, `.modal-dialog-centered`, `.modal-header/.btn-close`, `.modal-backdrop`, `body.modal-open` |
| PrimeReact Dialog | `U.pdialog({header,body,...})` | `.p-dialog` |
| Confirm dialog | `U.confirm({header,message,accept})` | `.p-confirm-dialog`, `.delete-message-name-code` |
| Toast | `U.toast('success'|'info'|'error','text')` | `.p-toast` |
| Tabs | `U.tabview(extraClass,[{key,title,html}])` (PrimeReact TabView), `data-tabs` for plain tabs | `.p-tabview`, `.goal-list-tab` |
| Cards / dashboard | `REF_DASH({...})` in `dashboard.js`; charts `U.charts.bar/donut/line` (inline SVG) | `.dashboard-container`, `.chart-widget-card`, `.btn-filter`, `.dashboard-filter__*` |

Copy-paste snippets: open any page and view its `<script>`; `department-master.html` (form + grid + confirm), `leave-request-form.html` (cards, date pickers), `interview-round.html` (modal + inner table), `task-management.html` (PrimeReact Dialog), `announcement.html` (tabs, radio switch), `dashboard.html` (KPI + charts).

## How to add a page

1. Find the real screen in `src` (route in `src/routes`, component under `src/modules/...`). Read its JSX: copy wrapper classes, `className` values and PrimeReact props (`filterDisplay="row"`, columns, header templates).
2. Copy a similar page (see list above) to `my-screen.html`, change the title and the `U.shell({module, link})` route.
3. Build the content with `UI` helpers. Put new fake data into `assets/js/mock-data.js` (`MOCK.myThing = [...]`).
4. Register it in `assets/js/pages.js`: `'/the/app/route': 'my-screen.html'`. The sidebar item with that route now navigates to it (the item must already exist in `menus.js`).
5. Add a link in `index.html` and a row in `REPORT.md`.
6. Open it in a browser and compare side-by-side with the running app.

## Refreshing

- **CSS** (when the app's styles change): run `vite build` in admin-web, copy the 4 css files from `dist/assets` into `assets/app/` (names without hashes: vendor, prime-vendor, bootstrap-vendor, index), rewrite `url(/assets/` to `url(`, copy any new font/image files, and empty `app-delta.css` (its two rules are then in the build).
- **Sidebar** (`menus.js`): generated from the menu arrays in `src/components/Sidebar.tsx` with icons rendered to inline SVG. When menu items change, update `menus.js` entries the same way (name, icon, link, children).
- **PrimeReact core CSS** (`primereact-core.css`): the string constants in `node_modules/primereact/<component>/<component>.esm.js`; re-extract if PrimeReact is upgraded.

## Known limitations

See `REPORT.md` ("Known differences"). Short version: charts are inline SVG instead of echarts; popups such as theme customizer, notifications and profile menu are stubs (toast); screens not converted show a toast when selected from the sidebar.
