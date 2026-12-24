/* =====================================================================
   ESS › Performance › My Goals (S-E1 goal sheet, S-E6 previous year,
   S-E7 sent back / edited view). One page; dialogs open on top of it.
   ===================================================================== */
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Dropdown } from 'primereact/dropdown'
import { Checkbox } from 'primereact/checkbox'
import { ratingVisibleToEmployee } from '../../domain/review'
import { useDb, run, mutate } from '../../store/db'
import { useCurrentUser, activeCycleOf } from '../../store/hooks'
import type { Goal, LibraryGoal } from '../../domain/types'
import {
  addGoal, updateGoal, deleteGoal, submitSheet, withdrawSheet, shareGoal, acceptSuggestion, dismissSuggestion,
  copyGoals, requestChange, acknowledgeSheet, sheetEditable, employeeWindowOpen, empName, todayISO,
} from '../../domain/workflow'
import { canDelete } from '../../domain/rules'
import { daysBetween, fmtDate, fmtDateTime, sum } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { SheetStatusBadge } from '../../shared/components/StatusBadge'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { WeightMeter, InstructionPanel, PhaseStepper, EmptyState, Avatar, HistoryTimeline } from '../../shared/pms/widgets'
import { GoalCard, GoalFormDrawer, CategoryChip, formatValue, NEW_OBJECTIVE, type GoalDraft } from '../../shared/pms/goal-ui'
import { addObjective, goalPct, groupByObjective, isOkr, objectiveOptions, OBJECTIVE_KIND_LABEL } from '../../domain/okr'
import { AddGoalChooser, LibraryPicker, SuggestionsDrawer, ShareDialog, SubmitDialog, RequestChangeDialog } from './dialogs'
import { AppDialog } from '../../shared/components/AppDialog'

