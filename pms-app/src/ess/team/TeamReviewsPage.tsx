/* ESS › My Team › Team Reviews (BRD S-M6): year-end status of the team, distribution vs guideline,
   second-level queue, 360 nomination approvals, previous-manager input. */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useDb, run } from '../../store/db'
import { useCurrentUser } from '../../store/hooks'
import type { ReviewForm } from '../../domain/types'
import { decideNominations, nextActor, remindReviews, reviewCycleOf, reviewScores, scaleOf, stepOpen } from '../../domain/review'
import { fmtDate } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { AppDialog } from '../../shared/components/AppDialog'
import { CheckField } from '../../shared/components/Fields'
import { CustomDataTable, type Col } from '../../shared/components/CustomDataTable'
import { toast } from '../../shared/components/feedback'
import { Avatar, EmptyState, InstructionPanel, KpiTiles } from '../../shared/pms/widgets'
import { ReviewBadge } from '../review/reviewUi'
import { REL_LABEL } from '../review/MyReviewPage'

type Tab = 'team' | 'l2' | 'nominations' | 'previous'
interface Row { id: string; f: ReviewForm; name: string; designation: string; score: number | null; calc: number | null; proposed?: number; next: string; mine: boolean }

export function TeamReviewsPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'team'
  const [filter, setFilter] = useState<string | null>(null)
  const [nom, setNom] = useState<ReviewForm | null>(null)
  const cycle = reviewCycleOf(db, me.id) ?? db.cycles.find((c) => db.reviews.some((r) => r.cycleId === c.id && r.l2ReviewerId === me.id))

  const lists = useMemo(() => {
    if (!cycle) return { team: [], l2: [], nominations: [], previous: [] } as Record<Tab, ReviewForm[]>
    const rs = db.reviews.filter((r) => r.cycleId === cycle.id)
    return {
      team: rs.filter((r) => r.managerId === me.id),
      l2: rs.filter((r) => r.l2ReviewerId === me.id),
      nominations: rs.filter((r) => r.managerId === me.id && r.nominations.length > 0),
      previous: rs.filter((r) => db.employees.find((e) => e.id === r.employeeId)?.previousManagerId === me.id),
    }
  }, [db, cycle, me.id])

  const rows: Row[] = useMemo(() => lists[tab].map((f) => {
    const e = db.employees.find((x) => x.id === f.employeeId)!
    const sc = reviewScores(db, f, 'manager')
    const nx = nextActor(db, f)
    return {
      id: f.id, f, name: e.name, designation: e.designation, score: sc.overall, calc: sc.calcRating, proposed: f.manager.proposedRating,
      next: nx.label, mine: nx.who === me.id || (tab === 'nominations' && f.nominationsStatus === 'PROPOSED'),
    }
  }).sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name)), [db, lists, tab, me.id])

  if (!cycle || (lists.team.length + lists.l2.length + lists.previous.length === 0)) return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team' }, { label: 'Team Reviews' }]} />
      <EmptyState icon="users" title="No team reviews" text="Team Reviews lists the year-end reviews of your reportees once HR launches the year-end phase." />
    </div>
  )
  const scale = scaleOf(db, cycle)
  const mw = stepOpen(db, cycle, 'manager')
  const team = lists.team
  const cnt = (st: ReviewForm['status'][]) => team.filter((f) => st.includes(f.status)).length
  const kpis = [
    { key: 'SELF', label: 'With employee', value: cnt(['NOT_STARTED', 'SELF_IN_PROGRESS']), icon: 'user', bg: '#F2F4F7', fg: '#667085' },
    { key: 'MINE', label: 'Waiting for me', value: team.filter((f) => nextActor(db, f).who === me.id).length + lists.l2.filter((f) => f.status === 'PENDING_L2').length, icon: 'clock', bg: '#FFFAEB', fg: '#B54708' },
    { key: 'HR', label: 'In calibration', value: cnt(['MANAGER_SUBMITTED', 'PENDING_L2', 'IN_CALIBRATION', 'CALIBRATED']), icon: 'sliders-h', bg: '#F4F3FF', fg: '#5925DC' },
    { key: 'DONE', label: 'Released', value: cnt(['RELEASED', 'DISCUSSED', 'ACKNOWLEDGED', 'APPEALED', 'APPEAL_RESOLVED', 'CLOSED']), icon: 'check-circle', bg: '#ECFDF3', fg: '#027A48' },
  ]
  const FILTER: Record<string, (r: Row) => boolean> = {
    SELF: (r) => ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(r.f.status),
    MINE: (r) => r.mine,
    HR: (r) => ['MANAGER_SUBMITTED', 'PENDING_L2', 'IN_CALIBRATION', 'CALIBRATED'].includes(r.f.status),
    DONE: (r) => ['RELEASED', 'DISCUSSED', 'ACKNOWLEDGED', 'APPEALED', 'APPEAL_RESOLVED', 'CLOSED'].includes(r.f.status),
  }
  const shown = rows.filter((r) => !filter || tab !== 'team' || FILTER[filter]!(r))
  // distribution of proposed ratings in my team vs guideline
  const proposed = team.map((f) => f.manager.proposedRating).filter((x): x is number => !!x)
  const dist = cycle.calibration.guideline.map((g) => {
    const n = proposed.filter((x) => x === g.rating).length
    const pct = proposed.length ? Math.round((n / proposed.length) * 100) : 0
    return { ...g, n, pct, out: proposed.length >= 3 && (pct < g.min || pct > g.max), color: scale?.levels.find((l) => l.value === g.rating)?.color }
  })
  const remindable = rows.filter((r) => ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(r.f.status))

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Employee', locked: true, body: (r) => <div className="d-flex align-items-center gap-2"><Avatar name={r.name} size={32} /><div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.designation}</small></div></div> },
    { field: 'status', header: 'Status', body: (r) => <span className="d-inline-flex gap-1 align-items-center"><ReviewBadge status={r.f.status} />{r.mine && <span className="pms-dot" title="Waiting for you" />}</span>, searchText: (r) => r.f.status },
    ...(tab === 'nominations' ? [
      { field: 'noms', header: 'Nominated', sortable: false, body: (r: Row) => r.f.nominations.map((n) => db.employees.find((e) => e.id === n.employeeId)?.name).join(', ') },
      { field: 'ns', header: 'List', body: (r: Row) => (r.f.nominationsStatus === 'PROPOSED' ? <span className="pms-text-warn fw-semibold">Awaiting approval</span> : 'Approved') },
    ] : [
      { field: 'score', header: 'Score', align: 'center' as const, body: (r: Row) => r.score ?? '-' },
      { field: 'proposed', header: 'Proposed', align: 'center' as const, body: (r: Row) => r.proposed ? <b style={{ color: scale?.levels.find((l) => l.value === r.proposed)?.color }}>{r.proposed}</b> : <span className="pms-hint">{r.calc ? `calc ${r.calc}` : '-'}</span> },
      { field: 'final', header: 'Final', align: 'center' as const, body: (r: Row) => (r.f.releasedToManagerOn || r.f.releasedOn ? <b>{r.f.finalRating ?? '-'}</b> : <span className="pms-hint" title="Shown after calibration">-</span>) },
      { field: 'next', header: 'Next step', body: (r: Row) => r.next },
    ]),
    {
      field: 'action', header: 'Action', sortable: false,
      body: (r) => tab === 'nominations' ? (
        r.f.nominationsStatus === 'PROPOSED' ? <button type="button" className="ws-action-btn ws-action-btn-approve" title="Approve list" onClick={() => setNom(r.f)}><i className="pi pi-check-square" /></button> : null
      ) : (
        <button type="button" className={`ws-action-btn ${r.mine ? 'ws-action-btn-approve' : ''}`} title={r.mine ? 'Assess' : 'View'} onClick={() => nav(`/ess/team/reviews/${r.f.id}`)}><i className={`pi ${r.mine ? 'pi-pencil' : 'pi-eye'}`} /></button>
      ),
    },
  ]
  const TABS: { k: Tab; l: string; n: number; show: boolean }[] = [
    { k: 'team', l: 'My team', n: team.length, show: true },
    { k: 'l2', l: 'Second-level queue', n: lists.l2.filter((f) => f.status === 'PENDING_L2').length, show: lists.l2.length > 0 },
    { k: 'nominations', l: '360 nominations', n: lists.nominations.filter((f) => f.nominationsStatus === 'PROPOSED').length, show: cycle.reviewTemplate.steps.feedback360 && lists.nominations.length > 0 },
    { k: 'previous', l: 'Previous team', n: lists.previous.filter((f) => !f.previousManagerInput).length, show: lists.previous.length > 0 },
  ]

  return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team' }, { label: 'Team Reviews' }]} right={
        <div className="d-flex gap-2 align-items-center">
          <span className="pms-hint">{cycle.name} · manager step {mw.open ? `open till ${fmtDate(mw.until)}` : 'closed'}</span>
          {remindable.length > 0 && tab === 'team' && <button className="btn-outline-secondary px-3" onClick={() => toast.result(run((d) => remindReviews(d, remindable.map((r) => r.id))), 'Reminders sent')}><i className="pi pi-bell me-1" /> Remind ({remindable.length})</button>}
        </div>
      } />
      <InstructionPanel id="team-review" title="Assessing your team">
        <p>Open each review once the self-assessment is submitted. Goal ratings start from the calculated value{cycle.reviewTemplate.ratingMethod === 'HYBRID' ? ` (you may adjust by ±${cycle.reviewTemplate.overrideLimit || 'any'} with a reason)` : ''}; rate each competency and propose the overall rating with strengths and development areas.</p>
        <p>Ratings you propose are <b>not shown to employees</b> until HR calibrates and releases them. Keep an eye on your team's distribution against the guideline below.</p>
      </InstructionPanel>
      <KpiTiles items={kpis} active={filter} onPick={(k) => { setFilter(k); if (tab !== 'team') setParams({}) }} />

      <div className="pms-review-layout">
        <div className="pms-card">
          <div className="ws-status-tabs mb-1">
            {TABS.filter((t) => t.show).map((t) => <button key={t.k} type="button" className={`ws-status-tab ${tab === t.k ? 'active' : ''}`} onClick={() => setParams(t.k === 'team' ? {} : { tab: t.k })}>{t.l}<span className="ws-status-count">({t.n})</span></button>)}
          </div>
          <CustomDataTable rows={shown} columns={cols} countLabel="Reviews" searchPlaceholder="Search..." />
        </div>
        <aside className="pms-card pms-side">
          <h6 className="pms-side__title">My team's proposed ratings</h6>
          <small className="pms-hint mb-2">{proposed.length} of {team.length} rated · guideline range in grey</small>
          <div className="pms-dist">
            {dist.map((d) => (
              <div key={d.rating} className="pms-dist__row" title={`Guideline ${d.min}-${d.max}%`}>
                <span>{d.rating}</span>
                <div className="pms-dist__bar">
                  <i className="pms-dist__band" style={{ left: `${d.min}%`, width: `${Math.max(1, d.max - d.min)}%` }} />
                  <b style={{ width: `${d.pct}%`, background: d.color }} />
                </div>
                <em className={d.out ? 'pms-text-warn' : ''}>{d.n} · {d.pct}%</em>
              </div>
            ))}
          </div>
          {dist.some((d) => d.out) && <p className="pms-text-warn small mt-2 mb-0"><i className="pi pi-exclamation-triangle" /> Your distribution is outside the guideline. It is reviewed in calibration.</p>}
        </aside>
      </div>
      <NominationsDialog f={nom} onClose={() => setNom(null)} />
    </div>
  )
}

