/* Shared dashboard screen (analytics/dashboard/ReactDashboard.tsx + KpiWidget.tsx).
   Usage: REF_DASH({ title, kpis:[[name,value]], charts:[{title, type:'bar'|'donut'|'line', labels, series|items}], themes:[..], filters:[[name,type]], viewLabel, viewLink }) */
window.REF_DASH = function (o) {
  var U = window.UI, root = U.$('#dash');
  var MD = function (p) { return '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 24 24" height="' + (o.sz || 16) + '" width="' + (o.sz || 16) + '" xmlns="http://www.w3.org/2000/svg">' + p + '</svg>'; };
  var I = {
    filter: MD('<path fill="none" d="M0 0h24v24H0z"></path><path d="M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z"></path>'),
    refresh: MD('<path d="M17.65 6.35A7.958 7.958 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A5.99 5.99 0 0 1 12 18a6 6 0 1 1 0-12c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"></path>'),
    full: MD('<path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"></path>'),
    menu: MD('<path d="M3 18h13v-2H3v2zm0-5h10v-2H3v2zm0-7v2h13V6H3zm18 9.59L17.42 12 21 8.41 19.59 7l-5 5 5 5L21 15.59z"></path>'),
    dl: MD('<path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"></path>'),
    close: MD('<path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z"></path>'),
    mosaic: MD('<path d="M3 3v8h8V3H3zm6 6H5V5h4v4zm-6 4v8h8v-8H3zm6 6H5v-4h4v4zm4-16v8h8V3h-8zm6 6h-4V5h4v4zm-6 4v8h8v-8h-8zm6 6h-4v-4h4v4z"></path>'),
    books: MD('<path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z"></path>'),
    add: MD('<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"></path>')
  };
  var kpiHtml = (o.kpis || []).map(function (k) {
    return '<div style="min-width:0;height:120px"><div style="background:#fff;padding:24px;border-radius:12px;height:100%;display:flex;flex-direction:column;justify-content:space-between;transition:transform .2s,box-shadow .2s;cursor:default;position:relative;overflow:hidden;border-bottom:4px solid var(--primary-color);box-shadow:0 2px 8px rgba(0,0,0,.08)" class="ref-kpi">' +
      '<div style="position:relative;z-index:1"><h4 title="' + U.esc(k[0]) + '" style="font-size:13px;font-weight:600;color:#6b7280;margin:0 0 16px 0;letter-spacing:.08em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + U.esc(k[0]) + '</h4>' +
      '<p class="kpi-tooltip" style="font-size:30px;font-weight:700;color:var(--primary-color);margin:0;line-height:1.1;position:relative;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + U.esc(k[1]) + '<span class="kpi-tooltip-text">' + U.esc(k[1]) + '</span></p></div></div></div>';
  }).join('');
  function card(c, i, expanded) {
    return '<div class="chart-widget-card' + (expanded ? ' chart-widget-card--expanded' : '') + '" data-i="' + i + '"><div class="chart-widget-header"><h3 class="chart-widget-title">' + U.esc(c.title) + '</h3><div style="display:flex;gap:8px">' +
      '<button class="btn btn-export" data-a="refresh">' + I.refresh + '</button>' +
      '<button class="btn btn-export" data-a="expand" title="' + (expanded ? 'Exit fullscreen' : 'Expand') + '">' + (expanded ? MD('<path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"></path>') : I.full) + '</button>' +
      '<button class="btn btn-export" data-a="menu">' + I.menu + '</button></div></div><div class="chart-body" style="padding:8px 4px"></div></div>';
  }
  var expanded = null;
  function draw() {
    var themes = o.themes || ['Default'];
    var h = '<div class="dashboard-container"><div class="dashboard-header"><div><h2 class="dashboard-title">' + U.esc(themes[active]) + '</h2></div><div class="dashboard-actions">' +
      '<button class="btn btn-filter' + (applied ? ' active' : '') + '" id="dFilter">' + I.filter + ' Filters' + (applied ? '<span class="filter-badge">' + applied + '</span>' : '') + '</button>' +
      '<button class="btn btn-refresh" id="dThemes">' + I.mosaic.replace(/16/g, '20') + ' Themes (' + themes.length + ')</button>' +
      (o.viewLabel ? '<button class="btn btn-refresh" data-go="' + (o.viewLink || '') + '">' + I.books.replace(/16/g, '20') + ' ' + U.esc(o.viewLabel) + '</button>' : '') +
      '</div></div>';
    if (expanded !== null) h += card(o.charts[expanded], expanded, true);
    else h += '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-bottom:24px;width:100%">' + kpiHtml + '</div><div class="chart-widgets-grid">' + o.charts.map(function (c, i) { return card(c, i); }).join('') + '</div>';
    root.innerHTML = h + '</div>';
    U.$$('.chart-widget-card', root).forEach(function (el) { var c = o.charts[+el.getAttribute('data-i')], b = U.$('.chart-body', el); if (c.type === 'donut') U.charts.donut(b, c.items); else if (c.type === 'line') U.charts.line(b, c.labels, c.series); else U.charts.bar(b, c.labels, c.series); });
  }
  var active = 0, applied = 0, rows = [];
  function panel(id, cls, anchor, inner) {
    close();
    var r = anchor.getBoundingClientRect(), p = document.createElement('div');
    p.className = 'p-overlaypanel p-component ' + cls; p.setAttribute('data-ovl', '1');
    p.style.cssText = 'position:absolute;z-index:1100;top:' + (r.bottom + window.scrollY + 10) + 'px;left:' + Math.max(8, r.right + window.scrollX - (cls.indexOf('dashboard-filter') >= 0 ? 520 : 200)) + 'px';
    p.innerHTML = '<div class="p-overlaypanel-content">' + inner + '</div>'; document.body.appendChild(p); return p;
  }
  function close() { U.$$('[data-ovl]').forEach(function (n) { n.remove(); }); }
  var FILTERS = o.filters || [['Department', 'Dropdown'], ['Employee', 'Dropdown'], ['Date', 'Date']];
  function filterHtml() {
    return '<div class="dashboard-filter"><div class="dashboard-filter__container"><div class="dashboard-filter__header"><span class="dashboard-filter__title">Filter</span><button class="dashboard-filter__close-btn" data-f="close">' + I.close.replace(/16/g, '18') + '</button></div><div class="dashboard-filter__body"><div class="dashboard-filter__filters-container">' +
      (rows.length ? '' : '<p class="dashboard-filter__empty">No filters applied</p>') +
      rows.map(function (r, i) {
        return '<div class="dashboard-filter__row"><div class="dashboard-filter__fields"><select class="dashboard-filter__select dashboard-filter__select--name" data-f="name" data-i="' + i + '">' + FILTERS.map(function (f, j) { return '<option value="' + j + '"' + (j === r.f ? ' selected' : '') + '>' + U.esc(f[0]) + '</option>'; }).join('') + '</select>' +
          '<select class="dashboard-filter__select dashboard-filter__select--operator"><option>Equals</option><option>Not Equals</option><option>In</option></select>' +
          '<input class="p-inputtext p-component dashboard-filter__input" placeholder="Value" style="flex:1;min-width:0"></div><button class="dashboard-filter__remove-btn" title="Remove filter" data-f="rm" data-i="' + i + '">' + I.close.replace(/16/g, '14') + '</button></div>';
      }).join('') +
      '<button class="' + (rows.length ? 'dashboard-filter__add-row-btn' : 'dashboard-filter__add-first-btn') + '" data-f="add">' + I.add + (rows.length ? '' : ' Add filter') + '</button></div></div>' +
      '<div class="dashboard-filter__footer"><button type="button" class="submit-button btn btn-outline-secondary" data-f="reset">Reset</button><button type="button" class="submit-button btn btn-primary" data-f="apply">Apply Filters</button></div></div></div>';
  }
  var fp = null;
  function openFilter() { var a = U.$('#dFilter'); fp = panel('f', 'dashboard-filter__overlay-panel', a, filterHtml()); }
  function refreshFilter() { var a = U.$('#dFilter'); if (fp) fp.querySelector('.p-overlaypanel-content').innerHTML = filterHtml(); }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var ex = t.closest('[data-a="expand"]'); if (ex) { var ix = +ex.closest('.chart-widget-card').getAttribute('data-i'); expanded = expanded === null ? ix : null; close(); draw(); return; }
    if (t.closest('[data-a="refresh"]')) { U.toast('success', 'Widget refreshed'); return; }
    var mn = t.closest('[data-a="menu"]'); if (mn) { var open = U.$('.export-overlay-panel'); close(); if (!open) panel('e', 'export-overlay-panel', mn, '<div class="export-options"><button class="export-option-btn" data-a="exp">' + I.dl.replace(/16/g, '18') + '<span>Export as PNG</span></button><button class="export-option-btn" data-a="exp">' + I.dl.replace(/16/g, '18') + '<span>Export as PDF</span></button></div>'); return; }
    if (t.closest('[data-a="exp"]')) { close(); U.toast('info', 'Export is not part of this UI reference.'); return; }
    if (t.closest('#dThemes')) { var a = t.closest('#dThemes'), was = U.$('.theme-overlay-panel'); close(); if (!was) panel('t', 'theme-overlay-panel', a, '<div class="theme-overlay-content">' + (o.themes || ['Default']).map(function (n, i) { return '<div class="theme-option ' + (i === active ? 'active' : '') + '" data-th="' + i + '">' + U.esc(n) + '</div>'; }).join('') + '</div>'); return; }
    var th = t.closest('[data-th]'); if (th) { active = +th.getAttribute('data-th'); close(); draw(); return; }
    if (t.closest('#dFilter')) { var wf = U.$('.dashboard-filter__overlay-panel'); close(); fp = null; if (!wf) openFilter(); return; }
    var fb = t.closest('[data-f]');
    if (fb) { var k = fb.getAttribute('data-f'); if (k === 'close') { close(); fp = null; } else if (k === 'add') { rows.push({ f: rows.length % FILTERS.length }); refreshFilter(); } else if (k === 'rm') { rows.splice(+fb.getAttribute('data-i'), 1); refreshFilter(); } else if (k === 'reset') { rows = []; applied = 0; close(); fp = null; draw(); } else if (k === 'apply') { applied = rows.length; close(); fp = null; draw(); U.toast('success', 'Filters applied'); } return; }
    var go = t.closest('[data-go]'); if (go) { var p = (window.REF_PAGES || {})[go.getAttribute('data-go')] || null; if (p) location.href = p; else U.toast('info', 'This screen is not part of this UI reference.'); return; }
    if (!t.closest('[data-ovl]') && !t.closest('.p-datepicker')) { close(); fp = null; }
  });
  draw();
};
