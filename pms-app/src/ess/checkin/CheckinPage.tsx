/* ESS › My Goals › Check-ins (BRD S-E8, G1-G2, H2-H3): periodic progress updates on approved goals
   and the mid-year update. Status is suggested from progress vs time elapsed. */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDb, run } from '../../store/db'
import { useCurrentUser, activeCycleOf } from '../../store/hooks'
import type { CheckinEntry, ProgressStatus } from '../../domain/types'
import {
  checkinIssues, checkinOf, checkinOpen, checkinPeriods, currentPeriod, elapsedPct, saveCheckin, STATUS_LABEL, submitCheckin, suggestStatus,
} from '../../domain/review'
import { InputNumber } from 'primereact/inputnumber'
import { goalPct, latestActual } from '../../domain/okr'
import { fmtDate, fmtDateTime } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { SelectField, TextAreaField, TextField } from '../../shared/components/Fields'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { CategoryChip, formatValue } from '../../shared/pms/goal-ui'
import { EmptyState, InstructionPanel } from '../../shared/pms/widgets'
import { ProgressBadge, ProgressBar } from '../review/reviewUi'

const STATUS_OPTS = (Object.keys(STATUS_LABEL) as ProgressStatus[]).map((k) => ({ value: k, label: STATUS_LABEL[k] }))