function NominationsDialog({ f, onClose }: { f: ReviewForm | null; onClose: () => void }) {
  const db = useDb()
  const me = useCurrentUser()!
  const [ok, setOk] = useState<string[]>([])
  useEffect(() => { if (f) setOk(f.nominations.map((n) => n.employeeId)) }, [f?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return null
  const name = db.employees.find((e) => e.id === f.employeeId)?.name
  return (
    <AppDialog open onClose={onClose} header={`Feedback providers for ${name}`} size="md" footer={
      <><button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button><button className="apply-btn" disabled={!ok.length} onClick={() => { const r = run((d) => decideNominations(d, f.id, ok, me.id)); toast.result(r, 'Requests sent'); if (r.ok) onClose() }}><i className="pi pi-send" /> Approve & send {ok.length}</button></>
    }>
      <p className="pms-hint mb-3">Untick anyone who did not work closely with {name} this year. Approved people receive a 360 request.</p>
      {f.nominations.map((n) => {
        const e = db.employees.find((x) => x.id === n.employeeId)
        return (
          <div key={n.employeeId} className="pms-nom-row">
            <CheckField label="" checked={ok.includes(n.employeeId)} onChange={(v) => setOk(v ? [...ok, n.employeeId] : ok.filter((x) => x !== n.employeeId))} />
            <Avatar name={e?.name ?? '?'} size={28} />
            <div className="flex-grow-1"><div className="fw-semibold">{e?.name}</div><small className="pms-hint">{e?.designation} · {REL_LABEL[n.relationship]}</small></div>
          </div>
        )
      })}
    </AppDialog>
  )
}
