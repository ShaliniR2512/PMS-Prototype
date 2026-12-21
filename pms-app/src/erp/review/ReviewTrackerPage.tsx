/* ERP › Year-End Review › Review Tracker & Release (BRD S-A7):
   progress of every review step, overdue list, reminders (N22), reopen (R29),
   release per pool: managers first, then employees (R26, N27). */
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { run } from '../../store/db'
import { audit } from '../../domain/admin'
import {
  nextActor, poolReviews, ratingLabel, releaseToEmployees, releaseToManagers, remindReviews, reopenReview, REVIEW_LABEL, reviewCycleOf,
} from '../../domain/review'
import type { ReviewForm, ReviewStatus } from '../../domain/types'
import { todayISO } from '../../domain/workflow'
import { fmtDate } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM, REVIEW_BADGE } from '../useErp'
import { Badge, Card, Empty, ErpModal, FormButtons, Grid, Guide, IconBtn, OutlineBtn, PageHeader, Select, TextArea, downloadCsv, type Col } from '../ui/kit'
import { ReviewSummary } from './ReviewSummary'

const TILES: { key: string; label: string; st: ReviewStatus[]; color: string }[] = [
  { key: 'self', label: 'Self-assessment', st: ['NOT_STARTED', 'SELF_IN_PROGRESS'], color: '#98A2B3' },
  { key: 'mgr', label: 'Manager assessment', st: ['SELF_SUBMITTED', 'MANAGER_IN_PROGRESS'], color: '#3398FF' },
  { key: 'l2', label: 'Second level', st: ['PENDING_L2'], color: '#F79009' },
  { key: 'cal', label: 'Calibration', st: ['MANAGER_SUBMITTED', 'IN_CALIBRATION'], color: '#8b5cf6' },
  { key: 'rel', label: 'Ready to release', st: ['CALIBRATED'], color: '#6941C6' },
  { key: 'out', label: 'Released', st: ['RELEASED', 'DISCUSSED'], color: '#008B8B' },
  { key: 'done', label: 'Acknowledged', st: ['ACKNOWLEDGED', 'APPEAL_RESOLVED', 'CLOSED'], color: '#12B76A' },
  { key: 'appeal', label: 'Appeals', st: ['APPEALED'], color: '#F04438' },
]

