/* ESS › My Review (BRD S-E9 self-assessment, S-E10 final review & acknowledgement, J1-J4, P1-P2). */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDb, run } from '../../store/db'
import { useCurrentUser } from '../../store/hooks'
import type { Nomination, ReviewCompetency, ReviewForm, ReviewGoal } from '../../domain/types'
import {
  acknowledgeReview, aggregate360, appealDeadline, atOrAfter, nominate, levelLabel, ratingVisibleToEmployee, raiseAppeal, reviewCycleOf, reviewOf,
  reviewScores, saveSelf, scaleOf, selfIssues, stepOpen, submitSelf,
} from '../../domain/review'
import { todayISO } from '../../domain/workflow'
import { fmtDate, fmtDateTime } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { AppDialog } from '../../shared/components/AppDialog'
import { SelectField, TextAreaField, TextField } from '../../shared/components/Fields'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { CategoryChip, formatValue } from '../../shared/pms/goal-ui'
import { Avatar, EmptyState, HistoryTimeline, InstructionPanel } from '../../shared/pms/widgets'
import { Kv, ProgressBar, RatingPicker, ReviewBadge } from './reviewUi'

const REL = [{ value: 'PEER', label: 'Peer' }, { value: 'INTERNAL_CUSTOMER', label: 'Internal customer' }, { value: 'DIRECT_REPORT', label: 'Direct report' }]
export const REL_LABEL: Record<Nomination['relationship'], string> = { PEER: 'Peer', INTERNAL_CUSTOMER: 'Internal customer', DIRECT_REPORT: 'Direct report' }

/** Journey bar for a review form. */
export function ReviewSteps({ f, self }: { f: ReviewForm; self: boolean }) {
  const steps = [
    ...(self ? [{ k: 'SELF_SUBMITTED' as const, l: 'Self-assessment' }] : []),
    { k: 'MANAGER_SUBMITTED' as const, l: 'Manager assessment' },
    { k: 'IN_CALIBRATION' as const, l: 'Calibration' },
    { k: 'RELEASED' as const, l: 'Released' },
    { k: 'DISCUSSED' as const, l: 'Discussion' },
    { k: 'ACKNOWLEDGED' as const, l: 'Acknowledged' },
  ]
  const curIdx = steps.findIndex((s) => !atOrAfter(f.status, s.k))
  return (
    <div className="pms-steps">
      {steps.map((s, i) => {
        const done = curIdx === -1 || i < curIdx
        return (
          <div key={s.k} className={`pms-steps__item ${done ? 'is-done' : i === curIdx ? 'is-current' : ''}`}>
            <span>{done ? <i className="pi pi-check" /> : i + 1}</span><b>{s.l}</b>
          </div>
        )
      })}
    </div>
  )
}

