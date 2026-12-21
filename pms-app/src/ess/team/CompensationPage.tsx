/* ESS › My Team › Compensation (BRD S-CB2 manager worksheet, R30-R33; HOD approvals R31). */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDb, run } from '../../store/db'
import { useCurrentUser } from '../../store/hooks'
import type { CompCycle, CompRecord } from '../../domain/types'
import { applyGuidelineAll, compRow, decideRecords, inr, LEVEL_LABEL, pct, saveRecommendation, statusLabel, submitRecommendations, waitingFor } from '../../domain/comp'
import { levelLabel } from '../../domain/review'
import { fmtDate } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { Avatar, EmptyState, InstructionPanel, KpiTiles } from '../../shared/pms/widgets'
import { TextDialog } from '../review/MyReviewPage'

type Patch = Partial<Pick<CompRecord, 'recMeritPct' | 'recBonus' | 'promotion' | 'justification'>>
const COLOR: Record<CompRecord['status'], 'success' | 'danger' | 'warning' | 'info' | 'default' | 'purple' | 'teal'> = {
  NOT_STARTED: 'default', MANAGER_IN_PROGRESS: 'info', MANAGER_SUBMITTED: 'warning', PENDING_APPROVAL: 'warning', SENT_BACK: 'danger',
  APPROVED: 'success', FINALISED: 'teal', LETTER_ISSUED: 'teal', SENT_TO_PAYROLL: 'purple',
}
const num = (v: string) => (v.trim() === '' ? undefined : Number(v))

export function CompensationPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'approvals' ? 'approvals' : 'worksheet'
  const cycles = useMemo(() => db.compCycles.filter((c) => c.status !== 'DRAFT' && db.compRecords.some((r) => r.compCycleId === c.id && (r.managerId === me.id || waitingFor(db, r, me.id) || r.approvals.some((a) => a.by === me.id)))).sort((a, b) => b.createdOn.localeCompare(a.createdOn)), [db, me.id])
  const [ccId, setCcId] = useState<string | undefined>()
  const cc = cycles.find((c) => c.id === ccId) ?? cycles.find((c) => c.status === 'OPEN') ?? cycles[0]
  if (!cc) return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team' }, { label: 'Compensation' }]} />
      <EmptyState icon="wallet" title="No compensation worksheet" text="C&B opens the worksheet after year-end ratings are final. You will be notified." />
    </div>
  )
  const approvals = db.compRecords.filter((r) => r.compCycleId === cc.id && waitingFor(db, r, me.id))
  return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team' }, { label: 'Compensation' }]} right={
        cycles.length > 1 ? <select className="form-select form-select-sm" style={{ width: 240 }} aria-label="Compensation cycle" value={cc.id} onChange={(e) => setCcId(e.target.value)}>{cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select> : <span className="pms-hint">{cc.name}</span>
      } />
      <div className="ws-status-tabs">
        <button type="button" className={`ws-status-tab ${tab === 'worksheet' ? 'active' : ''}`} onClick={() => setParams({})}>My worksheet</button>
        {(tab === 'approvals' || approvals.length > 0 || db.compRecords.some((r) => r.compCycleId === cc.id && r.approvals.some((a) => a.by === me.id && a.level === 'HOD'))) && (
          <button type="button" className={`ws-status-tab ${tab === 'approvals' ? 'active' : ''}`} onClick={() => setParams({ tab: 'approvals' })}>Approvals<span className="ws-status-count">({approvals.length})</span></button>
        )}
      </div>
      {tab === 'worksheet' ? <Worksheet cc={cc} /> : <Approvals cc={cc} recs={approvals} />}
    </div>
  )
}

