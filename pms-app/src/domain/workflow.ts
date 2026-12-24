/* =====================================================================
   Workflow engine: status transitions, routing, notifications.
   Every function mutates an immer draft of the Db and returns a Result.
   Mirrors BRD sheets "Process Flow" and "Statuses & Notifications".
   ===================================================================== */
import type {
  Cycle, Db, Employee, Goal, GoalSheet, GoalTemplate, ID, LockableField, PhaseKey, SheetStatus, SubGoal, Suggestion,
} from './types'
import { lookups, validateGoal, validateSheet, canDelete, type SheetIssue } from './rules'
import { fill, toISO, uid } from './utils'
import { createReviewForms } from './review'

export interface Result { ok: boolean; message?: string; issues?: SheetIssue[] }
const ok = (message?: string): Result => ({ ok: true, message })
const fail = (message: string, issues?: SheetIssue[]): Result => ({ ok: false, message, issues })

/* ---------------- time ---------------- */
export const todayISO = (db: Pick<Db, 'simToday'>) => db.simToday ?? toISO(new Date())
export const nowISO = (db: Pick<Db, 'simToday'>) => {
  const n = new Date()
  if (!db.simToday) return n.toISOString()
  const [y, m, d] = db.simToday.split('-').map(Number)
  return new Date(y!, m! - 1, d!, n.getHours(), n.getMinutes(), n.getSeconds()).toISOString()
}

/* ---------------- lookups ---------------- */
export const emp = (db: Db, id?: ID | null) => db.employees.find((e) => e.id === id)
export const empName = (db: Db, id?: ID | null) => emp(db, id)?.name ?? '-'
export const sheetGoals = (db: Db, sheetId: ID) => db.goals.filter((g) => g.sheetId === sheetId)
export const cycleOf = (db: Db, sheet: GoalSheet) => db.cycles.find((c) => c.id === sheet.cycleId)!
export const reportees = (db: Db, managerId: ID) => db.employees.filter((e) => e.managerId === managerId)
export const allReportees = (db: Db, managerId: ID): Employee[] => {
  const direct = reportees(db, managerId)
  return direct.flatMap((d) => [d, ...allReportees(db, d.id)])
}

/** R16 / no-manager routing */
export function resolveApprover(db: Db, e: Employee, cycle: Cycle): ID | null {
  if (e.managerId && emp(db, e.managerId)) return e.managerId
  if (cycle.approval.noManagerRouting === 'HRBP') {
    const h = db.hrbps.find((x) => x.departments.includes(e.department) || x.departments.includes('*'))
    if (h && h.employeeId !== e.id) return h.employeeId
  }
  return db.pmsAdmins.find((a) => a !== e.id) ?? null
}

/** Second-level approver if the cycle uses 2 levels and a rule matches */
export function resolveL2(db: Db, e: Employee, cycle: Cycle): ID | null {
  if (cycle.approval.levels < 2) return null
  const rule = db.l2Rules.find(
    (r) => (r.grades.length === 0 || r.grades.includes(e.grade)) && (r.departments.length === 0 || r.departments.includes(e.department)),
  )
  if (!rule) return null
  const mgr = emp(db, e.managerId)
  if (rule.approver === 'NAMED') return rule.namedApproverId ?? null
  if (rule.approver === 'SKIP_LEVEL') return mgr?.managerId ?? null
  // HOD: walk up until the person reports to someone without a manager (top of department)
  let cur = mgr
  while (cur && cur.managerId && emp(db, cur.managerId)?.managerId) cur = emp(db, cur.managerId)
  return cur && cur.id !== mgr?.id ? cur.id : mgr?.managerId ?? null
}

/* ---------------- notifications ---------------- */
const NOTIF_LINK: Record<string, string> = {
  N1: '/ess/my-goals', N2: '/ess/my-goals', N3: '/ess/my-goals?suggestions=1', N4: '/ess/my-goals?suggestions=1',
  N5: '/ess/team', N6: '/ess/my-goals', N7: '/ess/my-goals', N8: '/ess/my-goals', N9: '/ess/my-goals',
  N10: '/ess/my-goals', N11: '/ess/my-goals', N12: '/ess/my-goals', N13: '/ess/my-goals',
  N14: '/ess/checkin', N15: '/ess/checkin', N16: '/ess/feedback', N17: '/ess/team/checkins', N18: '/ess/checkin',
  N19: '/ess/review', N20: '/ess/feedback?tab=360', N21: '/ess/team/reviews', N22: '/ess/review', N23: '/ess/team/reviews',
  N24: '/ess/team/reviews', N25: '/erp/calibration', N26: '/ess/team/reviews', N27: '/ess/review', N28: '/ess/team/reviews',
  N29: '/erp/appeals', N30: '/ess/review', N31: '/ess/team/compensation', N32: '/ess/team/compensation', N33: '/ess/letters', N34: '/erp/comp/letters',
}
export function notify(db: Db, code: string, to: ID | null | undefined, vars: Record<string, string | number>, link?: string) {
  if (!to) return
  const t = db.config.notifications.templates.find((x) => x.code === code)
  if (t && !t.active) return
  db.notifications.unshift({
    id: uid('n'),
    code,
    toEmployeeId: to,
    title: fill(t?.subject ?? code, vars),
    message: fill(t?.body ?? '', vars),
    link: link ?? NOTIF_LINK[code],
    read: false,
    createdOn: nowISO(db),
  })
  if (db.notifications.length > 400) db.notifications.length = 400
}

