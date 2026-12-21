/* ESS › My Team › Team Reviews › Assessment (BRD S-M5, L1-L4, M1, P1, R21-R24).
   One screen for: the manager's assessment, the second-level decision, previous-manager input,
   and (after release) the review discussion. */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useDb, run } from '../../store/db'
import { useCurrentUser } from '../../store/hooks'
import type { Level3, ReviewCompetency, ReviewForm, ReviewGoal } from '../../domain/types'
import {
  addPreviousManagerInput, aggregate360, l2Decide, managerIssues, levelLabel, recordDiscussion, reviewScores, saveManager,
  scaleOf, sendBackToEmployee, stepOpen, submitManager, STATUS_LABEL,
} from '../../domain/review'
import { todayISO } from '../../domain/workflow'
import { fmtDate, fmtDateTime } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { DateField, SelectField, SwitchField, TextAreaField, TextField } from '../../shared/components/Fields'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { formatValue } from '../../shared/pms/goal-ui'
import { Avatar, EmptyState, HistoryTimeline } from '../../shared/pms/widgets'
import { Kv, ProgressBar, RatingPicker, ReviewBadge } from '../review/reviewUi'
import { ReviewSteps, TextDialog } from '../review/MyReviewPage'

const L3 = [{ value: 'LOW', label: 'Low' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'HIGH', label: 'High' }]

