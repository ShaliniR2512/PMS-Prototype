/* ERP › Year-End Review › Calibration (BRD S-A6 pools, S-C1 board):
   build pools of comparable employees, schedule sessions (N25), open the board,
   move ratings / potential with a reason (R25), lock the pool (N26). */
import { useMemo, useState, type DragEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { run } from '../../store/db'
import { audit } from '../../domain/admin'
import {
  autoBuildPools, deletePool, lockPool, managerPatterns, moveRating, NINE_BOX, openPool, PERF_LEVEL, poolDistribution, poolReviews,
  ratingLabel, REVIEW_LABEL, reviewCycleOf, savePool, scaleOf, schedulePool,
} from '../../domain/review'
import type { CalibrationPool, Level3, ReviewForm } from '../../domain/types'
import { fmtDate } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import {
  Badge, Card, DateInput, Empty, ErpModal, FormButtons, Grid, Guide, IconBtn, MultiSelectField, OutlineBtn, PageHeader, PrimaryBtn, Radios, Select, TextArea, TextInput, downloadCsv, type Col,
} from '../ui/kit'
import { ReviewSummary } from './ReviewSummary'

const LVL: Record<Level3, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' }
const POOL_BADGE = { DRAFT: ['Draft', 'draft'], OPEN: ['In session', 'exceptional'], LOCKED: ['Locked', 'approved'] } as const

/* ---------------- pools (S-A6) ---------------- */
export function CalibrationPage() {
  const { db, me, can, inScope } = useErp()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const cycles = useMemo(() => db.cycles.filter((c) => db.reviews.some((r) => r.cycleId === c.id)).sort((a, b) => b.startDate.localeCompare(a.startDate)), [db.cycles, db.reviews])
  const cycleId = params.get('cycle') ?? reviewCycleOf(db)?.id ?? cycles[0]?.id ?? ''
  const cycle = db.cycles.find((c) => c.id === cycleId)
  const [form, setForm] = useState<CalibrationPool | null>(null)
  const [sched, setSched] = useState<{ id: string; date: string | null } | null>(null)

  const rated = useMemo(() => db.reviews.filter((r) => r.cycleId === cycleId && r.rated), [db.reviews, cycleId])
  const pools = useMemo(() => db.pools.filter((x) => x.cycleId === cycleId && x.memberIds.some((m) => inScope(db.employees.find((e) => e.id === m)))), [db.pools, db.employees, cycleId, inScope])
  const pooled = new Set(db.pools.filter((x) => x.cycleId === cycleId).flatMap((x) => x.memberIds))
  const unpooled = rated.filter((r) => !pooled.has(r.employeeId) && inScope(db.employees.find((e) => e.id === r.employeeId)))
  const name = (id?: string | null) => db.employees.find((e) => e.id === id)?.name ?? '-'

  type Row = CalibrationPool & { dist: number[]; ready: number }
  const rows: Row[] = pools.map((x) => {
    const rs = poolReviews(db, x).filter((r) => r.rated)
    const rating = (r: ReviewForm) => r.finalRating ?? r.calibration.rating ?? r.manager.proposedRating
    return { ...x, dist: [5, 4, 3, 2, 1].map((k) => rs.filter((r) => rating(r) !== undefined && Math.round(rating(r)!) === k).length), ready: rs.filter((r) => ['IN_CALIBRATION', 'CALIBRATED'].includes(r.status) || r.finalRating !== undefined).length }
  })
  const blank = (): CalibrationPool => ({ id: '', cycleId, name: '', memberIds: [], facilitatorId: db.hrbps[0]?.employeeId ?? me.id, participantIds: [], sessionDate: null, status: 'DRAFT' })
  const facilitators = [...new Set([...db.hrbps.map((h) => h.employeeId), ...db.pmsAdmins])].map((id) => ({ value: id, label: name(id) }))
  const managers = [...new Set(db.employees.map((e) => e.managerId).filter(Boolean) as string[])].map((id) => ({ value: id, label: name(id) }))

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Pool', body: (r) => <b>{r.name}</b> },
    { header: 'Members', body: (r) => <span title={r.memberIds.map(name).join(', ')}>{r.memberIds.length}{cycle && r.memberIds.length < cycle.calibration.minPoolSize && <small className="d-block text-muted">below {cycle.calibration.minPoolSize}</small>}</span>, width: '110px' },
    { header: 'Facilitator', body: (r) => name(r.facilitatorId) },
    { header: 'Participants', body: (r) => <small>{r.participantIds.map(name).join(', ') || '-'}</small> },
    { header: 'Session', body: (r) => (r.sessionDate ? fmtDate(r.sessionDate) : <span className="text-muted">Not scheduled</span>), width: '120px' },
    { header: 'Ratings 5 · 4 · 3 · 2 · 1', body: (r) => <span className="pms-erp-mono">{r.dist.join(' · ')}</span> },
    { header: 'Status', body: (r) => <Badge text={POOL_BADGE[r.status][0]} kind={POOL_BADGE[r.status][1]} />, width: '120px' },
    {
      header: 'Actions', width: '210px',
      body: (r) => (
        <div className="d-flex gap-2 justify-content-center">
          {r.status !== 'DRAFT' && <IconBtn icon="pi-th-large" title="Open the calibration board" onClick={() => nav(`/erp/calibration/${r.id}`)} />}
          <IconBtn icon="pi-pencil" title="Edit members and participants" disabled={!can('CALIBRATION', 'edit') || r.status === 'LOCKED'} onClick={() => setForm(structuredClone(r))} />
          <IconBtn icon="pi-calendar" title="Schedule the session (N25)" disabled={!can('CALIBRATION', 'edit') || r.status === 'LOCKED'} onClick={() => setSched({ id: r.id, date: r.sessionDate })} />
          {r.status === 'DRAFT' && <IconBtn icon="pi-play" title="Open the session: submitted assessments move into calibration" disabled={!can('CALIBRATION', 'edit')} onClick={() => toast.result(run((d) => { const x = openPool(d, r.id, me.id); if (x.ok) audit(d, me.id, 'Calibration', 'Opened pool', r.name); return x }))} />}
          {r.status === 'DRAFT' && <IconBtn icon="pi-trash" tone="danger" title="Delete pool" disabled={!can('CALIBRATION', 'delete')} onClick={() => confirmDialog({ title: 'Delete pool?', message: <>Delete <b>{r.name}</b>? Its members become unpooled.</>, onAccept: () => toast.result(run((d) => deletePool(d, r.id))) })} />}
        </div>
      ),
    },
  ]

  if (!cycle) return <Empty icon="pi-sliders-v" title="No year-end review yet">Launch the Year-End Review first.</Empty>
  return (
    <div className="pms-master">
      <PageHeader title="Calibration" crumbs={['Year-End Review', 'Calibration']}
        actions={<div style={{ width: 300 }}><Select value={cycleId} options={cycles.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => setParams({ cycle: v })} /></div>} />
      <Guide title="Calibration makes ratings consistent before pay decisions">
        Group employees doing comparable work into pools (here: by <b>{({ BU_BAND: 'business unit and grade band', BU: 'business unit', DEPARTMENT: 'department' } as const)[cycle.calibration.poolBy]}</b>), schedule a session with the managers and the BU head,
        then open the board. Discuss evidence, record a reason for every change and lock the pool. The guideline is a reference, not a forced curve.
      </Guide>
      {!cycle.calibration.enabled && <Guide tone="warn" title="Calibration is off for this cycle">Manager ratings become final directly. Switch it on in Cycle Setup › Check-in & Review › Calibration & Release.</Guide>}
      {unpooled.length > 0 && (
        <Guide tone="warn" title={`${unpooled.length} rated employee(s) are not in a pool`}>
          {unpooled.map((r) => name(r.employeeId)).join(', ')}. Use <b>Auto-build</b> or add them to a pool.
        </Guide>
      )}
      <Grid<Row> rows={rows} cols={cols} title="Pools"
        empty={<Empty icon="pi-users" title="No pools yet">Auto-build creates one pool per group with the managers and heads as participants.</Empty>}
        header={
          <div className="d-flex gap-2">
            <OutlineBtn icon="pi-bolt" disabled={!can('CALIBRATION', 'create')} title={can('CALIBRATION', 'create') ? 'Create a pool for each group of employees not yet in a pool' : NO_PERM}
              onClick={() => toast.result(run((d) => { const x = autoBuildPools(d, cycleId, me.id); if (x.ok) audit(d, me.id, 'Calibration', 'Auto-built pools', cycle.name); return x }))}>Auto-build</OutlineBtn>
            <PrimaryBtn disabled={!can('CALIBRATION', 'create')} title={can('CALIBRATION', 'create') ? undefined : NO_PERM} onClick={() => setForm(blank())}>New Pool</PrimaryBtn>
          </div>
        } />

      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? `Edit pool · ${form.name}` : 'New calibration pool'} size="lg"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} onPrimary={() => { const r = run((d) => savePool(d, form!, me.id)); toast.result(r); if (r.ok) setForm(null) }} />}>
        {form && (
          <div className="row g-3">
            <div className="col-md-6"><TextInput label="Pool Name" required value={form.name} placeholder="e.g. Commercial · Middle (G4-G5)" onChange={(v) => setForm({ ...form, name: v })} /></div>
            <div className="col-md-6"><Select label="Facilitator (HRBP)" value={form.facilitatorId} options={facilitators} onChange={(v) => setForm({ ...form, facilitatorId: v })} /></div>
            <div className="col-12">
              <MultiSelectField label="Members" required value={form.memberIds}
                options={rated.filter((r) => !pooled.has(r.employeeId) || form.memberIds.includes(r.employeeId)).map((r) => { const e = db.employees.find((x) => x.id === r.employeeId)!; return { value: e.id, label: `${e.name} · ${e.businessUnit} · ${e.grade}` } })}
                hint="Each employee can be in one pool. Aim for comparable roles and grades." onChange={(v) => setForm({ ...form, memberIds: v })} />
            </div>
            <div className="col-md-8"><MultiSelectField label="Participants" value={form.participantIds} options={managers} hint="Managers of the members and the BU head (chair)." onChange={(v) => setForm({ ...form, participantIds: v })} /></div>
            <div className="col-md-4"><DateInput label="Session Date" value={form.sessionDate} onChange={(v) => setForm({ ...form, sessionDate: v })} /></div>
          </div>
        )}
      </ErpModal>

      <ErpModal open={!!sched} onClose={() => setSched(null)} title="Schedule the calibration session"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setSched(null)} primary="Schedule & notify" disabled={!sched?.date} reason="Choose the date."
          onPrimary={() => { const r = run((d) => schedulePool(d, sched!.id, sched!.date!, me.id)); toast.result(r); if (r.ok) setSched(null) }} />}>
        {sched && (
          <>
            <p className="text-muted">The facilitator and participants receive N25 with the date. The pack (distribution, manager patterns, 9-box) is the board itself.</p>
            <DateInput label="Session Date" required value={sched.date} onChange={(v) => setSched({ ...sched, date: v })} />
          </>
        )}
      </ErpModal>
    </div>
  )
}