/* ---------------- history ---------------- */
function setStatus(db: Db, s: GoalSheet, to: SheetStatus, by: ID, action: string, comment?: string) {
  s.history.push({ at: nowISO(db), by, action, comment, from: s.status, to })
  s.status = to
}
const log = (db: Db, s: GoalSheet, by: ID, action: string, comment?: string) =>
  s.history.push({ at: nowISO(db), by, action, comment })

/* ---------------- phase / window checks ---------------- */
export function phaseActive(db: Db, cycle: Cycle, key: PhaseKey) {
  const p = cycle.phases[key]
  if (p.status !== 'ACTIVE') return false
  const t = todayISO(db)
  return (!p.start || t >= p.start) && (!p.end || t <= (key === 'GOAL_SETTING' ? p.approvalTill ?? p.end : p.end))
}
/** R7: employee may create/submit only inside the goal-setting window */
export function employeeWindowOpen(db: Db, cycle: Cycle) {
  const p = cycle.phases.GOAL_SETTING
  if (p.status !== 'ACTIVE') return false
  const t = todayISO(db)
  return (!p.start || t >= p.start) && (!p.end || t <= p.end)
}
export const sheetEditable = (s: GoalSheet) => ['NOT_STARTED', 'DRAFT', 'SENT_BACK', 'CHANGE_REQUESTED'].includes(s.status)

/* ---------------- eligibility & launch ---------------- */
/** Eligible by the criteria alone (ignores the specific include and exclude lists). */
export function meetsEligibilityCriteria(e: Employee, c: Cycle) {
  const el = c.eligibility
  const inList = (list: string[], v: string) => list.length === 0 || list.includes(v)
  if (!inList(el.legalEntities, e.legalEntity)) return false
  if (!inList(el.businessUnits, e.businessUnit)) return false
  if (!inList(el.departments, e.department)) return false
  if (!inList(el.locations, e.location)) return false
  if (!inList(el.grades, e.grade)) return false
  if (!inList(el.employeeTypes, e.employeeType)) return false
  if (el.dojCutoff && e.doj > el.dojCutoff) return false
  if (el.excludeOnNotice && e.onNotice) return false
  return true
}
/** Specific exclusion wins, then specific inclusion, then the criteria. */
export function isEligible(e: Employee, c: Cycle) {
  const el = c.eligibility
  if (el.excludedIds.includes(e.id)) return false
  if (el.includedIds?.includes(e.id)) return true
  return meetsEligibilityCriteria(e, c)
}
export const eligibleEmployees = (db: Db, c: Cycle) => db.employees.filter((e) => isEligible(e, c))

function newSheet(db: Db, c: Cycle, e: Employee): GoalSheet {
  return {
    id: uid('s'), cycleId: c.id, employeeId: e.id, status: 'NOT_STARTED',
    approverId: resolveApprover(db, e, c), l2ApproverId: resolveL2(db, e, c),
    history: [{ at: nowISO(db), by: 'SYSTEM', action: 'Goal sheet created on launch', to: 'NOT_STARTED' }],
  }
}

export function goalFromTemplate(t: GoalTemplate, sheetId: ID, c: Cycle, now: string): Goal {
  return {
    id: uid('g'), sheetId, title: t.title, description: t.description, categoryId: t.categoryId, kpi: t.kpi,
    uomId: t.uomId, directionId: t.directionId, target: t.target, weight: t.weight,
    startDate: c.startDate, endDate: c.endDate, source: 'ORGANISATION', sourceLabel: 'Organisation',
    // organisation goals: weight only (no lockable field is editable)
    mandatory: true, editable: [], createdOn: now,
  }
}

