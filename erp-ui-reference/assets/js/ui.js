/* =====================================================================
   ESS UI reference - behaviour layer (vanilla JS, no dependencies).
   It emits the SAME DOM + class names that the app renders (PrimeReact 10
   + the app's own components), so the app's compiled CSS
   (assets/app/style.css + bootstrap.min.css) styles everything unchanged.
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function () { return Math.random().toString(36).slice(2, 8); };

  /* ---------- icons ---------- */
  var SVG = {
    chevdown: '<svg class="p-icon p-dropdown-trigger-icon p-clickable" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7.01744 10.398C6.91269 10.3985 6.8089 10.378 6.71215 10.3379C6.61542 10.2977 6.52766 10.2386 6.45405 10.1641L1.13907 4.84913C1.03306 4.69404 0.985221 4.5065 1.00399 4.31958C1.02276 4.13266 1.10693 3.95838 1.24166 3.82747C1.37639 3.69655 1.55301 3.61742 1.74039 3.60402C1.92777 3.59062 2.11386 3.64382 2.26584 3.75424L7.01744 8.47394L11.769 3.75424C11.9189 3.65709 12.097 3.61306 12.2748 3.62921C12.4527 3.64535 12.6199 3.72073 12.7498 3.84328C12.8797 3.96582 12.9647 4.12842 12.9912 4.30502C13.0177 4.48162 12.9841 4.662 12.8958 4.81724L7.58083 10.1322C7.50996 10.2125 7.42344 10.2775 7.32656 10.3232C7.22968 10.3689 7.12449 10.3944 7.01744 10.398Z" fill="currentColor"/></svg>',
    chevleft: '<svg class="p-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9.61296 13C9.50997 13.0005 9.40792 12.9804 9.3128 12.9409C9.21767 12.9014 9.13139 12.8433 9.05902 12.7701L3.83313 7.54416C3.68634 7.39718 3.60388 7.19795 3.60388 6.99022C3.60388 6.78249 3.68634 6.58325 3.83313 6.43628L9.05902 1.21039C9.20762 1.07192 9.40416 0.996539 9.60724 1.00012C9.81032 1.00371 10.0041 1.08597 10.1477 1.22959C10.2913 1.37322 10.3736 1.56698 10.3772 1.77005C10.3808 1.97313 10.3054 2.16968 10.1669 2.31827L5.49496 6.99022L10.1669 11.6622C10.3137 11.8091 10.3962 12.0084 10.3962 12.2161C10.3962 12.4238 10.3137 12.6231 10.1669 12.7701C10.0945 12.8433 10.0083 12.9014 9.91313 12.9409C9.81801 12.9804 9.71596 13.0005 9.61296 13Z" fill="currentColor"/></svg>',
    chevright: '<svg class="p-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M4.38708 13C4.28408 13.0005 4.18203 12.9804 4.08691 12.9409C3.99178 12.9014 3.9055 12.8433 3.83313 12.7701C3.68634 12.6231 3.60388 12.4238 3.60388 12.2161C3.60388 12.0084 3.68634 11.8091 3.83313 11.6622L8.50507 6.99022L3.83313 2.31827C3.69467 2.16968 3.61928 1.97313 3.62287 1.77005C3.62645 1.56698 3.70872 1.37322 3.85234 1.22959C3.99596 1.08597 4.18972 1.00371 4.3928 1.00012C4.59588 0.996539 4.79242 1.07192 4.94102 1.21039L10.1669 6.43628C10.3137 6.58325 10.3962 6.78249 10.3962 6.99022C10.3962 7.19795 10.3137 7.39718 10.1669 7.54416L4.94102 12.7701C4.86865 12.8433 4.78237 12.9014 4.68724 12.9409C4.59212 12.9804 4.49007 13.0005 4.38708 13Z" fill="currentColor"/></svg>',
    search: '<svg class="p-icon p-dropdown-filter-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M2.67602 11.0265C3.6661 11.688 4.83011 12.0411 6.02086 12.0411C6.81149 12.0411 7.59438 11.8854 8.32483 11.5828C8.87005 11.357 9.37808 11.0526 9.83317 10.6803L12.9769 13.8241C13.0323 13.8801 13.0983 13.9245 13.171 13.9548C13.2438 13.985 13.3219 14.0003 13.4007 14C13.4795 14.0003 13.5575 13.985 13.6303 13.9548C13.7031 13.9245 13.7691 13.8801 13.8244 13.8241C13.9367 13.7118 13.9998 13.5595 13.9998 13.4007C13.9998 13.2419 13.9367 13.0896 13.8244 12.9773L10.6807 9.8335C11.0528 9.37889 11.3571 8.87165 11.5828 8.32666C11.8855 7.59622 12.0411 6.81331 12.0411 6.02269C12.0411 4.83194 11.688 3.66793 11.0265 2.67785C10.365 1.68777 9.42467 0.916108 8.32481 0.460443C7.22495 0.00478 6.01457 -0.114546 4.84714 0.117736C3.6797 0.350018 2.60668 0.923144 1.76503 1.76478C0.923375 2.60643 0.350248 3.67945 0.117966 4.84689C-0.114316 6.01432 0.00501 7.2247 0.460675 8.32456C0.91634 9.42442 1.68801 10.3647 2.67602 11.0265ZM3.35565 2.0158C4.14456 1.48867 5.07206 1.20731 6.02086 1.20731C7.29317 1.20731 8.51338 1.71274 9.41304 2.6124C10.3127 3.51206 10.8181 4.73226 10.8181 6.00457C10.8181 6.95337 10.5368 7.88088 10.0096 8.66978C9.48251 9.45868 8.73328 10.0735 7.85669 10.4366C6.98011 10.7997 6.01554 10.8947 5.08496 10.7096C4.15439 10.5245 3.2996 10.0676 2.62869 9.39674C1.95778 8.72583 1.50089 7.87104 1.3158 6.94046C1.13071 6.00989 1.22564 5.04532 1.58878 4.16874C1.95192 3.29215 2.56675 2.54292 3.35565 2.0158Z" fill="currentColor"/></svg>'
  };
  var openPanel = null;
  function closePanels() { if (openPanel) { openPanel.panel.remove(); openPanel.anchor.classList.remove('p-focus'); openPanel = null; } }
  function showPanel(anchor, panel, minW) {
    closePanels(); document.body.appendChild(panel);
    var r = anchor.getBoundingClientRect(), top = r.bottom + window.scrollY + 2;
    panel.style.cssText += ';position:absolute;z-index:3100;left:' + (r.left + window.scrollX) + 'px;top:' + top + 'px;' + (minW ? 'min-width:' + r.width + 'px;' : '');
    var ph = panel.offsetHeight; if (r.bottom + ph > window.innerHeight && r.top > ph) panel.style.top = (r.top + window.scrollY - ph - 2) + 'px';
    anchor.classList.add('p-focus'); openPanel = { panel: panel, anchor: anchor };
  }
  document.addEventListener('mousedown', function (e) { if (openPanel && !openPanel.panel.contains(e.target) && !openPanel.anchor.contains(e.target)) closePanels(); });
  window.addEventListener('resize', closePanels);

  /* ---------- dropdown / multiselect (SelectInputField, MultiselectField) ---------- */
  function dropdown(sel) {
    if (sel._dd) return sel._dd;
    var multi = sel.multiple, filter = sel.hasAttribute('data-filter'), clearable = sel.hasAttribute('data-clear'), ph = sel.getAttribute('data-placeholder') || 'Select';
    var opts = $$('option', sel).map(function (o) { return { v: o.value, l: o.textContent }; }).filter(function (o) { return o.v !== ''; });
    var root = document.createElement('div'); root.className = (multi ? 'p-multiselect' : 'p-dropdown') + ' p-component p-inputwrapper' + (multi ? '' : ' ps-field') + (clearable && !multi ? ' p-dropdown-clearable' : '') + (sel.disabled ? ' p-disabled' : '');
    sel.style.display = 'none'; sel.parentNode.insertBefore(root, sel.nextSibling);
    var chips = null; if (multi) { chips = document.createElement('div'); chips.className = 'multiselect-chips-container'; root.parentNode.insertBefore(chips, root.nextSibling); if (root.parentNode.classList.contains('multiselect-input-wrapper') === false) root.parentNode.classList.add('multiselect-input-wrapper'); }
    function vals() { return $$('option', sel).filter(function (o) { return o.selected && o.value !== ''; }).map(function (o) { return o.value; }); }
    function lab(v) { var f = opts.filter(function (o) { return o.v === v; })[0]; return f ? f.l : v; }
    function paint() {
      var v = vals();
      root.classList.toggle('p-inputwrapper-filled', v.length > 0);
      if (multi) {
        var txt = !v.length ? ph : (v.length <= 2 ? v.map(lab).join(', ') : v.length + ' items selected');
        root.innerHTML = '<div class="p-multiselect-label-container"><div class="p-multiselect-label ' + (v.length ? '' : 'p-placeholder') + '">' + esc(txt) + '</div></div><div class="p-multiselect-trigger"><svg class="p-icon p-multiselect-trigger-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7.01744 10.398C6.91269 10.3985 6.8089 10.378 6.71215 10.3379C6.61542 10.2977 6.52766 10.2386 6.45405 10.1641L1.13907 4.84913C1.03306 4.69404 0.985221 4.5065 1.00399 4.31958C1.02276 4.13266 1.10693 3.95838 1.24166 3.82747C1.37639 3.69655 1.55301 3.61742 1.74039 3.60402C1.92777 3.59062 2.11386 3.64382 2.26584 3.75424L7.01744 8.47394L11.769 3.75424C11.9189 3.65709 12.097 3.61306 12.2748 3.62921C12.4527 3.64535 12.6199 3.72073 12.7498 3.84328C12.8797 3.96582 12.9647 4.12842 12.9912 4.30502C13.0177 4.48162 12.9841 4.662 12.8958 4.81724L7.58083 10.1322C7.50996 10.2125 7.42344 10.2775 7.32656 10.3232C7.22968 10.3689 7.12449 10.3944 7.01744 10.398Z" fill="currentColor"/></svg></div>';
        chips.innerHTML = v.map(function (x) { return '<div class="multiselect-chip"><span>' + esc(lab(x)) + '</span><span class="multiselect-chip-remove" data-rm="' + esc(x) + '"><i class="pi pi-times"></i></span></div>'; }).join('');
      } else {
        root.innerHTML = '<span class="p-dropdown-label p-inputtext ' + (v.length ? '' : 'p-placeholder') + '">' + esc(v.length ? lab(v[0]) : ph) + '</span>' + (clearable && v.length ? '<svg class="p-icon p-dropdown-clear-icon p-clickable" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M8.4 7 13.7 1.7a1 1 0 0 0-1.4-1.4L7 5.6 1.7.3A1 1 0 0 0 .3 1.7L5.6 7 .3 12.3a1 1 0 1 0 1.4 1.4L7 8.4l5.3 5.3a1 1 0 0 0 1.4-1.4z" fill="currentColor"/></svg>' : '') + '<div class="p-dropdown-trigger" role="button">' + SVG.chevdown + '</div>';
      }
    }
    function setVals(arr) { $$('option', sel).forEach(function (o) { o.selected = arr.indexOf(o.value) > -1; }); if (!multi && !arr.length) sel.value = ''; paint(); sel.dispatchEvent(new Event('change', { bubbles: true })); }
    function open() {
      if (sel.disabled) return; var cur = vals();
      var p = document.createElement('div'); p.className = (multi ? 'p-multiselect-panel' : 'p-dropdown-panel') + ' p-component p-connected-overlay-enter-done';
      var hdr = filter ? (multi ? '<div class="p-multiselect-header"><div class="p-multiselect-filter-container"><input type="text" class="p-multiselect-filter p-inputtext p-component" placeholder="Search"></div></div>' : '<div class="p-dropdown-header"><div class="p-dropdown-filter-container"><input type="text" class="p-dropdown-filter p-inputtext p-component" autocomplete="off">' + SVG.search + '</div></div>') : (multi ? '<div class="p-multiselect-header"></div>' : '');
      p.innerHTML = hdr + '<div class="' + (multi ? 'p-multiselect-items-wrapper' : 'p-dropdown-items-wrapper') + '" style="max-height:200px;overflow:auto"><ul class="' + (multi ? 'p-multiselect-items p-component' : 'p-dropdown-items') + '" role="listbox"></ul></div>';
      var ul = $('ul', p);
      function render(q) {
        var cv = vals(), rows = opts.filter(function (o) { return !q || o.l.toLowerCase().indexOf(q.toLowerCase()) > -1; });
        ul.innerHTML = rows.length ? rows.map(function (o) { var s = cv.indexOf(o.v) > -1;
          return multi ? '<li class="p-multiselect-item ' + (s ? 'p-highlight' : '') + '" role="option" data-v="' + esc(o.v) + '"><div class="p-checkbox p-component"><div class="p-checkbox-box ' + (s ? 'p-highlight' : '') + '">' + (s ? '<svg class="p-icon p-checkbox-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M4.86199 11.5948C4.78717 11.5923 4.71366 11.5745 4.64596 11.5426C4.57826 11.5107 4.51779 11.4652 4.46827 11.4091L0.753985 7.69483C0.683167 7.64891 0.623706 7.58751 0.580092 7.51525C0.536478 7.44299 0.509851 7.36177 0.502221 7.27771C0.49459 7.19366 0.506156 7.10897 0.536046 7.03004C0.565935 6.95111 0.613367 6.88 0.674759 6.82208C0.736151 6.76416 0.8099 6.72095 0.890436 6.69571C0.970973 6.67046 1.05619 6.66385 1.13966 6.67635C1.22313 6.68886 1.30266 6.72017 1.37226 6.76792L4.85763 10.2533L12.6213 2.4887C12.7155 2.4151 12.8305 2.37409 12.9494 2.37167C13.0684 2.36925 13.1848 2.40556 13.2819 2.47524C13.379 2.54492 13.4505 2.64423 13.4857 2.75815C13.5209 2.87207 13.5178 2.99449 13.4769 3.10652L5.25611 11.4091C5.20659 11.4652 5.14611 11.5107 5.07842 11.5426C5.01072 11.5745 4.93721 11.5923 4.86199 11.5948Z" fill="currentColor"/></svg>' : '') + '</div></div><span>' + esc(o.l) + '</span></li>' : '<li class="p-dropdown-item ' + (s ? 'p-highlight' : '') + '" role="option" data-v="' + esc(o.v) + '">' + esc(o.l) + '</li>'; }).join('') : '<li class="p-dropdown-empty-message">No results found</li>';
      }
      render(); showPanel(root, p, true);
      ul.addEventListener('click', function (e) { var li = e.target.closest('[data-v]'); if (!li) return; var v = li.getAttribute('data-v'), c = vals(); if (multi) { setVals(c.indexOf(v) > -1 ? c.filter(function (x) { return x !== v; }) : c.concat(v)); render($('input', p) ? $('input', p).value : ''); } else { setVals([v]); closePanels(); } });
      var fi = $('input', p); if (fi) { fi.addEventListener('input', function () { render(fi.value); }); fi.focus(); }
    }
    root.addEventListener('click', function (e) {
      var rm = e.target.closest('.p-dropdown-clear-icon'); if (rm) { e.stopPropagation(); setVals([]); return; }
      if (openPanel && openPanel.anchor === root) closePanels(); else open();
    });
    if (chips) chips.addEventListener('click', function (e) { var r = e.target.closest('[data-rm]'); if (r) setVals(vals().filter(function (x) { return x !== r.getAttribute('data-rm'); })); });
    paint(); sel._dd = { set: setVals, refresh: paint, root: root }; return sel._dd;
  }
  function enhanceSelects(root) { $$('select[data-ref]', root).forEach(dropdown); }

  /* ---------- calendar (CalendarInputField -> primereact Calendar) ---------- */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* ---------- calendar (CalendarInputField -> primereact Calendar) ---------- */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var fmt = function (d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
  function parse(s) { var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; }
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function datepicker(input) {
    if (input._dp) return input._dp;
    var disabled = input.disabled, ph = input.getAttribute('placeholder') || 'dd/mm/yyyy';
    var wrap = document.createElement('span'); wrap.className = 'p-calendar p-component p-inputwrapper p-calendar-w-btn p-inputwrapper-filled w-100 md-font-size';
    input.parentNode.insertBefore(wrap, input); wrap.appendChild(input);
    input.className = 'p-inputtext p-component'; input.readOnly = true; input.placeholder = ph;
    wrap.insertAdjacentHTML('beforeend', '<button type="button" class="p-datepicker-trigger p-button p-component p-button-icon-only" tabindex="-1"' + (disabled ? ' disabled' : '') + '><span class="p-button-icon p-c"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" alt="calendar"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></span></button>');
    var holidays = (window.MOCK && MOCK.holidays) || [], st = { v: parse(input.value) || new Date(), mode: 'day' }, panel = null;
    function lim() { var a = input.getAttribute('data-min'), b = input.getAttribute('data-max'); return { min: a ? new Date(a + 'T00:00:00') : null, max: b ? new Date(b + 'T00:00:00') : null }; }
    function html() {
      var y = st.v.getFullYear(), m = st.v.getMonth(), sel = parse(input.value), L2 = lim(), today = new Date(), h; today.setHours(0, 0, 0, 0);
      if (st.mode === 'month') h = '<div class="p-datepicker-group-container"><div class="p-datepicker-group"><div class="p-datepicker-header"><button class="p-datepicker-prev p-link" data-y="-1">' + SVG.chevleft + '</button><div class="p-datepicker-title"><button class="p-datepicker-year p-link" data-mode="year">' + y + '</button></div><button class="p-datepicker-next p-link" data-y="1">' + SVG.chevright + '</button></div></div></div><div class="p-monthpicker">' + MONTHS.map(function (n, i) { return '<span class="p-monthpicker-month ' + (i === m ? 'p-highlight' : '') + '" data-m="' + i + '">' + n.slice(0, 3) + '</span>'; }).join('') + '</div>';
      else if (st.mode === 'year') { var s = Math.floor(y / 10) * 10; h = '<div class="p-datepicker-group-container"><div class="p-datepicker-group"><div class="p-datepicker-header"><button class="p-datepicker-prev p-link" data-y="-10">' + SVG.chevleft + '</button><div class="p-datepicker-title"><span class="p-datepicker-decade">' + s + ' - ' + (s + 9) + '</span></div><button class="p-datepicker-next p-link" data-y="10">' + SVG.chevright + '</button></div></div></div><div class="p-yearpicker">'; for (var i = 0; i < 10; i++) h += '<span class="p-yearpicker-year ' + (s + i === y ? 'p-highlight' : '') + '" data-yy="' + (s + i) + '">' + (s + i) + '</span>'; h += '</div>'; }
      else {
        h = '<div class="p-datepicker-group-container"><div class="p-datepicker-group"><div class="p-datepicker-header"><button class="p-datepicker-prev p-link" data-m="-1" type="button">' + SVG.chevleft + '</button><div class="p-datepicker-title"><button class="p-datepicker-month p-link" data-mode="month" type="button">' + MONTHS[m] + '</button><button class="p-datepicker-year p-link" data-mode="year" type="button">' + y + '</button></div><button class="p-datepicker-next p-link" data-m="+1" type="button">' + SVG.chevright + '</button></div><div class="p-datepicker-calendar-container"><table class="p-datepicker-calendar"><thead><tr>' + ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(function (d) { return '<th scope="col"><span>' + d + '</span></th>'; }).join('') + '</tr></thead><tbody>';
        var start = new Date(y, m, 1 - new Date(y, m, 1).getDay());
        for (var r = 0; r < 6; r++) { h += '<tr>'; for (var c = 0; c < 7; c++) { var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + r * 7 + c), dis = (L2.min && d < L2.min) || (L2.max && d > L2.max);
          h += '<td class="' + (d.getMonth() !== m ? 'p-datepicker-other-month' : '') + (+d === +today ? ' p-datepicker-today' : '') + '"><span class="p-ripple p-element ' + (sel && +d === +sel ? 'p-highlight ' : '') + (dis ? 'p-disabled' : '') + '" data-d="' + iso(d) + '"' + (holidays.indexOf(iso(d)) > -1 ? ' title="Holiday" style="color:#c2410c"' : '') + '>' + d.getDate() + '</span></td>'; } h += '</tr>'; }
        h += '</tbody></table></div></div></div>';
      }
      return h;
    }
    function done(v) { input.value = v; closePanels(); input.dispatchEvent(new Event('change', { bubbles: true })); }
    function open() {
      if (disabled || input.disabled) return; st.v = parse(input.value) || st.v; st.mode = input.getAttribute('data-view') === 'month' ? 'month' : 'day';
      panel = document.createElement('div'); panel.className = 'p-datepicker p-component p-connected-overlay-enter-done'; panel.innerHTML = html(); showPanel(wrap, panel, false);
      panel.addEventListener('click', function (e) {
        var t = e.target.closest('[data-d],[data-m],[data-y],[data-yy],[data-mode]'); if (!t) return;
        if (t.hasAttribute('data-d')) { if (t.classList.contains('p-disabled')) return; var p = t.getAttribute('data-d').split('-'); return done(fmt(new Date(+p[0], +p[1] - 1, +p[2]))); }
        if (t.hasAttribute('data-mode')) st.mode = t.getAttribute('data-mode');
        else if (t.hasAttribute('data-yy')) { st.v = new Date(+t.getAttribute('data-yy'), st.v.getMonth(), 1); st.mode = 'month'; }
        else if (t.hasAttribute('data-y')) st.v = new Date(st.v.getFullYear() + +t.getAttribute('data-y'), st.v.getMonth(), 1);
        else { var a = t.getAttribute('data-m'); if (a === '-1' || a === '+1') st.v = new Date(st.v.getFullYear(), st.v.getMonth() + (+a), 1); else { st.v = new Date(st.v.getFullYear(), +a, 1); if (input.getAttribute('data-view') === 'month') return done(MONTHS[+a].slice(0, 3) + ' ' + st.v.getFullYear()); st.mode = 'day'; } }
        panel.innerHTML = html();
      });
    }
    wrap.addEventListener('click', function (e) { if (e.target.closest('input,button')) { if (openPanel && openPanel.anchor === wrap) closePanels(); else open(); } });
    input._dp = { open: open }; return input._dp;
  }
  function enhanceDates(root) { $$('input[data-date]', root).forEach(datepicker); }

  function tabs(root) {
    var btns = $$('[data-tab]', root).filter(function (b) { return b.closest('[data-tabs]') === root; });
    function show(key) {
      btns.forEach(function (b) { var on = b.getAttribute('data-tab') === key; b.classList.toggle('active', on); if (b.parentNode.classList.contains('p-tabview-header')) { b.parentNode.classList.toggle('p-highlight', on); } });
      $$('[data-panel]', root).filter(function (p) { return p.closest('[data-tabs]') === root; }).forEach(function (p) { var on = p.getAttribute('data-panel') === key; p.style.display = on ? '' : 'none'; p.classList.toggle('p-tabview-panel', p.classList.contains('p-tabview-panel')); });
      root.dispatchEvent(new CustomEvent('tabchange', { detail: key }));
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-tab')); }); });
    var first = btns.filter(function (b) { return b.classList.contains('active') || (b.parentNode.classList && b.parentNode.classList.contains('p-highlight')); })[0] || btns[0]; if (first) show(first.getAttribute('data-tab'));
    return { show: show };
  }
  /* primereact TabView markup */
  function tabview(cls, items) {
    return '<div class="p-tabview p-component ' + cls + '" data-tabs><div class="p-tabview-nav-container"><div class="p-tabview-nav-content"><ul class="p-tabview-nav" role="tablist">' + items.map(function (t, i) { return '<li class="p-unselectable-text p-tabview-header ' + (i === 0 ? 'p-highlight' : '') + '" role="presentation"><a role="tab" class="p-tabview-nav-link p-tabview-header-action" data-tab="' + t.key + '"><span class="p-tabview-title">' + t.title + '</span></a></li>'; }).join('') + '<li class="p-tabview-ink-bar"></li></ul></div></div><div class="p-tabview-panels">' + items.map(function (t) { return '<div class="p-tabview-panel" role="tabpanel" data-panel="' + t.key + '">' + (t.html || '') + '</div>'; }).join('') + '</div></div>';
  }

  /* ---------- DataTable (CustomDatatable.tsx + primereact DataTable) ---------- */
  /* ---------- tiny SVG charts (app uses echarts; kept dependency-free) ---------- */
  var COLORS = ['#008B8B', '#3398FF', '#FF9A2E', '#8b5cf6', '#F0592B', '#25C685', '#98A2B3'];
  var charts = {
    bar: function (el, labels, series) { var W = 560, H = 260, Lm = 36, B = 30, T = 14, max = 0; series.forEach(function (s) { s.data.forEach(function (v) { if (v > max) max = v; }); }); max = Math.ceil(max / 10) * 10 || 10;
      var bw = (W - Lm - 10) / labels.length, gw = bw * .7, sw = gw / series.length, h = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto">';
      for (var i = 0; i <= 4; i++) { var y = T + (H - T - B) * i / 4; h += '<line x1="' + Lm + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#E4E7EC"/><text x="' + (Lm - 6) + '" y="' + (y + 4) + '" font-size="10" fill="#667085" text-anchor="end">' + Math.round(max - max * i / 4) + '</text>'; }
      labels.forEach(function (lb, i) { series.forEach(function (s, j) { var v = s.data[i], bh = (H - T - B) * v / max, x = Lm + i * bw + (bw - gw) / 2 + j * sw; h += '<rect x="' + x + '" y="' + (H - B - bh) + '" width="' + (sw - 3) + '" height="' + bh + '" rx="4" fill="' + (s.color || COLORS[j]) + '"><title>' + esc(s.name) + ': ' + v + '</title></rect>'; }); h += '<text x="' + (Lm + i * bw + bw / 2) + '" y="' + (H - 10) + '" font-size="10.5" fill="#667085" text-anchor="middle">' + esc(lb) + '</text>'; });
      el.innerHTML = h + '</svg><div class="ref-legend">' + series.map(function (s, j) { return '<span><i style="background:' + (s.color || COLORS[j]) + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>'; },
    donut: function (el, items, o) { var tot = items.reduce(function (a, b) { return a + b.value; }, 0), R = 70, r = 46, c = 90, a0 = -Math.PI / 2, h = '<svg viewBox="0 0 180 180" style="max-width:200px;margin:auto;display:block">';
      items.forEach(function (it, i) { var a1 = a0 + 2 * Math.PI * it.value / tot, lg = a1 - a0 > Math.PI ? 1 : 0, p = function (a, rr) { return (c + rr * Math.cos(a)).toFixed(2) + ' ' + (c + rr * Math.sin(a)).toFixed(2); }; h += '<path d="M' + p(a0, R) + ' A' + R + ' ' + R + ' 0 ' + lg + ' 1 ' + p(a1 - .001, R) + ' L' + p(a1 - .001, r) + ' A' + r + ' ' + r + ' 0 ' + lg + ' 0 ' + p(a0, r) + 'Z" fill="' + (it.color || COLORS[i % COLORS.length]) + '"><title>' + esc(it.label) + ': ' + it.value + '</title></path>'; a0 = a1; });
      h += '<text x="90" y="88" text-anchor="middle" font-size="22" font-weight="700" fill="#101828">' + tot + '</text><text x="90" y="105" text-anchor="middle" font-size="10" fill="#667085">' + esc((o && o.center) || 'Total') + '</text></svg>';
      el.innerHTML = h + '<div class="ref-legend" style="justify-content:center">' + items.map(function (it, i) { return '<span><i style="background:' + (it.color || COLORS[i % COLORS.length]) + '"></i>' + esc(it.label) + ' (' + it.value + ')</span>'; }).join('') + '</div>'; },
    line: function (el, labels, series) { var W = 560, H = 240, Lm = 36, B = 28, T = 12, max = 0; series.forEach(function (s) { s.data.forEach(function (v) { if (v > max) max = v; }); }); max = Math.ceil(max / 10) * 10 || 10;
      var x = function (i) { return Lm + (W - Lm - 14) * i / (labels.length - 1); }, y = function (v) { return T + (H - T - B) * (1 - v / max); }, h = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto">';
      for (var i = 0; i <= 4; i++) { var yy = T + (H - T - B) * i / 4; h += '<line x1="' + Lm + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="#E4E7EC"/><text x="' + (Lm - 6) + '" y="' + (yy + 4) + '" font-size="10" fill="#667085" text-anchor="end">' + Math.round(max - max * i / 4) + '</text>'; }
      series.forEach(function (s, j) { var col = s.color || COLORS[j]; h += '<polyline fill="none" stroke="' + col + '" stroke-width="2.5" points="' + s.data.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ') + '"/>' + s.data.map(function (v, i) { return '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.5" fill="#fff" stroke="' + col + '" stroke-width="2"><title>' + esc(s.name) + ' ' + labels[i] + ': ' + v + '</title></circle>'; }).join(''); });
      labels.forEach(function (lb, i) { h += '<text x="' + x(i) + '" y="' + (H - 8) + '" font-size="10.5" fill="#667085" text-anchor="middle">' + esc(lb) + '</text>'; });
      el.innerHTML = h + '</svg><div class="ref-legend">' + series.map(function (s, j) { return '<span><i style="background:' + (s.color || COLORS[j]) + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>'; }
  };


  /* ======================================================================
     Everything below is the admin-web specific layer: page shell
     (Header.tsx / Sidebar.tsx / MainTemplate.tsx / Footer.tsx), react-bootstrap
     Modal, PrimeReact ConfirmDialog / Toast / DataTable, form-field helpers.
     ====================================================================== */
  var PI = function (n, extra) { return '<i class="pi pi-' + n + (extra ? ' ' + extra : '') + '" aria-hidden="true"></i>'; };
  var IC = window.REF_ICONS || {}, MENUS = window.REF_MENUS || {}, MODS = window.REF_MODULES || [];
  var PAGES = window.REF_PAGES || {};

  /* ---------- toast (primereact Toast, position top-right) ---------- */
  function toast(sev, detail, life) {
    var host = $('.p-toast'); if (!host) { host = document.createElement('div'); host.className = 'p-toast p-component p-toast-top-right'; document.body.appendChild(host); }
    var ic = { success: 'check', error: 'times-circle', warn: 'exclamation-triangle', info: 'info-circle' }[sev] || 'info-circle';
    var t = document.createElement('div'); t.className = 'p-toast-message p-toast-message-' + sev + ' p-toast-message-enter-done';
    t.innerHTML = '<div class="p-toast-message-content"><span class="p-toast-message-icon pi pi-' + ic + '"></span><div class="p-toast-message-text"><div class="p-toast-detail">' + esc(detail) + '</div></div><div><button type="button" class="p-toast-icon-close p-link"><span class="p-toast-icon-close-icon pi pi-times"></span></button></div></div>';
    $('.p-toast-icon-close', t).onclick = function () { t.remove(); };
    host.appendChild(t); setTimeout(function () { t.remove(); }, life || 3000);
  }

  /* ---------- react-bootstrap Modal ---------- */
  function modal(o) {
    var id = o.id, m = document.createElement('div');
    m.id = id; m.className = 'modal ref-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.style.display = 'none'; m.tabIndex = -1;
    m.innerHTML = '<div class="modal-dialog modal-dialog-centered' + (o.size ? ' modal-' + o.size : '') + '"><div class="modal-content"><div class="modal-header"><h6 class="modal-title">' + esc(o.title || '') + '</h6><button type="button" class="btn-close" aria-label="Close"></button></div><div class="modal-body">' + (o.body || '') + '</div>' + (o.footer ? '<div class="modal-footer">' + o.footer + '</div>' : '') + '</div></div>';
    document.body.appendChild(m);
    var bd = null;
    var api = {
      el: m,
      title: function (t) { $('.modal-title', m).textContent = t; },
      open: function () { m.style.display = 'block'; m.classList.add('fade', 'show'); bd = document.createElement('div'); bd.className = 'fade modal-backdrop show'; document.body.appendChild(bd); document.body.classList.add('modal-open'); $$('select[data-ref],input[data-date]', m).forEach(function (x) { if (x.tagName === 'SELECT') dropdown(x); else datepicker(x); }); if (o.onOpen) o.onOpen(m); },
      close: function () { m.style.display = 'none'; m.classList.remove('show'); if (bd) bd.remove(); bd = null; document.body.classList.remove('modal-open'); closePanels(); }
    };
    $('.btn-close', m).onclick = api.close;
    $$('[data-close]', m).forEach(function (b) { b.addEventListener('click', api.close); });
    if (o.backdrop !== 'static') m.addEventListener('mousedown', function (e) { if (e.target === m) api.close(); });
    return api;
  }

  /* ---------- primereact ConfirmDialog ---------- */
  function confirm(o) {
    var m = document.getElementById('ref-confirm');
    if (m) m.remove();
    m = document.createElement('div'); m.id = 'ref-confirm'; m.className = 'p-dialog-mask p-component-overlay p-component-overlay-enter p-dialog-center';
    m.innerHTML = '<div class="p-dialog p-component p-confirm-dialog" role="alertdialog" style="width:auto"><div class="p-dialog-header"><span class="p-dialog-title">' + esc(o.header || 'Confirmation') + '</span><div class="p-dialog-header-icons"></div></div><div class="p-dialog-content"><i class="p-confirm-dialog-icon pi pi-exclamation-triangle"></i><span class="p-confirm-dialog-message">' + (o.message || '') + '</span></div><div class="p-dialog-footer"><button type="button" class="p-button p-component p-confirm-dialog-reject p-button-text" data-no><span class="p-button-icon p-c p-button-icon-left pi pi-times"></span><span class="p-button-label p-c">No</span></button><button type="button" class="p-button p-component p-confirm-dialog-accept ' + (o.acceptClass || 'p-button-danger') + '" data-yes><span class="p-button-icon p-c p-button-icon-left pi pi-check"></span><span class="p-button-label p-c">Yes</span></button></div></div>';
    document.body.appendChild(m); document.body.classList.add('p-overflow-hidden');
    function end() { m.remove(); document.body.classList.remove('p-overflow-hidden'); }
    $('[data-no]', m).onclick = function () { end(); o.reject && o.reject(); };
    $('[data-yes]', m).onclick = function () { end(); o.accept && o.accept(); };
  }

  /* ---------- status badge (.assigned-status-badge) ---------- */
  function badge(text, kind) { return '<span class="assigned-status-badge assigned-status-' + (kind || '') + '">' + esc(text) + '</span>'; }

  /* ---------- breadcrumb header (components/common/BreadcrumbHeader.tsx) ---------- */
  function breadcrumbHeader(title, items, actions) {
    return '<div class="d-flex justify-content-between align-items-center"><div><nav aria-label="breadcrumb" class="custom-breadcrumb"><ol class="breadcrumb">' + items.map(function (c, i) { var last = i === items.length - 1; return '<li class="breadcrumb-item' + (last ? ' active' : '') + '"' + (last ? ' aria-current="page"' : '') + '>' + (c.href ? '<a href="' + c.href + '">' + esc(c.label) + '</a>' : esc(c.label)) + '</li>'; }).join('') + '</ol></nav><h4>' + esc(title) + '</h4></div>' + (actions ? '<div class="d-flex align-items-center gap-2">' + actions + '</div>' : '') + '</div>';
  }
  /* older master screens: <h4> then breadcrumb on the right */
  function titleRow(title, items) {
    return '<div class="d-flex justify-content-between align-items-center mb-4"><h4>' + esc(title) + '</h4><nav aria-label="breadcrumb" class="custom-breadcrumb"><ol class="breadcrumb">' + items.map(function (c, i) { var last = i === items.length - 1; return '<li class="breadcrumb-item' + (last ? ' active' : '') + '">' + esc(c) + '</li>'; }).join('') + '</ol></nav></div>';
  }

  /* ---------- form-field helpers (components/form-fields/*) ---------- */
  var req = function (r) { return r ? ' <span style="color:red">*</span>' : ''; };
  var f = {
    input: function (label, name, o) { o = o || {}; return '<div data-field><label for="' + name + '" class="form-label">' + esc(label) + req(o.required) + '</label><input id="' + name + '" name="' + name + '" type="' + (o.type || 'text') + '" class="form-control form-control" placeholder="' + esc(o.placeholder || '') + '" value="' + esc(o.value || '') + '"' + (o.required ? ' required' : '') + (o.disabled ? ' disabled' : '') + '><div class="invalid-feedback"></div></div>'; },
    textarea: function (label, name, o) { o = o || {}; return '<div data-field><label for="' + name + '" class="form-label">' + esc(label) + req(o.required) + '</label><textarea id="' + name + '" name="' + name + '" rows="' + (o.rows || 3) + '" class="form-control p-inputtextarea p-inputtext p-component p-inputtextarea-resizable" placeholder="' + esc(o.placeholder || '') + '"' + (o.required ? ' required' : '') + '>' + esc(o.value || '') + '</textarea></div>'; },
    select: function (label, name, opts, o) { o = o || {}; return '<div data-field><label for="' + name + '" class="form-label">' + esc(label) + req(o.required) + '</label><select data-ref id="' + name + '" name="' + name + '"' + (o.multiple ? ' multiple' : '') + (o.filter === false ? '' : ' data-filter') + (o.clear ? ' data-clear' : '') + (o.required ? ' required' : '') + (o.disabled ? ' disabled' : '') + ' data-placeholder="' + esc(o.placeholder || 'Select') + '"><option value=""></option>' + opts.map(function (x) { var v = typeof x === 'object' ? x.v : x, l = typeof x === 'object' ? x.l : x; return '<option value="' + esc(v) + '"' + (o.value === v ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></div>'; },
    date: function (label, name, o) { o = o || {}; return '<div data-field><label for="' + name + '" class="form-label">' + esc(label) + req(o.required) + '</label><div class="p-inputwrapper w-100"><input data-date id="' + name + '" name="' + name + '" placeholder="' + esc(o.placeholder || 'dd/mm/yyyy') + '" value="' + esc(o.value || '') + '"' + (o.required ? ' required' : '') + (o.disabled ? ' disabled' : '') + (o.min ? ' data-min="' + o.min + '"' : '') + (o.view ? ' data-view="' + o.view + '"' : '') + (o.max ? ' data-max="' + o.max + '"' : '') + '></div></div>'; },
    check: function (label, name, checked) { return '<div class="mb-3"><div class="checkbox-wrapper"><div class="form-check"><input type="checkbox" id="' + name + '" name="' + name + '" class="form-check-input"' + (checked ? ' checked' : '') + '><label for="' + name + '" class="form-check-label"><div class="' + (checked ? 'checkbox-checked' : 'checkbox-unchecked') + '">' + esc(label) + '</div></label></div></div></div>'; },
    radio: function (label, name, opts, val) { return '<div class="mb-3 formik-radio-group"><label class="form-label mt-2">' + esc(label) + '</label><div class="d-flex" role="radiogroup">' + opts.map(function (o) { var on = o.v === val; return '<div class="radio-option"><label for="' + name + '_' + o.v + '" class="cursor-pointer form-label mt-2 ' + (on ? 'text-primary' : '') + '">' + esc(o.l) + '</label><div class="p-radiobutton p-component" data-radio="' + name + '" data-v="' + esc(o.v) + '"><div class="p-hidden-accessible"><input type="radio" id="' + name + '_' + o.v + '" name="' + name + '" value="' + esc(o.v) + '"' + (on ? ' checked' : '') + '></div><div class="p-radiobutton-box ' + (on ? 'p-highlight' : '') + '"><div class="p-radiobutton-icon"></div></div></div></div>'; }).join('') + '</div></div>'; },
    toggle: function (label, name, on, yes, no) { return '<div class="mtb-15"><div class="pt-2 d-flex justify-content-between align-items-center"><label class="fs-15 mb-0 form-label">' + esc(label) + '</label><div class="d-flex fs-15 align-items-center gap-2"><span class="me-2">' + esc(no || 'No') + '</span><div class="custom-toggle-lg radio-switch-cs-size form-check form-switch"><input type="checkbox" role="switch" id="' + name + '" name="' + name + '" class="form-check-input"' + (on ? ' checked' : '') + '></div><span class="ms-2 fw-semibold ' + (on ? 'text-success' : '') + '">' + esc(yes || 'Yes') + '</span></div></div></div>'; },
    buttons: function (secondary, primary) { return '<div class="form-buttons mt-4"><button type="reset" class="btn btn-outline-secondary" data-act="secondary">' + esc(secondary || 'Clear') + '</button><button type="submit" class="btn btn-primary submit-button">' + esc(primary || 'Save') + '</button></div>'; }
  };
  document.addEventListener('click', function (e) {
    var r = e.target.closest('[data-radio]'); if (!r) return; var g = r.getAttribute('data-radio'), v = r.getAttribute('data-v');
    $$('[data-radio="' + g + '"]').forEach(function (x) { var on = x === r; $('.p-radiobutton-box', x).classList.toggle('p-highlight', on); $('input', x).checked = on; var lb = x.parentNode.querySelector('label'); if (lb) lb.classList.toggle('text-primary', on); });
    r.dispatchEvent(new CustomEvent('radiochange', { bubbles: true, detail: { name: g, value: v } }));
  });
  document.addEventListener('change', function (e) { var c = e.target; if (c.matches && c.matches('.checkbox-wrapper input')) { var d = $('.checkbox-checked,.checkbox-unchecked', c.parentNode); if (d) d.className = c.checked ? 'checkbox-checked' : 'checkbox-unchecked'; } if (c.matches && c.matches('.form-switch input')) { var s = c.closest('.d-flex').querySelector('.fw-semibold'); if (s) s.classList.toggle('text-success', c.checked); } });

  function validate(form) {
    var ok = true;
    $$('[data-field]', form).forEach(function (fl) {
      var inp = $('[required]', fl); if (!inp) return;
      var val = inp.tagName === 'SELECT' ? (inp.multiple ? $$('option', inp).filter(function (o) { return o.selected && o.value; }).length : inp.value) : String(inp.value).trim();
      var er = $('small.ref-error', fl); if (er) er.remove();
      var bad = !val; var dd = $('.p-dropdown,.p-multiselect,.p-calendar', fl);
      if (inp.classList.contains('form-control')) { inp.classList.toggle('is-invalid', bad); var fb = $('.invalid-feedback', fl); if (fb) fb.textContent = bad ? 'This field is required' : ''; }
      else if (dd) { dd.classList.toggle('p-invalid', bad); if (bad) fl.insertAdjacentHTML('beforeend', '<small class="ref-error text-danger block mt-1">This field is required</small>'); }
      if (bad) ok = false;
    });
    return ok;
  }

  /* ---------- DataTable (primereact, filterDisplay="row", paginator, GridPaginator in paginatorLeft) ---------- */
  var SORT = '<span class="p-sortable-column-icon pi pi-fw pi-sort-alt"></span>';
  function table(el, o) {
    var st = { page: 0, size: o.pageSize || 10, rows: o.rows.slice(), sort: null, dir: 1, filters: {}, tab: null }, cols = o.columns;
    el.innerHTML = '<div class="p-datatable p-component p-datatable-responsive-scroll ' + (o.cls || 'no-hover-effect table-none-style') + (o.striped ? ' p-datatable-striped' : '') + '"><div data-hdr></div><div class="p-datatable-wrapper"><table class="p-datatable-table" role="table"><thead class="p-datatable-thead"></thead><tbody class="p-datatable-tbody"></tbody></table></div><div data-pg></div></div>';
    if (o.header) $('[data-hdr]', el).outerHTML = '<div class="p-datatable-header">' + o.header + '</div>'; else $('[data-hdr]', el).remove();
    var head = '<tr role="row">' + cols.map(function (c) { var s = c.sortable !== false && c.field; return '<th class="' + (s ? 'p-sortable-column' : '') + '" role="columnheader" data-f="' + (c.field || '') + '"' + (c.width ? ' style="width:' + c.width + '"' : '') + '><div class="p-column-header-content"><span class="p-column-title">' + esc(c.header) + '</span>' + (s ? SORT : '') + '</div></th>'; }).join('') + '</tr>';
    if (o.filterRow !== false) head += '<tr role="row">' + cols.map(function (c) { return '<th class="p-filter-column">' + (c.filter !== false && c.field ? '<div class="p-fluid p-column-filter p-column-filter-row"><div class="p-column-filter-element"><input class="p-inputtext p-component p-column-filter" placeholder="Search" data-flt="' + c.field + '"></div></div>' : '') + '</th>'; }).join('') + '</tr>';
    $('thead', el).innerHTML = head;
    function data() {
      var r = st.rows.filter(function (row) {
        if (st.tab && !st.tab(row)) return false;
        return cols.every(function (c) { var q = st.filters[c.field]; return !q || String(row[c.field] == null ? '' : row[c.field]).toLowerCase().indexOf(q.toLowerCase()) > -1; });
      });
      if (st.sort) { var k = st.sort; r.sort(function (a, b) { var x = a[k], y = b[k]; if (typeof x === 'number' && typeof y === 'number') return (x - y) * st.dir; return String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), undefined, { numeric: true }) * st.dir; }); }
      return r;
    }
    function draw() {
      var r = data(), pages = Math.max(1, Math.ceil(r.length / st.size)); if (st.page >= pages) st.page = pages - 1;
      var sl = r.slice(st.page * st.size, st.page * st.size + st.size);
      $('tbody', el).innerHTML = sl.length ? sl.map(function (row, i) { return '<tr role="row" data-i="' + st.rows.indexOf(row) + '" class="' + (o.striped && i % 2 ? 'p-row-odd' : '') + '">' + cols.map(function (c) { return '<td role="cell">' + (c.body ? c.body(row) : esc(row[c.field])) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr class="p-datatable-emptymessage" role="row"><td colspan="' + cols.length + '">No results found.</td></tr>';
      $$('th.p-sortable-column', el).forEach(function (th) { var on = th.getAttribute('data-f') === st.sort; th.classList.toggle('p-highlight', on); });
      var from = r.length ? st.page * st.size + 1 : 0, to = Math.min(r.length, (st.page + 1) * st.size), pp = '';
      for (var i = Math.max(0, st.page - 2); i <= Math.min(pages - 1, Math.max(st.page + 2, 4)); i++) pp += '<button type="button" class="p-paginator-page p-paginator-element p-link ' + (i === st.page ? 'p-highlight' : '') + '" data-p="' + i + '">' + (i + 1) + '</button>';
      var pg = $('[data-pg]', el);
      pg.innerHTML = '<div class="p-paginator p-component p-paginator-bottom"><div class="p-paginator-left-content"><div class="d-flex align-items-center gap-3"><span>Showing ' + from + ' to ' + to + ' of ' + r.length + ' Records</span><select data-size style="display:none"><option>10</option><option>25</option><option>50</option></select></div></div>' +
        '<button type="button" class="p-paginator-first p-paginator-element p-link"' + (st.page === 0 ? ' disabled' : '') + ' data-p="0">' + '<svg class="p-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M6.7 13c-.1 0-.2 0-.3-.1L1.2 7.7a.6.6 0 0 1 0-.8L6.4 1.7a.6.6 0 0 1 .8.8L2.5 7.300l4.7 4.800a.6.6 0 0 1-.5 1z M11.700 13c-.1 0-.2 0-.3-.1L6.200 7.700a.6.6 0 0 1 0-.8l5.200-5.200a.6.6 0 0 1 .8.8L7.500 7.300l4.700 4.800a.6.6 0 0 1-.5 1z" fill="currentColor"/></svg></button>' +
        '<button type="button" class="p-paginator-prev p-paginator-element p-link"' + (st.page === 0 ? ' disabled' : '') + ' data-p="' + (st.page - 1) + '">' + SVG.chevleft + '</button><span class="p-paginator-pages">' + pp + '</span><button type="button" class="p-paginator-next p-paginator-element p-link"' + (st.page >= pages - 1 ? ' disabled' : '') + ' data-p="' + (st.page + 1) + '">' + SVG.chevright + '</button>' +
        '<button type="button" class="p-paginator-last p-paginator-element p-link"' + (st.page >= pages - 1 ? ' disabled' : '') + ' data-p="' + (pages - 1) + '"><svg class="p-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7.300 13c.1 0 .2 0 .3-.1l5.200-5.200a.6.6 0 0 0 0-.8L7.600 1.700a.6.6 0 0 0-.8.8l4.700 4.800-4.700 4.800a.6.6 0 0 0 .5 1z M2.300 13c.1 0 .2 0 .3-.1l5.200-5.200a.6.6 0 0 0 0-.8L2.600 1.700a.6.6 0 0 0-.8.8l4.700 4.800-4.700 4.800a.6.6 0 0 0 .5 1z" fill="currentColor"/></svg></button></div>';
      var sel = $('[data-size]', pg); sel.value = String(st.size); var dd = dropdown(sel); dd.root.classList.add('p-paginator-rpp-options');
      sel.addEventListener('change', function () { st.size = +sel.value; st.page = 0; draw(); });
      if (o.onDraw) o.onDraw(el, sl, r.length);
    }
    el.addEventListener('click', function (e) {
      var th = e.target.closest('th.p-sortable-column'); if (th) { var k = th.getAttribute('data-f'); if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = 1; } draw(); return; }
      var p = e.target.closest('[data-p]'); if (p && !p.disabled) { st.page = +p.getAttribute('data-p'); draw(); return; }
      var a = e.target.closest('[data-act]'); if (a && o.onAction) { var tr = a.closest('tr[data-i]'); if (tr) { e.stopPropagation(); o.onAction(a.getAttribute('data-act'), st.rows[+tr.getAttribute('data-i')], a); } }
    });
    el.addEventListener('input', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-flt'); if (k) { st.filters[k] = e.target.value; st.page = 0; draw(); var n = $('[data-flt="' + k + '"]', el); n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
    draw();
    return { state: st, redraw: draw, setRows: function (r) { st.rows = r.slice(); st.page = 0; draw(); }, setTab: function (fn) { st.tab = fn; st.page = 0; draw(); } };
  }
  var actions = function (o) {
    o = o || {}; return '<div class="actions-column d-flex justify-content-center align-items-center gap-2">' +
      (o.view ? '<div class="actions-column d-flex justify-content-center align-items-center" style="width:30px;height:30px;background-color:#fff;border:1px solid #e9ecef;border-radius:8px;cursor:pointer;box-shadow:0 2px 4px rgba(0,0,0,.1)" data-act="view"><img src="assets/app/img/eye.svg" style="width:18px;height:18px;filter:invert(19%) sepia(86%) saturate(4199%) hue-rotate(164deg) brightness(95%) contrast(101%)" alt="View Details"></div>' : '') +
      (o.settings ? '<img src="assets/app/img/SettingsButtonSvg.svg" alt="Rate Config" title="Rate Config" data-act="settings" class="pointer">' : '') +
      (o.edit !== false ? '<img src="assets/app/img/edit.svg" alt="Edit" data-act="edit" class="pointer">' : '') +
      (o.del !== false ? '<img src="assets/app/img/delete.svg" alt="Delete" data-act="delete" class="pointer">' : '') + '</div>';
  };
  /* newer grids: pi icon buttons (table-action-*) */
  var iconActions = function () { return '<div class="actions-column d-flex justify-content-center align-items-center gap-2"><button type="button" class="p-button p-component table-action-icon-view pointer" data-act="view" title="View"><i class="pi pi-eye"></i></button><button type="button" class="p-button p-component table-action-btn" data-act="edit" title="Edit"><i class="pi pi-pen-to-square"></i></button><button type="button" class="p-button p-component table-action-icon-danger" data-act="delete" title="Delete"><i class="pi pi-trash"></i></button></div>'; };
  var listHeader = function (right) { return '<div class="d-flex justify-content-between align-items-center"><h5 style="margin:auto 0px">List</h5>' + (right || '') + '</div>'; };


  /* ---------- StatusBadge (components/common/StatusBadge.tsx) ---------- */
  var SMAP = { approved: ['success', 'check-circle', 'Approved'], assigned: ['success', 'verified', 'Assigned'], completed: ['success', 'check-circle', 'Completed'], success: ['success', 'check-circle', 'Success'], closed: ['danger', 'times-circle', 'Closed'], open: ['info', 'folder-open', 'Open'], pending: ['warning', 'clock', 'Pending'], rejected: ['danger', 'times-circle', 'Rejected'], failed: ['danger', 'times-circle', 'Failed'], 'in-progress': ['warning', 'sync', 'In Progress'], active: ['success', 'check-circle', 'Active'], inactive: ['danger', 'times-circle', 'Inactive'], resolved: ['success', 'check-circle', 'Resolved'], published: ['success', 'check-circle', 'Published'], draft: ['default', '', 'Draft'] };
  function statusBadge(status, o) {
    o = o || {}; var k = String(status).toLowerCase().trim().replace(/ /g, '-'), a = SMAP[k] || ['', '', status], color = o.color || a[0];
    return '<span class="badge-status status-' + color + (o.clickable ? '' : '') + '" style="cursor:' + (o.clickable ? 'pointer' : 'default') + '"' + (o.attrs ? ' ' + o.attrs : '') + '>' + (o.icon && a[1] ? '<i class="pi pi-' + a[1] + '"></i>' : '') + esc(o.label || a[2]) + '</span>';
  }

  /* ---------- primereact Dialog (author supplies body html) ---------- */
  function pdialog(o) {
    var m = document.createElement('div'); m.id = o.id; m.className = 'p-dialog-mask p-component-overlay p-component-overlay-enter p-dialog-center'; m.style.display = 'none';
    m.innerHTML = '<div class="p-dialog p-component p-dialog-enter-done" role="dialog" style="width:' + (o.width || '620px') + '"><div class="p-dialog-header"><span class="p-dialog-title">' + esc(o.title || '') + '</span><div class="p-dialog-header-icons"><button type="button" class="p-dialog-header-icon p-dialog-header-close p-link" aria-label="Close"><span class="p-dialog-header-close-icon pi pi-times"></span></button></div></div><div class="p-dialog-content">' + (o.body || '') + '</div></div>';
    document.body.appendChild(m);
    var api = { el: m, title: function (t) { $('.p-dialog-title', m).textContent = t; }, open: function () { m.style.display = 'flex'; document.body.classList.add('p-overflow-hidden'); $$('select[data-ref]', m).forEach(dropdown); $$('input[data-date]', m).forEach(datepicker); }, close: function () { m.style.display = 'none'; document.body.classList.remove('p-overflow-hidden'); closePanels(); } };
    $('.p-dialog-header-close', m).onclick = api.close; $$('[data-close]', m).forEach(function (b) { b.addEventListener('click', api.close); });
    return api;
  }

  /* ---------- page shell ---------- */
  function curModule() { return localStorage.getItem('selectedModule') || 'core-hr'; }
  function pageFor(link) { return PAGES[link] || null; }
  function topbarSelect(value, options, minW, aria) {
    return '<div class="topbar-dropdown " style="min-width:' + minW + 'px"><button type="button" class="topbar-dropdown__control" aria-haspopup="listbox" aria-expanded="false" aria-label="' + aria + '"><span class="topbar-dropdown__value">' + esc(value) + '</span><span class="topbar-dropdown__chevron" aria-hidden="true"></span></button><ul class="topbar-dropdown__menu" role="listbox" style="display:none">' + options.map(function (o) { return '<li role="option" class="topbar-dropdown__option ' + (o === value ? 'is-selected' : '') + '"><span>' + esc(o) + '</span>' + (o === value ? '<span class="topbar-dropdown__check" aria-hidden="true">✔</span>' : '') + '</li>'; }).join('') + '</ul></div>';
  }
  function shell(cfg) {
    var content = $('#page'); var mod = cfg.module || curModule(); localStorage.setItem('selectedModule', mod);
    var collapsed = sessionStorage.getItem('ref.collapsed') === '1', expanded = null, activeParent = null, filterText = '';
    document.body.classList.add('theme-light-cyan');
    var root = document.createElement('div'); root.className = 'theme-light-cyan d-flex flex-column min-vh-100'; root.style.cssText = 'max-width:1920px;min-width:1024px;margin:0 auto';
    var strip = '<div class="gradient-strip">' + '<div class="strip-section"></div><div class="strip-divider"></div>'.repeat(4) + '<div class="strip-section"></div></div>';
    var tabs = MODS.map(function (m) { var on = m.key === mod; return '<button class="module-tab ' + (on ? 'active' : '') + '" data-mod="' + m.key + '">' + (on ? '<div class="icon-circle">' + m.icon + '</div>' : '<div style="margin-right:8px">' + m.icon + '</div>') + esc(on ? m.extendedName : m.name) + '</button>'; }).join('');
    var header = strip + '<nav class="sticky-header bg-light1 sticky-top navbar navbar-expand-lg"><div class="top-bar brand-section"><a href="dashboard.html" class="navbar-brand"><img src="assets/app/img/novanta-logo.png" class="d-inline-block align-top novanta-brand-logo" alt="Novanta Logo" width="153" height="48"></a><button type="button" aria-label="Toggle navigation" class="navbar-toggler collapsed"><span class="navbar-toggler-icon"></span></button><div class="navbar-collapse collapse"><div class="hamburger-menu">' + IC.bars + '</div><div class="module-tabs-container">' + tabs + '</div><div class="ms-auto navbar-nav"></div><div class="d-flex align-items-center gap-2" style="margin-right:16px">' + topbarSelect('OU', ['Company', 'OU'], 140, 'Screen level filter') + topbarSelect('Novanta Technologies [NT01]', ['Novanta Technologies [NT01]', 'Novanta Services [NS02]'], 220, 'Organizational Unit') + '</div><div class="icon-section">' + IC.palette + '<div class="notification-icon">' + IC.bell + '<span class="notification-bubble">3</span></div><img src="assets/app/img/avatar.png" width="35" height="35" class="d-inline-block align-top avatar" alt="User Avatar"></div></div></div></nav>';
    var side = document.createElement('div');
    var wrap = document.createElement('div'); wrap.className = 'flex-grow-1 d-flex flex-column'; wrap.style.cssText = 'margin-left:16.27rem;transition:margin-left .5s ease-in-out;height:calc(100vh - 70px);display:flex;flex-direction:column';
    var main = document.createElement('main'); main.className = 'd-flex flex-column bgMain'; main.style.cssText = 'border-top-left-radius:15px;border-bottom-left-radius:15px;overflow:auto;flex:1 1 auto;max-height:calc(100% - 50px)';
    content.parentNode.insertBefore(root, content); main.appendChild(content);
    root.insertAdjacentHTML('afterbegin', header); root.appendChild(side); root.appendChild(wrap); wrap.appendChild(main);
    wrap.insertAdjacentHTML('beforeend', '<div style="height:12px;background-color:transparent;flex-shrink:0"></div><footer class="custom-footer bg-light1 text-center text-lg-start footer " style="max-width:1920px"><div class="footer-content"><div class="left-content">© Copyrights ' + new Date().getFullYear() + '. All rights reserved.</div><div class="right-content">Powered by LCS Technologies</div></div></footer>');
    var items = MENUS[mod] || MENUS['core-hr'];
    items.forEach(function (it) { if (it.link === cfg.link) { activeParent = it.name; } (it.children || []).forEach(function (c) { if (c.link === cfg.link) { activeParent = it.name; expanded = it.name; } }); });
    function filtered() {
      if (!filterText) return items; var q = filterText.toLowerCase();
      return items.map(function (it) { var m = it.name.toLowerCase().indexOf(q) > -1; if (it.children) { var ch = it.children.filter(function (c) { return c.name.toLowerCase().indexOf(q) > -1; }); if (m || ch.length) return Object.assign({}, it, { children: ch.length ? ch : it.children }); return null; } return m ? it : null; }).filter(Boolean);
    }
    function draw() {
      side.className = 'sidebar' + (collapsed ? ' collapsed' : '');
      wrap.style.marginLeft = collapsed ? '3.75rem' : '16.27rem';
      side.innerHTML = '<div class="sidebar-header" style="position:relative;overflow:visible">' + (collapsed ? '' : '<div class="sidebar-filter">' + IC.search + '<input type="text" placeholder="Search" class="filter-input" value="' + esc(filterText) + '"></div>') + '</div><ul class="menu ">' + filtered().map(function (it, i) {
        var pa = activeParent === it.name, ex = expanded === it.name || (filterText && it.children);
        return '<li class="menu-item ' + (pa ? 'active' : '') + '"><div class="menu-item-content ' + (it.children ? 'has-children' : '') + '" data-i="' + i + '"><div class="menu-item-icon">' + it.icon + '</div>' + (collapsed ? '' : '<span class="menu-item-name">' + esc(it.name) + '</span>') + (it.children ? '<div class="chevron-icon">' + (ex ? IC.chevUp : IC.chevDown) + '</div>' : '') + '</div>' +
          (it.children ? '<ul class="submenu ' + (ex ? 'expanded' : '') + '">' + it.children.map(function (c, j) { var on = c.link === cfg.link && pa; return '<li class="submenu-item ' + (on ? 'active' : '') + '" data-p="' + i + '" data-c="' + j + '"><div class="submenu-item-content"><span class="menu-item-name d-flex align-items-center">' + esc(c.name) + '</span></div></li>'; }).join('') + '</ul>' : '') + '</li>';
      }).join('') + '</ul>';
      var inp = $('.filter-input', side); if (inp) { inp.addEventListener('input', function () { filterText = inp.value; draw(); var n = $('.filter-input', side); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }
    }
    function go(link, name) { var p = pageFor(link); if (!p) { toast('info', '"' + name + '" is not part of this UI reference. Only the converted screens are navigable.', 3500); return; } if (link === cfg.link) return; location.href = p; }
    side.addEventListener('click', function (e) {
      var sub = e.target.closest('.submenu-item'); var cur = filtered();
      if (sub) { var it = cur[+sub.getAttribute('data-p')], c = it.children[+sub.getAttribute('data-c')]; activeParent = it.name; expanded = it.name; go(c.link, c.name); draw(); return; }
      var mi = e.target.closest('.menu-item-content'); if (!mi) return; var it2 = cur[+mi.getAttribute('data-i')];
      if (it2.children) { expanded = expanded === it2.name ? null : it2.name; draw(); } else go(it2.link, it2.name);
    });
    root.addEventListener('click', function (e) {
      var tb = e.target.closest('.module-tab'); if (tb) { var k = tb.getAttribute('data-mod'); if (!MENUS[k]) { toast('info', 'This module has no screens in the UI reference.', 3500); return; } localStorage.setItem('selectedModule', k); location.href = 'dashboard.html'; return; }
      if (e.target.closest('.hamburger-menu')) { collapsed = !collapsed; sessionStorage.setItem('ref.collapsed', collapsed ? '1' : '0'); draw(); return; }
      var tsel = e.target.closest('.topbar-dropdown'); if (tsel) { var ul = $('.topbar-dropdown__menu', tsel), op = ul.style.display !== 'none'; $$('.topbar-dropdown__menu').forEach(function (u) { u.style.display = 'none'; }); ul.style.display = op ? 'none' : 'block'; var o = e.target.closest('.topbar-dropdown__option'); if (o) { $('.topbar-dropdown__value', tsel).textContent = o.textContent.replace('✔', '').trim(); $$('.topbar-dropdown__option', tsel).forEach(function (x) { x.classList.toggle('is-selected', x === o); }); ul.style.display = 'none'; } return; }
      if (e.target.closest('.topbar-icon') && e.target.closest('.icon-section') && !e.target.closest('.notification-icon')) toast('info', 'Theme customizer is not part of this UI reference.'); else if (e.target.closest('.notification-icon') || e.target.closest('.avatar')) toast('info', 'Notification inbox / profile overlay are not part of this UI reference.');
    });
    draw();
    return { redrawSidebar: draw };
  }

  function init(root) { root = root || document; $$('select[data-ref]', root).forEach(dropdown); $$('input[data-date]', root).forEach(datepicker); $$('[data-tabs]', root).forEach(tabs); }

  window.UI = { statusBadge: statusBadge, pdialog: pdialog, $: $, $$: $$, esc: esc, PI: PI, SVG: SVG, shell: shell, modal: modal, confirm: confirm, toast: toast, badge: badge, table: table, actions: actions, iconActions: iconActions, listHeader: listHeader, breadcrumbHeader: breadcrumbHeader, titleRow: titleRow, f: f, validate: validate, dropdown: dropdown, datepicker: datepicker, tabs: tabs, charts: charts, init: init, fmtDate: fmt, parseDate: parse, iso: iso, closePanels: closePanels, tabview: tabview };
  document.addEventListener('DOMContentLoaded', function () { if (window.__refInit) window.__refInit(); });
})();