export function ReviewTrackerPage() {
  const { db, me, can, inScope, population } = useErp()
  const [params, setParams] = useSearchParams()
  const cycles = useMemo(() => db.cycles.filter((c) => db.reviews.some((r) => r.cycleId === c.id)).sort((a, b) => b.startDate.localeCompare(a.startDate)), [db.cycles, db.reviews])
  const cycleId = params.get('cycle') ?? reviewCycleOf(db)?.id ?? cycles[0]?.id ?? ''
  const cycle = db.cycles.find((c) => c.id === cycleId)
  const tile = params.get('step') ?? ''
  const [sel, setSel] = useState<Row[]>([])
  const [view, setView] = useState<ReviewForm | null>(null)
  const [reopen, setReopen] = useState<{ f: ReviewForm; reason: string } | null>(null)
  const today = todayISO(db)
  const p = cycle?.phases.YEAR_END

  const all = useMemo(() => db.reviews.filter((r) => r.cycleId === cycleId).map((f) => {
    const e = db.employees.find((x) => x.id === f.employeeId)!
    const na = nextActor(db, f)
    const due = ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status) ? p?.selfEnd : ['SELF_SUBMITTED', 'MANAGER_IN_PROGRESS', 'PENDING_L2'].includes(f.status) ? p?.managerEnd : ['MANAGER_SUBMITTED', 'IN_CALIBRATION'].includes(f.status) ? p?.calibrationEnd : null
    return {
      id: f.id, f, e, name: e.name, department: e.department, bu: e.businessUnit, manager: db.employees.find((m) => m.id === f.managerId)?.name ?? '-',
      statusLabel: REVIEW_LABEL[f.status], next: na.who ? `${db.employees.find((x) => x.id === na.who)?.name ?? ''} (${na.label})` : '-',
      proposed: f.manager.proposedRating, final: f.finalRating, overdue: !!due && today > due, due: due ?? null,
    }
  }).filter((r) => inScope(r.e)), [db, cycleId, inScope, p, today])
  type Row = (typeof all)[number]
  const rows = tile ? all.filter((r) => TILES.find((t) => t.key === tile)?.st.includes(r.f.status)) : all
  const setTile = (k: string) => { const q = new URLSearchParams(params); if (k && k !== tile) q.set('step', k); else q.delete('step'); setParams(q, { replace: true }); setSel([]) }

  const byBu = useMemo(() => {
    const m = new Map<string, { n: number; done: number }>()
    all.filter((r) => r.f.rated).forEach((r) => { const x = m.get(r.bu) ?? { n: 0, done: 0 }; x.n++; if (r.f.finalRating !== undefined) x.done++; m.set(r.bu, x) })
    return [...m.entries()].sort()
  }, [all])
  const pools = useMemo(() => db.pools.filter((x) => x.cycleId === cycleId).map((pool) => {
    const rs = poolReviews(db, pool).filter((r) => r.rated)
    return { pool, n: rs.length, cal: rs.filter((r) => r.finalRating !== undefined).length, mgr: rs.filter((r) => r.releasedToManagerOn).length, emp: rs.filter((r) => r.releasedOn).length, ids: rs.map((r) => r.id) }
  }), [db, cycleId])
  const overdue = all.filter((r) => r.overdue)
  const canRelease = can('RELEASE', 'edit')
  const isAdmin = db.pmsAdmins.includes(me.id)

  const remind = (ids: string[]) => { toast.result(run((d) => { const r = remindReviews(d, ids); if (r.ok) audit(d, me.id, 'Review Tracker', 'Sent reminders', `${ids.length} review(s)`); return r })); setSel([]) }
  const release = (to: 'mgr' | 'emp', ids: string[], label: string) => confirmDialog({
    title: to === 'mgr' ? 'Release to managers?' : 'Release to employees?', tone: 'primary', confirmLabel: 'Release',
    message: to === 'mgr'
      ? <>Managers of <b>{label}</b> will see the final ratings and calibration changes so they can prepare their discussions. Employees still see nothing.</>
      : <>Employees in <b>{label}</b> will be told their review is available (N27). {cycle?.reviewTemplate.visibility === 'AFTER_DISCUSSION' && 'They see the rating once their manager records the discussion.'} The appeal window of {cycle?.calibration.release.appealWindowDays} days starts today.</>,
    onAccept: () => toast.result(run((d) => {
      const r = to === 'mgr' ? releaseToManagers(d, ids, me.id) : releaseToEmployees(d, ids, me.id)
      if (r.ok) audit(d, me.id, 'Release', to === 'mgr' ? 'Released ratings to managers' : 'Released ratings to employees', label)
      return r
    })),
  })

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Employee', body: (r) => <div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.e.code} · {r.e.designation}</small></div> },
    { field: 'department', header: 'Department' },
    { field: 'manager', header: 'Manager' },
    { field: 'statusLabel', header: 'Status', body: (r) => <>{r.f.rated ? <Badge text={r.statusLabel} kind={REVIEW_BADGE[r.f.status]} /> : <Badge text="Not rated" kind="draft" />}</> },
    { field: 'next', header: 'Next Action', body: (r) => <span className={r.overdue ? 'text-danger' : ''}>{r.next}{r.due && <small className="d-block text-muted">due {fmtDate(r.due)}{r.overdue && ' · overdue'}</small>}</span> },
    { header: 'Proposed', body: (r) => (r.proposed ? ratingLabel(db, cycle!, r.proposed) : '-'), width: '140px' },
    { header: 'Final', body: (r) => (r.final !== undefined ? <b>{ratingLabel(db, cycle!, r.final)}</b> : '-'), width: '150px' },
    {
      header: 'Actions', width: '130px',
      body: (r) => (
        <div className="d-flex gap-2 justify-content-center">
          <IconBtn icon="pi-eye" title="View review" onClick={() => setView(r.f)} />
          <IconBtn icon="pi-bell" title="Remind whoever acts next" disabled={!can('REMIND', 'create') || !nextActor(db, r.f).who} onClick={() => remind([r.id])} />
          <IconBtn icon="pi-replay" title={isAdmin ? 'Reopen: back to the manager (R29)' : 'Only the PMS Admin can reopen a review'} disabled={!isAdmin || ['NOT_STARTED', 'SELF_IN_PROGRESS', 'CLOSED'].includes(r.f.status)} onClick={() => setReopen({ f: r.f, reason: '' })} />
        </div>
      ),
    },
  ]

  if (!cycle || !p) return <Empty icon="pi-star" title="No year-end review yet">Launch the Year-End Review on a cycle (Cycle Setup › Phases) to create review forms.</Empty>
  return (
    <div className="pms-master">
      <PageHeader
        title="Review Tracker & Release"
        crumbs={['Year-End Review', 'Review Tracker & Release']}
        actions={<div style={{ width: 300 }}><Select value={cycleId} options={cycles.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => { setParams({ cycle: v }); setSel([]) }} /></div>}
      />
      <Guide title="How the year-end review flows">
        Self-assessment (by {fmtDate(p.selfEnd)}) → manager assessment (by {fmtDate(p.managerEnd)}) → second level → calibration (by {fmtDate(p.calibrationEnd)}) → <b>release to managers</b> → <b>release to employees</b> → discussion → acknowledgement.
        Ratings stay hidden from employees until released. To extend a step, move its date in Cycle Setup › Phases.
      </Guide>
      {population && <Guide title="HRBP view">You see employees in {population.join(', ')}.</Guide>}

      <div className="pms-erp-tiles pms-erp-tiles--8">
        {TILES.map((t) => (
          <button key={t.key} type="button" className={`pms-erp-tile ${tile === t.key ? 'is-on' : ''}`} style={{ borderBottomColor: t.color }} onClick={() => setTile(t.key)} title="Click to filter the grid">
            <span>{t.label}</span><b style={{ color: t.color }}>{all.filter((r) => t.st.includes(r.f.status) && r.f.rated).length}</b>
          </button>
        ))}
      </div>

      <div className="row g-3 mb-3">
        <div className="col-xl-8">
          <Card title="Release by calibration pool" actions={!canRelease && <small className="text-muted"><i className="pi pi-lock" /> {NO_PERM}</small>}>
            {pools.length === 0 ? <p className="text-muted mb-0">No pools yet. Build them in Year-End Review › Calibration.</p> : (
              <div className="table-responsive"><table className="table pms-erp-mini-table mb-0">
                <thead><tr><th>Pool</th><th>Status</th><th>Final ratings</th><th>To managers</th><th>To employees</th><th className="text-end">Release</th></tr></thead>
                <tbody>
                  {pools.map((x) => (
                    <tr key={x.pool.id}>
                      <td className="fw-semibold">{x.pool.name}</td>
                      <td><Badge text={x.pool.status === 'LOCKED' ? 'Locked' : x.pool.status === 'OPEN' ? 'In session' : 'Draft'} kind={x.pool.status === 'LOCKED' ? 'approved' : x.pool.status === 'OPEN' ? 'exceptional' : 'draft'} /></td>
                      <td>{x.cal}/{x.n}</td>
                      <td>{x.mgr}/{x.n}</td>
                      <td>{x.emp}/{x.n}</td>
                      <td className="text-end">
                        <div className="d-flex gap-2 justify-content-end">
                          <OutlineBtn icon="pi-users" disabled={!canRelease || x.pool.status !== 'LOCKED' || x.mgr === x.n} title={x.pool.status !== 'LOCKED' ? 'Lock the pool first' : undefined} onClick={() => release('mgr', x.ids, x.pool.name)}>Managers</OutlineBtn>
                          <OutlineBtn icon="pi-send" disabled={!canRelease || x.pool.status !== 'LOCKED' || x.emp === x.n || (cycle.calibration.release.managersFirst && x.mgr < x.n)} title={cycle.calibration.release.managersFirst && x.mgr < x.n ? 'Release to managers first (R26)' : undefined} onClick={() => release('emp', x.ids, x.pool.name)}>Employees</OutlineBtn>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </Card>
        </div>
        <div className="col-xl-4">
          <Card title="Final ratings by business unit" actions={overdue.length > 0 && <button type="button" className="pms-erp-link text-danger" onClick={() => setSel(overdue)}><i className="pi pi-exclamation-triangle" /> {overdue.length} overdue · select</button>}>
            {byBu.map(([bu, x]) => (
              <div key={bu} className="pms-erp-hbar"><span>{bu}</span><div className="pms-erp-bar"><span style={{ width: `${Math.round((x.done / x.n) * 100)}%` }} /><b>{Math.round((x.done / x.n) * 100)}%</b></div><small>{x.done}/{x.n}</small></div>
            ))}
          </Card>
        </div>
      </div>

      <Grid<Row>
        rows={rows}
        cols={cols}
        title={tile ? <>Reviews · {TILES.find((t) => t.key === tile)?.label} <button type="button" className="pms-erp-link ms-2" onClick={() => setTile('')}>Clear filter</button></> : 'Reviews'}
        selection={sel}
        onSelection={setSel}
        rowClass={(r) => (r.overdue ? 'pms-erp-row-warn' : '')}
        header={
          <div className="d-flex gap-2 flex-wrap">
            <OutlineBtn icon="pi-bell" disabled={!sel.length || !can('REMIND', 'create')} title={!can('REMIND', 'create') ? NO_PERM : sel.length ? undefined : 'Select reviews first'} onClick={() => remind(sel.map((r) => r.id))}>Send reminder ({sel.length})</OutlineBtn>
            <OutlineBtn icon="pi-download" disabled={!can('EXPORT')} onClick={() => downloadCsv(`reviews-${cycle.reviewPeriod}.csv`, ['Employee', 'Code', 'Department', 'Manager', 'Status', 'Next action', 'Due', 'Proposed', 'Final'],
              (sel.length ? sel : rows).map((r) => [r.name, r.e.code, r.department, r.manager, r.f.rated ? r.statusLabel : 'Not rated', r.next, r.due ? fmtDate(r.due) : '', r.proposed ?? '', r.final ?? '']))}>Export {sel.length ? `(${sel.length})` : ''}</OutlineBtn>
          </div>
        }
      />

      <ErpModal open={!!view} onClose={() => setView(null)} size="xl" staticBackdrop={false} title={view ? `Review · ${db.employees.find((e) => e.id === view.employeeId)?.name}` : ''}>
        {view && <ReviewSummary db={db} f={db.reviews.find((r) => r.id === view.id) ?? view} />}
      </ErpModal>

      <ErpModal open={!!reopen} onClose={() => setReopen(null)} title="Reopen review"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setReopen(null)} primary="Reopen" disabled={!reopen?.reason.trim()} reason="A reason is required."
          onPrimary={() => {
            const r = run((d) => { const x = reopenReview(d, reopen!.f.id, reopen!.reason, me.id); if (x.ok) audit(d, me.id, 'Review Tracker', 'Reopened review', `${db.employees.find((e) => e.id === reopen!.f.employeeId)?.name}: ${reopen!.reason}`); return x })
            toast.result(r); if (r.ok) setReopen(null)
          }} />}>
        {reopen && (
          <>
            <Guide tone="warn" title="What happens">The final rating is cleared and the review goes back to the manager ({REVIEW_LABEL.MANAGER_IN_PROGRESS}). The employee loses access to the rating until it is released again; compensation records are put on hold.</Guide>
            <TextArea label="Reason" required value={reopen.reason} rows={3} placeholder="e.g. Final actual for the revenue goal was corrected by Finance." onChange={(v) => setReopen({ ...reopen, reason: v })} />
          </>
        )}
      </ErpModal>
    </div>
  )
}
