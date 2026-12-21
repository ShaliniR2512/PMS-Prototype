/* Dashboard widgets for Part 2: year-end review progress (Admin / HRBP) and the
   compensation dashboard (C&B / Finance). */
import { useNavigate } from 'react-router-dom'
import { reviewCycleOf } from '../domain/review'
import { budgetSummary, inr, waitingFor } from '../domain/comp'
import type { ReviewStatus } from '../domain/types'
import { fmtDate } from '../domain/utils'
import { useErp } from './useErp'
import { Badge, Empty, Guide } from './ui/kit'
import { CC_BADGE } from './comp/CompSetupPage'

const STEPS: [string, ReviewStatus[], string, string][] = [
  ['Self-assessment', ['NOT_STARTED', 'SELF_IN_PROGRESS'], 'self', '#98A2B3'],
  ['Manager', ['SELF_SUBMITTED', 'MANAGER_IN_PROGRESS'], 'mgr', '#3398FF'],
  ['Second level', ['PENDING_L2'], 'l2', '#F79009'],
  ['Calibration', ['MANAGER_SUBMITTED', 'IN_CALIBRATION'], 'cal', '#8b5cf6'],
  ['Ready to release', ['CALIBRATED'], 'rel', '#6941C6'],
  ['Released', ['RELEASED', 'DISCUSSED'], 'out', '#008B8B'],
  ['Acknowledged', ['ACKNOWLEDGED', 'APPEAL_RESOLVED', 'CLOSED'], 'done', '#12B76A'],
]

export function ReviewWidget() {
  const { db, can, inScope } = useErp()
  const nav = useNavigate()
  const c = reviewCycleOf(db)
  if (!c || !can('REVIEW')) return null
  const rs = db.reviews.filter((r) => r.cycleId === c.id && r.rated && inScope(db.employees.find((e) => e.id === r.employeeId)))
  const p = c.phases.YEAR_END
  const pools = db.pools.filter((x) => x.cycleId === c.id)
  const appeals = rs.filter((r) => r.status === 'APPEALED').length
  const cc = db.compCycles.find((x) => x.perfCycleId === c.id)
  return (
    <div className="chart-widget-card pms-erp-widget mb-3">
      <div className="chart-widget-header d-flex justify-content-between">
        <h3 className="chart-widget-title">Year-end review · {c.name}</h3>
        <small className="text-muted">Self by {fmtDate(p.selfEnd)} · manager by {fmtDate(p.managerEnd)} · calibration by {fmtDate(p.calibrationEnd)}</small>
      </div>
      <div className="pms-erp-stepbar">
        {STEPS.map(([l, st, k, color]) => {
          const n = rs.filter((r) => st.includes(r.status)).length
          return (
            <button key={k} type="button" className="pms-erp-stepbar__item" style={{ flexGrow: Math.max(n, 0.6) }} onClick={() => nav(`/erp/review?step=${k}`)} title={`${l}: ${n}`}>
              <span style={{ background: color }} /><b>{n}</b><small>{l}</small>
            </button>
          )
        })}
      </div>
      <div className="d-flex flex-wrap gap-4 mt-3 small">
        <span><i className="pi pi-sliders-v me-1" />Pools: {pools.filter((x) => x.status === 'LOCKED').length} locked, {pools.filter((x) => x.status === 'OPEN').length} in session, {pools.filter((x) => x.status === 'DRAFT').length} draft · <button type="button" className="pms-erp-link" onClick={() => nav('/erp/calibration')}>Calibration</button></span>
        <span className={appeals ? 'text-danger' : ''}><i className="pi pi-flag me-1" />{appeals} open appeal(s){can('APPEALS') && appeals > 0 && <> · <button type="button" className="pms-erp-link" onClick={() => nav('/erp/appeals')}>Resolve</button></>}</span>
        {cc && <span><i className="pi pi-wallet me-1" />{cc.name}: <Badge text={CC_BADGE[cc.status][0]} kind={CC_BADGE[cc.status][1]} /></span>}
      </div>
    </div>
  )
}

export function CompDashboard() {
  const { db, me, persona } = useErp()
  const nav = useNavigate()
  const cc = [...db.compCycles].sort((a, b) => b.createdOn.localeCompare(a.createdOn)).find((c) => c.status !== 'CLOSED') ?? db.compCycles[0]
  if (!cc) return <Empty icon="pi-wallet" title="No compensation cycle yet">{persona === 'CB' ? 'Create one in Compensation Set-up once ratings are released.' : 'Nothing to approve yet.'}</Empty>
  const b = budgetSummary(db, cc)
  const recs = db.compRecords.filter((r) => r.compCycleId === cc.id && r.eligible)
  const mine = recs.filter((r) => waitingFor(db, r, me.id)).length
  const by = (st: string[]) => recs.filter((r) => st.includes(r.status)).length
  const kpis: [string, string | number, string][] = [
    ['Waiting for you', mine, '#F04438'], ['With managers', by(['NOT_STARTED', 'MANAGER_IN_PROGRESS', 'SENT_BACK']), '#667085'],
    ['Pending approval', by(['PENDING_APPROVAL']), '#B54708'], ['Approved', by(['APPROVED']), '#027A48'],
    ['Budget used', `${b.utilisation}%`, b.utilisation > 100 ? '#F04438' : '#008B8B'], ['Out of guideline', b.outOfGuideline, '#F79009'],
  ]
  return (
    <>
      <Guide title={persona === 'FINANCE' ? 'Finance / CHRO approvals' : 'C&B workspace'}>
        {persona === 'FINANCE' ? 'You approve recommendations outside the merit guideline, promotion exceptions and business units over budget.' : 'Set up the cycle, follow manager progress, approve, finalise, then issue letters and send to payroll.'}
      </Guide>
      <div className="chart-widget-card pms-erp-cycle-card mb-3">
        <small className="pms-erp-eyebrow">Compensation cycle</small>
        <h4 className="mb-1">{cc.name}</h4>
        <div className="text-muted">Effective {fmtDate(cc.effectiveDate)} · managers submit by {fmtDate(cc.windowEnd)} · <Badge text={CC_BADGE[cc.status][0]} kind={CC_BADGE[cc.status][1]} /></div>
      </div>
      <div className="pms-erp-kpis mb-3">
        {kpis.map(([l, v, c]) => (
          <button key={l} type="button" className="pms-erp-kpi" style={{ borderBottomColor: c }} onClick={() => nav('/erp/comp/approvals')}>
            <p className="pms-erp-kpi__label">{l}</p><p className="pms-erp-kpi__value" style={{ color: c }}>{v}</p>
          </button>
        ))}
      </div>
      <div className="chart-widget-card pms-erp-widget">
        <div className="chart-widget-header"><h3 className="chart-widget-title">Budget by business unit</h3></div>
        {b.by.map((x) => (
          <div key={x.bu} className="pms-erp-hbar"><span>{x.bu}</span><div className="pms-erp-bar"><span style={{ width: `${Math.min(100, x.utilisation)}%`, background: x.over ? '#F04438' : undefined }} /><b>{x.utilisation}%</b></div><small>{inr(x.allocated)} of {inr(x.pool)}</small></div>
        ))}
      </div>
    </>
  )
}