/** A6: launch a phase. For goal setting, creates sheets and pushes organisation goals. */
export function launchPhase(db: Db, cycleId: ID, key: PhaseKey, by: ID): Result {
  const c = db.cycles.find((x) => x.id === cycleId)
  if (!c) return fail('Cycle not found.')
  const p = c.phases[key]
  if (!p.start || !p.end) return fail('Set the window start and end dates first.')
  // Year-End reviews run after the cycle ends, so only its start must fall inside the cycle
  if (p.start < c.startDate || (key !== 'YEAR_END' && p.end > c.endDate)) return fail('Phase dates must fall inside the cycle dates.')
  if (p.end < p.start) return fail('The window end must be after its start.')
  const other = db.cycles.find((x) => x.id !== c.id && x.status === 'ACTIVE' && !(x.endDate < c.startDate || x.startDate > c.endDate))
  if (key === 'GOAL_SETTING' && other) return fail(`Dates overlap the active cycle "${other.name}".`)
  if (key !== 'GOAL_SETTING' && c.phases.GOAL_SETTING.status === 'NOT_STARTED') return fail('Launch Goal Setting first.')
  p.enabled = true
  p.status = 'ACTIVE'
  p.launchedOn = nowISO(db)
  p.launchedBy = by
  const vars = { cycle: c.name, deadline: p.end.split('-').reverse().join('/'), date: p.end.split('-').reverse().join('/') }
  if (key === 'GOAL_SETTING') {
    c.status = 'ACTIVE'
    const now = nowISO(db)
    let created = 0
    eligibleEmployees(db, c).forEach((e) => {
      if (db.sheets.some((s) => s.cycleId === c.id && s.employeeId === e.id)) return
      const s = newSheet(db, c, e)
      db.sheets.push(s)
      c.orgGoals.forEach((t) => db.goals.push(goalFromTemplate(t, s.id, c, now)))
      notify(db, 'N1', e.id, vars)
      created++
    })
    return ok(`Goal Setting launched. ${created} goal sheet(s) created.`)
  }
  const sheets = db.sheets.filter((s) => s.cycleId === c.id)
  sheets.forEach((s) => {
    if (key === 'MID_YEAR' && ['APPROVED', 'APPROVED_EDITED'].includes(s.status)) {
      notify(db, 'N12', s.employeeId, vars)
    }
  })
  if (key === 'YEAR_END') {
    // I1: review forms pre-filled with the approved goals and competencies (goal fields become read-only)
    const n = createReviewForms(db, c, by)
    return ok(`Year-End Review launched. ${n} review form(s) created.`)
  }
  return ok('Mid-Year Check-in launched.')
}

export function closePhase(db: Db, cycleId: ID, key: PhaseKey): Result {
  const c = db.cycles.find((x) => x.id === cycleId)
  if (!c) return fail('Cycle not found.')
  const p = c.phases[key]
  p.status = 'CLOSED'
  p.closedOn = nowISO(db)
  if (key === 'GOAL_SETTING') {
    const pending = db.sheets.filter((s) => s.cycleId === c.id && !['APPROVED', 'APPROVED_EDITED'].includes(s.status))
    pending.forEach((s) => notify(db, 'N11', s.employeeId, { cycle: c.name, n: pending.length }))
    return ok(`Goal Setting closed. ${pending.length} sheet(s) were not approved.`)
  }
  return ok('Phase closed.')
}

/* ---------------- goal editing (employee) ---------------- */
function touchDraft(db: Db, s: GoalSheet, by: ID) {
  if (s.status === 'NOT_STARTED') setStatus(db, s, 'DRAFT', by, 'Started goal sheet')
}

export function addGoal(db: Db, sheetId: ID, data: Omit<Goal, 'id' | 'sheetId' | 'createdOn'>, by: ID, asManager = false): Result & { id?: ID } {
  const s = db.sheets.find((x) => x.id === sheetId)
  if (!s) return fail('Sheet not found.')
  const c = cycleOf(db, s)
  if (asManager) {
    if (!c.approval.managerCanAdd) return fail('Managers cannot add goals in this cycle.')
    if (!canAct(s, by)) return fail('This sheet is not waiting for your approval.')
    const g: Goal = {
      ...data, id: uid('g'), sheetId, createdOn: nowISO(db), source: 'ASSIGNED', sourceById: by, sourceLabel: empName(db, by),
      changes: [{ field: 'title', from: '(new goal)', to: data.title }],
    }
    db.goals.push(g)
    const cs = syncCascade(db, g, [], by)
    if (!cs.ok) return cs
    log(db, s, by, `Manager added goal "${data.title}"`)
    return { ...ok('Goal added.'), id: g.id }
  }
  if (!sheetEditable(s)) return fail('Your goals are approved. Request a change to edit.')
  const goals = sheetGoals(db, sheetId)
  if (data.libraryGoalId && goals.some((g) => g.libraryGoalId === data.libraryGoalId))
    return fail('This goal is already on your sheet.')
  if (goals.length >= c.rules.maxGoals) return fail(`You can have at most ${c.rules.maxGoals} goals.`)
  const g: Goal = { ...data, id: uid('g'), sheetId, createdOn: nowISO(db) }
  db.goals.push(g)
  const cs = syncCascade(db, g, [], by)
  if (!cs.ok) return cs
  touchDraft(db, s, by)
  return { ...ok('Goal added.'), id: g.id }
}