export function MyGoalsPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const current = activeCycleOf(db)

  const myCycles = useMemo(
    () => db.cycles.filter((c) => db.sheets.some((s) => s.cycleId === c.id && s.employeeId === me.id)).sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [db.cycles, db.sheets, me.id],
  )
  const [cycleId, setCycleId] = useState<string | undefined>(current?.id)
  const cycle = db.cycles.find((c) => c.id === cycleId) ?? current
  const sheet = cycle && db.sheets.find((s) => s.cycleId === cycle.id && s.employeeId === me.id)
  const goals = useMemo(() => (sheet ? db.goals.filter((g) => g.sheetId === sheet.id) : []), [db.goals, sheet])
  const currentSheet = current && db.sheets.find((s) => s.cycleId === current.id && s.employeeId === me.id)
  const isPast = !!cycle && !!current && cycle.id !== current.id

  const [chooser, setChooser] = useState(false)
  const [libOpen, setLibOpen] = useState(false)
  const [form, setForm] = useState<{ open: boolean; initial: GoalDraft; title: string }>({ open: false, initial: {}, title: '' })
  const [shareFor, setShareFor] = useState<Goal | undefined>()
  const [submitOpen, setSubmitOpen] = useState(false)
  const [changeOpen, setChangeOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [onlyFlagged, setOnlyFlagged] = useState(false)
  const [highlight, setHighlight] = useState<string | null>(null)
  const suggOpen = params.get('suggestions') === '1'
  const setSuggOpen = (v: boolean) => { const p = new URLSearchParams(params); if (v) p.set('suggestions', '1'); else p.delete('suggestions'); setParams(p, { replace: true }) }
  const suggCount = db.suggestions.filter((s) => s.toEmployeeId === me.id && s.status === 'PENDING').length

  if (!cycle) return <EmptyState icon="calendar" title="No performance cycle yet" text="HR has not launched a performance cycle." />

  const crumbs = [{ label: 'Performance' }, { label: 'My Goals' }]
  const periodPicker = (
    <div className="pms-period">
      <span className="pms-hint">Review period</span>
      <Dropdown value={cycle.id} options={(myCycles.length ? myCycles : [cycle]).map((c) => ({ label: c.reviewPeriod + (c.id === current?.id ? ' (current)' : ''), value: c.id }))}
        onChange={(e) => setCycleId(e.value)} className="custom-input" />
    </div>
  )

  if (!sheet) {
    return (
      <>
        <BreadcrumbHeader items={crumbs} right={periodPicker} />
        <EmptyState icon="user-minus" title="You are not part of this cycle" text="Your goal sheet is created when HR launches goal setting for your population. Contact your HR Business Partner if you think this is wrong." />
      </>
    )
  }

  if (isPast) return (
    <>
      <BreadcrumbHeader items={crumbs} right={periodPicker} />
      <PreviousYear sheetId={sheet.id} onCopy={(ids) => {
        if (!currentSheet) return toast.error('No current goal sheet to copy into.')
        const r = run((d) => copyGoals(d, ids, currentSheet.id, me.id))
        toast.result(r, 'Goals copied')
        if (r.ok) setCycleId(current!.id)
      }} canCopy={!!currentSheet && sheetEditable(currentSheet) && employeeWindowOpen(db, current!)} />
    </>
  )

  const windowOpen = employeeWindowOpen(db, cycle)
  const editable = sheetEditable(sheet) && (windowOpen || sheet.status === 'CHANGE_REQUESTED')
  const r = cycle.rules
  const total = sum(goals.map((g) => g.weight))
  const flagged = goals.filter((g) => g.review?.decision === 'REVISE')
  const ordered = [...goals].sort((a, b) =>
    Number(b.review?.decision === 'REVISE') - Number(a.review?.decision === 'REVISE') ||
    Number(b.source === 'ORGANISATION') - Number(a.source === 'ORGANISATION') ||
    a.createdOn.localeCompare(b.createdOn))
  const shown = onlyFlagged ? ordered.filter((g) => g.review?.decision === 'REVISE') : ordered
  const gs = cycle.phases.GOAL_SETTING
  const daysLeft = gs.end ? daysBetween(todayISO(db), gs.end) : null
  const manager = db.employees.find((e) => e.id === me.managerId)
  const changesCount = goals.reduce((a, g) => a + (g.changes?.length ?? 0), 0)
  const managerGoals = manager ? db.goals.filter((g) => {
    const ms = db.sheets.find((s) => s.id === g.sheetId)
    return ms && ms.cycleId === cycle.id && ms.employeeId === manager.id && ['APPROVED', 'APPROVED_EDITED'].includes(ms.status)
  }) : []
  const alignOptions = managerGoals.map((g) => ({ label: g.title, value: g.id }))
  const okr = isOkr(cycle)
  const objectives = okr ? objectiveOptions(db, cycle, me, goals) : undefined
  // OKR: sub-goals can go to anyone taking part in this cycle
  const people = okr ? db.employees.filter((e) => db.sheets.some((s) => s.cycleId === cycle.id && s.employeeId === e.id)).map((e) => ({ label: `${e.name} (${e.code})`, value: e.id })) : undefined

  /* ---- actions ---- */
  const remainingFor = () => Math.max(0, Math.min(r.maxWeight, r.totalWeight - total))
  const openLibraryGoal = (l: LibraryGoal) => setForm({
    open: true, title: 'Complete library goal',
    initial: {
      title: l.title, description: l.description, categoryId: l.categoryId, kpi: l.kpi, uomId: l.uomId, directionId: l.directionId,
      baseline: l.baseline, target: l.suggestedTarget, weight: remainingFor(), startDate: cycle.startDate, endDate: cycle.endDate,
      source: 'LIBRARY', libraryGoalId: l.id, sourceLabel: 'Library', mandatory: false, editable: l.editable ?? r.libraryEditable,
    },
  })
  const addFromLibrary = (items: LibraryGoal[]) => {
    if (items.length === 1) return openLibraryGoal(items[0]!)
    let n = 0
    items.forEach((l) => {
      const res = run((d) => addGoal(d, sheet.id, {
        title: l.title, description: l.description, categoryId: l.categoryId, kpi: l.kpi, uomId: l.uomId, directionId: l.directionId,
        baseline: l.baseline, target: l.suggestedTarget, weight: 0, startDate: cycle.startDate, endDate: cycle.endDate,
        source: 'LIBRARY', libraryGoalId: l.id, sourceLabel: 'Library', mandatory: false, editable: l.editable ?? r.libraryEditable, needsConfirmation: true,
      }, me.id))
      if (res.ok) n++; else toast.error(res.message ?? 'Could not add', l.title)
    })
    if (n) toast.success(`${n} goal(s) added`, 'Set the weight on each new goal.')
  }
  const openCustom = () => setForm({
    open: true, title: isOkr(cycle) ? 'Add KPI' : 'Create my own goal',
    initial: { source: 'CUSTOM', sourceLabel: 'Custom', mandatory: false, weight: remainingFor(), startDate: cycle.startDate, endDate: cycle.endDate },
  })
  const saveForm = (draft: GoalDraft) => {
    const { newObjective, ...g } = draft
    // OKR: an objective typed in the form is created in the same step as the KPI
    const res = run((d) => {
      if (g.objectiveId === NEW_OBJECTIVE) {
        const o = addObjective(d, cycle.id, me.id, newObjective ?? '')
        if (!o.ok) return o
        g.objectiveId = o.id
      }
      return g.id ? updateGoal(d, g.id, g, me.id) : addGoal(d, sheet.id, g as Omit<Goal, 'id' | 'sheetId' | 'createdOn'>, me.id)
    })
    toast.result(res, g.id ? 'Goal saved' : 'Goal added')
    if (res.ok) setForm((f) => ({ ...f, open: false }))
    return res.ok
  }
  const jump = (id: string) => {
    setSubmitOpen(false)
    setHighlight(id)
    setTimeout(() => document.getElementById(`goal-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
    setTimeout(() => setHighlight(null), 2500)
  }

  const renderCard = (g: Goal, i: number, grouped: boolean) => (
    <GoalCard
      key={g.id} goal={g} db={db} index={i} highlight={highlight === g.id} hideObjective={grouped}
      editable={editable} weightEnabled={r.weightageEnabled} showChanges={['APPROVED_EDITED', 'APPROVED'].includes(sheet.status)}
      onEdit={() => setForm({ open: true, title: 'Edit goal', initial: { ...g } })}
      onDelete={canDelete(g) ? () => confirmDialog({
        title: 'Delete goal?', message: `“${g.title}” will be removed from your sheet.`, confirmLabel: 'Delete',
        onAccept: () => toast.result(run((d) => deleteGoal(d, g.id, me.id)), 'Goal deleted'),
      }) : undefined}
      onShare={r.allowedSources.shared ? () => setShareFor(g) : undefined}
      onWeight={(w) => { const res = run((d) => updateGoal(d, g.id, { weight: w }, me.id)); if (!res.ok) toast.error(res.message ?? 'Invalid weight') }}
      onReply={sheet.status === 'SENT_BACK' ? (t) => mutate((d) => { const x = d.goals.find((y) => y.id === g.id); if (x?.review) x.review.reply = t }) : undefined}
    />
  )

  return (
    <div className="pms-page has-footer">
      <BreadcrumbHeader items={crumbs} right={
        <div className="d-flex align-items-center gap-2">
          {periodPicker}
          <button type="button" className="pms-sugg-btn" onClick={() => setSuggOpen(true)} title="Suggestions">
            <i className="pi pi-lightbulb" /> Suggestions {suggCount > 0 && <span className="pms-badge">{suggCount}</span>}
          </button>
        </div>
      } />

      {/* header card */}
      <div className="pms-card pms-sheet-head">
        <div className="pms-sheet-head__main">
          <div>
            <div className="pms-eyebrow">{cycle.name}</div>
            <h4 className="pms-sheet-head__title">{cycle.goalPlanName}</h4>
            <div className="pms-sheet-head__meta">
              <span><SheetStatusBadge status={sheet.status} /></span>
              {manager && <span className="d-inline-flex align-items-center gap-1"><Avatar name={manager.name} size={22} /> Manager: <b>{manager.name}</b></span>}
              {sheet.approverId && sheet.approverId !== me.managerId && <span>Approver: <b>{empName(db, sheet.approverId)}</b></span>}
              {sheet.submittedOn && <span>Submitted {fmtDateTime(sheet.submittedOn)}</span>}
              <button className="pms-link-btn" onClick={() => setHistoryOpen(true)}><i className="pi pi-history" /> History</button>
            </div>
          </div>
          {gs.status === 'ACTIVE' && daysLeft !== null && (
            <div className={`pms-deadline ${daysLeft < 0 ? 'is-over' : daysLeft <= 7 ? 'is-soon' : ''}`}>
              <b>{daysLeft < 0 ? 'Closed' : daysLeft === 0 ? 'Today' : daysLeft}</b>
              <span>{daysLeft > 0 ? `day${daysLeft === 1 ? '' : 's'} left` : daysLeft === 0 ? 'last day' : 'window'}</span>
              <small>Deadline {fmtDate(gs.end)}</small>
            </div>
          )}
        </div>
        <PhaseStepper phases={[cycle.phases.GOAL_SETTING, cycle.phases.MID_YEAR, cycle.phases.YEAR_END]} current="GOAL_SETTING"
          onPick={(k) => k === 'MID_YEAR' ? nav('/ess/checkin') : k === 'YEAR_END' && nav('/ess/review')} />
      </div>

      <InstructionPanel id={`goals-${cycle.id}`} title="How to set your goals" html={cycle.instructions.goals} links={cycle.instructions.links} />

      {/* status banners */}
      {sheet.status === 'SENT_BACK' && (
        <div className="pms-banner pms-banner--danger">
          <i className="pi pi-replay" />
          <div className="flex-grow-1">
            <b>{empName(db, sheet.history.filter((h) => h.to === 'SENT_BACK').at(-1)?.by)} sent your goals back: {flagged.length} goal(s) need revision.</b>
            {sheet.managerComment && <div>“{sheet.managerComment}”</div>}
          </div>
          <label className="pms-check"><Checkbox checked={onlyFlagged} onChange={(e) => setOnlyFlagged(!!e.checked)} /> Show only goals needing revision</label>
        </div>
      )}
      {sheet.status === 'PENDING_APPROVAL' && (
        <div className="pms-banner pms-banner--warn">
          <i className="pi pi-clock" />
          <div className="flex-grow-1"><b>Waiting for {empName(db, sheet.approverId)}'s approval</b> since {fmtDateTime(sheet.submittedOn)}. You will be notified when they act.</div>
          {cycle.approval.allowWithdraw && <button className="btn-outline-secondary px-3 py-1" onClick={() => confirmDialog({
            title: 'Withdraw submission?', message: 'Your sheet goes back to Draft so you can make changes, and your manager is informed.', confirmLabel: 'Withdraw',
            onAccept: () => toast.result(run((d) => withdrawSheet(d, sheet.id, me.id)), 'Withdrawn'),
          })}>Withdraw</button>}
        </div>
      )}
      {sheet.status === 'PENDING_L2' && <div className="pms-banner pms-banner--warn"><i className="pi pi-clock" /><div><b>Approved by your manager.</b> Waiting for level 2 approval by {empName(db, sheet.l2ApproverId)}.</div></div>}
      {sheet.status === 'APPROVED' && <div className="pms-banner pms-banner--ok"><i className="pi pi-check-circle" /><div className="flex-grow-1"><b>Your goals are approved</b> by {empName(db, sheet.approvedBy)} on {fmtDateTime(sheet.approvedOn)}. They are your agreed plan for the year.</div>
        {cycle.approval.allowChangeRequests && <button className="btn-outline-secondary px-3 py-1" onClick={() => setChangeOpen(true)}>Request change</button>}</div>}
      {sheet.status === 'APPROVED_EDITED' && (
        <div className="pms-banner pms-banner--info">
          <i className="pi pi-pencil" />
          <div className="flex-grow-1"><b>{empName(db, sheet.approvedBy)} updated and approved your goals: {changesCount} change(s).</b> Changed values are shown as <s>old</s> → <b>new</b>.{sheet.managerComment && <div>“{sheet.managerComment}”</div>}</div>
          {cycle.approval.acknowledgeAfterEdit && !sheet.acknowledgedOn && <button className="apply-btn" onClick={() => toast.result(run((d) => acknowledgeSheet(d, sheet.id, me.id)), 'Acknowledged')}>Acknowledge</button>}
          {sheet.acknowledgedOn && <span className="pms-hint">Acknowledged {fmtDateTime(sheet.acknowledgedOn)}</span>}
          {cycle.approval.allowChangeRequests && <button className="btn-outline-secondary px-3 py-1" onClick={() => setChangeOpen(true)}>Request change</button>}
        </div>
      )}
      {sheet.status === 'CHANGE_REQUESTED' && <div className="pms-banner pms-banner--purple"><i className="pi pi-sync" /><div><b>Change request open.</b> Edit the flagged goals and submit them for approval. Reason: “{sheet.changeRequestReason}”</div></div>}
      {!windowOpen && sheetEditable(sheet) && sheet.status !== 'CHANGE_REQUESTED' && (
        <div className="pms-banner pms-banner--danger"><i className="pi pi-lock" /><div><b>Goal setting is closed.</b> Contact HR.</div></div>
      )}

      <WeightMeter total={total} target={r.totalWeight} count={goals.length} min={r.minGoals} max={r.maxGoals} />

      {/* goal list */}
      {goals.length === 0 ? (
        <EmptyState icon="flag" title="No goals yet" text="Start from the library, it is the quickest way.">
          {editable && <>
            {r.allowedSources.library && <button className="apply-btn" onClick={() => setLibOpen(true)}><i className="pi pi-book" /> From Library</button>}
            {r.allowedSources.custom && <button className="btn-outline-secondary px-3" onClick={openCustom}><i className="pi pi-pencil" /> Create my own</button>}
            {r.allowedSources.copy && myCycles.length > 1 && <button className="btn-outline-secondary px-3" onClick={() => setCycleId(myCycles.find((c) => c.id !== current?.id)?.id)}><i className="pi pi-copy" /> Copy last year</button>}
          </>}
        </EmptyState>
      ) : (
        <div className="pms-goals">
          {okr ? groupByObjective(db, cycle, shown, me).map((grp) => (
            <div key={grp.key} className="pms-okr-group">
              <div className="pms-okr-group__head">
                <i className="pi pi-bullseye" />
                <span className="pms-okr-group__title">{grp.objective?.title ?? 'No objective selected'}</span>
                {grp.objective && <span className="pms-tag">{OBJECTIVE_KIND_LABEL[grp.objective.kind]}</span>}
                <span className="pms-okr-group__meta">{grp.goals.length} KPI(s){r.weightageEnabled ? ` · ${sum(grp.goals.map((g) => g.weight))}% weight` : ''}</span>
              </div>
              {grp.goals.map((g) => renderCard(g, shown.indexOf(g), true))}
            </div>
          )) : shown.map((g, i) => renderCard(g, i, false))}
        </div>
      )}

      {/* sticky footer */}
      <div className="pms-footer">
        <div className="pms-footer__left">
          <WeightMeter total={total} target={r.totalWeight} compact />
        </div>
        <div className="pms-footer__right">
          {editable && <button className="btn-outline-secondary px-3" onClick={() => setChooser(true)}><i className="pi pi-plus me-1" /> Add Goal</button>}
          {editable && (
            <button className="apply-btn" onClick={() => setSubmitOpen(true)} disabled={goals.length === 0}>
              <i className="pi pi-send" /> {sheet.status === 'SENT_BACK' ? 'Resubmit' : sheet.status === 'CHANGE_REQUESTED' ? 'Submit changes' : 'Submit for Approval'}
            </button>
          )}
          {!editable && <span className="pms-hint">{sheet.status === 'PENDING_APPROVAL' ? 'Submitted. Waiting for approval.' : ['APPROVED', 'APPROVED_EDITED'].includes(sheet.status) ? 'Goals approved and locked.' : 'Read-only'}</span>}
        </div>
      </div>

      {/* dialogs */}
      <AddGoalChooser open={chooser} onClose={() => setChooser(false)} cycle={cycle} onPick={(k) => {
        setChooser(false)
        if (k === 'LIBRARY') setLibOpen(true)
        else if (k === 'CUSTOM') openCustom()
        else { const prev = myCycles.find((c) => c.id !== current?.id); if (prev) setCycleId(prev.id); else toast.info('No previous year goals found') }
      }} />
      <LibraryPicker open={libOpen} onClose={() => setLibOpen(false)} db={db} cycle={cycle} me={me} existing={goals} onAdd={addFromLibrary} />
      <GoalFormDrawer open={form.open} onClose={() => setForm((f) => ({ ...f, open: false }))} db={db} cycle={cycle} initial={form.initial}
        otherGoals={goals} alignOptions={alignOptions} title={form.title} onSave={(g) => saveForm(g)}
        objectives={objectives} canAddObjective people={people} ownerId={me.id} />
      <SuggestionsDrawer open={suggOpen} onClose={() => setSuggOpen(false)} db={db} me={me} editable={editable}
        onAdd={(ids) => ids.forEach((id) => toast.result(run((d) => acceptSuggestion(d, id, me.id)), 'Added to your sheet'))}
        onDismiss={(id) => { run((d) => dismissSuggestion(d, id)); toast.info('Suggestion dismissed') }} />
      <ShareDialog open={!!shareFor} onClose={() => setShareFor(undefined)} db={db} me={me} goal={shareFor}
        onShare={(to, msg) => { toast.result(run((d) => shareGoal(d, shareFor!.id, me.id, to, msg)), 'Goal shared'); setShareFor(undefined) }} />
      <SubmitDialog open={submitOpen} onClose={() => setSubmitOpen(false)} db={db} cycle={cycle} sheet={sheet} goals={goals}
        approverName={empName(db, sheet.approverId)} onJump={jump}
        onSubmit={(c) => { const res = run((d) => submitSheet(d, sheet.id, me.id, c)); toast.result(res, 'Submitted'); if (res.ok) setSubmitOpen(false) }} />
      <RequestChangeDialog open={changeOpen} onClose={() => setChangeOpen(false)} goals={goals}
        onSubmit={(reason, ids) => { const res = run((d) => requestChange(d, sheet.id, me.id, reason, ids)); toast.result(res, 'Change request opened'); if (res.ok) setChangeOpen(false) }} />
      <AppDialog open={historyOpen} onClose={() => setHistoryOpen(false)} header="Goal sheet history" size="sm">
        <HistoryTimeline items={sheet.history} />
      </AppDialog>
    </div>
  )
}

/* ---------- S-E6 previous year (read-only, copy) ---------- */
function PreviousYear({ sheetId, onCopy, canCopy }: { sheetId: string; onCopy: (ids: string[]) => void; canCopy: boolean }) {
  const db = useDb()
  const sheet = db.sheets.find((s) => s.id === sheetId)!
  const cycle = db.cycles.find((c) => c.id === sheet.cycleId)!
  const goals = db.goals.filter((g) => g.sheetId === sheetId)
  const scale = db.ratingScales.find((s) => s.id === cycle.reviewTemplate.ratingScaleId)
  const [sel, setSel] = useState<string[]>([])
  const rv = db.reviews.find((r) => r.sheetId === sheetId)
  const showRating = !!rv && ratingVisibleToEmployee(db, rv)
  const final = showRating ? scale?.levels.find((l) => l.value === rv?.finalRating) : undefined
  return (
    <div className="pms-page has-footer">
      <div className="pms-banner pms-banner--info">
        <i className="pi pi-eye" />
        <div className="flex-grow-1"><b>{cycle.reviewPeriod} (read-only).</b> Select goals and copy them into the current year. Actuals and ratings are cleared; dates reset to the new cycle.</div>
      </div>
      <div className="pms-card pms-sheet-head">
        <div className="pms-sheet-head__main">
          <div>
            <div className="pms-eyebrow">{cycle.name}</div>
            <h4 className="pms-sheet-head__title">{cycle.goalPlanName}</h4>
            <div className="pms-sheet-head__meta"><SheetStatusBadge status={sheet.status} /> <span>Approved by <b>{empName(db, sheet.approvedBy)}</b></span></div>
          </div>
          {final && <div className="pms-final" style={{ borderColor: final.color }}><b style={{ color: final.color }}>{final.value}</b><span>{final.label}</span><small>Final rating</small></div>}
        </div>
      </div>
      <div className="pms-goals">
        {goals.map((g, i) => {
          const uom = db.uoms.find((u) => u.id === g.uomId)
          const rg = rv?.goals.find((x) => x.goalId === g.id)
          const actual = rg?.actual
          const pct = goalPct(db, g, actual, cycle.reviewTemplate.achievementCap)
          const lv = showRating ? scale?.levels.find((l) => l.value === rg?.managerRating) : undefined
          return (
            <div key={g.id} className={`pms-goal pms-goal--past ${sel.includes(g.id) ? 'is-selected' : ''}`} onClick={() => canCopy && setSel((x) => x.includes(g.id) ? x.filter((y) => y !== g.id) : [...x, g.id])}>
              <div className="pms-goal__top">
                <div className="pms-goal__tags">
                  {canCopy && <Checkbox checked={sel.includes(g.id)} onChange={() => {}} />}
                  <span className="pms-goal__num">{i + 1}</span>
                  <CategoryChip cat={db.categories.find((c) => c.id === g.categoryId)} />
                </div>
              </div>
              <h6 className="pms-goal__title">{g.title}</h6>
              <div className="pms-goal__measure">
                <div><span>KPI</span><b>{g.kpi}</b></div>
                <div><span>Target</span><b>{formatValue(g.target, uom)}</b></div>
                <div><span>Final actual</span><b>{formatValue(actual, uom)}</b></div>
                <div><span>Achievement</span><b className={pct !== null && pct >= 100 ? 'pms-text-ok' : 'pms-text-warn'}>{pct === null ? '-' : pct + '%'}</b></div>
                <div><span>Rating</span><b>{lv ? `${lv.value} · ${lv.label}` : '-'}</b></div>
                <div><span>Weight</span><b>{g.weight}%</b></div>
              </div>
            </div>
          )
        })}
      </div>
      <div className="pms-footer">
        <div className="pms-footer__left pms-hint">{canCopy ? `${sel.length} selected` : 'Copying is possible only while your current goal sheet is editable.'}</div>
        <div className="pms-footer__right">
          <button className="apply-btn" disabled={!sel.length || !canCopy} onClick={() => onCopy(sel)}><i className="pi pi-copy" /> Copy to current year</button>
        </div>
      </div>
    </div>
  )
}