export function AssessmentPage() {
  const { id } = useParams()
  const db = useDb()
  const me = useCurrentUser()!
  const nav = useNavigate()
  const f = db.reviews.find((r) => r.id === id)
  const [goals, setGoals] = useState<ReviewGoal[]>([])
  const [comps, setComps] = useState<ReviewCompetency[]>([])
  const [m, setM] = useState<ReviewForm['manager']>({})
  const [disc, setDisc] = useState<{ date?: string; notes?: string; plan: string[] }>({ plan: [] })
  const [dlg, setDlg] = useState<null | 'sendback' | 'l2back' | 'l2ok' | 'prev'>(null)
  useEffect(() => {
    if (!f) return
    const calc = reviewScores(db, f, 'manager').goals
    const hybrid = db.cycles.find((c) => c.id === f.cycleId)?.reviewTemplate.ratingMethod === 'HYBRID'
    setGoals(f.goals.map((g) => ({ ...g, managerRating: g.managerRating ?? (hybrid && f.managerId === me.id ? calc.find((x) => x.goalId === g.goalId)?.calc : undefined) }))); setComps(structuredClone(f.competencies)); setM(structuredClone(f.manager))
    setDisc({ date: f.discussion.date ?? todayISO(db), notes: f.discussion.notes, plan: f.discussion.plan.length ? [...f.discussion.plan] : [''] })
  }, [f?.id, f?.status]) // eslint-disable-line react-hooks/exhaustive-deps
  const draft = useMemo(() => (f ? { ...f, goals, competencies: comps, manager: m } : undefined), [f, goals, comps, m])
  const sc = useMemo(() => (draft && goals.length ? reviewScores(db, draft, 'manager') : null), [db, draft, goals.length])
  const selfSc = useMemo(() => (f ? reviewScores(db, f, 'self') : null), [db, f])

  if (!f) return <EmptyState icon="search" title="Review not found" />
  const emp = db.employees.find((e) => e.id === f.employeeId)!
  const cycle = db.cycles.find((c) => c.id === f.cycleId)!
  const t = cycle.reviewTemplate
  const scale = scaleOf(db, cycle)
  const isMgr = f.managerId === me.id
  const isL2 = f.l2ReviewerId === me.id
  const isPrev = emp.previousManagerId === me.id
  if (!isMgr && !isL2 && !isPrev) return <EmptyState icon="lock" title="Not your review" text="You can open reviews of your reportees, your second-level queue or your previous team." />
  const w = stepOpen(db, cycle, 'manager')
  const statusOk = ['SELF_SUBMITTED', 'MANAGER_IN_PROGRESS'].includes(f.status) || (!t.steps.selfAssessment && ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status))
  const editable = isMgr && statusOk && w.open
  const issues = draft ? managerIssues(db, draft) : []
  const released = !!f.releasedToManagerOn || !!f.releasedOn
  const canDiscuss = isMgr && ['RELEASED', 'DISCUSSED'].includes(f.status)
  const agg = aggregate360(db, f)
  const showSelf = t.steps.selfVisibleToManager || !isMgr || f.status !== 'SELF_IN_PROGRESS'
  const setG = (gid: string, p: Partial<ReviewGoal>) => setGoals((xs) => xs.map((x) => (x.goalId === gid ? { ...x, ...p } : x)))
  const setC = (cid: string, p: Partial<ReviewCompetency>) => setComps((xs) => xs.map((x) => (x.competencyId === cid ? { ...x, ...p } : x)))
  const save = (quiet?: boolean) => {
    const r = run((d) => saveManager(d, f.id, { goals, competencies: comps, manager: m }, me.id))
    if (!quiet || !r.ok) toast.result(r, 'Saved')
    return r.ok
  }
  const submit = () => {
    if (issues.length) return toast.error('Complete the assessment', issues.slice(0, 3).map((i) => i.msg).join(' · '))
    confirmDialog({
      title: 'Submit the assessment?', tone: 'primary', confirmLabel: 'Submit',
      message: `Proposed rating ${m.proposedRating} (${levelLabel(db, cycle, m.proposedRating)}). ${f.l2ReviewerId ? `${db.employees.find((e) => e.id === f.l2ReviewerId)?.name} reviews it next.` : 'It goes to calibration.'} ${emp.name} does not see the rating until HR releases it.`,
      onAccept: () => { if (save(true)) { const r = run((d) => submitManager(d, f.id, me.id)); toast.result(r, 'Submitted'); if (r.ok) nav('/ess/team/reviews') } },
    })
  }
  const differs = (rg: ReviewGoal, calc?: number) => t.ratingMethod === 'HYBRID' && rg.managerRating !== undefined && calc !== undefined && rg.managerRating !== calc
  const needJust = !!m.proposedRating && (t.justificationRatings.includes(m.proposedRating) || (sc?.calcRating != null && m.proposedRating !== sc.calcRating))
  const checkins = db.checkins.filter((c) => c.employeeId === emp.id && c.status !== 'DRAFT')
  const notes = db.feedback.filter((x) => x.kind === 'NOTE' && x.aboutId === emp.id).slice(0, 6)

  return (
    <div className={`pms-page ${editable || canDiscuss ? 'has-footer' : ''}`}>
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team' }, { label: 'Team Reviews', to: '/ess/team/reviews' }, { label: emp.name }]} right={
        <div className="d-flex gap-2 align-items-center"><ReviewBadge status={f.status} /><button className="btn-outline-secondary px-3" onClick={() => window.print()}><i className="pi pi-print me-1" /> Print</button></div>
      } />
      <div className="pms-card pms-emp-head">
        <Avatar name={emp.name} size={44} />
        <div className="flex-grow-1"><h5 className="mb-0">{emp.name}</h5><small className="pms-hint">{emp.designation} · {emp.department} · {emp.grade} · {cycle.name}{f.prorationMonths < 12 ? ` · ${f.prorationMonths} months in cycle` : ''}</small></div>
        <ReviewSteps f={f} self={t.steps.selfAssessment} />
      </div>

      {isMgr && f.manager.sentBackReason && f.status === 'MANAGER_IN_PROGRESS' && <div className="pms-banner pms-banner--warn"><i className="pi pi-replay" /><div><b>Second level sent this back:</b> {f.manager.sentBackReason}</div></div>}
      {isMgr && !w.open && statusOk && <div className="pms-banner pms-banner--warn"><i className="pi pi-lock" /><div>The manager step closed on {fmtDate(w.until)}. Contact HR to extend it.</div></div>}
      {isMgr && t.steps.selfAssessment && ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status) && <div className="pms-banner pms-banner--info"><i className="pi pi-hourglass" /><div>{emp.name} has not submitted the self-assessment yet. You can assess once it is submitted.</div></div>}
      {isL2 && f.status === 'PENDING_L2' && (
        <div className="pms-banner pms-banner--purple"><i className="pi pi-sitemap" /><div><b>Second-level review.</b> {db.employees.find((e) => e.id === f.managerId)?.name} proposed <b>{f.manager.proposedRating}</b> ({levelLabel(db, cycle, f.manager.proposedRating)}). Approve to send it to calibration, or send it back with a comment.</div>
          <div className="d-flex gap-2"><button className="btn-outline-secondary px-3" onClick={() => setDlg('l2back')}>Send back</button><button className="apply-btn" onClick={() => setDlg('l2ok')}><i className="pi pi-check" /> Approve</button></div>
        </div>
      )}
      {isPrev && !isMgr && (
        <div className="pms-banner pms-banner--info"><i className="pi pi-history" /><div><b>{emp.name} moved to {db.employees.find((e) => e.id === f.managerId)?.name}'s team this year.</b> {f.previousManagerInput ? `You shared input on ${fmtDate(f.previousManagerInput.at)}.` : 'Share input on the period they worked with you; the current manager sees it while assessing.'}</div>
          {!f.previousManagerInput && <button className="apply-btn" onClick={() => setDlg('prev')}><i className="pi pi-comment" /> Add input</button>}
        </div>
      )}
      {released && f.calibration.changes.length > 0 && (isMgr || isL2) && (
        <div className="pms-banner pms-banner--purple"><i className="pi pi-sliders-h" /><div><b>Changed in calibration.</b> {f.calibration.changes.map((c) => `${c.from ?? '-'} → ${c.to ?? '-'}${c.toPotential ? ` (potential ${c.toPotential.toLowerCase()})` : ''}: ${c.reason}`).join(' · ')}</div></div>
      )}
      {released && <div className="pms-banner pms-banner--ok"><i className="pi pi-check-circle" /><div>Final rating <b>{f.finalRating}</b> · {levelLabel(db, cycle, f.finalRating)}{f.releasedOn ? ` · released to ${emp.name} on ${fmtDate(f.releasedOn)}` : ' · released to you; not yet visible to the employee'}</div></div>}

      <div className="pms-review-layout">
        <div>
          <div className="pms-card">
            <div className="pms-sec-head"><h6>Goals <small className="pms-hint d-inline">({t.goalsWeight}% · {t.ratingMethod === 'CALCULATED' ? 'rating calculated from achievement' : t.ratingMethod === 'HYBRID' ? `calculated, you may adjust ±${t.overrideLimit || '∞'}` : 'manual rating'})</small></h6>{sc && <span className="pms-hint">Goal score <b>{sc.goalScore ?? '-'}</b></span>}</div>
            {goals.map((rg, i) => {
              const g = db.goals.find((x) => x.id === rg.goalId)
              if (!g) return null
              const uom = db.uoms.find((u) => u.id === g.uomId)
              const gs = sc?.goals.find((x) => x.goalId === rg.goalId)
              return (
                <div key={rg.goalId} className="pms-rv-goal">
                  <div className="pms-ci-goal__head">
                    <span className="pms-goal__num">{i + 1}</span>
                    <div className="flex-grow-1"><div className="fw-semibold">{g.title}</div><small className="pms-hint">Target <b>{formatValue(g.target, uom)}</b> · weight {g.weight}%</small></div>
                    <div style={{ width: 170 }}><ProgressBar pct={gs?.pct ?? null} /></div>
                  </div>
                  <div className="pms-mgr-grid">
                    <div>
                      <Kv k="Final result" v={editable ? <TextField label="" value={rg.actual} onChange={(v) => setG(rg.goalId, { actual: v })} /> : rg.actual ?? '-'} />
                      {showSelf && rg.selfRating && <Kv k="Self-rating" v={`${rg.selfRating} · ${levelLabel(db, cycle, rg.selfRating)}`} />}
                      {showSelf && rg.selfComment && <p className="pms-quote">“{rg.selfComment}”</p>}
                    </div>
                    <div>
                      <RatingPicker label={`${isMgr ? 'Your' : 'Manager'} rating${gs?.calc ? ` (calculated ${gs.calc})` : ''}`} scale={scale} value={t.ratingMethod === 'CALCULATED' ? gs?.calc : rg.managerRating} suggested={gs?.calc}
                        disabled={!editable || t.ratingMethod === 'CALCULATED'} onChange={(v) => setG(rg.goalId, { managerRating: v })} />
                      {differs(rg, gs?.calc) && (editable || rg.overrideReason) && <TextField label="Reason for changing the calculated rating" required value={rg.overrideReason} disabled={!editable} onChange={(v) => setG(rg.goalId, { overrideReason: v })} />}
                      <TextAreaField label={isMgr ? "Your comment" : "Manager comment"} required rows={2} value={rg.managerComment} disabled={!editable} onChange={(v) => setG(rg.goalId, { managerComment: v })} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {comps.length > 0 && (
            <div className="pms-card">
              <div className="pms-sec-head"><h6>Competencies <small className="pms-hint d-inline">({t.competencyWeight}%)</small></h6>{sc && <span className="pms-hint">Competency score <b>{sc.compScore ?? '-'}</b></span>}</div>
              {comps.map((k) => {
                const c = db.competencies.find((x) => x.id === k.competencyId)
                return (
                  <div key={k.competencyId} className="pms-rv-goal">
                    <div className="pms-mgr-grid">
                      <div>
                        <div className="fw-semibold">{c?.name}</div>
                        {showSelf && k.selfRating && <Kv k="Self-rating" v={k.selfRating} />}
                        {showSelf && k.example && <p className="pms-quote">“{k.example}”</p>}
                        {agg.requested > 0 && <Kv k="360 average" v={agg.shown ? (agg.avg[k.competencyId] ?? '-') : `hidden (< ${agg.min} responses)`} />}
                      </div>
                      <div>
                        <RatingPicker label={isMgr ? "Your rating" : "Manager rating"} scale={scale} value={k.managerRating} disabled={!editable} onChange={(v) => setC(k.competencyId, { managerRating: v })} />
                        <TextAreaField label={isMgr ? "Your comment" : "Manager comment"} required rows={2} value={k.managerComment} disabled={!editable} onChange={(v) => setC(k.competencyId, { managerComment: v })} />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="pms-card">
            <h6 className="mb-2">Overall assessment</h6>
            {sc && <div className="pms-calc-line">Calculated score <b>{sc.overall ?? '-'}</b> → rating <b>{sc.calcRating ?? '-'}</b> ({levelLabel(db, cycle, sc.calcRating)}){selfSc?.calcRating ? <> · employee's self view <b>{selfSc.calcRating}</b></> : null}</div>}
            <RatingPicker label="Proposed overall rating" scale={scale} value={m.proposedRating} suggested={sc?.calcRating ?? undefined} disabled={!editable} onChange={(v) => setM({ ...m, proposedRating: v })} />
            {(needJust || m.justification) && <TextAreaField label="Justification" required={needJust} rows={2} value={m.justification} disabled={!editable} info="Required for the ratings HR configured, and whenever you differ from the calculated rating." onChange={(v) => setM({ ...m, justification: v })} />}
            <div className="row g-3">
              <div className="col-md-6"><TextAreaField label="Strengths" required rows={3} value={m.strengths} disabled={!editable} onChange={(v) => setM({ ...m, strengths: v })} /></div>
              <div className="col-md-6"><TextAreaField label="Development areas" required rows={3} value={m.devAreas} disabled={!editable} onChange={(v) => setM({ ...m, devAreas: v })} /></div>
              {t.steps.potential && <div className="col-md-4"><SelectField label="Potential" required value={m.potential} options={L3} disabled={!editable} onChange={(v) => setM({ ...m, potential: v as Level3 })} /></div>}
              {t.steps.flightRisk && <div className="col-md-4"><SelectField label="Flight risk" value={m.flightRisk} options={L3} disabled={!editable} info="Confidential; seen by HR only." onChange={(v) => setM({ ...m, flightRisk: v as Level3 })} /></div>}
            </div>
            {t.steps.promotion && (
              <div className="pms-subcard">
                <SwitchField label="Recommend for promotion" checked={!!m.promotion?.recommended} disabled={!editable} onChange={(v) => setM({ ...m, promotion: { ...m.promotion, recommended: v } })} />
                {m.promotion?.recommended && (
                  <div className="row g-3">
                    <div className="col-md-3"><SelectField label="Proposed grade" required value={m.promotion.grade} options={db.config.compensation.bands.map((b) => b.grade).filter((g) => g > emp.grade).map((g) => ({ value: g, label: g }))} disabled={!editable} onChange={(v) => setM({ ...m, promotion: { ...m.promotion!, grade: v } })} /></div>
                    <div className="col-md-4"><TextField label="Proposed designation" value={m.promotion.designation} disabled={!editable} onChange={(v) => setM({ ...m, promotion: { ...m.promotion!, designation: v } })} /></div>
                    <div className="col-md-5"><TextField label="Reason" required value={m.promotion.reason} disabled={!editable} onChange={(v) => setM({ ...m, promotion: { ...m.promotion!, reason: v } })} /></div>
                  </div>
                )}
              </div>
            )}
          </div>

          {(canDiscuss || f.discussion.date) && (
            <div className="pms-card">
              <h6 className="mb-2">Review discussion</h6>
              <p className="pms-hint">Hold the conversation with {emp.name}, then record it.{cycle.calibration.release.discussionRequired ? ' The employee can acknowledge only after you record it.' : ''}</p>
              <div className="row g-3">
                <div className="col-md-4"><DateField label="Discussion date" required value={disc.date} max={todayISO(db)} disabled={!canDiscuss} onChange={(v) => setDisc({ ...disc, date: v })} /></div>
                <div className="col-md-8"><TextAreaField label="Notes" rows={2} value={disc.notes} disabled={!canDiscuss} onChange={(v) => setDisc({ ...disc, notes: v })} /></div>
              </div>
              <label className="form-label mt-2">Development plan</label>
              {disc.plan.map((p, i) => (
                <div key={i} className="d-flex gap-2 mb-2">
                  <input className="form-control" value={p} disabled={!canDiscuss} aria-label={`Plan item ${i + 1}`} placeholder="e.g. Lead the Q2 pricing review" onChange={(e) => setDisc({ ...disc, plan: disc.plan.map((x, j) => (j === i ? e.target.value : x)) })} />
                  {canDiscuss && disc.plan.length > 1 && <button type="button" className="ws-action-btn" title="Remove" onClick={() => setDisc({ ...disc, plan: disc.plan.filter((_, j) => j !== i) })}><i className="pi pi-times" /></button>}
                </div>
              ))}
              {canDiscuss && <button type="button" className="pms-link-btn" onClick={() => setDisc({ ...disc, plan: [...disc.plan, ''] })}><i className="pi pi-plus" /> Add plan item</button>}
              {f.ack && <p className="pms-text-ok fw-semibold mt-2 mb-0"><i className="pi pi-check-circle" /> {emp.name} acknowledged on {fmtDate(f.ack.on)}{f.ack.comment ? `: “${f.ack.comment}”` : ''}</p>}
            </div>
          )}
        </div>

        <aside className="pms-card pms-side">
          {sc && (
            <div className="pms-score">
              <small>Score</small><b>{sc.overall ?? '-'}</b>
              <span>Calculated rating <b>{sc.calcRating ?? '-'}</b>{m.proposedRating ? <> · proposed <b>{m.proposedRating}</b></> : null}</span>
            </div>
          )}
          {showSelf && f.self.achievements && (
            <>
              <h6 className="pms-side__title mt-3">Employee's summary</h6>
              <Kv k="Achievements" v={f.self.achievements} />
              {f.self.challenges && <Kv k="Challenges" v={f.self.challenges} />}
              {f.self.devNeeds && <Kv k="Development needs" v={f.self.devNeeds} />}
              {f.self.aspiration && <Kv k="Aspiration" v={f.self.aspiration} />}
            </>
          )}
          {f.previousManagerInput && <><h6 className="pms-side__title mt-3">Previous manager</h6><Kv k={db.employees.find((e) => e.id === f.previousManagerInput!.managerId)?.name ?? ''} v={f.previousManagerInput.comment} /></>}
          {agg.requested > 0 && (
            <><h6 className="pms-side__title mt-3">360 feedback</h6><small className="pms-hint">{agg.submitted} of {agg.requested} responded</small>{agg.comments.slice(0, 4).map((c, i) => <p key={i} className="pms-agg360__c">{c}</p>)}</>
          )}
          {checkins.length > 0 && (
            <><h6 className="pms-side__title mt-3">Check-ins this year</h6>
              {checkins.map((c) => <div key={c.id} className="pms-fb-mini"><b>{c.kind === 'MID_YEAR' ? 'Mid-year' : c.period}</b><small>{fmtDate(c.submittedOn)} · {c.entries.map((e) => (e.status ? STATUS_LABEL[e.status] : '')).filter(Boolean).join(', ')}</small>{c.managerOverall && <p>{c.managerOverall}</p>}</div>)}
            </>
          )}
          {notes.length > 0 && (
            <><h6 className="pms-side__title mt-3">Feedback notes</h6>
              {notes.map((x) => <div key={x.id} className="pms-fb-mini"><b>{db.employees.find((e) => e.id === x.fromId)?.name}</b><small>{fmtDate(x.createdOn)}</small><p>{x.text}</p></div>)}
            </>
          )}
          <h6 className="pms-side__title mt-3">History</h6>
          <HistoryTimeline items={f.history.slice(-8).map((h) => ({ at: h.at, by: h.by, action: h.action, comment: h.comment }))} />
          {f.manager.submittedOn && <small className="pms-hint">Submitted {fmtDateTime(f.manager.submittedOn)}</small>}
        </aside>
      </div>

      {editable && (
        <div className="pms-footer">
          <div className="pms-footer__left pms-hint">
            {issues.length ? <span className="pms-text-warn"><i className="pi pi-exclamation-triangle" /> {issues.length} item(s) to complete · {issues[0]!.msg}</span> : <span className="pms-text-ok"><i className="pi pi-check-circle" /> Ready to submit</span>}
          </div>
          <div className="d-flex gap-2">
            {t.steps.selfAssessment && <button className="btn-outline-secondary px-3" onClick={() => setDlg('sendback')}><i className="pi pi-replay me-1" /> Send back</button>}
            <button className="btn-outline-secondary px-3" onClick={() => save()}>Save draft</button>
            <button className="apply-btn" onClick={submit}><i className="pi pi-send" /> Submit assessment</button>
          </div>
        </div>
      )}
      {canDiscuss && (
        <div className="pms-footer">
          <div className="pms-footer__left pms-hint">{f.status === 'DISCUSSED' ? `Recorded on ${fmtDate(f.discussion.date)}. You can update it until ${emp.name} acknowledges.` : 'Record the discussion once you have met.'}</div>
          <button className="apply-btn" onClick={() => toast.result(run((d) => recordDiscussion(d, f.id, disc, me.id)), 'Discussion recorded')}><i className="pi pi-check" /> {f.status === 'DISCUSSED' ? 'Update discussion' : 'Record discussion'}</button>
        </div>
      )}

      <TextDialog open={dlg === 'sendback'} onClose={() => setDlg(null)} title={`Send back to ${emp.name}`} label="What should be corrected?" btn="Send back" required
        note="The self-assessment reopens for the employee; your draft ratings are kept." okTitle="Sent back"
        onSubmit={(c) => { const r = run((d) => sendBackToEmployee(d, f.id, me.id, c)); if (r.ok) nav('/ess/team/reviews'); return r }} />
      <TextDialog open={dlg === 'l2back'} onClose={() => setDlg(null)} title="Send back to the manager" label="Comment" btn="Send back" required okTitle="Sent back"
        onSubmit={(c) => run((d) => l2Decide(d, f.id, me.id, 'SENT_BACK', c))} />
      <TextDialog open={dlg === 'l2ok'} onClose={() => setDlg(null)} title="Approve the assessment" label="Comment (optional)" btn="Approve" okTitle="Approved"
        onSubmit={(c) => run((d) => l2Decide(d, f.id, me.id, 'APPROVED', c))} />
      <TextDialog open={dlg === 'prev'} onClose={() => setDlg(null)} title={`Input on ${emp.name}`} label="Your input" btn="Share with current manager" required okTitle="Shared"
        note="Cover the months they worked with you: delivery, behaviours, anything the current manager should weigh."
        onSubmit={(c) => run((d) => addPreviousManagerInput(d, f.id, me.id, c))} />
    </div>
  )
}