export function MyReviewPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const nav = useNavigate()
  const cycle = reviewCycleOf(db, me.id)
  const f = cycle && reviewOf(db, cycle.id, me.id)
  const scale = cycle ? scaleOf(db, cycle) : undefined
  const [goals, setGoals] = useState<ReviewGoal[]>([])
  const [comps, setComps] = useState<ReviewCompetency[]>([])
  const [self, setSelf] = useState<ReviewForm['self']>({})
  const [dlg, setDlg] = useState<null | 'nominate' | 'ack' | 'appeal'>(null)
  useEffect(() => {
    if (!f) return
    setGoals(structuredClone(f.goals)); setComps(structuredClone(f.competencies)); setSelf({ ...f.self })
  }, [f?.id, f?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  const draft = useMemo(() => (f ? { ...f, goals, competencies: comps, self } : undefined), [f, goals, comps, self])
  const live = useMemo(() => (draft && goals.length ? reviewScores(db, draft, 'self') : null), [db, draft, goals.length])

  if (!cycle || !f) return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Review' }]} />
      <EmptyState icon="star" title="No year-end review for you yet" text="Your review form appears here when HR launches the year-end review and you are eligible." />
    </div>
  )
  const t = cycle.reviewTemplate
  const selfOn = t.steps.selfAssessment
  const w = stepOpen(db, cycle, 'self')
  const editable = ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status) && w.open
  const issues = draft ? selfIssues(db, draft) : []
  const visible = ratingVisibleToEmployee(db, f)
  const mgr = db.employees.find((e) => e.id === f.managerId)
  const deadline = appealDeadline(db, f)
  const r = cycle.calibration.release
  const canAppeal = r.appealsEnabled && !f.appeal && ['RELEASED', 'DISCUSSED', 'ACKNOWLEDGED'].includes(f.status) && (!deadline || todayISO(db) <= deadline)
  const canAck = !f.ack && (f.status === 'DISCUSSED' || f.status === 'APPEAL_RESOLVED' || (f.status === 'RELEASED' && !r.discussionRequired))
  const setG = (id: string, p: Partial<ReviewGoal>) => setGoals((xs) => xs.map((x) => (x.goalId === id ? { ...x, ...p } : x)))
  const setC = (id: string, p: Partial<ReviewCompetency>) => setComps((xs) => xs.map((x) => (x.competencyId === id ? { ...x, ...p } : x)))
  const save = (quiet?: boolean) => {
    const res = run((d) => saveSelf(d, f.id, { goals, competencies: comps, self }, me.id))
    if (!quiet || !res.ok) toast.result(res, 'Saved')
    return res.ok
  }
  const submit = () => {
    if (issues.length) return toast.error('Complete your self-assessment', issues.slice(0, 3).map((i) => i.msg).join(' · '))
    confirmDialog({
      title: 'Submit your self-assessment?', tone: 'primary', confirmLabel: 'Submit',
      message: `It goes to ${mgr?.name ?? 'your manager'} and cannot be edited afterwards. Your calculated rating is ${live?.calcRating ?? '-'} (${levelLabel(db, cycle, live?.calcRating)}).`,
      onAccept: () => { if (save(true)) toast.result(run((d) => submitSelf(d, f.id, me.id)), 'Submitted') },
    })
  }
  const showFinal = !!f.releasedOn

  return (
    <div className={`pms-page ${editable ? 'has-footer' : ''}`}>
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Review' }]} right={
        <div className="d-flex gap-2 align-items-center">
          <ReviewBadge status={f.status} />
          <button className="btn-outline-secondary px-3" onClick={() => window.print()}><i className="pi pi-print me-1" /> Print</button>
        </div>
      } />
      <InstructionPanel id="yearend" title={`${cycle.name}: year-end review`} html={cycle.instructions.yearEnd} />
      <div className="pms-card"><ReviewSteps f={f} self={selfOn} /></div>

      {!f.rated && <div className="pms-banner pms-banner--neutral"><i className="pi pi-info-circle" /><div><b>Not rated this cycle.</b> {f.notRatedReason}</div></div>}
      {editable && <div className="pms-banner pms-banner--info"><i className="pi pi-calendar" /><div>Self-assessment is open until <b>{fmtDate(w.until)}</b>. Enter your final results; the suggested rating updates as you type.</div></div>}
      {!editable && ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status) && <div className="pms-banner pms-banner--warn"><i className="pi pi-lock" /><div>The self-assessment window {w.until ? `closed on ${fmtDate(w.until)}` : 'is not open'}. Contact HR if you need more time.</div></div>}
      {f.manager.sentBackReason && f.status === 'SELF_IN_PROGRESS' && <div className="pms-banner pms-banner--warn"><i className="pi pi-replay" /><div><b>{mgr?.name} sent your self-assessment back:</b> {f.manager.sentBackReason}</div></div>}
      {f.status !== 'NOT_STARTED' && !editable && !showFinal && atOrAfter(f.status, 'SELF_SUBMITTED') && (
        <div className="pms-banner pms-banner--info"><i className="pi pi-hourglass" /><div>Submitted {fmtDateTime(f.self.submittedOn)}. {atOrAfter(f.status, 'MANAGER_SUBMITTED') ? 'Your manager has completed the assessment; ratings are being calibrated and are shared when HR releases them.' : `${mgr?.name ?? 'Your manager'} is assessing your year.`}</div></div>
      )}

      {showFinal && (
        <div className="pms-card pms-yefinal">
          <div className="pms-yefinal__rating">
            {visible ? (
              <>
                <small>Final rating</small>
                <b style={{ color: scale?.levels.find((l) => l.value === f.finalRating)?.color }}>{f.finalRating}</b>
                <span>{levelLabel(db, cycle, f.finalRating)}</span>
                {f.appeal?.status === 'RESOLVED' && <small className="mt-1">After appeal: {f.appeal.decision === 'CHANGED' ? 'rating changed' : 'rating upheld'}</small>}
              </>
            ) : (
              <><small>Final rating</small><i className="pi pi-lock" /><span>Shown after your review discussion</span></>
            )}
          </div>
          <div className="pms-yefinal__body">
            <h6>From {mgr?.name}</h6>
            {f.manager.strengths && <Kv k="Strengths" v={f.manager.strengths} />}
            {f.manager.devAreas && <Kv k="Development areas" v={f.manager.devAreas} />}
            {f.discussion.date ? (
              <>
                <Kv k="Discussion" v={`${fmtDate(f.discussion.date)}${f.discussion.notes ? ` · ${f.discussion.notes}` : ''}`} />
                {f.discussion.plan.length > 0 && <div className="pms-kv"><span>Development plan</span><ul className="mb-0 ps-3">{f.discussion.plan.map((p) => <li key={p}>{p}</li>)}</ul></div>}
              </>
            ) : <p className="pms-hint mb-0">{mgr?.name} will schedule a conversation to discuss your review.</p>}
            {f.ack && <div className="pms-text-ok fw-semibold mt-2"><i className="pi pi-check-circle" /> Acknowledged on {fmtDate(f.ack.on)}{f.ack.comment ? `: “${f.ack.comment}”` : ''}</div>}
            {f.appeal && <div className={`mt-2 fw-semibold ${f.appeal.status === 'OPEN' ? 'pms-text-warn' : 'pms-text-ok'}`}><i className="pi pi-flag" /> Appeal {f.appeal.status === 'OPEN' ? `raised on ${fmtDate(f.appeal.raisedOn)}, with HR` : `resolved: ${f.appeal.note ?? ''}`}</div>}
            <div className="d-flex gap-2 mt-3 flex-wrap">
              {canAck && <button className="apply-btn" onClick={() => setDlg('ack')}><i className="pi pi-check" /> Acknowledge</button>}
              {canAppeal && <button className="btn-outline-secondary px-3" onClick={() => setDlg('appeal')}><i className="pi pi-flag me-1" /> Raise appeal</button>}
              {canAppeal && deadline && <span className="pms-hint align-self-center">Appeal window closes {fmtDate(deadline)}</span>}
              {!canAck && !f.ack && f.status === 'RELEASED' && r.discussionRequired && <span className="pms-hint align-self-center">You can acknowledge once your manager records the discussion.</span>}
            </div>
          </div>
        </div>
      )}

      <div className="pms-review-layout">
        <div>
          <div className="pms-card">
            <div className="pms-sec-head"><h6>Goals <small className="pms-hint d-inline">({t.goalsWeight}% of the overall score)</small></h6>{live && <span className="pms-hint">Goal score <b>{live.goalScore ?? '-'}</b></span>}</div>
            {goals.map((rg, i) => {
              const g = db.goals.find((x) => x.id === rg.goalId)
              if (!g) return null
              const uom = db.uoms.find((u) => u.id === g.uomId)
              const sc = live?.goals.find((x) => x.goalId === rg.goalId)
              return (
                <div key={rg.goalId} className="pms-rv-goal">
                  <div className="pms-ci-goal__head">
                    <span className="pms-goal__num">{i + 1}</span>
                    <div className="flex-grow-1"><div className="fw-semibold">{g.title}</div><small className="pms-hint">{g.kpi} · target <b>{formatValue(g.target, uom)}</b> · weight {g.weight}%</small></div>
                    <CategoryChip cat={db.categories.find((c) => c.id === g.categoryId)} />
                  </div>
                  <div className="row g-3 align-items-end">
                    <div className="col-md-3"><TextField label="Final result" required value={rg.actual} disabled={!editable} onChange={(v) => setG(rg.goalId, { actual: v })} /></div>
                    <div className="col-md-4"><span className="pms-hint">Achievement</span><ProgressBar pct={sc?.pct ?? null} /></div>
                    {selfOn && <div className="col-md-5"><RatingPicker label="Self-rating" scale={scale} value={rg.selfRating} suggested={sc?.calc} disabled={!editable} onChange={(v) => setG(rg.goalId, { selfRating: v })} /></div>}
                  </div>
                  {selfOn && <TextAreaField label="Self comment" required rows={2} value={rg.selfComment} disabled={!editable} placeholder="What you delivered and the evidence." onChange={(v) => setG(rg.goalId, { selfComment: v })} />}
                  {visible && rg.managerRating && <div className="pms-mgr-note"><i className="pi pi-user" /> <b>Manager rating {rg.managerRating}</b>{rg.managerComment ? `: ${rg.managerComment}` : ''}</div>}
                </div>
              )
            })}
          </div>

          {comps.length > 0 && (
            <div className="pms-card">
              <div className="pms-sec-head"><h6>Competencies <small className="pms-hint d-inline">({t.competencyWeight}%)</small></h6>{live && <span className="pms-hint">Competency score <b>{live.compScore ?? '-'}</b></span>}</div>
              {comps.map((k) => {
                const c = db.competencies.find((x) => x.id === k.competencyId)
                return (
                  <div key={k.competencyId} className="pms-rv-goal">
                    <div className="d-flex justify-content-between gap-3 flex-wrap">
                      <div><div className="fw-semibold">{c?.name}</div><small className="pms-hint">{c?.description}</small></div>
                      {selfOn && <RatingPicker scale={scale} value={k.selfRating} disabled={!editable} onChange={(v) => setC(k.competencyId, { selfRating: v })} />}
                    </div>
                    {c?.behaviours.length ? <ul className="pms-behaviours">{c.behaviours.map((b) => <li key={b}>{b}</li>)}</ul> : null}
                    {selfOn && <TextAreaField label="Example" required rows={2} value={k.example} disabled={!editable} placeholder="A situation where you showed this." onChange={(v) => setC(k.competencyId, { example: v })} />}
                  </div>
                )
              })}
            </div>
          )}

          {selfOn && (
            <div className="pms-card">
              <h6 className="mb-2">Overall</h6>
              <div className="row g-3">
                <div className="col-md-6"><TextAreaField label="Key achievements" required rows={3} value={self.achievements} disabled={!editable} onChange={(v) => setSelf({ ...self, achievements: v })} /></div>
                <div className="col-md-6"><TextAreaField label="Challenges" rows={3} value={self.challenges} disabled={!editable} onChange={(v) => setSelf({ ...self, challenges: v })} /></div>
                <div className="col-md-6"><TextAreaField label="Development needs" rows={2} value={self.devNeeds} disabled={!editable} onChange={(v) => setSelf({ ...self, devNeeds: v })} /></div>
                <div className="col-md-6"><TextAreaField label="Career aspiration" rows={2} value={self.aspiration} disabled={!editable} onChange={(v) => setSelf({ ...self, aspiration: v })} /></div>
              </div>
            </div>
          )}
        </div>

        <aside className="pms-card pms-side">
          {live && (
            <div className="pms-score">
              <small>Your calculated score</small>
              <b>{live.overall ?? '-'}</b>
              <span>{live.calcRating ? <>Suggested rating <b>{live.calcRating}</b> · {levelLabel(db, cycle, live.calcRating)}</> : 'Enter results to see your suggested rating'}</span>
              <small className="pms-hint">Goals {t.goalsWeight}% × {live.goalScore ?? '-'} + competencies {t.competencyWeight}% × {live.compScore ?? '-'}. Your manager proposes the final rating; it is calibrated before release.</small>
            </div>
          )}
          {t.steps.feedback360 && (
            <>
              <h6 className="pms-side__title mt-3">360 feedback providers</h6>
              {f.nominations.length === 0 ? <p className="pms-hint">Nominate {t.steps.feedbackMin}-{t.steps.feedbackMax} colleagues who saw your work this year.</p> : (
                <ul className="pms-mini-people">
                  {f.nominations.map((n) => {
                    const e = db.employees.find((x) => x.id === n.employeeId)
                    return <li key={n.employeeId}><Avatar name={e?.name ?? '?'} size={24} /><span>{e?.name}<small>{REL_LABEL[n.relationship]}</small></span><em className={`is-${n.status.toLowerCase()}`}>{n.status === 'PROPOSED' ? 'Awaiting manager' : n.status === 'APPROVED' ? 'Requested' : 'Not approved'}</em></li>
                  })}
                </ul>
              )}
              {f.nominationsStatus !== 'APPROVED' && ['NOT_STARTED', 'SELF_IN_PROGRESS', 'SELF_SUBMITTED'].includes(f.status) && (
                <button className="btn-outline-secondary px-3" onClick={() => setDlg('nominate')}><i className="pi pi-users me-1" /> {f.nominations.length ? 'Change nominations' : 'Nominate providers'}</button>
              )}
              {visible && <Agg360 f={f} />}
            </>
          )}
          <h6 className="pms-side__title mt-3">History</h6>
          <HistoryTimeline items={f.history.slice(-8).map((h) => ({ at: h.at, by: h.by, action: h.action, comment: h.comment }))} />
          <button type="button" className="pms-link-btn mt-2" onClick={() => nav('/ess/checkin')}>See my check-ins <i className="pi pi-arrow-right" /></button>
        </aside>
      </div>

      {editable && (
        <div className="pms-footer">
          <div className="pms-footer__left pms-hint">
            {issues.length ? <span className="pms-text-warn"><i className="pi pi-exclamation-triangle" /> {issues.length} item(s) to complete · {issues[0]!.msg}</span> : <span className="pms-text-ok"><i className="pi pi-check-circle" /> Ready to submit</span>}
          </div>
          <div className="d-flex gap-2">
            <button className="btn-outline-secondary px-3" onClick={() => save()}>Save draft</button>
            <button className="apply-btn" onClick={submit}><i className="pi pi-send" /> Submit to manager</button>
          </div>
        </div>
      )}

      <NominateDialog open={dlg === 'nominate'} onClose={() => setDlg(null)} f={f} />
      <TextDialog open={dlg === 'ack'} onClose={() => setDlg(null)} title="Acknowledge your review" label="Comment (optional)" btn="Acknowledge"
        note="Acknowledging confirms you have seen the review; it does not mean you agree with it."
        onSubmit={(c) => run((d) => acknowledgeReview(d, f.id, c, me.id))} />
      <AppealDialog open={dlg === 'appeal'} onClose={() => setDlg(null)} f={f} deadline={deadline} />
    </div>
  )
}