export function updateGoal(db: Db, goalId: ID, patch: Partial<Goal>, by: ID, asManager = false): Result {
  const g = db.goals.find((x) => x.id === goalId)
  if (!g) return fail('Goal not found.')
  const s = db.sheets.find((x) => x.id === g.sheetId)!
  const c = cycleOf(db, s)
  const merged = { ...g, ...patch }
  const errs = validateGoal(merged, c, lookups(db))
  const first = Object.values(errs).find(Boolean)
  if (first) return fail(first)
  if (asManager) {
    const changes = [...(g.changes ?? [])]
    ;(Object.keys(patch) as (keyof Goal)[]).forEach((k) => {
      if (['review', 'changes', 'needsConfirmation'].includes(k)) return
      const str = (v: unknown) => (k === 'subGoals' ? ((v as SubGoal[] | undefined) ?? []).map((x) => x.title).join('; ') : String(v ?? ''))
      const from = str(g[k]), to = str(patch[k])
      if (from === to) return
      const ex = changes.find((x) => x.field === k)
      if (ex) ex.to = to
      else changes.push({ field: k, from, to })
    })
    const before = (g.subGoals ?? []).map((x) => ({ ...x })) // plain copy: g is an immer draft
    Object.assign(g, patch, { changes })
    const cs = syncCascade(db, g, before, by)
    if (!cs.ok) return cs
  } else {
    if (!sheetEditable(s)) return fail('Your goals are approved. Request a change to edit.')
    const before = (g.subGoals ?? []).map((x) => ({ ...x })) // plain copy: g is an immer draft
    Object.assign(g, patch, { needsConfirmation: false })
    const cs = syncCascade(db, g, before, by)
    if (!cs.ok) return cs
    touchDraft(db, s, by)
  }
  return ok('Goal saved.')
}

export function deleteGoal(db: Db, goalId: ID, by: ID, asManager = false): Result {
  const g = db.goals.find((x) => x.id === goalId)
  if (!g) return fail('Goal not found.')
  const s = db.sheets.find((x) => x.id === g.sheetId)!
  if (!asManager) {
    if (!sheetEditable(s)) return fail('Your goals are approved. Request a change to edit.')
    if (!canDelete(g)) return fail(`This goal was assigned by ${g.sourceLabel ?? 'your manager'} and cannot be removed.`)
  } else {
    const rule = cycleOf(db, s).approval.managerCanDelete
    if (rule === 'NONE' || (rule === 'ASSIGNED' && g.source !== 'ASSIGNED')) return fail('You can delete only goals you assigned.')
    log(db, s, by, `Manager removed goal "${g.title}"`)
  }
  for (const sg of g.subGoals ?? []) {
    if (!sg.linkedGoalId) continue
    const r = removeCascaded(db, sg.linkedGoalId, by)
    if (!r.ok) return r
  }
  db.goals = db.goals.filter((x) => x.id !== goalId)
  return ok('Goal deleted.')
}

/* ---------------- OKR cascade: sub-goals assigned to others become KPIs on their sheets ---------------- */
/** Removes a cascaded KPI (and what it cascaded further) from the assignee's sheet. */
function removeCascaded(db: Db, goalId: ID, by: ID): Result {
  const linked = db.goals.find((x) => x.id === goalId)
  if (!linked) return ok('')
  const ls = db.sheets.find((x) => x.id === linked.sheetId)!
  if (!sheetEditable(ls)) return fail(`"${linked.title}" is on ${empName(db, ls.employeeId)}'s goal sheet, which is no longer open for changes.`)
  for (const sg of linked.subGoals ?? []) {
    if (!sg.linkedGoalId) continue
    const r = removeCascaded(db, sg.linkedGoalId, by)
    if (!r.ok) return r
  }
  db.goals = db.goals.filter((x) => x.id !== goalId)
  log(db, ls, by, `Cascaded goal "${linked.title}" removed by ${empName(db, by)}`)
  return ok('')
}

/**
 * Keeps cascaded KPIs in step with a KPI's sub-goals (OKR cycles only). `before` is the sub-goal
 * list before this change. Fails, so nothing is saved, when an assignee's sheet cannot take the change.
 */