/* ---------------- board (S-C1) ---------------- */
type Move = { f: ReviewForm; rating?: number; potential?: Level3; reason: string }

export function CalibrationBoard() {
  const { poolId } = useParams<{ poolId: string }>()
  const { db, me, can } = useErp()
  const nav = useNavigate()
  const pool = db.pools.find((x) => x.id === poolId)
  const [view, setView] = useState<'ratings' | 'ninebox'>('ratings')
  const [open, setOpen] = useState<ReviewForm | null>(null)
  const [move, setMove] = useState<Move | null>(null)
  const [lock, setLock] = useState<{ note: string } | null>(null)
  const [drag, setDrag] = useState<string | null>(null)
  if (!pool) return <Empty icon="pi-th-large" title="Pool not found" action={<OutlineBtn onClick={() => nav('/erp/calibration')}>Back to pools</OutlineBtn>} />
  const cycle = db.cycles.find((c) => c.id === pool.cycleId)!
  const scale = scaleOf(db, cycle)
  const name = (id?: string | null) => db.employees.find((e) => e.id === id)?.name ?? '-'
  const rs = poolReviews(db, pool).filter((r) => r.rated)
  const inBoard = rs.filter((r) => r.calibration.rating !== undefined || r.finalRating !== undefined)
  const waiting = rs.filter((r) => !inBoard.includes(r))
  const dist = poolDistribution(db, pool)
  const patterns = managerPatterns(db, pool)
  const editable = pool.status === 'OPEN' && can('CALIBRATION', 'edit')
  const cur = (r: ReviewForm) => r.finalRating ?? r.calibration.rating ?? r.manager.proposedRating
  const pot = (r: ReviewForm) => r.calibration.potential ?? r.manager.potential
  const outside = dist.filter((d) => d.outside)
  const canMove = (r: ReviewForm) => editable && r.status === 'IN_CALIBRATION'

  const startMove = (f: ReviewForm, to: { rating?: number; potential?: Level3 }) => {
    if (!canMove(f)) return
    setMove({ f, rating: to.rating ?? cur(f), potential: to.potential ?? pot(f), reason: '' })
  }
  const onDrop = (e: DragEvent, to: { rating?: number; potential?: Level3 }) => {
    e.preventDefault()
    const f = rs.find((r) => r.id === drag)
    setDrag(null)
    if (f) startMove(f, to)
  }
  const card = (r: ReviewForm) => {
    const e = db.employees.find((x) => x.id === r.employeeId)!
    const changed = r.calibration.changes.some((x) => x.to !== undefined)
    return (
      <div key={r.id} className={`pms-erp-ccard ${changed ? 'is-changed' : ''} ${canMove(r) ? 'is-drag' : ''}`} draggable={canMove(r)}
        onDragStart={() => setDrag(r.id)} onDragEnd={() => setDrag(null)} onClick={() => setOpen(r)} title="Click for details">
        <div className="pms-erp-ccard__name">{e.name}</div>
        <small>{e.designation} · {e.grade}</small>
        <small>Mgr: {name(r.managerId)}</small>
        <div className="pms-erp-ccard__foot">
          {changed ? <span className="pms-erp-ccard__chg" title="Changed in calibration">{r.calibration.preRating} → {cur(r)}</span> : <span>Proposed {r.manager.proposedRating}</span>}
          {pot(r) && <span className="pms-erp-ccard__pot">Pot. {LVL[pot(r)!]}</span>}
          {r.manager.promotion?.recommended && <i className="pi pi-angle-double-up" title="Promotion recommended" />}
        </div>
      </div>
    )
  }

  return (
    <div className="pms-master">
      <PageHeader title={`Calibration · ${pool.name}`} crumbs={['Year-End Review', 'Calibration', pool.name]}
        sub={<>{cycle.name} · facilitator {name(pool.facilitatorId)} · session {pool.sessionDate ? fmtDate(pool.sessionDate) : 'not scheduled'} · <Badge text={POOL_BADGE[pool.status][0]} kind={POOL_BADGE[pool.status][1]} /></>}
        actions={<>
          <OutlineBtn icon="pi-arrow-left" onClick={() => nav('/erp/calibration')}>Pools</OutlineBtn>
          <OutlineBtn icon="pi-download" disabled={!can('EXPORT')} onClick={() => downloadCsv(`calibration-${pool.name}.csv`, ['Employee', 'Grade', 'Manager', 'Proposed', 'Calibrated', 'Potential', 'Status', 'Changes'],
            rs.map((r) => [name(r.employeeId), db.employees.find((e) => e.id === r.employeeId)?.grade, name(r.managerId), r.manager.proposedRating ?? '', cur(r) ?? '', pot(r) ?? '', REVIEW_LABEL[r.status], r.calibration.changes.map((x) => x.reason).join(' | ')]))}>Export</OutlineBtn>
          {pool.status === 'OPEN' && <PrimaryBtn icon="pi pi-lock" disabled={!editable} title={editable ? undefined : NO_PERM} onClick={() => setLock({ note: '' })}>Lock pool</PrimaryBtn>}
        </>} />
      {pool.status === 'OPEN' && <Guide title="Session flow">1) Check the distribution against the guideline. 2) Discuss 5s and 1-2s first. 3) Then borderline 3/4 cases. 4) Agree potential on the 9-box. 5) Confirm promotions. 6) Lock. <b>Drag a card</b> to another column or box (or click it) to change the rating or potential; every change needs a reason.</Guide>}
      {pool.status === 'LOCKED' && <Guide tone="success" title="Locked">Final ratings are set. Release them from Review Tracker & Release.</Guide>}
      {waiting.length > 0 && <Guide tone="warn" title={`${waiting.length} assessment(s) not in calibration yet`}>{waiting.map((r) => `${name(r.employeeId)} (${REVIEW_LABEL[r.status]})`).join(', ')}. The pool can be locked once every assessment is submitted.</Guide>}

      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <Card title="Distribution vs guideline" actions={outside.length > 0 && <small className="text-danger"><i className="pi pi-exclamation-triangle" /> Outside guideline for rating {outside.map((o) => o.rating).join(', ')}</small>}>
            {[...dist].sort((a, b) => b.rating - a.rating).map((d) => (
              <div key={d.rating} className="pms-erp-dist">
                <span className="pms-erp-dist__lbl">{d.rating} · {scale?.levels.find((l) => l.value === d.rating)?.label}</span>
                <div className="pms-erp-dist__track">
                  <span className="pms-erp-dist__band" style={{ left: `${d.min}%`, width: `${d.max - d.min}%` }} title={`Guideline ${d.min}-${d.max}%`} />
                  <span className={`pms-erp-dist__bar ${d.outside ? 'is-out' : ''}`} style={{ width: `${d.pct}%` }} />
                </div>
                <span className={`pms-erp-dist__val ${d.outside ? 'text-danger' : ''}`}>{d.count} · {d.pct}%</span>
                <small className="text-muted">{d.min}-{d.max}%</small>
              </div>
            ))}
            <small className="pms-erp-hint">Shaded band = guideline range. {cycle.calibration.enforcement === 'BLOCK' ? 'Locking outside it needs a justification.' : 'Outside the range is a warning only.'}</small>
          </Card>
        </div>
        <div className="col-lg-5">
          <Card title="Manager rating patterns">
            <table className="table pms-erp-mini-table mb-0">
              <thead><tr><th>Manager</th><th>People</th><th>Avg proposed</th><th>vs pool</th></tr></thead>
              <tbody>
                {patterns.map((m) => (
                  <tr key={m.managerId}><td>{name(m.managerId)}</td><td>{m.count}</td><td>{m.avg}</td><td className={m.flag ? 'text-danger fw-semibold' : ''}>{m.diff > 0 ? '+' : ''}{m.diff}{m.flag && <i className="pi pi-flag ms-1" title="Rates noticeably higher or lower than the pool" />}</td></tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>

      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="pms-erp-seg" role="tablist">
          <button type="button" role="tab" aria-selected={view === 'ratings'} className={view === 'ratings' ? 'is-on' : ''} onClick={() => setView('ratings')}>By rating</button>
          <button type="button" role="tab" aria-selected={view === 'ninebox'} className={view === 'ninebox' ? 'is-on' : ''} onClick={() => setView('ninebox')}>9-box</button>
        </div>
        <small className="text-muted">{inBoard.length} of {rs.length} on the board</small>
      </div>

      {view === 'ratings' ? (
        <div className="pms-erp-board">
          {[5, 4, 3, 2, 1].map((k) => {
            const lv = scale?.levels.find((l) => l.value === k)
            const list = inBoard.filter((r) => Math.round(cur(r)!) === k)
            return (
              <div key={k} className={`pms-erp-board__col ${drag ? 'is-target' : ''}`} onDragOver={(e) => editable && e.preventDefault()} onDrop={(e) => onDrop(e, { rating: k })}>
                <div className="pms-erp-board__head" style={{ borderTopColor: lv?.color }}><b>{k}</b> {lv?.label}<span>{list.length}</span></div>
                {list.map(card)}
                {list.length === 0 && <div className="pms-erp-board__empty">Drop here</div>}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="pms-erp-ninebox">
          <div className="pms-erp-ninebox__y">Potential</div>
          {(['HIGH', 'MEDIUM', 'LOW'] as Level3[]).map((p) => (['LOW', 'MEDIUM', 'HIGH'] as Level3[]).map((perf) => {
            const list = inBoard.filter((r) => (pot(r) ?? 'MEDIUM') === p && PERF_LEVEL(cur(r)) === perf)
            const tone = (p === 'HIGH' && perf === 'HIGH') ? 'star' : (p === 'LOW' && perf === 'LOW') ? 'low' : ''
            return (
              <div key={p + perf} className={`pms-erp-ninebox__cell ${tone ? `is-${tone}` : ''}`} onDragOver={(e) => editable && e.preventDefault()}
                onDrop={(e) => { const f = rs.find((r) => r.id === drag); const r0 = f ? cur(f) : undefined; onDrop(e, { potential: p, rating: PERF_LEVEL(r0) === perf ? r0 : perf === 'LOW' ? 2 : perf === 'MEDIUM' ? 3 : 4 }) }}>
                <div className="pms-erp-ninebox__lbl">{NINE_BOX[p][perf]} <span>{list.length}</span></div>
                {list.map(card)}
              </div>
            )
          }))}
          <div className="pms-erp-ninebox__x"><span>Low performance (1-2)</span><span>Medium (3)</span><span>High (4-5)</span></div>
        </div>
      )}

      <ErpModal open={!!open} onClose={() => setOpen(null)} size="xl" staticBackdrop={false} title={open ? `${name(open.employeeId)} · ${REVIEW_LABEL[open.status]}` : ''}
        footer={open && canMove(open) ? <FormButtons secondary="Close" onSecondary={() => setOpen(null)} primary="Change rating / potential" onPrimary={() => { const f = open; setOpen(null); startMove(f, {}) }} /> : undefined}>
        {open && <ReviewSummary db={db} f={db.reviews.find((r) => r.id === open.id) ?? open} />}
      </ErpModal>

      <ErpModal open={!!move} onClose={() => setMove(null)} title={move ? `Calibrate · ${name(move.f.employeeId)}` : ''}
        footer={<FormButtons secondary="Cancel" onSecondary={() => setMove(null)} primary="Record change" disabled={cycle.calibration.reasonMandatory && !move?.reason.trim()} reason="A reason is required (R25)."
          onPrimary={() => { const r = run((d) => moveRating(d, move!.f.id, { rating: move!.rating, potential: move!.potential }, move!.reason, me.id)); toast.result(r); if (r.ok) setMove(null) }} />}>
        {move && (
          <div className="row g-3">
            <div className="col-12"><small className="text-muted">Proposed by {name(move.f.managerId)}: <b>{ratingLabel(db, cycle, move.f.manager.proposedRating)}</b> · current: <b>{ratingLabel(db, cycle, cur(move.f))}</b></small></div>
            <div className="col-md-6"><Select label="Calibrated Rating" value={String(move.rating ?? '')} options={(scale?.levels ?? []).slice().sort((a, b) => b.value - a.value).map((l) => ({ value: String(l.value), label: `${l.value} · ${l.label}` }))} onChange={(v) => setMove({ ...move, rating: Number(v) })} /></div>
            <div className="col-md-6"><Radios label="Potential" value={move.potential ?? 'MEDIUM'} options={[{ value: 'LOW', label: 'Low' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'HIGH', label: 'High' }]} onChange={(v) => setMove({ ...move, potential: v as Level3 })} /></div>
            <div className="col-12"><TextArea label="Reason" required={cycle.calibration.reasonMandatory} value={move.reason} rows={3} placeholder="Evidence discussed, e.g. compared with peers rated 4; growth came from inherited accounts." onChange={(v) => setMove({ ...move, reason: v })} /></div>
            <div className="col-12"><small className="pms-erp-hint">The manager sees the change and the reason before the review discussion (N26).</small></div>
          </div>
        )}
      </ErpModal>

      <ErpModal open={!!lock} onClose={() => setLock(null)} title={`Lock ${pool.name}?`}
        footer={<FormButtons secondary="Cancel" onSecondary={() => setLock(null)} primary="Lock pool"
          disabled={waiting.length > 0 || (outside.length > 0 && cycle.calibration.enforcement === 'BLOCK' && !lock?.note.trim())}
          reason={waiting.length ? 'Some assessments are not in calibration yet.' : 'A justification is required: the distribution is outside the guideline.'}
          onPrimary={() => { const r = run((d) => { const x = lockPool(d, pool.id, me.id, lock!.note); if (x.ok) audit(d, me.id, 'Calibration', 'Locked pool', pool.name); return x }); toast.result(r); if (r.ok) setLock(null) }} />}>
        {lock && (
          <>
            <p>Calibrated ratings become <b>final</b> for {inBoard.length} employee(s). Managers are told how many ratings in their team changed (N26). Ratings stay hidden from employees until released.</p>
            {outside.length > 0 && <Guide tone="warn" title="Outside the guideline">Rating {outside.map((o) => `${o.rating}: ${o.pct}% (guideline ${o.min}-${o.max}%)`).join(' · ')}</Guide>}
            <TextArea label="Justification / session note" required={outside.length > 0 && cycle.calibration.enforcement === 'BLOCK'} value={lock.note} rows={3} onChange={(v) => setLock({ note: v })} />
          </>
        )}
      </ErpModal>
    </div>
  )
}
