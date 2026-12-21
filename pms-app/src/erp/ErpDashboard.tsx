/* ERP › Dashboard (§5.2): active cycle, KPI tiles, alerts, quick actions, set-up checklist. */
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { activeCycleOf } from '../store/hooks'
import { daysLeft, PHASE_LABEL } from '../domain/admin'
import type { PhaseKey } from '../domain/types'
import { eligibleEmployees, todayISO } from '../domain/workflow'
import { daysBetween, fmtDate } from '../domain/utils'
import { useErp } from './useErp'
import { Badge, Guide, PrimaryBtn } from './ui/kit'
import { CYCLE_BADGE } from './cycles/CyclesPage'
import { CompDashboard, ReviewWidget } from './DashboardPart2'

export function ErpDashboard() {
  const { persona } = useErp()
  if (persona === 'CB' || persona === 'FINANCE') return <div className="dashboard-container"><h3 className="mb-3 pms-erp-dash-title">Compensation Dashboard</h3><CompDashboard /></div>
  return <PmsDashboard />
}

function PmsDashboard() {
  const { db, me, can, inScope, population, persona } = useErp()
  const nav = useNavigate()
  const cycle = activeCycleOf(db)
  const sheets = useMemo(() => (cycle ? db.sheets.filter((s) => s.cycleId === cycle.id && inScope(db.employees.find((e) => e.id === s.employeeId))) : []), [db, cycle, inScope])
  const n = (st: string[]) => sheets.filter((s) => st.includes(s.status)).length
  const today = todayISO(db)

  const kpis: [string, number, string, string][] = [
    ['Eligible employees', sheets.length, '', '#008B8B'],
    ['Not Started', n(['NOT_STARTED']), 'ns', '#667085'],
    ['Draft', n(['DRAFT', 'CHANGE_REQUESTED']), 'dr', '#3538CD'],
    ['Pending Approval', n(['PENDING_APPROVAL', 'PENDING_L2']), 'pe', '#B54708'],
    ['Sent Back', n(['SENT_BACK']), 'sb', '#B42318'],
    ['Approved', n(['APPROVED', 'APPROVED_EDITED']), 'ap', '#027A48'],
  ]

  const esc = db.config.notifications.escalationDays
  const overdue = sheets.filter((s) => ['PENDING_APPROVAL', 'PENDING_L2'].includes(s.status) && s.submittedOn && daysBetween(s.submittedOn.slice(0, 10), today) > esc)
  const noMgr = cycle ? eligibleEmployees(db, cycle).filter((e) => !e.managerId && inScope(e)) : []
  const inactiveLinked = cycle && cycle.libraryMode === 'SELECTED' ? db.library.filter((l) => !l.active && cycle.libraryGoalIds.includes(l.id)) : []
  const reopenReqs = db.notifications.filter((x) => x.toEmployeeId === me.id && !x.read && x.title.toLowerCase().includes('update') && x.message.includes('reopen requested'))
  const gs = cycle?.phases.GOAL_SETTING
  const left = daysLeft(db, gs?.status === 'ACTIVE' ? gs.end : null)

  const draftCycle = db.cycles.find((c) => c.status === 'DRAFT')
  const checklist: [string, boolean, string][] = [
    ['Masters', db.uoms.some((u) => u.active) && db.directions.some((d) => d.active) && db.categories.some((c) => c.active) && db.ratingScales.some((r) => r.active), '/erp/masters/uom'],
    ['Goal Library', db.library.some((l) => l.active), '/erp/library'],
    ['Cycle details', !!cycle, cycle ? `/erp/cycles/${cycle.id}` : '/erp/cycles'],
    ['Eligibility', !!cycle && eligibleEmployees(db, cycle).length > 0, cycle ? `/erp/cycles/${cycle.id}` : '/erp/cycles'],
    ['Rules', !!cycle, cycle ? `/erp/cycles/${cycle.id}` : '/erp/cycles'],
    ['Launch', gs?.status !== undefined && gs.status !== 'NOT_STARTED', cycle ? `/erp/cycles/${cycle.id}` : '/erp/cycles'],
  ]

  return (
    <div className="dashboard-container">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3 className="mb-0 pms-erp-dash-title">PMS Dashboard</h3>
        <div className="d-flex gap-2">
          {can('CYCLE', 'create') && <button type="button" className="btn pms-erp-outline" onClick={() => nav('/erp/cycles')}><i className="pi pi-plus" /> Create Cycle</button>}
          {can('LIBRARY', 'create') && <button type="button" className="btn pms-erp-outline" onClick={() => nav('/erp/library')}><i className="pi pi-upload" /> Upload Library</button>}
          {can('TRACKER') && <button type="button" className="btn pms-erp-outline" onClick={() => nav('/erp/tracker')}><i className="pi pi-bell" /> Send reminders</button>}
        </div>
      </div>
      {persona === 'HRBP' && population && <Guide title="HRBP view">Figures cover your population: {population.join(', ')}.</Guide>}

      {cycle ? (
        <div className="chart-widget-card pms-erp-cycle-card mb-3">
          <div className="d-flex justify-content-between flex-wrap gap-3">
            <div>
              <small className="pms-erp-eyebrow">Active cycle</small>
              <h4 className="mb-1">{cycle.name}</h4>
              <div className="text-muted">{cycle.reviewPeriod} · {fmtDate(cycle.startDate)} - {fmtDate(cycle.endDate)} · <Badge text={CYCLE_BADGE[cycle.status][0]} kind={CYCLE_BADGE[cycle.status][1]} /></div>
            </div>
            {left !== null && (
              <div className="pms-erp-countdown"><b>{left}</b><span>days left in Goal Setting</span><small>closes {fmtDate(gs!.end)}</small></div>
            )}
          </div>
          <div className="pms-erp-phases">
            {(['GOAL_SETTING', 'MID_YEAR', 'YEAR_END'] as PhaseKey[]).map((k, i) => {
              const p = cycle.phases[k]
              return (
                <div key={k} className={`pms-erp-phase is-${p.status.toLowerCase()}`}>
                  <span className="pms-erp-phase__n">{p.status === 'CLOSED' ? <i className="pi pi-check" /> : i + 1}</span>
                  <div>
                    <b>{PHASE_LABEL[k]}</b>
                    <small>{p.start ? `${fmtDate(p.start)} - ${fmtDate(p.end)}` : 'Dates not set'} · {p.status === 'NOT_STARTED' ? 'Not started' : p.status === 'ACTIVE' ? 'Active' : 'Closed'}</small>
                  </div>
                </div>
              )
            })}
            {can('CYCLE', 'edit') && <button type="button" className="btn pms-erp-outline ms-auto" onClick={() => nav(`/erp/cycles/${cycle.id}`)}>Manage phases <i className="pi pi-arrow-right ms-1" /></button>}
          </div>
        </div>
      ) : (
        <Guide title="No cycle yet" tone="warn">Create a performance cycle to start. <PrimaryBtn onClick={() => nav('/erp/cycles')}>Create Cycle</PrimaryBtn></Guide>
      )}

      <ReviewWidget />

      <div className="pms-erp-kpis mb-3">
        {kpis.map(([label, v, key, color]) => (
          <button key={label} type="button" className="pms-erp-kpi" style={{ borderBottomColor: color }} disabled={!can('TRACKER')} title={can('TRACKER') ? 'Open in Cycle Tracker' : undefined}
            onClick={() => nav(`/erp/tracker${key ? `?status=${key}` : ''}`)}>
            <p className="pms-erp-kpi__label">{label}</p>
            <p className="pms-erp-kpi__value" style={{ color }}>{v}</p>
          </button>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="chart-widget-card pms-erp-widget">
            <div className="chart-widget-header"><h3 className="chart-widget-title">Alerts</h3></div>
            <ul className="pms-erp-alerts">
              {noMgr.length > 0 && <li className="is-warn"><i className="pi pi-user-minus" /><div><b>{noMgr.length} employee(s) without a manager</b><small>{noMgr.map((e) => e.name).join(', ')}. Their sheets route to the {cycle!.approval.noManagerRouting === 'HRBP' ? 'HRBP' : 'PMS Admin'}.</small></div></li>}
              {overdue.length > 0 && <li className="is-danger"><i className="pi pi-clock" /><div><b>{overdue.length} sheet(s) pending over {esc} days</b><small>Escalated to the HRBP. <button type="button" className="pms-erp-link" onClick={() => nav('/erp/tracker?status=pe')}>Review in tracker</button></small></div></li>}
              {n(['PENDING_APPROVAL', 'PENDING_L2']) > 0 && <li><i className="pi pi-hourglass" /><div><b>{n(['PENDING_APPROVAL', 'PENDING_L2'])} sheet(s) waiting for approval</b><small>Managers are reminded {db.config.notifications.managerReminderDays.join(' and ')} days after submission.</small></div></li>}
              {n(['NOT_STARTED']) > 0 && gs?.status === 'ACTIVE' && <li><i className="pi pi-circle" /><div><b>{n(['NOT_STARTED'])} employee(s) have not started</b><small><button type="button" className="pms-erp-link" onClick={() => nav('/erp/tracker?status=ns')}>Send reminders</button></small></div></li>}
              {inactiveLinked.length > 0 && <li className="is-warn"><i className="pi pi-eye-slash" /><div><b>{inactiveLinked.length} inactive library goal(s) linked to the cycle</b><small>{inactiveLinked.map((l) => l.title).join(', ')}</small></div></li>}
              {reopenReqs.length > 0 && <li className="is-warn"><i className="pi pi-replay" /><div><b>{reopenReqs.length} reopen request(s) from HRBP</b><small>See the bell icon, then reopen in the tracker.</small></div></li>}
              {draftCycle && <li><i className="pi pi-file-edit" /><div><b>Draft cycle: {draftCycle.name}</b><small><button type="button" className="pms-erp-link" onClick={() => nav(`/erp/cycles/${draftCycle.id}`)}>Continue set-up</button></small></div></li>}
              {noMgr.length + overdue.length + n(['PENDING_APPROVAL', 'PENDING_L2']) === 0 && <li><i className="pi pi-check-circle text-success" /><div><b>Nothing needs your attention</b></div></li>}
            </ul>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="chart-widget-card pms-erp-widget">
            <div className="chart-widget-header"><h3 className="chart-widget-title">Set-up checklist</h3></div>
            <ol className="pms-erp-checklist">
              {checklist.map(([label, done, link]) => (
                <li key={label} className={done ? 'is-done' : ''}>
                  <span>{done ? <i className="pi pi-check" /> : null}</span>
                  <button type="button" className="pms-erp-link" onClick={() => nav(link)}>{label}</button>
                </li>
              ))}
            </ol>
            <small className="pms-erp-hint">Masters → Library → Cycle details → Eligibility → Rules → Launch.</small>
          </div>
        </div>
      </div>
    </div>
  )
}