export function syncCascade(db: Db, g: Goal, before: SubGoal[], by: ID): Result {
  const s = db.sheets.find((x) => x.id === g.sheetId)!
  const c = cycleOf(db, s)
  if (c.model !== 'OKR') return ok('')
  const owner = s.employeeId
  // the list may come frozen from the screen; work on our own copies so links can be written
  if (g.subGoals) g.subGoals = g.subGoals.map((x) => ({ ...x }))
  const now = g.subGoals ?? []
  // removed, or handed to someone else: take the old cascaded KPI away
  for (const old of before) {
    if (!old.linkedGoalId) continue
    const cur = now.find((x) => x.id === old.id)
    if (cur && cur.assigneeId === old.assigneeId && cur.linkedGoalId === old.linkedGoalId) continue
    const r = removeCascaded(db, old.linkedGoalId, by)
    if (!r.ok) return r
    if (cur) cur.linkedGoalId = undefined
  }
  for (const sg of now) {
    if (!sg.assigneeId || sg.assigneeId === owner) { sg.linkedGoalId = undefined; continue }
    const name = empName(db, sg.assigneeId)
    const linked = sg.linkedGoalId ? db.goals.find((x) => x.id === sg.linkedGoalId) : undefined
    const endDate = sg.dueDate ?? g.endDate
    if (linked) {
      if (linked.title === sg.title && linked.target === (sg.target ?? '') && linked.endDate === endDate && linked.objectiveId === g.objectiveId) continue
      const ls = db.sheets.find((x) => x.id === linked.sheetId)!
      if (!sheetEditable(ls)) return fail(`${name}'s goal sheet is no longer open for changes, so the sub-goal "${linked.title}" cannot change.`)
      Object.assign(linked, { title: sg.title, kpi: sg.title, target: sg.target ?? '', endDate, objectiveId: g.objectiveId })
      continue
    }
    const as = db.sheets.find((x) => x.cycleId === c.id && x.employeeId === sg.assigneeId)
    if (!as) return fail(`${name} is not part of this cycle, so the sub-goal "${sg.title}" cannot be assigned to them.`)
    if (!sheetEditable(as)) return fail(`${name}'s goal sheet is not open for changes, so the sub-goal "${sg.title}" cannot be assigned to them now.`)
    if (sheetGoals(db, as.id).length >= c.rules.maxGoals) return fail(`${name} already has the maximum of ${c.rules.maxGoals} goals.`)
    const id = uid('g')
    db.goals.push({
      id, sheetId: as.id, title: sg.title, kpi: sg.title, description: `Cascaded from "${g.title}" (${empName(db, owner)}).`,
      categoryId: g.categoryId, uomId: g.uomId, directionId: g.directionId, target: sg.target ?? '', weight: 0,
      startDate: g.startDate, endDate, objectiveId: g.objectiveId, parentGoalId: g.id,
      source: 'ASSIGNED', sourceById: owner, sourceLabel: `Cascaded by ${empName(db, owner)}`,
      mandatory: true, editable: [], needsConfirmation: true, createdOn: nowISO(db),
    })
    sg.linkedGoalId = id
    touchDraft(db, as, by)
    log(db, as, by, `Sub-goal "${sg.title}" cascaded by ${empName(db, owner)}`)
    notify(db, 'N2', sg.assigneeId, { manager: empName(db, owner), goal: sg.title })
  }
  return ok('')
}

/* ---------------- submit / withdraw ---------------- */
export function submitSheet(db: Db, sheetId: ID, by: ID, comment?: string): Result {
  const s = db.sheets.find((x) => x.id === sheetId)
  if (!s) return fail('Sheet not found.')
  const c = cycleOf(db, s)
  if (!employeeWindowOpen(db, c) && s.status !== 'CHANGE_REQUESTED') return fail('Goal setting is closed. Contact HR.')
  const issues = validateSheet(sheetGoals(db, sheetId), c, lookups(db))
  if (issues.length) return fail('Please fix the issues before submitting.', issues)
  const e = emp(db, s.employeeId)!
  s.approverId = resolveApprover(db, e, c)
  s.l2ApproverId = resolveL2(db, e, c)
  const wasSentBack = s.status === 'SENT_BACK'
  const wasChange = s.status === 'CHANGE_REQUESTED'
  s.submittedOn = nowISO(db)
  s.submissionComment = comment
  if (!c.approval.approvalRequired) {
    setStatus(db, s, 'APPROVED', by, 'Submitted (no approval required)', comment)
    s.approvedOn = nowISO(db)
    return ok('Goals submitted and approved.')
  }
  setStatus(db, s, 'PENDING_APPROVAL', by, wasSentBack ? 'Resubmitted' : wasChange ? 'Change submitted' : 'Submitted for approval', comment)
  sheetGoals(db, sheetId).forEach((g) => { if (g.review) g.review.decision = null })
  notify(db, wasChange ? 'N9' : 'N5', s.approverId, { employee: e.name, goal: 'goals', cycle: c.name })
  return ok(`Goals submitted to ${empName(db, s.approverId)}.`)
}

