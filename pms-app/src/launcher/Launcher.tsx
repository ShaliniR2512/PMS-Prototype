/* Startup screen: choose the application (ERP / ESS), then the persona to act as. */
import { isSuperAdmin, PRODUCT_OWNER } from '../domain/model'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { applyPortalCss } from '../shared/portalCss'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useDb } from '../store/db'
import { useSession, type Portal } from '../store/session'
import { activeCycleOf, personasOf, PERSONA_LABEL } from '../store/hooks'
import { SHEET_STATUS_LABEL } from '../shared/components/StatusBadge'
import { Avatar } from '../shared/pms/widgets'
import type { Db, Employee } from '../domain/types'

function scenarioHint(db: Db, e: Employee): string | null {
  const c = activeCycleOf(db)
  const s = c && db.sheets.find((x) => x.cycleId === c.id && x.employeeId === e.id)
  const waiting = c ? db.sheets.filter((x) => x.cycleId === c.id && ((x.status === 'PENDING_APPROVAL' && x.approverId === e.id) || (x.status === 'PENDING_L2' && x.l2ApproverId === e.id))).length : 0
  const sugg = db.suggestions.filter((x) => x.toEmployeeId === e.id && x.status === 'PENDING').length
  const bits: string[] = []
  if (waiting) bits.push(`${waiting} sheet(s) to approve`)
  if (s) bits.push(`My sheet: ${SHEET_STATUS_LABEL[s.status]}`)
  else if (c) bits.push('Not eligible in current cycle')
  if (sugg) bits.push(`${sugg} suggestion(s)`)
  return bits.join(' · ') || null
}

export function Launcher() {
  useLayoutEffect(() => applyPortalCss('ESS'), [])
  const db = useDb()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { signIn, portal: lastPortal } = useSession()
  const [portal, setPortal] = useState<Portal | null>((params.get('portal') as Portal) || lastPortal || null)
  const [q, setQ] = useState('')
  const qp = params.get('portal') as Portal | null
  useEffect(() => { if (qp === 'ERP' || qp === 'ESS') setPortal(qp) }, [qp])

  const people = useMemo(() => {
    const list = portal === 'ERP'
      ? [PRODUCT_OWNER, ...db.employees.filter((e) => db.pmsAdmins.includes(e.id) || db.hrbps.some((h) => h.employeeId === e.id))]
      : db.employees
    const s = q.toLowerCase()
    return list.filter((e) => !s || `${e.name} ${e.designation} ${e.department}`.toLowerCase().includes(s))
  }, [db, portal, q])

  const go = (id: string) => {
    signIn(portal!, id)
    nav(portal === 'ERP' ? '/erp/dashboard' : '/ess/my-goals')
  }

  return (
    <div className="pms-launch">
      <div className="topbar-wrapper pms-launch__strip">
        <div className="gradient-strip">
          {[1, 2, 3, 4, 5].map((i) => <span key={i} style={{ display: 'contents' }}><div className="strip-section" />{i < 5 && <div className="strip-divider" />}</span>)}
        </div>
      </div>
      <div className="pms-launch__inner">
        <div className="pms-launch__brand">
          <img src="/ess/app/lmw-logo-B6Xm59AY.png" alt="logo" height={40} />
          <div>
            <h1>Performance Management System</h1>
            <p>Prototype · Goal Setting, Check-in & Year-End Review</p>
          </div>
        </div>

        <h2 className="pms-launch__step"><span>1</span> Choose the application</h2>
        <div className="pms-launch__portals">
          {([
            ['ERP', 'ERP · Admin Settings', 'Cycles, phases, goal library, masters and admin configuration. For the Product Owner, PMS Admin and HRBP.', 'cog'],
            ['ESS', 'ESS · Employee Self Service', 'My Goals and My Team Goals: set goals, approve, check in and review. For employees and managers.', 'user'],
          ] as const).map(([k, t, d, ic]) => (
            <button key={k} type="button" className={`pms-portal ${portal === k ? 'is-selected' : ''}`} onClick={() => setPortal(k)}>
              <span className="pms-portal__icon"><i className={`pi pi-${ic}`} /></span>
              <span className="pms-portal__title">{t}</span>
              <span className="pms-portal__desc">{d}</span>
              {portal === k && <i className="pi pi-check-circle pms-portal__tick" />}
            </button>
          ))}
        </div>

        {portal && (
          <>
            <h2 className="pms-launch__step"><span>2</span> Sign in as</h2>
            <p className="pms-hint">
              {portal === 'ERP'
                ? 'ERP users are the Product Owner (super admin: sets the PMS model), the PMS Admin and the HR Business Partner.'
                : 'Every employee from the mock Core HR org. Managers also see My Team Goals. Tip: open a second tab and sign in as the manager to test approvals.'}
            </p>
            <div className="_searchContainer_10iqu_1 mb-3" style={{ maxWidth: 360 }}>
              <svg className="_searchIcon_10iqu_17" stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" height="1em" width="1em"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
              <input className="_searchInput_10iqu_23" placeholder="Search people..." value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="pms-people">
              {people.map((e) => {
                const ps = isSuperAdmin(e.id) ? [] : personasOf(db, e.id)
                const hint = portal === 'ESS' ? scenarioHint(db, e) : null
                return (
                  <button type="button" key={e.id} className="pms-person" onClick={() => go(e.id)}>
                    <Avatar name={e.name} size={40} />
                    <span className="pms-person__body">
                      <span className="pms-person__name">{e.name}</span>
                      <span className="pms-person__meta">{isSuperAdmin(e.id) ? 'Product vendor · not a client employee' : `${e.designation} · ${e.department} · ${e.grade}`}</span>
                      <span className="pms-person__tags">
                        {isSuperAdmin(e.id) && <span className="pms-tag pms-tag--super_admin">Super Admin</span>}
                        {ps.filter((p) => portal === 'ERP' ? p === 'PMS_ADMIN' || p === 'HRBP' : p !== 'PMS_ADMIN' && p !== 'HRBP').map((p) => (
                          <span key={p} className={`pms-tag pms-tag--${p.toLowerCase()}`}>{PERSONA_LABEL[p]}</span>
                        ))}
                      </span>
                      {hint && <span className="pms-person__hint">{hint}</span>}
                    </span>
                    <i className="pi pi-arrow-right" />
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
