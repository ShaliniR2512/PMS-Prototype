/* ESS › My Team › Team Check-ins (BRD S-M4, G2, H3): see the team's progress, respond to check-ins,
   record the mid-year conversation. */
import { useEffect, useMemo, useState } from 'react'
import { useDb, run } from '../../store/db'
import { useCurrentUser, activeCycleOf } from '../../store/hooks'
import type { Checkin, Employee, ProgressStatus } from '../../domain/types'
import { checkinOf, checkinPeriods, currentPeriod, reviewCheckin, scaleOf } from '../../domain/review'
import { reportees, todayISO } from '../../domain/workflow'
import { goalPct } from '../../domain/okr'
import { fmtDate } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { AppDialog } from '../../shared/components/AppDialog'
import { CustomDataTable, type Col } from '../../shared/components/CustomDataTable'
import { DateField, TextAreaField } from '../../shared/components/Fields'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { toast } from '../../shared/components/feedback'
import { formatValue } from '../../shared/pms/goal-ui'
import { Avatar, EmptyState, InstructionPanel, KpiTiles } from '../../shared/pms/widgets'
import { ProgressBadge, ProgressBar, RatingPicker } from '../review/reviewUi'

interface Row { id: string; emp: Employee; name: string; current?: Checkin; mid?: Checkin; latest?: Checkin; waiting: Checkin[]; mix: Record<ProgressStatus, number>; approved: boolean }
const CI_BADGE = (c?: Checkin) => !c ? <span className="pms-hint">Not started</span>
  : c.status === 'DRAFT' ? <StatusBadge status="Draft" color="default" /> : c.status === 'SUBMITTED' ? <StatusBadge status="Awaiting you" color="warning" /> : <StatusBadge status="Discussed" color="success" />