export function withdrawSheet(db: Db, sheetId: ID, by: ID, reason?: string): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  const c = cycleOf(db, s)
  if (!c.approval.allowWithdraw) return fail('Withdrawal is disabled for this cycle.')
  if (s.status !== 'PENDING_APPROVAL') return fail('You can withdraw only before your manager acts.')
  setStatus(db, s, 'DRAFT', by, 'Withdrawn', reason)
  notify(db, 'N9', s.approverId, { employee: empName(db, s.employeeId), goal: 'goal sheet (withdrawn)' })
  return ok('Submission withdrawn. You can edit your goals again.')
}

/* ---------------- manager review ---------------- */
const canAct = (s: GoalSheet, by: ID) =>
  (s.status === 'PENDING_APPROVAL' && s.approverId === by) || (s.status === 'PENDING_L2' && s.l2ApproverId === by)

export function approveSheet(db: Db, sheetId: ID, by: ID, comment?: string): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  const c = cycleOf(db, s)
  if (!canAct(s, by)) return fail('This sheet is not waiting for your approval.')
  const hasEdits = sheetGoals(db, sheetId).some((g) => g.changes?.length)
  if (hasEdits) return editAndApprove(db, sheetId, by, comment)
  if (s.status === 'PENDING_APPROVAL' && s.l2ApproverId) {
    setStatus(db, s, 'PENDING_L2', by, 'Approved (level 1)', comment)
    notify(db, 'N5', s.l2ApproverId, { employee: empName(db, s.employeeId) })
    return ok(`Approved and sent to ${empName(db, s.l2ApproverId)} for level 2 approval.`)
  }
  setStatus(db, s, 'APPROVED', by, 'Approved', comment)
  s.approvedOn = nowISO(db); s.approvedBy = by; s.managerComment = comment
  notify(db, 'N6', s.employeeId, { cycle: c.name, manager: empName(db, by) })
  return ok('Goals approved.')
}

export function sendBackSheet(db: Db, sheetId: ID, by: ID, overall?: string): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  const c = cycleOf(db, s)
  if (!canAct(s, by)) return fail('This sheet is not waiting for your approval.')
  const goals = sheetGoals(db, sheetId)
  const flagged = goals.filter((g) => g.review?.decision === 'REVISE')
  if (!flagged.length) return fail('Mark at least one goal as "Needs revision".')
  if (c.approval.sendBackCommentMandatory && flagged.some((g) => !g.review?.comment?.trim()))
    return fail('Add a comment to the goals that need revision.')
  setStatus(db, s, 'SENT_BACK', by, 'Sent back for revision', overall)
  s.managerComment = overall
  notify(db, 'N7', s.employeeId, { manager: empName(db, by), n: flagged.length, date: c.phases.GOAL_SETTING.end?.split('-').reverse().join('/') ?? '' })
  return ok(`Sent back with comments on ${flagged.length} goal(s).`)
}

export function editAndApprove(db: Db, sheetId: ID, by: ID, comment?: string): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  const c = cycleOf(db, s)
  if (!canAct(s, by)) return fail('This sheet is not waiting for your approval.')
  const goals = sheetGoals(db, sheetId)
  const issues = validateSheet(goals, c, lookups(db)) // R12
  if (issues.length) return fail('Your edits break the goal rules.', issues)
  const n = goals.reduce((a, g) => a + (g.changes?.length ?? 0), 0)
  setStatus(db, s, 'APPROVED_EDITED', by, 'Edited and approved', comment)
  s.approvedOn = nowISO(db); s.approvedBy = by; s.managerComment = comment
  notify(db, 'N8', s.employeeId, { manager: empName(db, by), changes: `${n} change(s)` })
  return ok('Goals updated and approved.')
}

export function acknowledgeSheet(db: Db, sheetId: ID, by: ID): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  s.acknowledgedOn = nowISO(db)
  log(db, s, by, 'Acknowledged manager changes')
  notify(db, 'N9', s.approverId, { employee: empName(db, by), goal: 'manager edits (acknowledged)' })
  return ok('Changes acknowledged.')
}