function Agg360({ f }: { f: ReviewForm }) {
  const db = useDb()
  const a = aggregate360(db, f)
  if (!a.requested) return null
  return (
    <div className="pms-agg360">
      <small className="pms-hint">{a.submitted} of {a.requested} responded</small>
      {!a.shown ? <p className="pms-hint">Shown only when at least {a.min} people respond (keeps it anonymous).</p> : (
        <>
          {Object.entries(a.avg).map(([id, v]) => <div key={id} className="pms-kv"><span>{db.competencies.find((c) => c.id === id)?.name}</span><b>{v}</b></div>)}
          {a.comments.slice(0, 4).map((c, i) => <p key={i} className="pms-agg360__c">{c}</p>)}
        </>
      )}
    </div>
  )
}

function NominateDialog({ open, onClose, f }: { open: boolean; onClose: () => void; f: ReviewForm }) {
  const db = useDb()
  const me = useCurrentUser()!
  const cycle = db.cycles.find((c) => c.id === f.cycleId)!
  const st = cycle.reviewTemplate.steps
  const [list, setList] = useState<Omit<Nomination, 'status'>[]>([])
  useEffect(() => { if (open) setList(f.nominations.map(({ employeeId, relationship }) => ({ employeeId, relationship }))) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const opts = db.employees.filter((e) => e.id !== me.id && e.id !== f.managerId && !e.separatedOn && !list.some((n) => n.employeeId === e.id))
    .map((e) => ({ value: e.id, label: `${e.name} · ${e.designation}` }))
  const relOf = (id: string): Nomination['relationship'] => (db.employees.find((e) => e.id === id)?.managerId === me.id ? 'DIRECT_REPORT' : db.employees.find((e) => e.id === id)?.department === me.department ? 'PEER' : 'INTERNAL_CUSTOMER')
  const okCount = list.length >= st.feedbackMin && list.length <= st.feedbackMax
  return (
    <AppDialog open={open} onClose={onClose} header="Nominate feedback providers" size="md" footer={
      <>
        <button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button>
        <button className="apply-btn" disabled={!okCount} onClick={() => { const r = run((d) => nominate(d, f.id, list, me.id)); toast.result(r, 'Sent'); if (r.ok) onClose() }}><i className="pi pi-send" /> Send to manager</button>
      </>
    }>
      <p className="pms-hint mb-3">Pick {st.feedbackMin} to {st.feedbackMax} colleagues. Your manager approves the list; responses are anonymous and shown only when at least {st.anonymousMin} people respond.</p>
      {list.length < st.feedbackMax && <SelectField label="Add a colleague" value={null} options={opts} filter placeholder="Search by name" onChange={(v) => setList([...list, { employeeId: v, relationship: relOf(v) }])} />}
      <div className="pms-nom-list">
        {list.map((n) => {
          const e = db.employees.find((x) => x.id === n.employeeId)
          return (
            <div key={n.employeeId} className="pms-nom-row">
              <Avatar name={e?.name ?? '?'} size={28} />
              <div className="flex-grow-1"><div className="fw-semibold">{e?.name}</div><small className="pms-hint">{e?.designation} · {e?.department}</small></div>
              <div style={{ width: 180 }}><SelectField label="Relationship" value={n.relationship} options={REL} onChange={(v) => setList(list.map((x) => (x.employeeId === n.employeeId ? { ...x, relationship: v as Nomination['relationship'] } : x)))} /></div>
              <button type="button" className="ws-action-btn" title="Remove" onClick={() => setList(list.filter((x) => x.employeeId !== n.employeeId))}><i className="pi pi-times" /></button>
            </div>
          )
        })}
      </div>
      <small className={okCount ? 'pms-hint' : 'pms-text-warn'}>{list.length} selected · need {st.feedbackMin}-{st.feedbackMax}</small>
    </AppDialog>
  )
}

/** Small one-text-field dialog (acknowledge, reasons). */
export function TextDialog({ open, onClose, title, label, btn, note, required, onSubmit, okTitle }: {
  open: boolean; onClose: () => void; title: string; label: string; btn: string; note?: string; required?: boolean
  onSubmit: (text: string) => { ok: boolean; message?: string }; okTitle?: string
}) {
  const [text, setText] = useState('')
  useEffect(() => { if (open) setText('') }, [open])
  return (
    <AppDialog open={open} onClose={onClose} header={title} size="sm" footer={
      <>
        <button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button>
        <button className="apply-btn" disabled={required && !text.trim()} onClick={() => { const r = onSubmit(text); toast.result(r, okTitle ?? 'Done'); if (r.ok) onClose() }}>{btn}</button>
      </>
    }>
      {note && <p className="pms-hint mb-3">{note}</p>}
      <TextAreaField label={label} required={required} rows={3} value={text} onChange={setText} />
    </AppDialog>
  )
}

function AppealDialog({ open, onClose, f, deadline }: { open: boolean; onClose: () => void; f: ReviewForm; deadline: string | null }) {
  const me = useCurrentUser()!
  const [reason, setReason] = useState('')
  const [evidence, setEvidence] = useState('')
  useEffect(() => { if (open) { setReason(''); setEvidence('') } }, [open])
  return (
    <AppDialog open={open} onClose={onClose} header="Raise an appeal" size="md" footer={
      <>
        <button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button>
        <button className="apply-btn" disabled={!reason.trim()} onClick={() => { const r = run((d) => raiseAppeal(d, f.id, reason, evidence, me.id)); toast.result(r, 'Appeal raised'); if (r.ok) onClose() }}><i className="pi pi-flag" /> Raise appeal</button>
      </>
    }>
      <div className="pms-banner pms-banner--warn mb-3"><i className="pi pi-info-circle" /><div>You can appeal once per cycle{deadline ? `, until ${fmtDate(deadline)}` : ''}. HR and your head of department review it and record a decision.</div></div>
      <TextAreaField label="Why do you disagree?" required rows={4} value={reason} onChange={setReason} />
      <TextAreaField label="Evidence (links, results, references)" rows={3} value={evidence} onChange={setEvidence} />
    </AppDialog>
  )
}
