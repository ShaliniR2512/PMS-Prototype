/* ESS › My Team Goals › Review Goal Sheet (S-M2): approve, send back per goal, or edit & approve. */
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useDb, run, mutate } from '../../store/db'
import { useCurrentUser } from '../../store/hooks'
import type { Goal } from '../../domain/types'
import { approveSheet, sendBackSheet, updateGoal, deleteGoal, addGoal, empName, cycleOf } from '../../domain/workflow'
import { validateSheet, lookups } from '../../domain/rules'
import { goalPct, isOkr, objectiveOptions } from '../../domain/okr'
import { fmtDateTime, sum } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { SheetStatusBadge } from '../../shared/components/StatusBadge'
import { TextAreaField } from '../../shared/components/Fields'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { WeightMeter, HistoryTimeline, Avatar, EmptyState } from '../../shared/pms/widgets'
import { GoalCard, GoalFormDrawer, formatValue, type GoalDraft } from '../../shared/pms/goal-ui'

export function ReviewPage() {
  const { sheetId } = useParams()
  const nav = useNavigate()
  const db = useDb()
  const me = useCurrentUser()!
  const sheet = db.sheets.find((s) => s.id === sheetId)
  const goals = useMemo(() => db.goals.filter((g) => g.sheetId === sheetId)
    .sort((a, b) => Number(b.source === 'ORGANISATION') - Number(a.source === 'ORGANISATION') || a.createdOn.localeCompare(b.createdOn)), [db.goals, sheetId])
  const [overall, setOverall] = useState('')
  const [form, setForm] = useState<{ open: boolean; initial: GoalDraft; title: string }>({ open: false, initial: {}, title: '' })
  const [side, setSide] = useState<'history' | 'prev'>('history')

  if (!sheet) return <EmptyState icon="exclamation-circle" title="Goal sheet not found" />
  const cycle = cycleOf(db, sheet)
  const emp = db.employees.find((e) => e.id === sheet.employeeId)!
  const canAct = (sheet.status === 'PENDING_APPROVAL' && sheet.approverId === me.id) || (sheet.status === 'PENDING_L2' && sheet.l2ApproverId === me.id)
  const isL2 = sheet.status === 'PENDING_L2'
  const canEdit = canAct && cycle.approval.managerCanEdit && !isL2
  const r = cycle.rules
  const total = sum(goals.map((g) => g.weight))
  const edits = goals.reduce((a, g) => a + (g.changes?.length ?? 0), 0)
  const flagged = goals.filter((g) => g.review?.decision === 'REVISE')
  const issues = validateSheet(goals, cycle, lookups(db))

  // queue navigation among sheets waiting for me
  const queue = db.sheets.filter((s) => s.cycleId === cycle.id && ((s.status === 'PENDING_APPROVAL' && s.approverId === me.id) || (s.status === 'PENDING_L2' && s.l2ApproverId === me.id)))
  const idx = queue.findIndex((s) => s.id === sheet.id)
  const goNext = () => {
    const rest = queue.filter((s) => s.id !== sheet.id)
    if (rest.length) nav(`/ess/team/review/${rest[0]!.id}`, { replace: true }); else nav('/ess/team')
  }

  const prevSheet = db.sheets
    .filter((s) => s.employeeId === emp.id && s.cycleId !== cycle.id)
    .sort((a, b) => (db.cycles.find((c) => c.id === b.cycleId)?.startDate ?? '').localeCompare(db.cycles.find((c) => c.id === a.cycleId)?.startDate ?? ''))[0]
  const prevGoals = prevSheet ? db.goals.filter((g) => g.sheetId === prevSheet.id) : []
  const prevCycle = prevSheet && db.cycles.find((c) => c.id === prevSheet.cycleId)
  const prevReview = prevSheet ? db.reviews.find((r) => r.sheetId === prevSheet.id) : undefined

  const setReview = (g: Goal, patch: Partial<NonNullable<Goal['review']>>) =>
    mutate((d) => { const x = d.goals.find((y) => y.id === g.id); if (x) x.review = { decision: null, ...x.review, ...patch } })

  const approve = () => {
    const res = run((d) => approveSheet(d, sheet.id, me.id, overall))
    toast.result(res, edits ? 'Edited & approved' : 'Approved')
    if (res.ok) goNext()
  }
  const sendBack = () => {
    const res = run((d) => sendBackSheet(d, sheet.id, me.id, overall))
    toast.result(res, 'Sent back')
    if (res.ok) goNext()
  }

  return (
    <div className="pms-page has-footer">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team Goals', to: '/ess/team' }, { label: emp.name }]} right={
        queue.length > 1 && idx >= 0 && (
          <div className="d-flex align-items-center gap-2 pms-hint">
            <button className="ws-action-btn" disabled={idx <= 0} onClick={() => nav(`/ess/team/review/${queue[idx - 1]!.id}`)} title="Previous"><i className="pi pi-angle-left" /></button>
            {idx + 1} of {queue.length} waiting
            <button className="ws-action-btn" disabled={idx >= queue.length - 1} onClick={() => nav(`/ess/team/review/${queue[idx + 1]!.id}`)} title="Next"><i className="pi pi-angle-right" /></button>
          </div>
        )
      } />

      <div className="pms-card pms-sheet-head">
        <div className="pms-sheet-head__main">
          <div className="d-flex gap-3 align-items-center">
            <Avatar name={emp.name} size={52} />
            <div>
              <h4 className="pms-sheet-head__title mb-1">{emp.name}</h4>
              <div className="pms-sheet-head__meta">
                <span>{emp.designation} · {emp.department} · {emp.grade}</span>
                <SheetStatusBadge status={sheet.status} />
                {sheet.submittedOn && <span>Submitted {fmtDateTime(sheet.submittedOn)}</span>}
              </div>
            </div>
          </div>
          <div className="pms-eyebrow text-end">{cycle.goalPlanName}{isL2 && <div className="pms-mini-tag mt-1">Level 2 approval</div>}</div>
        </div>
        {sheet.submissionComment && <div className="pms-quote"><i className="pi pi-comment" /> <b>{emp.name.split(' ')[0]}:</b> “{sheet.submissionComment}”</div>}
      </div>

      {canAct ? (
        <div className="pms-banner pms-banner--info">
          <i className="pi pi-info-circle" />
          <div>Approve as is, mark goals <b>Needs revision</b> with a comment and send back{canEdit ? <>, or <b>edit</b> goals directly and approve</> : ''}. {emp.name.split(' ')[0]} sees every comment and change.</div>
        </div>
      ) : (
        <div className="pms-banner pms-banner--neutral"><i className="pi pi-eye" /><div>View only. This sheet is <b>{sheet.status.replace('_', ' ').toLowerCase()}</b>{sheet.status === 'PENDING_APPROVAL' ? ` and waiting for ${empName(db, sheet.approverId)}` : ''}.</div></div>
      )}

      <div className="pms-review-layout">
        <div>
          <WeightMeter total={total} target={r.totalWeight} count={goals.length} min={r.minGoals} max={r.maxGoals} />
          <div className="pms-goals">
            {goals.map((g, i) => (
              <GoalCard
                key={g.id} goal={g} db={db} index={i} weightEnabled={r.weightageEnabled} showChanges
                review={canAct ? {
                  onDecision: (dcs) => setReview(g, { decision: dcs }),
                  onComment: (c) => setReview(g, { comment: c }),
                  onEdit: canEdit ? () => setForm({ open: true, title: `Edit goal for ${emp.name}`, initial: { ...g } }) : undefined,
                  onDelete: canEdit && (cycle.approval.managerCanDelete === 'ALL' || (cycle.approval.managerCanDelete === 'ASSIGNED' && g.source === 'ASSIGNED')) ? () => confirmDialog({
                    title: 'Remove goal?', message: `“${g.title}” will be removed from ${emp.name}'s sheet.`, confirmLabel: 'Remove',
                    onAccept: () => toast.result(run((d) => deleteGoal(d, g.id, me.id, true)), 'Goal removed'),
                  }) : undefined,
                } : undefined}
              />
            ))}
          </div>
          {canEdit && cycle.approval.managerCanAdd && (
            <button className="btn-outline-secondary px-3 mt-2" onClick={() => setForm({
              open: true, title: `Add a goal for ${emp.name}`,
              initial: { source: 'ASSIGNED', mandatory: false, weight: 10, startDate: cycle.startDate, endDate: cycle.endDate },
            })}><i className="pi pi-plus me-1" /> Add goal</button>
          )}
          {canAct && (
            <div className="pms-card mt-3">
              <TextAreaField label="Overall comment" value={overall} onChange={setOverall} placeholder="Optional. Shown to the employee with your decision." rows={2} />
            </div>
          )}
        </div>
        <aside className="pms-card pms-side">
          <div className="ws-status-tabs mb-2">
            <button type="button" className={`ws-status-tab ${side === 'history' ? 'active' : ''}`} onClick={() => setSide('history')}>History</button>
            <button type="button" className={`ws-status-tab ${side === 'prev' ? 'active' : ''}`} onClick={() => setSide('prev')}>Previous year</button>
          </div>
          {side === 'history' ? <HistoryTimeline items={sheet.history} /> : prevGoals.length ? (
            <div className="pms-prev-mini">
              <div className="pms-hint mb-2">{prevCycle?.reviewPeriod} · final rating <b>{prevReview?.releasedToManagerOn ? prevReview.finalRating ?? '-' : 'not released'}</b></div>
              {prevGoals.map((g) => {
                const uom = db.uoms.find((u) => u.id === g.uomId)
                const actual = prevReview?.goals.find((x) => x.goalId === g.id)?.actual
                const pct = goalPct(db, g, actual)
                return (
                  <div key={g.id} className="pms-prev-mini__item">
                    <div className="fw-semibold">{g.title}</div>
                    <small>Target {formatValue(g.target, uom)} · actual {formatValue(actual, uom)} · <b>{pct ?? '-'}%</b></small>
                  </div>
                )
              })}
            </div>
          ) : <p className="pms-hint">No previous-year goals.</p>}
        </aside>
      </div>

      {canAct && (
        <div className="pms-footer">
          <div className="pms-footer__left pms-hint">
            {flagged.length > 0 ? <span className="pms-text-danger"><i className="pi pi-replay" /> {flagged.length} goal(s) marked for revision</span>
              : edits > 0 ? <span><i className="pi pi-pencil" /> {edits} edit(s) made</span>
              : issues.length > 0 ? <span className="pms-text-warn"><i className="pi pi-exclamation-triangle" /> {issues[0]!.message}</span>
              : <span className="pms-text-ok"><i className="pi pi-check-circle" /> Sheet passes all goal rules</span>}
          </div>
          <div className="pms-footer__right">
            <button className="btn-outline-secondary px-3 pms-danger-outline" disabled={!flagged.length || edits > 0} title={edits > 0 ? 'You edited goals; approve with your edits instead' : 'Mark at least one goal as Needs revision'}
              onClick={() => confirmDialog({ title: 'Send back for revision?', message: `${flagged.length} goal(s) with your comments go back to ${emp.name}.`, confirmLabel: 'Send back', onAccept: sendBack })}>
              <i className="pi pi-replay me-1" /> Send Back
            </button>
            <button className="apply-btn" disabled={flagged.length > 0} title={flagged.length ? 'Clear the "Needs revision" marks to approve' : ''}
              onClick={() => confirmDialog({
                title: edits ? 'Approve with your edits?' : isL2 ? 'Approve (level 2)?' : 'Approve goals?', tone: 'primary', confirmLabel: edits ? 'Edit & Approve' : 'Approve',
                message: edits ? `${edits} change(s) will be shown to ${emp.name}.` : `${emp.name}'s goals become the agreed plan for the year.`,
                onAccept: approve,
              })}>
              <i className="pi pi-check" /> {edits ? 'Edit & Approve' : 'Approve'}
            </button>
          </div>
        </div>
      )}

      <GoalFormDrawer open={form.open} onClose={() => setForm((f) => ({ ...f, open: false }))} db={db} cycle={cycle} initial={form.initial}
        otherGoals={goals} title={form.title} asManager
        objectives={isOkr(cycle) ? objectiveOptions(db, cycle, emp, goals) : undefined} ownerId={emp.id}
        people={isOkr(cycle) ? db.employees.filter((e) => db.sheets.some((s) => s.cycleId === cycle.id && s.employeeId === e.id)).map((e) => ({ label: `${e.name} (${e.code})`, value: e.id })) : undefined}
        onSave={(g) => {
          const res = g.id
            ? run((d) => updateGoal(d, g.id!, g, me.id, true))
            : run((d) => addGoal(d, sheet.id, g as Omit<Goal, 'id' | 'sheetId' | 'createdOn'>, me.id, true))
          toast.result(res, 'Saved')
          if (res.ok) setForm((f) => ({ ...f, open: false }))
          return res.ok
        }} />
    </div>
  )
}
