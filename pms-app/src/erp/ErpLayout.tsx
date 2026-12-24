import { useLayoutEffect, useMemo } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ErpShell, type ErpMenuItem } from './shell/ErpShell'
import { useSession } from '../store/session'
import { useCurrentUser } from '../store/hooks'
import { useDb } from '../store/db'
import { can, erpPersonaOf } from '../domain/admin'
import { isSuperAdmin } from '../domain/model'
import type { PermFeature } from '../domain/types'
import { applyPortalCss } from '../shared/portalCss'
import { Empty } from './ui/kit'

/* ERP menu (High-Level UI Design §5.1). Items the persona cannot view are hidden. */
const MENU: (ErpMenuItem & { perm?: PermFeature; childPerm?: PermFeature[] })[] = [
  { name: 'Dashboard', icon: 'dashboard', link: '/erp/dashboard' },
  { name: 'Personas & Access', icon: 'personas', link: '/erp/personas', perm: 'PERSONAS' },
  {
    name: 'Cycle Setup', icon: 'cycle', childPerm: ['CYCLE', 'TRACKER'], children: [
      { name: 'Performance Cycles', link: '/erp/cycles' },
      { name: 'Cycle Tracker', link: '/erp/tracker' },
    ],
  },
  {
    name: 'Year-End Review', icon: 'review', childPerm: ['REVIEW', 'CALIBRATION', 'APPEALS'], children: [
      { name: 'Review Tracker & Release', link: '/erp/review' },
      { name: 'Calibration', link: '/erp/calibration' },
      { name: 'Appeals', link: '/erp/appeals' },
    ],
  },
  {
    name: 'Compensation', icon: 'comp', childPerm: ['COMP_SETUP', 'COMP_APPROVE', 'COMP_LETTERS'], children: [
      { name: 'Compensation Set-up', link: '/erp/comp/setup' },
      { name: 'Approvals & Budget', link: '/erp/comp/approvals' },
      { name: 'Letters & Payroll', link: '/erp/comp/letters' },
    ],
  },
  { name: 'Goal Library', icon: 'library', link: '/erp/library', perm: 'LIBRARY' },
  {
    name: 'Masters', icon: 'masters', perm: 'MASTERS', children: [
      { name: 'Unit of Measure', link: '/erp/masters/uom' },
      { name: 'Target Direction', link: '/erp/masters/direction' },
      { name: 'Goal Category', link: '/erp/masters/category' },
      { name: 'Rating Criteria', link: '/erp/masters/rating' },
      { name: 'Competencies', link: '/erp/masters/competency' },
    ],
  },
  {
    name: 'Admin Configuration', icon: 'config', perm: 'CONFIG', children: [
      { name: 'Goal Rules', link: '/erp/config/goalRules' },
      { name: 'Approval Workflow', link: '/erp/config/approval' },
      { name: 'Check-ins & Mid-year', link: '/erp/config/checkins' },
      { name: 'Review Template', link: '/erp/config/reviewTemplate' },
      { name: 'Calibration & Release', link: '/erp/config/calibration' },
      { name: 'Compensation Link', link: '/erp/config/compensation' },
      { name: 'Notifications & Templates', link: '/erp/config/notifications' },
      { name: 'Instructions & Help', link: '/erp/config/instructions' },
      { name: 'Audit Log', link: '/erp/audit' },
    ],
  },
]

/* The Product Owner (super admin) sets product-level settings only; the client's admins configure the rest. */
const SUPER_MENU: ErpMenuItem[] = [{ name: 'PMS Model', icon: 'model', link: '/erp/model' }]

const ROUTE_PERM: [string, PermFeature][] = [
  ['/erp/personas', 'PERSONAS'], ['/erp/cycles', 'CYCLE'], ['/erp/tracker', 'TRACKER'], ['/erp/library', 'LIBRARY'],
  ['/erp/masters', 'MASTERS'], ['/erp/config', 'CONFIG'], ['/erp/audit', 'CONFIG'],
  ['/erp/review', 'REVIEW'], ['/erp/calibration', 'CALIBRATION'], ['/erp/appeals', 'APPEALS'],
  ['/erp/comp/setup', 'COMP_SETUP'], ['/erp/comp/approvals', 'COMP_APPROVE'], ['/erp/comp/letters', 'COMP_LETTERS'],
]

export function ErpLayout() {
  const portal = useSession((s) => s.portal)
  const user = useCurrentUser()
  const db = useDb()
  const superAdmin = isSuperAdmin(user?.id)
  const allowed = portal === 'ERP' && !!user && (superAdmin || !!erpPersonaOf(db, user.id))
  useLayoutEffect(() => { if (allowed) applyPortalCss('ERP') }, [allowed])
  const loc = useLocation()
  const menu = useMemo(() => MENU.flatMap((m) => {
    if (m.perm && !can(db, user?.id, m.perm)) return []
    if (m.childPerm) {
      const children = m.children!.filter((_, i) => can(db, user?.id, m.childPerm![i]!))
      return children.length ? [{ ...m, children }] : []
    }
    return [m]
  }), [db, user?.id])

  if (!allowed) return <Navigate to="/?portal=ERP" replace />
  const onModel = loc.pathname.startsWith('/erp/model')
  if (superAdmin) {
    if (!onModel) return <Navigate to="/erp/model" replace />
    return <ErpShell menu={SUPER_MENU}><Outlet /></ErpShell>
  }
  if (onModel) {
    return (
      <ErpShell menu={menu}>
        <Empty icon="pi-lock" title="No access">The PMS model is set by the Product Owner only.</Empty>
      </ErpShell>
    )
  }
  const need = ROUTE_PERM.find(([p]) => loc.pathname.startsWith(p))
  const blocked = need && !can(db, user.id, need[1])
  return (
    <ErpShell menu={menu}>
      {blocked ? (
        <Empty icon="pi-lock" title="No access">Your persona cannot view this screen. A PMS Admin can grant access in Personas & Access.</Empty>
      ) : (
        <Outlet />
      )}
    </ErpShell>
  )
}