export function CheckinPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const nav = useNavigate()
  const cycle = activeCycleOf(db)
  const sheet = cycle && db.sheets.find((s) => s.cycleId === cycle.id && s.employeeId === me.id)
  const approved = !!sheet && ['APPROVED', 'APPROVED_EDITED'].includes(sheet.status)
  const periods = useMemo(() => (cycle ? checkinPeriods(cycle) : []), [cycle])
  const midStarted = !!cycle && cycle.phases.MID_YEAR.status !== 'NOT_STARTED'
  const midOpen = !!cycle && checkinOpen(db, cycle, 'MID_YEAR')
  const regOpen = !!cycle && checkinOpen(db, cycle, 'REGULAR')
  const [key, setKey] = useState<string>(() => (midOpen ? 'MID_YEAR' : cycle ? currentPeriod(db, cycle).key : ''))
  const kind = key === 'MID_YEAR' ? 'MID_YEAR' : 'REGULAR'
  const existing = sheet ? checkinOf(db, sheet.id, key) : undefined
  const goals = useMemo(() => (sheet ? db.goals.filter((g) => g.sheetId === sheet.id) : []), [db.goals, sheet])
  const elapsed = cycle ? elapsedPct(db, cycle) : 0

  const seed = (): CheckinEntry[] => {
    // one entry per goal: the saved entry if any, else carry the last actual forward
    const last = sheet ? db.checkins.filter((c) => c.sheetId === sheet.id && c.id !== existing?.id).sort((a, b) => (b.submittedOn ?? '').localeCompare(a.submittedOn ?? ''))[0] : undefined
    return goals.map((g) => structuredClone(existing?.entries.find((e) => e.goalId === g.id)) ?? { goalId: g.id, actual: last?.entries.find((e) => e.goalId === g.id)?.actual })
  }
  const [entries, setEntries] = useState<CheckinEntry[]>(seed)
  const [summary, setSummary] = useState(existing?.summary ?? '')
  const [more, setMore] = useState<Record<string, boolean>>({})
  useEffect(() => { setEntries(seed()); setSummary(existing?.summary ?? '') }, [key, existing?.id, existing?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!cycle) return <EmptyState icon="calendar" title="No active cycle" />
  if (!sheet) return <EmptyState icon="calendar" title="You are not part of this cycle" text="Check-ins are for employees with a goal sheet in the active cycle." />
  if (!approved) return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Goals', to: '/ess/my-goals' }, { label: 'Check-ins' }]} />
      <EmptyState icon="flag" title="Check-ins start once your goals are approved" text="Finish and submit your goal sheet; after your manager approves it you can update progress here.">
        <button className="apply-btn" onClick={() => nav('/ess/my-goals')}>Open My Goals</button>
      </EmptyState>
    </div>
  )

  const open = kind === 'MID_YEAR' ? midOpen : regOpen
  const editable = open && (!existing || existing.status === 'DRAFT')
  const f = cycle.checkins.midYearFields
  const show = (k: keyof typeof f) => kind === 'REGULAR' || f[k]
  const setE = (goalId: string, p: Partial<CheckinEntry>) => setEntries((xs) => xs.map((x) => (x.goalId === goalId ? { ...x, ...p } : x)))
  const issues = checkinIssues(db, { entries, summary, kind, sheetId: sheet.id })
  const save = (then?: () => void) => {
    const r = run((d) => saveCheckin(d, sheet.id, key, kind, { entries, summary }, me.id))
    if (!then) toast.result(r, 'Saved')
    else if (r.ok) then()
    else toast.result(r)
  }
  const submit = () => {
    if (issues.length) return toast.error('Complete the check-in first', issues.slice(0, 3).join(' · '))
    confirmDialog({
      title: kind === 'MID_YEAR' ? 'Submit the mid-year update?' : 'Submit this check-in?', tone: 'primary', confirmLabel: 'Submit',
      message: kind === 'MID_YEAR' ? 'Your manager is notified to schedule the mid-year conversation. You cannot edit it afterwards.' : 'Your manager is notified and can comment on each goal.',
      onAccept: () => save(() => { const id = checkinOf(useDb.getState(), sheet.id, key)!.id; toast.result(run((d) => submitCheckin(d, id, me.id)), 'Submitted') }),
    })
  }
  const statusOf = (k: string) => checkinOf(db, sheet.id, k)?.status
  const feedback = db.feedback.filter((x) => x.kind === 'NOTE' && x.aboutId === me.id && x.visibility === 'SHARED').slice(0, 5)

  return (
    <div className="pms-page has-footer">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Goals', to: '/ess/my-goals' }, { label: 'Check-ins' }]}
        right={<span className="pms-hint">{cycle.name} · {elapsed}% of the year elapsed</span>} />
      <InstructionPanel id="checkin" title="How to check in" html={cycle.instructions.checkin} />

      <div className="pms-card pms-periods">
        {cycle.checkins.frequency !== 'ADHOC' && periods.map((p) => {
          const st = statusOf(p.key)
          const now = currentPeriod(db, cycle).key === p.key
          return (
            <button key={p.key} type="button" className={`pms-period ${key === p.key ? 'is-on' : ''}`} onClick={() => setKey(p.key)}>
              <b>{p.label}</b>
              <small>{st ? (st === 'DRAFT' ? 'Draft' : st === 'SUBMITTED' ? 'Submitted' : 'Discussed') : now ? 'Due now' : p.start > (db.simToday ?? new Date().toISOString().slice(0, 10)) ? 'Upcoming' : '-'}</small>
            </button>
          )
        })}
        {cycle.checkins.frequency === 'ADHOC' && <button type="button" className={`pms-period ${key === 'ADHOC' ? 'is-on' : ''}`} onClick={() => setKey('ADHOC')}><b>Progress update</b><small>{statusOf('ADHOC') ?? 'Any time'}</small></button>}
        {midStarted && (
          <button type="button" className={`pms-period pms-period--mid ${key === 'MID_YEAR' ? 'is-on' : ''}`} onClick={() => setKey('MID_YEAR')}>
            <b><i className="pi pi-flag" /> Mid-year review</b>
            <small>{statusOf('MID_YEAR') ? ({ DRAFT: 'Draft', SUBMITTED: 'Submitted', REVIEWED: 'Completed' } as const)[statusOf('MID_YEAR')!] : midOpen ? `Open till ${fmtDate(cycle.phases.MID_YEAR.end)}` : 'Closed'}</small>
          </button>
        )}
      </div>

      {!open && !existing && <div className="pms-banner pms-banner--neutral"><i className="pi pi-lock" /><div>{kind === 'MID_YEAR' ? 'The mid-year window is not open.' : 'Check-ins are closed for this cycle.'}</div></div>}
      {existing?.status === 'SUBMITTED' && <div className="pms-banner pms-banner--info"><i className="pi pi-send" /><div><b>Submitted {fmtDateTime(existing.submittedOn)}.</b> Waiting for {db.employees.find((e) => e.id === me.managerId)?.name ?? 'your manager'} to respond.</div></div>}
      {existing?.status === 'REVIEWED' && (
        <div className="pms-banner pms-banner--ok">
          <i className="pi pi-check-circle" />
          <div>
            <b>{kind === 'MID_YEAR' ? 'Mid-year review completed' : 'Discussed'}</b> by {db.employees.find((e) => e.id === existing.reviewedBy)?.name} on {fmtDate(existing.conversationDate ?? existing.reviewedOn)}.
            {existing.managerOverall && <div className="mt-1">“{existing.managerOverall}”</div>}
            {existing.devActions && <div className="mt-1"><b>Development actions:</b> {existing.devActions}</div>}
            {existing.indicativeRating && <div className="mt-1"><b>Indicative rating:</b> {existing.indicativeRating} (not final)</div>}
          </div>
        </div>
      )}

      <div className="pms-review-layout">
        <div className="pms-goals">
          {goals.map((g, i) => {
            const e = entries.find((x) => x.goalId === g.id) ?? { goalId: g.id }
            const uom = db.uoms.find((u) => u.id === g.uomId)
            // OKR KPI with sub-goals: progress is the average of its sub-goals
            const subs = cycle.model === 'OKR' ? g.subGoals ?? [] : []
            const pct = goalPct(db, g, e.actual, cycle.reviewTemplate.achievementCap, subs.length ? e.subProgress ?? {} : undefined)
            const sug = suggestStatus(pct, elapsed)
            return (
              <div key={g.id} className="pms-card pms-ci-goal">
                <div className="pms-ci-goal__head">
                  <span className="pms-goal__num">{i + 1}</span>
                  <div className="flex-grow-1">
                    <div className="fw-semibold">{g.title}</div>
                    <small className="pms-hint">{g.kpi} · target <b>{formatValue(g.target, uom)}</b> · weight {g.weight}%</small>
                  </div>
                  <CategoryChip cat={db.categories.find((c) => c.id === g.categoryId)} />
                </div>
                <div className="pms-ci-goal__body">
                  {show('actual') && subs.length > 0 && (
                    <div className="pms-ci-goal__actual pms-ci-subs">
                      <span className="pms-hint">Sub-goal progress</span>
                      {subs.map((sg) => {
                        const linked = sg.linkedGoalId ? db.goals.find((x) => x.id === sg.linkedGoalId) : undefined
                        const lp = linked ? goalPct(db, linked, latestActual(db, linked.id), cycle.reviewTemplate.achievementCap) : null
                        return (
                          <div key={sg.id} className="pms-ci-sub">
                            <span className="pms-ci-sub__title">{sg.title}{linked && <small> · {db.employees.find((x) => x.id === sg.assigneeId)?.name}</small>}</span>
                            {linked ? <b title="From their own check-ins">{lp ?? '-'}%</b> : (
                              <InputNumber value={e.subProgress?.[sg.id] ?? null} disabled={!editable} suffix="%" min={0} max={100} inputClassName="pms-weight-input" aria-label={`Progress of ${sg.title}`}
                                onValueChange={(ev) => setE(g.id, { subProgress: { ...e.subProgress, [sg.id]: ev.value ?? 0 } })} />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                  {show('actual') && subs.length === 0 && <div className="pms-ci-goal__actual"><TextField label="Actual to date" required value={e.actual} disabled={!editable} placeholder={uom?.dataType === 'BOOLEAN' ? 'Yes / No' : uom?.dataType === 'DATE' ? 'Progress note' : 'e.g. 120'} onChange={(v) => setE(g.id, { actual: v })} /></div>}
                  <div className="pms-ci-goal__prog">
                    <span className="pms-hint">Progress vs target</span>
                    <ProgressBar pct={pct} marker={elapsed} tone={e.status} />
                  </div>
                  {show('status') && (
                    <div className="pms-ci-goal__status">
                      {editable ? <SelectField label="Status" required value={e.status} options={STATUS_OPTS} onChange={(v) => setE(g.id, { status: v as ProgressStatus })} /> : <span className="pms-hint">Status</span>}
                      {editable && sug && sug !== e.status && <button type="button" className="pms-link-btn" onClick={() => setE(g.id, { status: sug })}>Use suggested: {STATUS_LABEL[sug]}</button>}
                      {!editable && <ProgressBadge status={e.status} />}
                    </div>
                  )}
                </div>
                {show('comment') && <TextAreaField label="Comment" required value={e.comment} rows={2} disabled={!editable} placeholder="What did you achieve? What is next?" onChange={(v) => setE(g.id, { comment: v })} />}
                {(more[g.id] || e.blockers || e.support) ? (
                  <div className="row g-2 mt-1">
                    <div className="col-md-6"><TextAreaField label="Blockers" value={e.blockers} rows={2} disabled={!editable} onChange={(v) => setE(g.id, { blockers: v })} /></div>
                    <div className="col-md-6"><TextAreaField label="Support needed" value={e.support} rows={2} disabled={!editable} onChange={(v) => setE(g.id, { support: v })} /></div>
                  </div>
                ) : editable && <button type="button" className="pms-link-btn mt-1" onClick={() => setMore({ ...more, [g.id]: true })}><i className="pi pi-plus" /> Add blockers or support needed</button>}
                {e.managerComment && <div className="pms-mgr-note"><i className="pi pi-comment" /> <b>{db.employees.find((x) => x.id === me.managerId)?.name}:</b> {e.managerComment}</div>}
              </div>
            )
          })}
          {kind === 'MID_YEAR' && f.summary && (
            <div className="pms-card">
              <TextAreaField label="Mid-year summary" required value={summary} rows={3} disabled={!editable} placeholder="Overall progress, highlights, what you need for the second half." onChange={setSummary} />
            </div>
          )}
        </div>
        <aside className="pms-card pms-side">
          <h6 className="pms-side__title">Feedback you received</h6>
          {feedback.length === 0 ? <p className="pms-hint">No shared feedback yet.</p> : feedback.map((x) => (
            <div key={x.id} className="pms-fb-mini"><b>{db.employees.find((e) => e.id === x.fromId)?.name}</b><small>{fmtDate(x.createdOn)}</small><p>{x.text}</p></div>
          ))}
          <button type="button" className="pms-link-btn" onClick={() => nav('/ess/feedback')}>Open Feedback <i className="pi pi-arrow-right" /></button>
          {kind === 'MID_YEAR' && f.changeRequest && (
            <>
              <h6 className="pms-side__title mt-3">Goal no longer right?</h6>
              <p className="pms-hint">Request a goal change from My Goals; your manager re-approves the sheet.</p>
              <button type="button" className="btn-outline-secondary px-3" onClick={() => nav('/ess/my-goals')}><i className="pi pi-pencil me-1" /> Request goal change</button>
            </>
          )}
        </aside>
      </div>

      {editable && (
        <div className="pms-footer">
          <div className="pms-footer__left pms-hint">
            {issues.length ? <span className="pms-text-warn"><i className="pi pi-exclamation-triangle" /> {issues.length} item(s) to complete · {issues[0]}</span> : <span className="pms-text-ok"><i className="pi pi-check-circle" /> Ready to submit</span>}
          </div>
          <div className="d-flex gap-2">
            <button className="btn-outline-secondary px-3" onClick={() => save()}>Save draft</button>
            <button className="apply-btn" onClick={submit}><i className="pi pi-send" /> {kind === 'MID_YEAR' ? 'Submit mid-year update' : 'Submit check-in'}</button>
          </div>
        </div>
      )}
    </div>
  )
}