function Worksheet({ cc }: { cc: CompCycle }) {
  const db = useDb()
  const me = useCurrentUser()!
  const recs = useMemo(() => db.compRecords.filter((r) => r.compCycleId === cc.id && r.managerId === me.id), [db.compRecords, cc.id, me.id])
  const [edits, setEdits] = useState<Record<string, Patch>>({})
  useEffect(() => setEdits({}), [cc.id])
  const open = cc.status === 'OPEN'
  const editable = (r: CompRecord) => open && r.eligible && ['NOT_STARTED', 'MANAGER_IN_PROGRESS', 'SENT_BACK'].includes(r.status)
  const rows = recs.map((r) => compRow(db, cc, { ...r, ...edits[r.id], promotion: { ...r.promotion, ...edits[r.id]?.promotion } }))
  const elig = rows.filter((r) => r.rec.eligible)
  const fixed = elig.reduce((a, r) => a + r.rec.currentFixed, 0)
  const pool = elig.reduce((a, r) => a + r.rec.currentFixed * ((cc.budgetPools.find((p) => p.businessUnit === r.e.businessUnit)?.pct ?? cc.settings.budgetPct) / 100), 0)
  const alloc = elig.reduce((a, r) => a + r.increment, 0)
  const util = pool ? Math.round((alloc / pool) * 1000) / 10 : 0
  const over = alloc > pool * (1 + cc.settings.budgetTolerancePct / 100)
  const dirty = Object.keys(edits).length > 0
  const pending = recs.filter(editable)
  const set = (id: string, p: Patch) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...p } }))
  const saveAll = (quiet?: boolean) => {
    for (const [id, p] of Object.entries(edits)) {
      const r = run((d) => saveRecommendation(d, id, p, me.id))
      if (!r.ok) { toast.result(r); return false }
    }
    setEdits({})
    if (!quiet) toast.success('Saved')
    return true
  }
  const submit = () => confirmDialog({
    title: `Submit ${pending.length} recommendation(s)?`, tone: 'primary', confirmLabel: 'Submit',
    message: <>Team budget utilisation {util}%{over ? ' (over budget: Finance / CHRO approval needed)' : ''}. Recommendations go through {[cc.settings.approvalChain.hod && 'HOD', cc.settings.approvalChain.cb && 'C&B', cc.settings.approvalChain.financeForExceptions && 'Finance for exceptions'].filter(Boolean).join(' → ')}.</>,
    onAccept: () => { if (saveAll(true)) toast.result(run((d) => submitRecommendations(d, cc.id, me.id, me.id)), 'Submitted') },
  })
  const kpis = [
    { key: 'p', label: 'Team merit pool', value: inr(pool), icon: 'wallet', bg: '#EEF4FF', fg: '#3538CD' },
    { key: 'a', label: 'Allocated', value: inr(alloc), icon: 'chart-line', bg: '#ECFDF3', fg: '#027A48' },
    { key: 'r', label: 'Remaining', value: inr(pool - alloc), icon: 'calculator', bg: pool - alloc < 0 ? '#FEF3F2' : '#F2F4F7', fg: pool - alloc < 0 ? '#B42318' : '#475467' },
    { key: 'u', label: 'Utilisation', value: `${util}%`, icon: 'percentage', bg: over ? '#FEF3F2' : '#FFFAEB', fg: over ? '#B42318' : '#B54708' },
  ]

  return (
    <>
      <InstructionPanel id="comp-ws" title="Recommending increments and bonus">
        <p>The guideline merit % comes from the final rating and the employee's position in the salary band (compa-ratio). Stay inside the range or add a justification. Bonus is calculated from target bonus × company factor × rating multiplier{cc.settings.companyFactor !== 1 ? ` (company factor ${cc.settings.companyFactor})` : ''}. Amounts are prorated for part-year service.</p>
        <p>Effective date <b>{fmtDate(cc.effectiveDate)}</b>{cc.windowEnd ? <> · submit by <b>{fmtDate(cc.windowEnd)}</b></> : null}. Team fixed pay {inr(fixed)}.</p>
      </InstructionPanel>
      {!open && <div className="pms-banner pms-banner--neutral"><i className="pi pi-lock" /><div>This worksheet is {cc.status.toLowerCase()}; recommendations can no longer be changed.</div></div>}
      <KpiTiles items={kpis} />
      <div className="pms-card">
        <div className="pms-budget"><span style={{ width: `${Math.min(100, util)}%` }} className={over ? 'is-over' : ''} /></div>
        <div className="d-flex justify-content-between align-items-center mt-3 mb-2 flex-wrap gap-2">
          <h6 className="mb-0">Team worksheet <small className="pms-hint d-inline">({recs.length})</small></h6>
          {open && pending.length > 0 && <button className="btn-outline-secondary px-3" onClick={() => { setEdits({}); toast.result(run((d) => applyGuidelineAll(d, cc.id, me.id)), 'Guideline applied') }}><i className="pi pi-bolt me-1" /> Apply guideline to all</button>}
        </div>
        <div className="table-responsive">
          <table className="pms-ci-table pms-comp-table">
            <thead><tr>
              <th>Employee</th><th>Rating</th><th className="text-end">Current fixed</th><th>Guideline</th><th style={{ width: 100 }}>Merit %</th><th className="text-end">Increment</th>
              <th style={{ width: 150 }}>Promotion</th><th style={{ width: 120 }}>Bonus</th><th className="text-end">New fixed</th><th style={{ width: 200 }}>Justification</th><th>Status</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => {
                const ed = editable(r.rec)
                const e = edits[r.rec.id] ?? {}
                if (!r.rec.eligible) return (
                  <tr key={r.rec.id} className="is-muted"><td><Emp r={r} /></td><td colSpan={9} className="pms-hint">Not eligible: {r.rec.ineligibleReason}</td><td><StatusBadge status="Not eligible" color="default" /></td></tr>
                )
                return (
                  <tr key={r.rec.id} className={r.needsJustification ? 'is-flag' : ''}>
                    <td><Emp r={r} /></td>
                    <td><b>{r.rec.finalRating}</b><small className="pms-hint">{levelLabel(db, db.cycles.find((c) => c.id === cc.perfCycleId) ?? db.cycles[0]!, r.rec.finalRating)}</small></td>
                    <td className="text-end">{inr(r.rec.currentFixed)}{r.rec.prorationMonths < 12 && <small className="pms-hint">{r.rec.prorationMonths}/12 months</small>}</td>
                    <td><span className="pms-guide">{r.guide.min}–<b>{r.guide.target}</b>–{r.guide.max}%</span><small className="pms-hint">CR {r.cr ?? '-'} · {r.guide.band}</small></td>
                    <td>{ed ? <input className={`form-control form-control-sm ${r.outOfRange ? 'is-invalid' : ''}`} type="number" step="0.5" aria-label={`Merit % for ${r.e.name}`} value={e.recMeritPct ?? r.rec.recMeritPct ?? ''} placeholder={String(r.guide.target)} onChange={(x) => set(r.rec.id, { recMeritPct: num(x.target.value) })} /> : pct(r.meritPct)}</td>
                    <td className="text-end">{inr(r.increment)}</td>
                    <td>
                      {ed ? (
                        <div className="d-flex gap-1 align-items-center">
                          <input type="checkbox" className="form-check-input m-0" aria-label={`Promote ${r.e.name}`} checked={r.rec.promotion.flag || !!e.promotion?.flag} disabled={!r.promoElig.eligible && !(r.rec.promotion.flag || e.promotion?.flag)}
                            title={r.promoElig.eligible ? 'Recommend promotion' : r.promoElig.reason}
                            onChange={(x) => set(r.rec.id, { promotion: { ...r.rec.promotion, ...e.promotion, flag: x.target.checked, increasePct: x.target.checked ? cc.settings.promotion.minIncrease : undefined, newGrade: x.target.checked ? r.e.grade.replace(/\d+/, (n) => String(Number(n) + 1)) : undefined } })} />
                          {(r.rec.promotion.flag || e.promotion?.flag) && <input className="form-control form-control-sm" type="number" aria-label="Promotion increase %" style={{ width: 70 }} value={e.promotion?.increasePct ?? r.rec.promotion.increasePct ?? ''} onChange={(x) => set(r.rec.id, { promotion: { ...r.rec.promotion, ...e.promotion, flag: true, increasePct: num(x.target.value) } })} />}
                        </div>
                      ) : r.rec.promotion.flag ? <span>{r.rec.promotion.newGrade} · +{r.rec.promotion.increasePct}%</span> : <span className="pms-hint">-</span>}
                      {!r.promoElig.eligible && !r.rec.promotion.flag && <small className="pms-hint" title={r.promoElig.reason}>Not eligible</small>}
                      {r.promoException && <small className="pms-text-warn">Exception</small>}
                    </td>
                    <td>{ed ? <input className={`form-control form-control-sm ${r.bonusOut ? 'is-invalid' : ''}`} type="number" aria-label={`Bonus for ${r.e.name}`} value={e.recBonus ?? r.rec.recBonus ?? ''} placeholder={String(r.bonusGuide)} onChange={(x) => set(r.rec.id, { recBonus: num(x.target.value) })} /> : inr(r.bonus)}<small className="pms-hint">guide {inr(r.bonusGuide)} · ×{r.multiplier}</small></td>
                    <td className="text-end fw-semibold">{inr(r.newFixed)}</td>
                    <td>{ed ? (r.needsJustification || e.justification || r.rec.justification ? <input className={`form-control form-control-sm ${r.needsJustification && !(e.justification ?? r.rec.justification) ? 'is-invalid' : ''}`} aria-label={`Justification for ${r.e.name}`} value={e.justification ?? r.rec.justification ?? ''} placeholder="Why outside the guideline?" onChange={(x) => set(r.rec.id, { justification: x.target.value })} /> : <span className="pms-hint">Within guideline</span>) : r.rec.justification || <span className="pms-hint">-</span>}</td>
                    <td><StatusBadge status={statusLabel(r.rec)} color={COLOR[r.rec.status]} />{r.rec.status === 'SENT_BACK' && <small className="pms-text-danger">{r.rec.approvals.at(-1)?.comment}</small>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      {open && pending.length > 0 && (
        <div className="pms-footer">
          <div className="pms-footer__left pms-hint">{over ? <span className="pms-text-danger"><i className="pi pi-exclamation-triangle" /> Over budget by {inr(alloc - pool)}; Finance / CHRO approval will be needed.</span> : <span>{dirty ? 'Unsaved changes' : `${pending.length} to submit`} · utilisation {util}%</span>}</div>
          <div className="d-flex gap-2">
            <button className="btn-outline-secondary px-3" disabled={!dirty} onClick={() => saveAll()}>Save</button>
            <button className="apply-btn" onClick={submit}><i className="pi pi-send" /> Submit for approval</button>
          </div>
        </div>
      )}
    </>
  )
}

function Emp({ r }: { r: ReturnType<typeof compRow> }) {
  return <div className="d-flex align-items-center gap-2"><Avatar name={r.e.name} size={28} /><div><div className="fw-semibold text-nowrap">{r.e.name}</div><small className="text-muted">{r.e.grade} · {r.e.designation}</small></div></div>
}

function Approvals({ cc, recs }: { cc: CompCycle; recs: CompRecord[] }) {
  const db = useDb()
  const me = useCurrentUser()!
  const [sel, setSel] = useState<string[]>([])
  const [back, setBack] = useState(false)
  const rows = recs.map((r) => compRow(db, cc, r))
  if (!rows.length) return <EmptyState icon="check-circle" title="Nothing waiting for you" text="Recommendations from managers in your department appear here for HOD approval." />
  const ids = sel.length ? sel : rows.map((r) => r.rec.id)
  return (
    <div className="pms-card">
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <span className="pms-hint">{rows.length} recommendation(s) at {LEVEL_LABEL.HOD} level · {sel.length ? `${sel.length} selected` : 'acting on all'}</span>
        <div className="d-flex gap-2">
          <button className="btn-outline-secondary px-3" onClick={() => setBack(true)}><i className="pi pi-replay me-1" /> Send back</button>
          <button className="apply-btn" onClick={() => { toast.result(run((d) => decideRecords(d, ids, me.id, 'APPROVED')), 'Approved'); setSel([]) }}><i className="pi pi-check" /> Approve {sel.length || 'all'}</button>
        </div>
      </div>
      <div className="table-responsive">
        <table className="pms-ci-table pms-comp-table">
          <thead><tr><th style={{ width: 30 }} /><th>Employee</th><th>Manager</th><th>Rating</th><th>Merit %</th><th className="text-end">Increment</th><th>Promotion</th><th className="text-end">Bonus</th><th>Justification</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.rec.id} className={r.needsJustification ? 'is-flag' : ''}>
                <td><input type="checkbox" className="form-check-input" aria-label={`Select ${r.e.name}`} checked={sel.includes(r.rec.id)} onChange={(x) => setSel(x.target.checked ? [...sel, r.rec.id] : sel.filter((y) => y !== r.rec.id))} /></td>
                <td><Emp r={r} /></td>
                <td>{db.employees.find((e) => e.id === r.rec.managerId)?.name}</td>
                <td><b>{r.rec.finalRating}</b></td>
                <td>{pct(r.meritPct)} <small className="pms-hint">guide {r.guide.min}–{r.guide.max}%</small></td>
                <td className="text-end">{inr(r.increment)}</td>
                <td>{r.rec.promotion.flag ? `${r.rec.promotion.newGrade} · +${r.rec.promotion.increasePct}%` : '-'}</td>
                <td className="text-end">{inr(r.bonus)}</td>
                <td>{r.rec.justification || <span className="pms-hint">-</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TextDialog open={back} onClose={() => setBack(false)} title="Send back to the manager" label="Comment" btn="Send back" required okTitle="Sent back"
        onSubmit={(c) => { const r = run((d) => decideRecords(d, ids, me.id, 'SENT_BACK', c)); if (r.ok) setSel([]); return r }} />
    </div>
  )
}
