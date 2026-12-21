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
  // lucide-style paths (same family as react-icons/lu used by the app's menu)
  var L = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
    clipcheck: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    usercheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    cal: '<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18m-11 6 2 2 4-4"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    dollar: '<path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    exit: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    pending: '<path d="M16 4h2a2 2 0 0 1 2 2v6"/><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5"/><circle cx="17" cy="17" r="5"/><path d="M17 15v2l1 1"/>'
  };
  function lu(n, color) { return '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + L[n] + '</svg>'; }
  var PI = function (n, extra) { return '<i class="pi pi-' + n + (extra ? ' ' + extra : '') + '" aria-hidden="true"></i>'; };

  /* ---------- StatusBadge (components/common/StatusBadge.tsx) ---------- */
  var SMAP = { approved: 'success', completed: 'success', assigned: 'success', active: 'success', hired: 'success', joined: 'success', accepted: 'success', closed: 'danger', rejected: 'danger', declined: 'danger', cancelled: 'danger', failed: 'danger', open: 'info', submitted: 'info', scheduled: 'info', new: 'info', 'in progress': 'warning', pending: 'warning', 'on hold': 'warning', hold: 'warning', 'pending approval': 'warning', draft: 'default', unassigned: 'default', shortlisted: 'purple', interview: 'purple', offer: 'teal', screening: 'orange', sourcing: 'orange', 'pre-offer': 'info', onboarding: 'teal' };
  function badge(status, color) {
    var c = color || SMAP[String(status || '').toLowerCase()] || 'default';
    return '<span class="custom-status ' + (c === 'default' ? 'status-default' : 'status-' + c) + '">' + esc(status || '-') + '</span>';
  }

  /* ---------- button (primereact Button) ---------- */
  function btn(label, o) {
    o = o || {}; var c = 'p-button p-component' + (o.outlined ? ' p-button-outlined' : '') + (o.text ? ' p-button-text' : '') + (o.danger ? ' p-button-danger' : '') + (o.secondary ? ' p-button-secondary' : '') + (o.sm ? ' p-button-sm' : '') + (o.rounded ? ' p-button-rounded' : '') + (!label ? ' p-button-icon-only' : '') + (o.cls ? ' ' + o.cls : '');
    return '<button type="' + (o.type || 'button') + '" class="' + c + '"' + (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.attrs ? ' ' + o.attrs : '') + '>' + (o.icon ? '<span class="p-button-icon p-c ' + (label ? 'p-button-icon-left ' : '') + 'pi pi-' + o.icon + '"></span>' : '') + (label ? '<span class="p-button-label p-c">' + esc(label) + '</span>' : '') + '</button>';
  }

  /* ---------- toast (primereact Toast) ---------- */
  function toast(sev, title, msg, life) {
    sev = sev === 'warn' ? 'warn' : (sev || 'info');
    var host = $('.p-toast'); if (!host) { host = document.createElement('div'); host.className = 'p-toast p-component p-toast-top-right'; host.style.cssText = 'z-index:3000;position:fixed'; document.body.appendChild(host); }
    var ic = { success: 'check', error: 'times-circle', warn: 'exclamation-triangle', info: 'info-circle' }[sev] || 'info-circle';
    var t = document.createElement('div'); t.className = 'p-toast-message p-toast-message-' + sev + ' p-toast-message-enter-done';
    t.innerHTML = '<div class="p-toast-message-content"><span class="p-toast-message-icon pi pi-' + ic + '"></span><div class="p-toast-message-text"><span class="p-toast-summary">' + esc(title) + '</span>' + (msg ? '<div class="p-toast-detail">' + esc(msg) + '</div>' : '') + '</div><div><button type="button" class="p-toast-icon-close p-link"><span class="p-toast-icon-close-icon pi pi-times"></span></button></div></div>';
    $('.p-toast-icon-close', t).onclick = function () { t.remove(); };
    host.appendChild(t); setTimeout(function () { t.remove(); }, life || 3200);
  }

  /* ---------- dialog (primereact Dialog): author markup is the real DOM, hidden until opened ---------- */
  function dialog(id) {
    var m = typeof id === 'string' ? document.getElementById(id) : id;
    return {
      el: m,
      open: function () { m.style.display = 'flex'; m.classList.add('p-component-overlay-enter'); document.body.classList.add('p-overflow-hidden'); },
      close: function () { m.style.display = 'none'; if (!$$('.p-dialog-mask').some(function (x) { return x.style.display === 'flex'; })) document.body.classList.remove('p-overflow-hidden'); }
    };
  }
  function dlgMarkup(id, title, body, o) {
    o = o || {}; return '<div class="p-dialog-mask p-component-overlay p-dialog-center" id="' + id + '" style="display:none"><div class="p-dialog p-component' + (o.cls ? ' ' + o.cls : '') + '" style="' + (o.style || 'width:50vw') + '" role="dialog"><div class="p-dialog-header"><span class="p-dialog-title">' + title + '</span><div class="p-dialog-header-icons"><button type="button" class="p-dialog-header-icon p-dialog-header-close p-link" data-close aria-label="Close"><span class="p-dialog-header-close-icon pi pi-times"></span></button></div></div><div class="p-dialog-content p-3">' + body + '</div></div></div>';
  }
  function confirmDialog(o) {
    var m = document.getElementById('ess-confirm');
    if (!m) {
      m = document.createElement('div'); m.id = 'ess-confirm'; m.className = 'p-dialog-mask p-component-overlay p-dialog-center'; m.style.display = 'none';
      m.innerHTML = '<div class="p-dialog p-component delete-confirmation-dialog" style="width:320px;border-radius:16px"><div class="p-dialog-content"><div class="delete-dialog-content"><div class="delete-icon-container"><svg xmlns="http://www.w3.org/2000/svg" class="delete-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div><h3 class="delete-title" id="cf-title"></h3><p class="delete-message" id="cf-msg"></p><div class="delete-actions mb-3"><button class="cancel-button" data-cf="no">Cancel</button><button class="confirm-button" data-cf="yes">Confirm</button></div></div></div></div>';
      document.body.appendChild(m);
    }
    $('#cf-title', m).textContent = o.title || 'Delete'; $('#cf-msg', m).textContent = o.message || 'Are you sure you want to delete?';
    var d = dialog(m); d.open();
    $('[data-cf=no]', m).onclick = function () { d.close(); o.onReject && o.onReject(); };
    $('[data-cf=yes]', m).onclick = function () { d.close(); o.onAccept && o.onAccept(); };
  }

  /* ---------- shell: top bar + sidebar (components/Topbar.tsx, Sidebar.tsx, navigation/MenuConfig.tsx) ---------- */
  var ACT = '#008B8B', DEF = '#303030';
  function img(n) { return function (a) { return '<img src="assets/app/menu-icons/' + n + '.svg" alt="" class="menu-icon ' + (a ? 'menu-icon--active' : 'menu-icon--inactive') + '">'; }; }
  function luI(n) { return function (a) { return lu(n, a ? ACT : DEF); }; }
  var X = function (t) { return { t: t, x: 1 }; };           // child not part of this reference -> toast
  var MENUS = {
    core: [
      { t: 'Home', href: 'index.html', ic: luI('home'), key: 'home' },
      { t: 'Employee Profile', href: 'employee-profile.html', ic: luI('user'), key: 'profile' },
      { t: 'Attendance Management', ic: luI('clip'), ch: [X('Daily Attendance'), X('Attendance Summary'), X('OT Details')] },
      { t: 'Leave Management', ic: luI('cal'), key: 'leave', ch: [{ t: 'Leave Request', href: 'leave-request.html', key: 'leave' }, X('Short Leave / OD Request'), X('Mispunch Request'), X('Shift Change Request'), X('Leave Details'), X('Leave Summary'), X('Leave Ledger')] },
      { t: 'Benefits/Claims', ic: luI('gift'), ch: [X('Leave Encashment'), X('Loan/Advance Request'), X('Loan/Advance Installment'), X('Loan/Advance Installment Reschedule'), X('Loan/Advance Repayment'), X('LTA Settlement')] },
      { t: 'Travel Management', ic: luI('plane'), ch: [X('Travel Dashboard'), X('Travel Request'), X('Guest House Request'), X('My Bookings & Itinerary'), X('My Expense Claims'), X('Travel Approvals Inbox')] },
      { t: 'Payroll', ic: luI('dollar'), ch: [X('Pay Slip'), X('Declaration'), X('Approvals')] },
      { t: 'Exit Management', ic: luI('exit'), ch: [X('My Exit Request'), X('My Tasks')] },
      { t: 'Approvals', ic: luI('pending'), ch: [X('My Approvals'), X('My Requests')] }
    ],
    ta: [
      { t: 'Dashboard', ic: img('menu-dashboard'), key: 'dashboard', ch: [{ t: 'Dashboard', href: 'ta-dashboard.html', key: 'dashboard' }, X('Workbench Overview'), X('Workspace Overview'), X('Recruitment Overview'), X('Hiring Analytics'), X('Onboarding')] },
      { t: 'Job Requisition', ic: img('menu-requisition'), key: 'requisitions', ch: [{ t: 'Creation', href: 'job-requisition-create.html', key: 'create' }, { t: 'Approval', href: 'job-requisitions.html', key: 'requisitions' }, X('Tracker')] },
      { t: 'Internal Hiring', ic: luI('users'), ch: [X('Requisition'), X('Internal Mobility')] },
      { t: 'Workbench', href: 'workbench.html', ic: img('menu-recruitment-workbench'), key: 'workbench' },
      { t: 'Workspace', href: 'workspace.html', ic: img('menu-recruiter-workspace'), key: 'workspace' },
      { t: 'Job Posting Tracker', ic: luI('clip'), x: 1 },
      { t: 'Onboarding', ic: luI('usercheck'), x: 1 },
      { t: 'Assigned Task', ic: luI('clipcheck'), x: 1 },
      { t: 'Candidates Pool', ic: img('menu-candidate-pool'), x: 1 },
      { t: 'Candidate Approval', ic: img('menu-candidate-approval'), x: 1 },
      { t: 'Interview', ic: img('menu-interview'), x: 1 },
      { t: 'Offer Approval', ic: img('menu-offer-approval'), x: 1 },
      { t: 'Appointment Letter', ic: img('menu-appointment-letter'), x: 1 },
      { t: 'Job Opportunity', ic: img('menu-job-opportunity'), x: 1 },
      { t: 'Assessment Evaluation', ic: luI('clip'), x: 1 }
    ]
  };
  var MODS = [['core', 'Core HR', 'Organization Design & Core HR', 'index.html'], ['pms', 'PMS', 'Performance Management System'], ['ee', 'EE', 'Employee Experience'], ['ta', 'TA', 'Talent Acquisition', 'ta-dashboard.html']];
  var MODICON = { core: lu('users', ACT), ta: lu('usercheck', ACT) };

  function shell(o) {
    var mod = o.module || 'core', page = o.page;
    // ---- top bar ----
    var strip = '<div class="gradient-strip">' + [1, 2, 3, 4, 5].map(function (i) { return '<div class="strip-section"></div>' + (i < 5 ? '<div class="strip-divider"></div>' : ''); }).join('') + '</div>';
    var navs = MODS.map(function (m) {
      var act = m[0] === mod, h = m[3] ? ' data-href="' + m[3] + '"' : ' data-soon="' + m[1] + '"';
      return '<div class="nav-item ' + (act ? 'active' : 'icon-only') + '"' + h + '>' + (act ? (MODICON[m[0]] || '') : '') + '<span class="nav-item-label">' + (act ? m[2] : m[1]) + '</span><span class="nav-item-label-mobile">' + m[1] + '</span></div>';
    }).join('');
    var top = '<header class="topbar-wrapper">' + strip + '<div class="app-header"><img src="assets/app/lmw-logo-B6Xm59AY.png" class="app-logo" alt="Company logo"><div class="header-nav">' + navs + '</div>' +
      '<div class="header-right"><div class="notification-icon" title="Notifications"><div class="nav-icon" title="Search" data-toast="info|Search|Global search overlay (Ctrl+K)"><svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="#303030" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></div></div>' +
      '<div class="notification-icon" title="Notifications"><div class="nav-icon" data-toast="info|Notifications|3 unread (mock)" style="position:relative"><svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="#303030" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg><span class="notification-badge">3</span></div></div>' +
      '<div class="user-profile" title="User Profile" id="ess-user"><div class="profile-image profile-image--placeholder" title="Anita Kulkarni">A</div><div class="user-info"><span class="user-name">Anita Kulkarni</span><span class="user-role">HR Manager</span></div><div class="profile-chevron">' + PI('angle-down') + '</div></div></div></div></header>';
    $('#ess-topbar').innerHTML = top;
    // profile overlay (OverlayPanel.profile-overlay)
    var ov = document.createElement('div'); ov.className = 'p-overlaypanel p-component profile-overlay'; ov.style.cssText = 'display:none;position:fixed;z-index:1100;top:64px;right:24px';
    ov.innerHTML = '<div class="p-overlaypanel-content"><div class="profile-container"><div class="profile-image-in profile-image-in--placeholder">A</div><div><div class="name-profile">Anita Kulkarni</div><span class="role-profile">HR Manager</span></div></div><div class="divider-profile"></div>' +
      [['user', 'My Profile', 'employee-profile.html'], ['cog', 'Settings'], ['question-circle', 'Help & Support'], ['sign-out', 'Log Out']].map(function (i) { return '<div class="item-container"' + (i[2] ? ' data-href="' + i[2] + '"' : ' data-toast="info|' + i[1] + '|Not part of this reference"') + '><i class="pi pi-' + i[0] + ' item-list-icon"></i><span class="item-text">' + i[1] + '</span></div>'; }).join('') + '</div>';
    document.body.appendChild(ov);
    $('#ess-user').addEventListener('click', function (e) { e.stopPropagation(); ov.style.display = ov.style.display === 'none' ? 'block' : 'none'; });
    document.addEventListener('click', function (e) { if (!ov.contains(e.target)) ov.style.display = 'none'; });

    // ---- sidebar ----
    var pinned = sessionStorage.getItem('ess-pinned') === '1';
    function item(it, active) {
      var hasCh = !!(it.ch && it.ch.length);
      var h = '<div class="sidebar-menu-entry"><div class="sidebar-item ' + (hasCh ? 'sidebar-item--parent ' : '') + (active ? 'active' : '') + '"' + (!hasCh ? (it.href ? ' data-href="' + it.href + '"' : ' data-soon="' + esc(it.t) + '"') : '') + '><span class="sidebar-item-icon">' + (it.ic ? it.ic(active) : '') + '</span><span class="sidebar-item-label">' + esc(it.t) + '</span>' + (hasCh ? '<i class="pi pi-angle-right sidebar-item-arrow" aria-hidden="true"></i>' : '') + '</div>';
      if (hasCh) h += '<div class="sidebar-flyout"><div class="sidebar-hover-menu"><div class="sidebar-hover-title">' + esc(it.t) + '</div>' + it.ch.map(function (c) { return '<div class="sidebar-hover-item ' + (c.key && c.key === page && c.href === (it.ch.filter(function (x) { return x.key === page; })[0] || {}).href ? 'active' : '') + '"' + (c.href ? ' data-href="' + c.href + '"' : ' data-soon="' + esc(c.t) + '"') + '>' + esc(c.t) + '</div>'; }).join('') + '</div></div>'; 
      return h + '</div>';
    }
    var menu = MENUS[mod] || MENUS.core;
    var side = '<aside class="sidebar ' + (pinned ? 'sidebar--pinned' : '') + '"><div class="sidebar-toggle-row"><button type="button" class="sidebar-toggle-btn" title="Keep menu open" aria-pressed="' + pinned + '"><span class="sidebar-item-icon"><i class="pi ' + (pinned ? 'pi-angle-double-left' : 'pi-angle-double-right') + '" aria-hidden="true"></i></span><span class="sidebar-toggle-label">Menu</span></button></div><nav class="sidebar-menu">' +
      menu.map(function (it) { return item(it, !!(page && (it.key === page || (it.ch || []).some(function (c) { return c.key === page; })))); }).join('') + '</nav><div class="sidebar-bottom"></div></aside>';
    var host = document.createElement('div'); host.innerHTML = side; var aside = host.firstChild; $('#ess-topbar').parentNode.insertBefore(aside, $('.app-content-shift'));
    var hoverPaused = false;
    function setPaused(v) { hoverPaused = v; aside.classList.toggle('sidebar--paused', v); }
    aside.addEventListener('mouseenter', function () { setPaused(false); }); aside.addEventListener('mouseleave', function () { setPaused(false); });
    $('.sidebar-toggle-btn', aside).addEventListener('click', function () {
      pinned = !pinned; sessionStorage.setItem('ess-pinned', pinned ? '1' : '0'); aside.classList.toggle('sidebar--pinned', pinned); setPaused(!pinned);
      var b = $('.sidebar-toggle-btn', aside); b.setAttribute('aria-pressed', pinned); $('.pi', b).className = 'pi ' + (pinned ? 'pi-angle-double-left' : 'pi-angle-double-right');
    });
    $$('.sidebar-menu-entry', aside).forEach(function (en) {
      en.addEventListener('mouseenter', function () { setPaused(false); var fl = $('.sidebar-flyout', en); if (!fl) return; var margin = 12, maxTop = window.innerHeight - fl.offsetHeight - margin; fl.style.top = Math.max(margin, Math.min(en.getBoundingClientRect().top, maxTop)) + 'px'; });
    });
  }
  document.addEventListener('click', function (e) {
    var h = e.target.closest('[data-href]'); if (h) { location.href = h.getAttribute('data-href'); return; }
    var s = e.target.closest('[data-soon]'); if (s) { toast('info', s.getAttribute('data-soon'), 'Not part of this UI reference'); return; }
    var op = e.target.closest('[data-open]'); if (op) { e.preventDefault(); dialog(op.getAttribute('data-open')).open(); }
    var cl = e.target.closest('[data-close]'); if (cl) { var m = cl.closest('.p-dialog-mask'); if (m) dialog(m).close(); }
    if (e.target.classList && e.target.classList.contains('p-dialog-mask')) dialog(e.target).close();
    var tg = e.target.closest('[data-toggle-panel]');
    if (tg) { var p = document.getElementById(tg.getAttribute('data-toggle-panel')); var was = p.style.display === 'block'; $$('.ref-panel').forEach(function (x) { x.style.display = 'none'; }); if (!was) p.style.display = 'block'; }
    else if (!e.target.closest('.ref-panel') && !e.target.closest('.p-datepicker') && !e.target.closest('.p-dropdown-panel') && !e.target.closest('.p-multiselect-panel')) $$('.ref-panel').forEach(function (x) { x.style.display = 'none'; });
    var tst = e.target.closest('[data-toast]'); if (tst) { var a = tst.getAttribute('data-toast').split('|'); toast(a[0], a[1], a[2]); }
    var acc = e.target.closest('.ref-acc-head'); if (acc) acc.closest('.ref-acc').classList.toggle('open');
    var cbx = e.target.closest('.p-checkbox'); if (cbx && !cbx.classList.contains('p-disabled')) { var bx = $('.p-checkbox-box', cbx), on = !bx.classList.contains('p-highlight'); bx.classList.toggle('p-highlight', on); cbx.classList.toggle('p-checkbox-checked', on); bx.innerHTML = on ? '<svg class="p-icon p-checkbox-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M4.86199 11.5948C4.78717 11.5923 4.71366 11.5745 4.64596 11.5426C4.57826 11.5107 4.51779 11.4652 4.46827 11.4091L0.753985 7.69483C0.683167 7.64891 0.623706 7.58751 0.580092 7.51525C0.536478 7.44299 0.509851 7.36177 0.502221 7.27771C0.49459 7.19366 0.506156 7.10897 0.536046 7.03004C0.565935 6.95111 0.613367 6.88 0.674759 6.82208C0.736151 6.76416 0.8099 6.72095 0.890436 6.69571C0.970973 6.67046 1.05619 6.66385 1.13966 6.67635C1.22313 6.68886 1.30266 6.72017 1.37226 6.76792L4.85763 10.2533L12.6213 2.4887C12.7155 2.4151 12.8305 2.37409 12.9494 2.37167C13.0684 2.36925 13.1848 2.40556 13.2819 2.47524C13.379 2.54492 13.4505 2.64423 13.4857 2.75815C13.5209 2.87207 13.5178 2.99449 13.4769 3.10652L5.25611 11.4091C5.20659 11.4652 5.14611 11.5107 5.07842 11.5426C5.01072 11.5745 4.93721 11.5923 4.86199 11.5948Z" fill="currentColor"/></svg>' : ''; }
    var rd = e.target.closest('.p-radiobutton'); if (rd) { $$('.p-radiobutton[data-radio="' + rd.getAttribute('data-radio') + '"] .p-radiobutton-box').forEach(function (b) { b.classList.remove('p-highlight'); }); $('.p-radiobutton-box', rd).classList.add('p-highlight'); }
    var sw = e.target.closest('.p-inputswitch'); if (sw && !sw.classList.contains('p-disabled') && !sw.closest('.column-toggle-item')) sw.classList.toggle('p-inputswitch-checked');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { $$('.p-dialog-mask').forEach(function (m) { if (m.style.display === 'flex') dialog(m).close(); }); closePanels(); } });

  /* ---------- floating overlay panels (dropdown, multiselect, calendar) ---------- */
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
    var root = document.createElement('div'); root.className = (multi ? 'p-multiselect' : 'p-dropdown') + ' p-component p-inputwrapper custom-input' + (clearable && !multi ? ' p-dropdown-clearable' : '') + (sel.disabled ? ' p-disabled' : '');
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
  function enhanceSelects(root) { $$('select[data-ess]', root).forEach(dropdown); }

  /* ---------- calendar (CalendarInputField -> primereact Calendar) ---------- */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var fmt = function (d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
  function parse(s) { var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; }
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function datepicker(input) {
    if (input._dp) return input._dp;
    var disabled = input.disabled, ph = input.getAttribute('placeholder') || 'dd/mm/yyyy';
    var wrap = document.createElement('span'); wrap.className = 'p-calendar p-component p-inputwrapper p-calendar-w-btn custom-input';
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
      if (disabled || input.disabled) return; st.v = parse(input.value) || st.v; st.mode = 'day';
      panel = document.createElement('div'); panel.className = 'p-datepicker p-component p-connected-overlay-enter-done'; panel.innerHTML = html(); showPanel(wrap, panel, false);
      panel.addEventListener('click', function (e) {
        var t = e.target.closest('[data-d],[data-m],[data-y],[data-yy],[data-mode]'); if (!t) return;
        if (t.hasAttribute('data-d')) { if (t.classList.contains('p-disabled')) return; var p = t.getAttribute('data-d').split('-'); return done(fmt(new Date(+p[0], +p[1] - 1, +p[2]))); }
        if (t.hasAttribute('data-mode')) st.mode = t.getAttribute('data-mode');
        else if (t.hasAttribute('data-yy')) { st.v = new Date(+t.getAttribute('data-yy'), st.v.getMonth(), 1); st.mode = 'month'; }
        else if (t.hasAttribute('data-y')) st.v = new Date(st.v.getFullYear() + +t.getAttribute('data-y'), st.v.getMonth(), 1);
        else { var a = t.getAttribute('data-m'); if (a === '-1' || a === '+1') st.v = new Date(st.v.getFullYear(), st.v.getMonth() + (+a), 1); else { st.v = new Date(st.v.getFullYear(), +a, 1); st.mode = 'day'; } }
        panel.innerHTML = html();
      });
    }
    wrap.addEventListener('click', function (e) { if (e.target.closest('input,button')) { if (openPanel && openPanel.anchor === wrap) closePanels(); else open(); } });
    input._dp = { open: open }; return input._dp;
  }
  function enhanceDates(root) { $$('input[data-date]', root).forEach(datepicker); }

  /* ---------- tabs ---------- */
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
  var SORT = '<svg class="p-icon p-sortable-column-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5.64515 3.61291C5.47353 3.61291 5.30192 3.54968 5.16644 3.4142L3.38708 1.63484L1.60773 3.4142C1.34579 3.67613 0.912244 3.67613 0.650309 3.4142C0.388373 3.15226 0.388373 2.71871 0.650309 2.45678L2.90837 0.198712C3.17031 -0.0632236 3.60386 -0.0632236 3.86579 0.198712L6.12385 2.45678C6.38579 2.71871 6.38579 3.15226 6.12385 3.4142C5.98837 3.54968 5.81676 3.61291 5.64515 3.61291Z" fill="currentColor"/><path d="M8.35484 13.0004C8.18322 13.0004 8.01161 12.9372 7.87613 12.8017L5.61806 10.5436C5.35613 10.2817 5.35613 9.84813 5.61806 9.5862C5.88 9.32426 6.31355 9.32426 6.57548 9.5862L8.35484 11.3656L10.1342 9.5862C10.3961 9.32426 10.8297 9.32426 11.0916 9.5862C11.3535 9.84813 11.3535 10.2817 11.0916 10.5436L8.83355 12.8017C8.69807 12.9372 8.52645 13.0004 8.35484 13.0004Z" fill="currentColor"/></svg>';
  function table(el, o) {
    var st = { q: '', sort: null, dir: 1, page: 0, size: o.pageSize || 10, rows: o.rows.slice(), filter: null, hidden: {}, expanded: {} }, cols = o.columns;
    var header = '';
    var searchHtml = o.search === false ? '' : '<div class="col-12 col-sm-6 col-md-4" style="max-width:320px"><div class="col-12 w-100 d-flex align-items-center gap-3"><form class="flex-grow-1" onsubmit="return false"><div class="_searchContainer_10iqu_1"><svg class="_searchIcon_10iqu_17" stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" height="1em" width="1em"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><input class="_searchInput_10iqu_23" placeholder="' + esc(o.searchPlaceholder || 'Search...') + '" autocomplete="off" data-q></div></form></div></div>';
    var colId = 'col-' + uid();
    var chooser = o.columnChooser ? '<div class="column-toggle-wrapper" style="flex-shrink:0;position:relative"><button class="column-toggle-btn is-icon-only" type="button" title="Show/Hide Columns" data-toggle-panel="' + colId + '"><i class="pi pi-table" style="font-size:17px"></i></button><div class="column-toggle-panel ref-panel" id="' + colId + '" style="display:none"><div class="column-toggle-list">' + cols.map(function (c, i) { return '<div class="column-toggle-item' + (c.locked ? ' is-required' : '') + '" data-col="' + i + '"><div class="p-inputswitch p-component p-inputswitch-checked' + (c.locked ? ' p-disabled' : '') + '"><input type="checkbox" class="p-inputswitch-input" role="switch" checked><span class="p-inputswitch-slider"></span></div><label class="column-toggle-label">' + esc(c.header) + '</label></div>'; }).join('') + '</div></div></div>' : '';
    el.innerHTML = '<div class="custom-table-wrapper"><div style="position:relative"><div class="custom-table-header-container" style="margin-bottom:12px"><div style="display:flex;align-items:center;gap:8px;width:100%;padding-top:8px"><div class="wst-table-header d-flex align-items-center justify-content-between flex-grow-1 gap-3 pe-2 py-1">' + searchHtml + '</div><div style="display:flex;align-items:center;gap:8px;flex-shrink:0;margin-left:auto">' + (o.toolbar || '') + chooser + '</div></div></div><div data-tbl></div><div data-pg></div></div></div>';
    var q = $('[data-q]', el); if (q) q.addEventListener('input', function () { st.q = q.value.toLowerCase(); st.page = 0; draw(); });
    $$('.column-toggle-item', el).forEach(function (it) { it.addEventListener('click', function (e) { e.stopPropagation(); var i = it.getAttribute('data-col'); if (cols[i].locked) return; st.hidden[i] = !st.hidden[i]; var sw = $('.p-inputswitch', it); sw.classList.toggle('p-inputswitch-checked', !st.hidden[i]); draw(); }); });
    function data() {
      var r = st.rows.filter(function (row) { if (st.filter && !st.filter(row)) return false; if (!st.q) return true; return cols.some(function (c) { return String(row[c.field] == null ? '' : row[c.field]).toLowerCase().indexOf(st.q) > -1; }); });
      if (st.sort) { var f = st.sort; r.sort(function (a, b) { var x = a[f], y = b[f]; if (typeof x === 'number' && typeof y === 'number') return (x - y) * st.dir; return String(x).localeCompare(String(y), undefined, { numeric: true }) * st.dir; }); }
      return r;
    }
    function draw() {
      var vc = cols.filter(function (c, i) { return !st.hidden[i]; }), r = data(), pages = Math.max(1, Math.ceil(r.length / st.size)); if (st.page >= pages) st.page = pages - 1;
      var slice = o.paginate === false ? r : r.slice(st.page * st.size, st.page * st.size + st.size), ncol = vc.length + (o.expand ? 1 : 0);
      var th = (o.expand ? '<th style="width:3rem"></th>' : '') + vc.map(function (c) { var sortable = c.sortable !== false && c.field !== 'action', s = st.sort === c.field; return '<th class="' + (sortable ? 'p-sortable-column' : '') + (s ? ' p-highlight' : '') + '" data-f="' + c.field + '" style="' + (c.width ? 'width:' + c.width : '') + '"><div class="p-column-header-content"><span class="p-column-title">' + esc(c.header) + '</span>' + (sortable ? '<span class="p-sortable-column-icon">' + SORT + '</span>' : '') + '</div></th>'; }).join('');
      var body = slice.length ? slice.map(function (row, ri) {
        var key = row.id != null ? row.id : ri, exp = o.expand && st.expanded[key];
        var tr = '<tr data-id="' + esc(key) + '">' + (o.expand ? '<td><button type="button" class="p-row-toggler p-link" data-exp="' + esc(key) + '" aria-expanded="' + !!exp + '"><svg class="p-icon p-row-toggler-icon" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="' + (exp ? 'M7.01744 10.398C6.91269 10.3985 6.8089 10.378 6.71215 10.3379C6.61542 10.2977 6.52766 10.2386 6.45405 10.1641L1.13907 4.84913C1.03306 4.69404 0.985221 4.5065 1.00399 4.31958C1.02276 4.13266 1.10693 3.95838 1.24166 3.82747C1.37639 3.69655 1.55301 3.61742 1.74039 3.60402C1.92777 3.59062 2.11386 3.64382 2.26584 3.75424L7.01744 8.47394L11.769 3.75424C11.9189 3.65709 12.097 3.61306 12.2748 3.62921C12.4527 3.64535 12.6199 3.72073 12.7498 3.84328C12.8797 3.96582 12.9647 4.12842 12.9912 4.30502C13.0177 4.48162 12.9841 4.662 12.8958 4.81724L7.58083 10.1322C7.50996 10.2125 7.42344 10.2775 7.32656 10.3232C7.22968 10.3689 7.12449 10.3944 7.01744 10.398Z' : 'M4.38708 13C4.28408 13.0005 4.18203 12.9804 4.08691 12.9409C3.99178 12.9014 3.9055 12.8433 3.83313 12.7701C3.68634 12.6231 3.60388 12.4238 3.60388 12.2161C3.60388 12.0084 3.68634 11.8091 3.83313 11.6622L8.50507 6.99022L3.83313 2.31827C3.69467 2.16968 3.61928 1.97313 3.62287 1.77005C3.62645 1.56698 3.70872 1.37322 3.85234 1.22959C3.99596 1.08597 4.18972 1.00371 4.3928 1.00012C4.59588 0.996539 4.79242 1.07192 4.94102 1.21039L10.1669 6.43628C10.3137 6.58325 10.3962 6.78249 10.3962 6.99022C10.3962 7.19795 10.3137 7.39718 10.1669 7.54416L4.94102 12.7701C4.86865 12.8433 4.78237 12.9014 4.68724 12.9409C4.59212 12.9804 4.49007 13.0005 4.38708 13Z') + '" fill="currentColor"/></svg></button></td>' : '') + vc.map(function (c) { return '<td' + (c.align === 'left' ? ' style="text-align:left"' : '') + '>' + (c.body ? c.body(row) : esc(row[c.field])) + '</td>'; }).join('') + '</tr>';
        if (exp) tr += '<tr class="p-datatable-row-expansion"><td colspan="' + ncol + '">' + o.expand(row) + '</td></tr>';
        return tr;
      }).join('') : '<tr class="p-datatable-emptymessage"><td colspan="' + ncol + '"><div class="no-data-container"><i class="pi pi-inbox no-data-icon" style="font-size:2rem;color:#98A2B3"></i><div>' + esc(o.emptyMessage || 'No records found.') + '</div></div></td></tr>';
      $('[data-tbl]', el).innerHTML = '<div class="p-datatable p-component p-datatable-responsive-scroll custom-data-table ' + (o.cls || '') + '"><div class="p-datatable-wrapper"><table class="p-datatable-table" role="table"><thead class="p-datatable-thead"><tr>' + th + '</tr></thead><tbody class="p-datatable-tbody">' + body + '</tbody></table></div></div>';
      var pg = ''; var from = r.length ? st.page * st.size + 1 : 0, to = Math.min(r.length, (st.page + 1) * st.size);
      if (o.paginate !== false && r.length > st.size) {
        var pp = ''; for (var i = 0; i < pages; i++) pp += '<button type="button" class="p-paginator-page p-paginator-element p-link ' + (i === st.page ? 'p-highlight' : '') + '" data-p="' + i + '">' + (i + 1) + '</button>';
        pg = '<div class="_custom-paginator_pgeop_1"><div class="p-paginator p-component"><div class="p-paginator-left-content"><div style="display:flex;align-items:center;gap:1.5rem;padding-left:.5rem"><div style="font-size:13px;font-weight:600;color:#6c757d">Showing <span style="color:#212529;font-weight:700">' + from + '</span> to <span style="color:#212529;font-weight:700">' + to + '</span> of <span style="color:#212529;font-weight:700">' + r.length + '</span> ' + esc(o.countLabel || 'Records') + '</div></div></div>' +
          '<button type="button" class="p-paginator-first p-paginator-element p-link" data-p="0"' + (st.page === 0 ? ' disabled' : '') + '><i class="pi pi-angle-double-left"></i></button><button type="button" class="p-paginator-prev p-paginator-element p-link" data-p="' + (st.page - 1) + '"' + (st.page === 0 ? ' disabled' : '') + '>' + SVG.chevleft + '</button><span class="p-paginator-pages">' + pp + '</span><button type="button" class="p-paginator-next p-paginator-element p-link" data-p="' + (st.page + 1) + '"' + (st.page >= pages - 1 ? ' disabled' : '') + '>' + SVG.chevright + '</button><button type="button" class="p-paginator-last p-paginator-element p-link" data-p="' + (pages - 1) + '"' + (st.page >= pages - 1 ? ' disabled' : '') + '><i class="pi pi-angle-double-right"></i></button></div></div>';
      }
      $('[data-pg]', el).innerHTML = pg;
      var cnt = $('[data-count]', el); if (cnt) cnt.textContent = r.length;
      if (o.onDraw) o.onDraw(el, slice, r.length);
    }
    el.addEventListener('click', function (e) {
      var th = e.target.closest('th.p-sortable-column'); if (th) { var f = th.getAttribute('data-f'); if (st.sort === f) st.dir = -st.dir; else { st.sort = f; st.dir = 1; } draw(); return; }
      var p = e.target.closest('[data-p]'); if (p && !p.disabled) { st.page = +p.getAttribute('data-p'); draw(); return; }
      var x = e.target.closest('[data-exp]'); if (x) { var k = x.getAttribute('data-exp'); st.expanded[k] = !st.expanded[k]; draw(); return; }
      var a = e.target.closest('[data-act]'); if (a && o.onAction) { var tr = a.closest('tr[data-id]'); var row = st.rows.filter(function (r) { return String(r.id) === tr.getAttribute('data-id'); })[0]; e.stopPropagation(); o.onAction(a.getAttribute('data-act'), row, a); }
    });
    draw();
    return { setRows: function (r) { st.rows = r.slice(); st.page = 0; draw(); }, setFilter: function (f) { st.filter = f; st.page = 0; draw(); }, redraw: draw, count: function () { return data().length; }, state: st };
  }

  /* ---------- breadcrumb (BreadcrumbHeader / primereact BreadCrumb) ---------- */
  function breadcrumb(items) {
    return '<nav class="p-breadcrumb p-component custom-breadcrumb mt-05" aria-label="Breadcrumb"><ul class="p-breadcrumb-list">' + items.map(function (c, i) { return (i ? '<li class="p-breadcrumb-chevron">' + SVG.chevright + '</li>' : '') + '<li class=""><a ' + (c.href ? 'href="' + c.href + '" ' : '') + 'class="p-menuitem-link"><span class="p-menuitem-text">' + esc(c.label) + '</span></a></li>'; }).join('') + '</ul></nav>';
  }
  function validate(form) {
    var ok = true;
    $$('[data-field]', form).forEach(function (f) {
      var inp = $('[required]', f), er = $('small.p-error', f); if (er) er.remove();
      $$('.custom-input', f).forEach(function (x) { x.classList.remove('p-invalid'); });
      if (inp && !String(inp.value).trim()) { ok = false; $$('.custom-input', f).forEach(function (x) { x.classList.add('p-invalid'); }); f.insertAdjacentHTML('beforeend', '<small class="p-error">This field is required</small>'); }
    });
    return ok;
  }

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

  document.addEventListener('DOMContentLoaded', function () {
    enhanceSelects(document); enhanceDates(document); $$('[data-tabs]').forEach(tabs);
    $$('[data-file-drop]').forEach(function (d) { var inp = $('input[type=file]', d), list = $('.ref-file-list', d.parentNode); d.addEventListener('click', function () { inp.click(); }); inp.addEventListener('change', function () { list.innerHTML = Array.prototype.map.call(inp.files, function (f) { return '<span class="ref-chip">' + esc(f.name) + '</span>'; }).join(''); }); });
  });
  window.ESS = { $: $, $$: $$, esc: esc, PI: PI, SVG: SVG, badge: badge, btn: btn, toast: toast, dialog: dialog, dlgMarkup: dlgMarkup, confirm: confirmDialog, shell: shell, tabs: tabs, tabview: tabview, dropdown: dropdown, enhanceSelects: enhanceSelects, datepicker: datepicker, enhanceDates: enhanceDates, table: table, breadcrumb: breadcrumb, charts: charts, validate: validate, fmtDate: fmt, parseDate: parse, iso: iso };
})();