/* ---------------- change request & reopen ---------------- */
export function requestChange(db: Db, sheetId: ID, by: ID, reason: string, goalIds: ID[]): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  const c = cycleOf(db, s)
  if (!c.approval.allowChangeRequests) return fail('Goal changes are not allowed in this cycle.')
  if (!['APPROVED', 'APPROVED_EDITED'].includes(s.status)) return fail('Only approved goals can be changed.')
  if (!reason.trim()) return fail('Give a reason for the change.')
  s.changeRequestReason = reason
  sheetGoals(db, sheetId).forEach((g) => {
    g.changes = []
    g.review = goalIds.includes(g.id) ? { decision: 'REVISE', comment: 'Change requested: ' + reason } : { decision: null }
  })
  setStatus(db, s, 'CHANGE_REQUESTED', by, 'Change requested', reason)
  return ok('Change request opened. Edit the goals and submit for approval.')
}

export function reopenSheet(db: Db, sheetId: ID, by: ID, reason: string): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  if (!reason.trim()) return fail('A reason is required.')
  setStatus(db, s, 'DRAFT', by, 'Reopened by admin', reason)
  notify(db, 'N9', s.employeeId, { employee: empName(db, s.employeeId), goal: 'goal sheet (reopened by HR)' })
  notify(db, 'N9', s.approverId, { employee: empName(db, s.employeeId), goal: 'goal sheet (reopened by HR)' })
  return ok('Sheet reopened.')
}

export function changeApprover(db: Db, sheetId: ID, approverId: ID, by: ID): Result {
  const s = db.sheets.find((x) => x.id === sheetId)!
  log(db, s, by, `Approver changed from ${empName(db, s.approverId)} to ${empName(db, approverId)}`)
  s.approverId = approverId
  if (s.status === 'PENDING_APPROVAL') notify(db, 'N5', approverId, { employee: empName(db, s.employeeId) })
  return ok('Approver changed.')
}

export function remind(db: Db, sheetIds: ID[]): Result {
  let n = 0
  sheetIds.forEach((id) => {
    const s = db.sheets.find((x) => x.id === id)
    if (!s) return
    const c = cycleOf(db, s)
    const deadline = c.phases.GOAL_SETTING.end?.split('-').reverse().join('/') ?? ''
    if (['PENDING_APPROVAL', 'PENDING_L2'].includes(s.status)) {
      notify(db, 'N10', s.status === 'PENDING_L2' ? s.l2ApproverId : s.approverId, { deadline, n: 1 }, '/ess/team')
    } else notify(db, 'N10', s.employeeId, { deadline, n: 1 })
    n++
  })
  return ok(`${n} reminder(s) sent.`)
}

/* ---------------- assign / suggest / share ---------------- */
export interface AssignInput {
  goal: Omit<Goal, 'id' | 'sheetId' | 'createdOn' | 'source' | 'mandatory'>
  recipients: ID[]
  mode: 'ASSIGN' | 'SUGGEST'
  editRights: 'WEIGHT' | 'WEIGHT_TARGET' | 'ALL'
  weight: number
  mandatory: boolean
  message?: string
  parentGoalId?: ID
}

export function assignGoal(db: Db, cycleId: ID, by: ID, inp: AssignInput): Result {
  const c = db.cycles.find((x) => x.id === cycleId)!
  const editable: LockableField[] | undefined =
    inp.editRights === 'ALL' ? undefined : inp.editRights === 'WEIGHT_TARGET' ? ['target'] : []
  const skipped: string[] = []
  let done = 0
  inp.recipients.forEach((rid) => {
    const s = db.sheets.find((x) => x.cycleId === cycleId && x.employeeId === rid)
    const name = empName(db, rid)
    if (inp.mode === 'SUGGEST') {
      db.suggestions.unshift({
        id: uid('sg'), cycleId, toEmployeeId: rid, fromEmployeeId: by, kind: 'SUGGESTED',
        goal: { ...inp.goal, weight: inp.weight, parentGoalId: inp.parentGoalId, editable }, message: inp.message,
        status: 'PENDING', createdOn: nowISO(db),
      })
      notify(db, 'N4', rid, { manager: empName(db, by), goal: inp.goal.title })
      done++
      return
    }
    if (!s || !sheetEditable(s)) { skipped.push(name); return }
    if (sheetGoals(db, s.id).length >= c.rules.maxGoals) { skipped.push(name + ' (max goals)'); return }
    db.goals.push({
      ...inp.goal, id: uid('g'), sheetId: s.id, createdOn: nowISO(db), source: 'ASSIGNED',
      sourceById: by, sourceLabel: empName(db, by), mandatory: inp.mandatory, editable, weight: inp.weight,
      parentGoalId: inp.parentGoalId,
    })
    touchDraft(db, s, by)
    log(db, s, by, `Goal "${inp.goal.title}" assigned by ${empName(db, by)}`)
    notify(db, 'N2', rid, { manager: empName(db, by), goal: inp.goal.title })
    done++
  })
  const verb = inp.mode === 'ASSIGN' ? 'assigned to' : 'suggested to'
  return ok(`Goal ${verb} ${done} employee(s).` + (skipped.length ? ` Skipped (sheet not editable): ${skipped.join(', ')}.` : ''))
}

