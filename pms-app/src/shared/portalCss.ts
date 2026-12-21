/* =====================================================================
   Per-portal stylesheets.
   ESS and ERP are two different real applications with two different
   compiled CSS bundles (different PrimeReact theme, Bootstrap build, fonts
   and global rules). Loading both at once breaks both, so each tab enables
   exactly one set; the other set stays in <head> with media="not all".
   - ESS set: same order as ess-ui-reference (app CSS, then Bootstrap).
   - ERP set: same order as erp-ui-reference/CLAUDE.md "Load order"
     (PrimeReact core CSS is injected at runtime by PrimeReact itself).
   - pms.css (shared, pms- prefixed) always loads last; pms-erp.css only for ERP.
   ===================================================================== */
export type CssPortal = 'ESS' | 'ERP'

const SETS: Record<CssPortal, string[]> = {
  ESS: ['/ess/app/style.css', '/ess/app/bootstrap.min.css'],
  ERP: [
    '/erp/app/vendor.css',
    '/erp/app/prime-vendor.css',
    '/erp/app/bootstrap-vendor.css',
    '/erp/app/index.css',
    '/erp/app/app-delta.css',
  ],
}
const SHARED = ['/pms.css']
const EXTRA: Record<CssPortal, string[]> = { ESS: [], ERP: ['/pms-erp.css'] }

let current: CssPortal | null = null

function link(href: string): HTMLLinkElement {
  let l = document.head.querySelector<HTMLLinkElement>(`link[data-pms-css="${href}"]`)
  if (!l) {
    l = document.createElement('link')
    l.rel = 'stylesheet'
    l.href = href
    l.dataset.pmsCss = href
    document.head.appendChild(l)
  }
  return l
}

/** Enable the stylesheet set of one portal (idempotent). */
export function applyPortalCss(p: CssPortal) {
  if (current === p) return
  current = p
  // create in cascade order: portal set, shared, portal extras
  const order = [...SETS.ESS, ...SETS.ERP, ...SHARED, ...EXTRA.ESS, ...EXTRA.ERP]
  order.forEach(link)
  const on = new Set([...SETS[p], ...SHARED, ...EXTRA[p]])
  // Toggle with `media`, not `disabled`: Chrome ignores `link.disabled = true` set before the
  // sheet has loaded (it comes up enabled), which leaked ERP CSS into ESS on a cold start.
  order.forEach((href) => { link(href).media = on.has(href) ? 'all' : 'not all' })
  document.body.classList.toggle('theme-light-cyan', p === 'ERP')
  document.documentElement.dataset.portal = p
}

/** Portal implied by a hash route, used before React renders (no flash of wrong styles). */
export const portalFromHash = (hash: string): CssPortal => (hash.startsWith('#/erp') ? 'ERP' : 'ESS')