export function TeamCheckinsPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const cycle = activeCycleOf(db)
  const [filter, setFilter] = useState<string | null>(null)
  const [open, setOpen] = useState<Checkin | null>(null)
  const period = cycle ? currentPeriod(db, cycle) : undefined

  const rows: Row[] = useMemo(() => {
    if (!cycle || !period) return []
    return reportees(db, me.id).map((e) => {
      const s = db.sheets.find((x) => x.cycleId === cycle.id && x.employeeId === e.id)
      const all = s ? db.checkins.filter((c) => c.sheetId === s.id) : []
      const latest = [...all].filter((c) => c.status !== 'DRAFT').sort((a, b) => (b.submittedOn ?? '').localeCompare(a.submittedOn ?? ''))[0]
      const mix = { ON_TRACK: 0, AT_RISK: 0, BEHIND: 0, COMPLETED: 0 } as Record<ProgressStatus, number>
      latest?.entries.forEach((x) => { if (x.status) mix[x.status]++ })
      return {
        id: e.id, emp: e, name: e.name, approved: !!s && ['APPROVED', 'APPROVED_EDITED'].includes(s.status),
        current: s && checkinOf(db, s.id, period.key), mid: s && checkinOf(db, s.id, 'MID_YEAR'), latest, mix,
        waiting: all.filter((c) => c.status === 'SUBMITTED'),
      }
    })
  }, [db, cycle, period, me.id])

  if (!cycle || !period) return <EmptyState icon="calendar" title="No active cycle" />
  if (rows.length === 0) return <EmptyState icon="users" title="No team members" text="Team Check-ins is for managers with direct reports." />
  const midOn = cycle.phases.MID_YEAR.status !== 'NOT_STARTED'
  const kpis = [
    { key: 'WAIT', label: 'Awaiting my response', value: rows.filter((r) => r.waiting.length).length, icon: 'clock', bg: '#FFFAEB', fg: '#B54708' },
    { key: 'NONE', label: `No ${period.label} update`, value: rows.filter((r) => r.approved && !r.current).length, icon: 'circle', bg: '#F2F4F7', fg: '#667085' },
    { key: 'RISK', label: 'Goals at risk / behind', value: rows.reduce((a, r) => a + r.mix.AT_RISK + r.mix.BEHIND, 0), icon: 'exclamation-triangle', bg: '#FEF3F2', fg: '#B42318' },
    ...(midOn ? [{ key: 'MID', label: 'Mid-year completed', value: rows.filter((r) => r.mid?.status === 'REVIEWED').length, icon: 'check-circle', bg: '#ECFDF3', fg: '#027A48' }] : []),
  ]
  const shown = rows.filter((r) => !filter || (filter === 'WAIT' ? r.waiting.length : filter === 'NONE' ? r.approved && !r.current : filter === 'RISK' ? r.mix.AT_RISK + r.mix.BEHIND : r.mid?.status === 'REVIEWED'))

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Employee', locked: true, body: (r) => <div className="d-flex align-items-center gap-2"><Avatar name={r.name} size={32} /><div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.emp.designation}</small></div></div> },
    { field: 'current', header: period.label, sortable: false, body: (r) => (r.approved ? CI_BADGE(r.current) : <span className="pms-hint">Goals not approved</span>) },
    ...(midOn ? [{ field: 'mid', header: 'Mid-year', sortable: false, body: (r: Row) => (r.approved ? CI_BADGE(r.mid) : '-') }] : []),
    {
      field: 'mix', header: 'Goal status (latest)', sortable: false,
      body: (r) => r.latest ? (
        <span className="pms-mix">
          {(['ON_TRACK', 'AT_RISK', 'BEHIND', 'COMPLETED'] as ProgressStatus[]).filter((k) => r.mix[k]).map((k) => <span key={k} className={`pms-mix__${k.toLowerCase()}`} title={k}>{r.mix[k]}</span>)}
        </span>
      ) : <span className="pms-hint">-</span>,
    },
    { field: 'latest', header: 'Last update', body: (r) => fmtDate(r.latest?.submittedOn), searchText: (r) => r.latest?.submittedOn ?? '' },
    {
      field: 'action', header: 'Action', sortable: false,
      body: (r) => {
        const target = r.waiting[0] ?? r.latest
        return target ? (
          <button type="button" className={`ws-action-btn ${r.waiting.length ? 'ws-action-btn-approve' : ''}`} title={r.waiting.length ? 'Respond' : 'View'} onClick={() => setOpen(target)}>
            <i className={`pi ${r.waiting.length ? 'pi-comments' : 'pi-eye'}`} />
          </button>
        ) : null
      },
    },
  ]

  return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team' }, { label: 'Team Check-ins' }]} right={<span className="pms-hint">{cycle.name} · current period {period.label}</span>} />
      <InstructionPanel id="team-checkin" title="Responding to check-ins">
        <p>Open a submitted check-in to comment on each goal. For the <b>mid-year</b> update, hold the conversation first, then record its date and development actions.{cycle.checkins.managerResponseRequired ? ' A comment is required before you mark a check-in as discussed.' : ''}</p>
      </InstructionPanel>
      <KpiTiles items={kpis} active={filter} onPick={setFilter} />
      <div className="pms-card">
        <CustomDataTable rows={shown} columns={cols} countLabel="Team members" searchPlaceholder="Search team..." />
      </div>
      <RespondDialog ci={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function RespondDialog({ ci, onClose }: { ci: Checkin | null; onClose: () => void }) {
  const db = useDb()
  const me = useCurrentUser()!
  const cycle = ci && db.cycles.find((c) => c.id === ci.cycleId)
  const [comments, setComments] = useState<Record<string, string>>({})
  const [overall, setOverall] = useState('')
  const [date, setDate] = useState<string | undefined>()
  const [dev, setDev] = useState('')
  const [rating, setRating] = useState<number | undefined>()
  useEffect(() => {
    if (!ci) return
    setComments(Object.fromEntries(ci.entries.map((e) => [e.goalId, e.managerComment ?? ''])))
    setOverall(ci.managerOverall ?? ''); setDate(ci.conversationDate ?? todayISO(db)); setDev(ci.devActions ?? ''); setRating(ci.indicativeRating)
  }, [ci?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!ci || !cycle) return null
  const emp = db.employees.find((e) => e.id === ci.employeeId)
  const editable = ci.status === 'SUBMITTED'
  const mid = ci.kind === 'MID_YEAR'
  const label = mid ? 'Mid-year review' : checkinPeriods(cycle).find((p) => p.key === ci.period)?.label ?? ci.period
  const others = db.checkins.filter((c) => c.sheetId === ci.sheetId && c.status !== 'DRAFT')
  const send = () => {
    const r = run((d) => reviewCheckin(d, ci.id, me.id, { comments, managerOverall: overall, conversationDate: mid ? date : undefined, devActions: dev, indicativeRating: rating }))
    toast.result(r, mid ? 'Mid-year completed' : 'Comment sent'); if (r.ok) onClose()
  }
  return (
    <AppDialog open onClose={onClose} size="xl" header={<span>{emp?.name} · {label}</span>} footer={
      editable ? <><button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button><button className="apply-btn" onClick={send}><i className="pi pi-check" /> {mid ? 'Complete mid-year review' : 'Send & mark discussed'}</button></>
        : <button className="btn-outline-secondary px-3" onClick={onClose}>Close</button>
    }>
      {others.length > 1 && (
        <div className="pms-seg mb-3">
          {others.map((o) => <span key={o.id} className={o.id === ci.id ? 'is-on' : ''}>{o.kind === 'MID_YEAR' ? 'Mid-year' : o.period} · {o.status === 'SUBMITTED' ? 'awaiting' : 'discussed'}</span>)}
        </div>
      )}
      {ci.summary && <div className="pms-banner pms-banner--neutral mb-3"><i className="pi pi-align-left" /><div><b>Employee summary:</b> {ci.summary}</div></div>}
      <div className="table-responsive">
        <table className="pms-ci-table">
          <thead><tr><th>Goal</th><th style={{ width: 170 }}>Progress</th><th style={{ width: 110 }}>Status</th><th>Employee comment</th><th style={{ width: 260 }}>Your comment</th></tr></thead>
          <tbody>
            {ci.entries.map((x) => {
              const g = db.goals.find((y) => y.id === x.goalId)
              const uom = db.uoms.find((u) => u.id === g?.uomId)
              const pct = g ? goalPct(db, g, x.actual, cycle.reviewTemplate.achievementCap, cycle.model === 'OKR' && g.subGoals?.length ? x.subProgress ?? {} : undefined) : null
              return (
                <tr key={x.goalId}>
                  <td><b>{g?.title}</b><small className="pms-hint">Actual {x.actual ?? '-'} / target {formatValue(g?.target, uom)}</small></td>
                  <td><ProgressBar pct={pct} tone={x.status} /></td>
                  <td><ProgressBadge status={x.status} /></td>
                  <td>{x.comment}{x.blockers && <small className="pms-text-danger d-block">Blocker: {x.blockers}</small>}{x.support && <small className="pms-hint">Needs: {x.support}</small>}</td>
                  <td>{editable ? <textarea className="form-control form-control-sm" rows={2} value={comments[x.goalId] ?? ''} aria-label={`Comment on ${g?.title}`} onChange={(e) => setComments({ ...comments, [x.goalId]: e.target.value })} /> : x.managerComment || <span className="pms-hint">-</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="row g-3 mt-1">
        <div className="col-md-6"><TextAreaField label="Overall comment" rows={3} value={overall} disabled={!editable} onChange={setOverall} /></div>
        <div className="col-md-6"><TextAreaField label="Development actions" rows={3} value={dev} disabled={!editable} placeholder="e.g. Pair with Neha on pricing analytics; attend negotiation workshop" onChange={setDev} /></div>
        {mid && <div className="col-md-4"><DateField label="Conversation date" required value={date} max={todayISO(db)} disabled={!editable} onChange={setDate} /></div>}
        {mid && cycle.checkins.indicativeRating && (
          <div className="col-md-8">
            <label className="form-label">Indicative rating <small className="pms-hint d-inline">(optional, not final)</small></label>
            <RatingPicker scale={scaleOf(db, cycle)} value={rating} disabled={!editable} onChange={setRating} />
          </div>
        )}
      </div>
      {!editable && ci.status === 'REVIEWED' && <p className="pms-hint mt-2 mb-0"><i className="pi pi-check-circle" /> Discussed on {fmtDate(ci.conversationDate ?? ci.reviewedOn)}.</p>}
    </AppDialog>
  )
}