export function shareGoal(db: Db, goalId: ID, by: ID, to: ID[], message?: string): Result {
  const g = db.goals.find((x) => x.id === goalId)!
  const s = db.sheets.find((x) => x.id === g.sheetId)!
  const { id: _i, sheetId: _s, createdOn: _c, source: _so, mandatory: _m, review: _r, changes: _ch, ...rest } = g
  to.forEach((rid) => {
    db.suggestions.unshift({
      id: uid('sg'), cycleId: s.cycleId, toEmployeeId: rid, fromEmployeeId: by, kind: 'SHARED',
      goal: { ...rest, editable: undefined, sourceLabel: undefined, libraryGoalId: rest.libraryGoalId, subGoals: undefined }, message,
      status: 'PENDING', createdOn: nowISO(db),
    })
    notify(db, 'N3', rid, { colleague: empName(db, by), goal: g.title })
  })
  return ok(`Goal shared with ${to.length} colleague(s).`)
}

export function acceptSuggestion(db: Db, suggestionId: ID, by: ID): Result {
  const sg = db.suggestions.find((x) => x.id === suggestionId)!
  const s = db.sheets.find((x) => x.cycleId === sg.cycleId && x.employeeId === by)
  if (!s) return fail('You have no goal sheet in this cycle.')
  const r = addGoal(db, s.id, {
    ...sg.goal,
    source: sg.kind,
    sourceById: sg.fromEmployeeId,
    sourceLabel: empName(db, sg.fromEmployeeId),
    mandatory: false,
    editable: sg.kind === 'SHARED' ? undefined : sg.goal.editable,
    weight: sg.kind === 'SHARED' ? 0 : sg.goal.weight,
    needsConfirmation: true,
  }, by)
  if (r.ok) sg.status = 'ADDED'
  return r.ok ? ok(`"${sg.goal.title}" added to your sheet. Set its weight.`) : r
}

export function dismissSuggestion(db: Db, suggestionId: ID, reason?: string): Result {
  const sg = db.suggestions.find((x) => x.id === suggestionId)!
  sg.status = 'DISMISSED'
  sg.dismissReason = reason
  return ok('Suggestion dismissed.')
}

/* ---------------- copy previous year (B7) ---------------- */
export function copyGoals(db: Db, goalIds: ID[], targetSheetId: ID, by: ID): Result {
  const s = db.sheets.find((x) => x.id === targetSheetId)!
  const c = cycleOf(db, s)
  if (!sheetEditable(s)) return fail('Your current goal sheet is not editable.')
  const existing = sheetGoals(db, s.id).length
  if (existing + goalIds.length > c.rules.maxGoals) return fail(`You can have at most ${c.rules.maxGoals} goals.`)
  goalIds.forEach((gid) => {
    const g = db.goals.find((x) => x.id === gid)!
    const fromCycle = db.cycles.find((x) => x.id === db.sheets.find((y) => y.id === g.sheetId)?.cycleId)
    db.goals.push({
      id: uid('g'), sheetId: s.id, title: g.title, description: g.description, categoryId: g.categoryId,
      kpi: g.kpi, uomId: g.uomId, directionId: g.directionId,
      baseline: db.reviews.find((r) => r.sheetId === g.sheetId)?.goals.find((x) => x.goalId === g.id)?.actual ?? g.baseline,
      target: g.target, weight: c.rules.copyWeightHandling === 'KEEP' ? g.weight : 0,
      startDate: c.startDate, endDate: c.endDate, source: 'COPIED',
      sourceLabel: `Copied from ${fromCycle?.reviewPeriod ?? 'previous year'}`, mandatory: false,
      // sub-goals come along only if this cycle allows them; due dates belong to the old year
      subGoals: c.rules.allowCascading && g.subGoals?.length ? g.subGoals.slice(0, c.rules.maxSubGoals).map((x) => ({ id: uid('sg'), title: x.title, target: x.target })) : undefined,
      needsConfirmation: true, createdOn: nowISO(db),
    })
  })
  touchDraft(db, s, by)
  log(db, s, by, `Copied ${goalIds.length} goal(s) from previous year`)
  return ok(`${goalIds.length} goal(s) copied. Set weight and confirm the target for each.`)
}

/* ---------------- notifications helpers ---------------- */
export function markRead(db: Db, userId: ID, id?: ID) {
  db.notifications.forEach((n) => { if (n.toEmployeeId === userId && (!id || n.id === id)) n.read = true })
}

export type { Suggestion }
