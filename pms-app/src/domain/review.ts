/* =====================================================================
   Part 2 workflow (BRD "PMS Goal Review Blueprint"): check-ins & feedback
   (G1-G3), mid-year (H1-H3), year-end review forms (I1-M1), 360 (J3, K1),
   calibration (N1-N4), release, discussion, acknowledgement, appeal
   (O1-P2) and reopen (R29). Pure functions over an immer draft of the Db,
   returning a Result, like workflow.ts.
   ===================================================================== */
import type {
  CalibrationPool, Checkin, CheckinEntry, Competency, Cycle, Db, Employee, FeedbackNote, ID, Level3, Nomination,
  ProgressStatus, RatingScale, ReviewForm, ReviewStatus,
} from './types'
import { suggestRating } from './scoring'
import { goalPct } from './okr'
import { emp, eligibleEmployees, notify, nowISO, reportees, todayISO, type Result } from './workflow'
import { daysBetween, fill, round, uid } from './utils'

const ok = (message?: string): Result => ({ ok: true, message })
const fail = (message: string): Result => ({ ok: false, message })
const fmtD = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '-')

/** In-app notification with free text (for events whose template does not fit, e.g. requests). */
export function notifyText(db: Db, code: string, to: ID | null | undefined, title: string, message: string, link?: string) {
  if (!to) return
  const t = db.config.notifications.templates.find((x) => x.code === code)
  if (t && !t.active) return
  db.notifications.unshift({ id: uid('n'), code, toEmployeeId: to, title, message, link, read: false, createdOn: nowISO(db) })
  if (db.notifications.length > 400) db.notifications.length = 400
}

/* =====================================================================
   Lookups
   ===================================================================== */
export const isManager = (db: Db, id: ID) => db.employees.some((e) => e.managerId === id)

/** Head of department: walks up to the person who reports to the top of the organisation. */
export function hodOf(db: Db, empId: ID): ID | null {
  let cur = emp(db, empId)
  if (!cur) return null
  while (cur && cur.managerId && emp(db, cur.managerId)?.managerId) cur = emp(db, cur.managerId)
  if (!cur) return null
  return cur.id === empId ? cur.managerId ?? null : cur.id
}

export const hrbpOf = (db: Db, e?: Employee) =>
  e ? db.hrbps.find((h) => h.departments.includes(e.department) || h.departments.includes('*'))?.employeeId ?? db.pmsAdmins[0] ?? null : null

export function competenciesFor(db: Db, e: Employee): Competency[] {
  const leader = isManager(db, e.id)
  return db.competencies
    .filter((c) => c.active && (c.jobFamilies.length === 0 || c.jobFamilies.includes(e.jobFamily)) && (!c.leadersOnly || leader))
    .sort((a, b) => a.order - b.order)
}

export const scaleOf = (db: Db, c: Cycle): RatingScale | undefined => db.ratingScales.find((s) => s.id === c.reviewTemplate.ratingScaleId)
export const ratingLabel = (db: Db, c: Cycle, r?: number | null) => {
  if (r === undefined || r === null) return '-'
  const lv = scaleOf(db, c)?.levels.find((l) => l.value === Math.round(r))
  return lv ? `${r} · ${lv.label}` : String(r)
}
/** Level name only (for places that already show the number). */
export const levelLabel = (db: Db, c: Cycle, r?: number | null) =>
  r === undefined || r === null ? '-' : scaleOf(db, c)?.levels.find((l) => l.value === Math.round(r))?.label ?? String(r)

/* =====================================================================
   Check-ins (G1-G2) and mid-year (H2-H3)
   ===================================================================== */
export interface Period { key: string; label: string; start: string; end: string }

const addMonths = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1 + n, d!))
  return dt.toISOString().slice(0, 10)
}
const dayBefore = (iso: string) => new Date(Date.parse(iso) - 86400000).toISOString().slice(0, 10)

/** Check-in periods of a cycle for the configured frequency. Ad hoc = one rolling period. */
export function checkinPeriods(c: Cycle): Period[] {
  const f = c.checkins.frequency
  if (f === 'ADHOC') return [{ key: 'ADHOC', label: 'Progress update', start: c.startDate, end: c.endDate }]
  const step = f === 'MONTHLY' ? 1 : 3
  const out: Period[] = []
  for (let i = 0, s = c.startDate; s <= c.endDate && i < 12; i++, s = addMonths(c.startDate, (i) * step)) {
    const e = dayBefore(addMonths(c.startDate, (i + 1) * step))
    const label = f === 'MONTHLY'
      ? new Date(s + 'T00:00:00').toLocaleString('en-GB', { month: 'short', year: 'numeric' })
      : `Q${i + 1} (${new Date(s + 'T00:00:00').toLocaleString('en-GB', { month: 'short' })}-${new Date(e + 'T00:00:00').toLocaleString('en-GB', { month: 'short' })})`
    out.push({ key: f === 'MONTHLY' ? s.slice(0, 7) : `Q${i + 1}`, label, start: s, end: e > c.endDate ? c.endDate : e })
  }
  return out
}

export function currentPeriod(db: Db, c: Cycle): Period {
  const t = todayISO(db)
  const ps = checkinPeriods(c)
  return ps.find((p) => t >= p.start && t <= p.end) ?? (t < c.startDate ? ps[0]! : ps[ps.length - 1]!)
}

/** % of the cycle elapsed today (for the suggested status). */
export function elapsedPct(db: Db, c: Cycle) {
  const total = daysBetween(c.startDate, c.endDate) || 1
  return Math.max(0, Math.min(100, round((daysBetween(c.startDate, todayISO(db)) / total) * 100, 0)))
}

/** G1: status suggested from progress vs time elapsed. */
export function suggestStatus(progress: number | null, elapsed: number): ProgressStatus | undefined {
  if (progress === null) return undefined
  if (progress >= 100) return 'COMPLETED'
  const ratio = elapsed <= 0 ? 1 : progress / elapsed
  return ratio >= 0.9 ? 'ON_TRACK' : ratio >= 0.7 ? 'AT_RISK' : 'BEHIND'
}

export const STATUS_LABEL: Record<ProgressStatus, string> = { ON_TRACK: 'On track', AT_RISK: 'At risk', BEHIND: 'Behind', COMPLETED: 'Completed' }

export const checkinOf = (db: Db, sheetId: ID, period: string) => db.checkins.find((c) => c.sheetId === sheetId && c.period === period)

/** Check-ins are possible on approved sheets of an active cycle; mid-year only while the Mid-Year phase is open. */
export function checkinOpen(db: Db, c: Cycle, kind: 'REGULAR' | 'MID_YEAR') {
  if (c.status !== 'ACTIVE') return false
  if (kind === 'MID_YEAR') {
    const p = c.phases.MID_YEAR
    const t = todayISO(db)
    return p.status === 'ACTIVE' && (!p.start || t >= p.start) && (!p.end || t <= p.end)
  }
  return c.phases.GOAL_SETTING.status !== 'NOT_STARTED' && c.phases.YEAR_END.status !== 'ACTIVE' && c.phases.YEAR_END.status !== 'CLOSED'
}

export function saveCheckin(db: Db, sheetId: ID, period: string, kind: Checkin['kind'], patch: { entries: CheckinEntry[]; summary?: string }, _by: ID): Result & { id?: ID } {
  const s = db.sheets.find((x) => x.id === sheetId)
  if (!s) return fail('Goal sheet not found.')
  if (!['APPROVED', 'APPROVED_EDITED'].includes(s.status)) return fail('Check-ins start once your goals are approved.')
  const c = db.cycles.find((x) => x.id === s.cycleId)!
  if (!checkinOpen(db, c, kind)) return fail(kind === 'MID_YEAR' ? 'The mid-year check-in is not open.' : 'Check-ins are not open for this cycle.')
  let ci = checkinOf(db, sheetId, period)
  if (ci && ci.status !== 'DRAFT') return fail('This check-in is already submitted.')
  if (!ci) {
    ci = { id: uid('ci'), cycleId: s.cycleId, sheetId, employeeId: s.employeeId, period, kind, status: 'DRAFT', entries: [] }
    db.checkins.push(ci)
  }
  ci.entries = patch.entries.map((e) => ({ ...e }))
  ci.summary = patch.summary
  return { ok: true, message: 'Check-in saved as draft.', id: ci.id }
}

export function checkinIssues(db: Db, ci: Pick<Checkin, 'entries' | 'summary' | 'kind' | 'sheetId'>): string[] {
  const s = db.sheets.find((x) => x.id === ci.sheetId)!
  const c = db.cycles.find((x) => x.id === s.cycleId)!
  const f = c.checkins.midYearFields
  const goals = db.goals.filter((g) => g.sheetId === ci.sheetId)
  const out: string[] = []
  goals.forEach((g) => {
    const e = ci.entries.find((x) => x.goalId === g.id)
    // OKR KPI with sub-goals: progress comes from them; the owner enters % for their own ones
    const own = c.model === 'OKR' && g.subGoals?.length ? g.subGoals.filter((sg) => !sg.linkedGoalId) : null
    if (own) {
      if ((ci.kind === 'REGULAR' || f.actual) && own.some((sg) => typeof e?.subProgress?.[sg.id] !== 'number')) out.push(`Enter progress for each of your sub-goals under '${g.title}'.`)
    } else if ((ci.kind === 'REGULAR' || f.actual) && !e?.actual?.trim()) out.push(`Enter the actual to date for '${g.title}'.`)
    if ((ci.kind === 'REGULAR' || f.status) && !e?.status) out.push(`Choose a status for '${g.title}'.`)
    if ((ci.kind === 'REGULAR' || f.comment) && !e?.comment?.trim()) out.push(`Add a comment for '${g.title}'.`)
  })
  if (ci.kind === 'MID_YEAR' && f.summary && !ci.summary?.trim()) out.push('Write your mid-year summary.')
  return out
}

export function submitCheckin(db: Db, id: ID, _by: ID): Result {
  const ci = db.checkins.find((x) => x.id === id)
  if (!ci) return fail('Check-in not found.')
  if (ci.status !== 'DRAFT') return fail('Already submitted.')
  const issues = checkinIssues(db, ci)
  if (issues.length) return fail(issues[0]!)
  ci.status = 'SUBMITTED'
  ci.submittedOn = nowISO(db)
  const e = emp(db, ci.employeeId)
  const c = db.cycles.find((x) => x.id === ci.cycleId)!
  const label = ci.kind === 'MID_YEAR' ? 'mid-year' : checkinPeriods(c).find((p) => p.key === ci.period)?.label ?? ci.period
  notify(db, 'N17', e?.managerId, { employee: e?.name ?? '', period: label }, '/ess/team/checkins')
  return ok(ci.kind === 'MID_YEAR' ? 'Mid-year update submitted. Your manager will schedule the conversation.' : 'Check-in submitted to your manager.')
}

export function reviewCheckin(db: Db, id: ID, by: ID, patch: { comments: Record<ID, string>; managerOverall?: string; conversationDate?: string; devActions?: string; indicativeRating?: number }): Result {
  const ci = db.checkins.find((x) => x.id === id)
  if (!ci) return fail('Check-in not found.')
  if (ci.status !== 'SUBMITTED') return fail('Only submitted check-ins can be reviewed.')
  const e = emp(db, ci.employeeId)
  if (e?.managerId !== by) return fail('Only the manager can respond to this check-in.')
  const c = db.cycles.find((x) => x.id === ci.cycleId)!
  const anyComment = !!patch.managerOverall?.trim() || Object.values(patch.comments).some((t) => t.trim())
  if (c.checkins.managerResponseRequired && !anyComment) return fail('Add a comment before marking the check-in as discussed.')
  if (ci.kind === 'MID_YEAR' && !patch.conversationDate) return fail('Record the date of the mid-year conversation.')
  ci.entries.forEach((x) => { if (patch.comments[x.goalId] !== undefined) x.managerComment = patch.comments[x.goalId] })
  ci.managerOverall = patch.managerOverall
  ci.conversationDate = patch.conversationDate
  ci.devActions = patch.devActions
  ci.indicativeRating = c.checkins.indicativeRating ? patch.indicativeRating : undefined
  ci.status = 'REVIEWED'
  ci.reviewedOn = nowISO(db)
  ci.reviewedBy = by
  const mgr = emp(db, by)?.name ?? ''
  if (ci.kind === 'MID_YEAR') notify(db, 'N18', ci.employeeId, { manager: mgr }, '/ess/checkin')
  else notify(db, 'N15', ci.employeeId, { manager: mgr }, '/ess/checkin')
  return ok(ci.kind === 'MID_YEAR' ? 'Mid-year review completed.' : 'Comment sent.')
}

/* ---------------- continuous feedback (G3) ---------------- */
export function giveFeedback(db: Db, n: Omit<FeedbackNote, 'id' | 'createdOn' | 'kind'>, by: ID): Result {
  if (!n.aboutId) return fail('Choose who the feedback is for.')
  if (n.aboutId === by) return fail('You cannot give feedback to yourself.')
  if (!n.text.trim()) return fail('Write the feedback.')
  const c = db.cycles.find((x) => x.id === n.cycleId)
  if (c && !c.checkins.continuousFeedback) return fail('Continuous feedback is switched off for this cycle.')
  db.feedback.unshift({ ...n, id: uid('fb'), kind: 'NOTE', createdOn: nowISO(db) })
  // close an open request from this person, if any
  db.feedback.filter((f) => f.kind === 'REQUEST' && f.aboutId === n.aboutId && f.fromId === by && !f.answered).forEach((f) => { f.answered = true })
  const about = emp(db, n.aboutId)
  const from = emp(db, by)?.name ?? ''
  if (n.visibility === 'SHARED') notify(db, 'N16', n.aboutId, { name: from }, '/ess/feedback')
  if (about?.managerId && about.managerId !== by)
    notifyText(db, 'N16', about.managerId, 'Feedback received', `${from} gave feedback about ${about.name}.`, '/ess/team/reviews')
  return ok('Feedback sent.')
}

export function requestFeedback(db: Db, cycleId: ID, by: ID, providerIds: ID[], message: string): Result {
  if (!providerIds.length) return fail('Choose at least one person.')
  const me = emp(db, by)?.name ?? ''
  providerIds.filter((p) => p !== by).forEach((p) => {
    db.feedback.unshift({ id: uid('fb'), cycleId, aboutId: by, fromId: p, kind: 'REQUEST', text: message || 'Could you share feedback on my work?', visibility: 'SHARED', answered: false, createdOn: nowISO(db) })
    notifyText(db, 'N16', p, 'Feedback requested', `${me} asked for your feedback.${message ? ` “${message}”` : ''}`, '/ess/feedback')
  })
  return ok(`Request sent to ${providerIds.length} person(s).`)
}

/* =====================================================================
   Year-end review forms (I1-I2)
   ===================================================================== */
const cutoffOf = (c: Cycle) => `${c.startDate.slice(0, 4)}-${c.calibration.eligibility.ratingCutoff}`

/** Months served in the cycle (proration, R34). */
export function monthsServed(e: Employee, c: Cycle) {
  const from = e.doj > c.startDate ? e.doj : c.startDate
  if (from > c.endDate) return 0
  return Math.max(0, Math.min(12, Math.round(daysBetween(from, c.endDate) / 30.44)))
}

function l2For(db: Db, e: Employee, c: Cycle): ID | null {
  const st = c.reviewTemplate.steps
  if (!st.secondLevel || !st.secondLevelGrades.includes(e.grade)) return null
  const mgr = emp(db, e.managerId)
  return mgr?.managerId ?? null
}

/** I1: create review forms for eligible employees with an approved goal sheet. */
export function createReviewForms(db: Db, c: Cycle, by: ID): number {
  let n = 0
  const cutoff = cutoffOf(c)
  eligibleEmployees(db, c).forEach((e) => {
    const s = db.sheets.find((x) => x.cycleId === c.id && x.employeeId === e.id)
    if (!s || !['APPROVED', 'APPROVED_EDITED'].includes(s.status)) return
    if (db.reviews.some((r) => r.cycleId === c.id && r.employeeId === e.id)) return
    const rated = e.doj <= cutoff
    const goals = db.goals.filter((g) => g.sheetId === s.id)
    const f: ReviewForm = {
      id: uid('rv'), cycleId: c.id, employeeId: e.id, sheetId: s.id, managerId: e.managerId, l2ReviewerId: l2For(db, e, c),
      status: 'NOT_STARTED', rated, notRatedReason: rated ? undefined : `Joined after the rating cut-off (${fmtD(cutoff)})`,
      prorationMonths: c.calibration.eligibility.proration ? monthsServed(e, c) : 12,
      goals: goals.map((g) => ({ goalId: g.id })),
      competencies: competenciesFor(db, e).map((k) => ({ competencyId: k.id })),
      self: {}, nominations: [], nominationsStatus: 'NONE', manager: {}, calibration: { changes: [] },
      discussion: { plan: [] }, history: [{ at: nowISO(db), by, action: 'Review form created at year-end launch', to: 'NOT_STARTED' }],
    }
    db.reviews.push(f)
    notify(db, 'N19', e.id, { date: fmtD(c.phases.YEAR_END.selfEnd ?? c.phases.YEAR_END.end) }, '/ess/review')
    // R24: ask the previous manager for input on a mid-year transfer
    if (e.previousManagerId && c.calibration.eligibility.transferRule === 'PREVIOUS_INPUT')
      notifyText(db, 'N19', e.previousManagerId, 'Input requested for a transferred employee', `${e.name} moved to a new manager this cycle. Add your input in Team Reviews.`, '/ess/team/reviews')
    n++
  })
  const mgrs = new Set(db.reviews.filter((r) => r.cycleId === c.id).map((r) => r.managerId).filter(Boolean))
  mgrs.forEach((m) => notifyText(db, 'N19', m, 'Year-end review is open', `Year-end review for ${c.name} is open. Your team's self-assessments are due by ${fmtD(c.phases.YEAR_END.selfEnd ?? c.phases.YEAR_END.end)}.`, '/ess/team/reviews'))
  return n
}

export const REVIEW_LABEL: Record<ReviewStatus, string> = {
  NOT_STARTED: 'Not Started', SELF_IN_PROGRESS: 'Self-Assessment In Progress', SELF_SUBMITTED: 'Self-Assessment Submitted',
  MANAGER_IN_PROGRESS: 'Manager Review In Progress', MANAGER_SUBMITTED: 'Manager Review Submitted', PENDING_L2: 'Pending Second-Level',
  IN_CALIBRATION: 'In Calibration', CALIBRATED: 'Calibrated', RELEASED: 'Released', DISCUSSED: 'Discussion Completed',
  ACKNOWLEDGED: 'Acknowledged', APPEALED: 'Appealed', APPEAL_RESOLVED: 'Appeal Resolved', CLOSED: 'Closed',
}
const ORDER: ReviewStatus[] = ['NOT_STARTED', 'SELF_IN_PROGRESS', 'SELF_SUBMITTED', 'MANAGER_IN_PROGRESS', 'MANAGER_SUBMITTED', 'PENDING_L2', 'IN_CALIBRATION', 'CALIBRATED', 'RELEASED', 'DISCUSSED', 'ACKNOWLEDGED', 'APPEALED', 'APPEAL_RESOLVED', 'CLOSED']
export const atOrAfter = (s: ReviewStatus, ref: ReviewStatus) => ORDER.indexOf(s) >= ORDER.indexOf(ref)

/** Who acts next on a review form. */
export function nextActor(db: Db, f: ReviewForm): { who: ID | null; label: string } {
  const e = emp(db, f.employeeId)
  switch (f.status) {
    case 'NOT_STARTED': case 'SELF_IN_PROGRESS': return { who: f.employeeId, label: 'Employee' }
    case 'SELF_SUBMITTED': case 'MANAGER_IN_PROGRESS': return { who: f.managerId, label: 'Manager' }
    case 'PENDING_L2': return { who: f.l2ReviewerId, label: 'Second-level reviewer' }
    case 'MANAGER_SUBMITTED': case 'IN_CALIBRATION': return { who: hrbpOf(db, e), label: 'Calibration' }
    case 'CALIBRATED': return { who: db.pmsAdmins[0] ?? null, label: 'PMS Admin (release)' }
    case 'RELEASED': return { who: f.managerId, label: 'Manager (discussion)' }
    case 'DISCUSSED': return { who: f.employeeId, label: 'Employee (acknowledge)' }
    case 'APPEALED': return { who: hrbpOf(db, e), label: 'HRBP + HOD' }
    default: return { who: null, label: '-' }
  }
}

const log = (db: Db, f: ReviewForm, by: ID, action: string, to?: ReviewStatus, comment?: string) => {
  f.history.push({ at: nowISO(db), by, action, to, comment })
  if (to) f.status = to
}

/** R20: a step is open only inside its window (Admin extends by moving the date). */
export function stepOpen(db: Db, c: Cycle, step: 'self' | 'manager'): { open: boolean; until: string | null } {
  const p = c.phases.YEAR_END
  const t = todayISO(db)
  const until = (step === 'self' ? p.selfEnd : p.managerEnd) ?? p.end
  return { open: p.status === 'ACTIVE' && (!p.start || t >= p.start) && (!until || t <= until), until }
}

/* ---------------- scoring (BRD "Rating & Scoring") ---------------- */
export interface GoalScore { goalId: ID; title: string; weight: number; pct: number | null; calc?: number; rating?: number }
export interface Scores {
  goals: GoalScore[]
  goalScore: number | null
  compScore: number | null
  overall: number | null
  calcRating: number | null
}

export function roundOverall(c: Cycle, score: number | null): number | null {
  if (score === null) return null
  const r = [...c.reviewTemplate.rounding].sort((a, b) => b.from - a.from).find((x) => score >= x.from)
  return r ? r.rating : Math.min(...c.reviewTemplate.rounding.map((x) => x.rating))
}

/** Scores of a review form. `who` picks self or manager ratings; missing ratings fall back to the calculated one. */
export function reviewScores(db: Db, f: ReviewForm, who: 'self' | 'manager'): Scores {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const t = c.reviewTemplate
  const scale = scaleOf(db, c)
  const goals: GoalScore[] = f.goals.map((rg) => {
    const g = db.goals.find((x) => x.id === rg.goalId)
    // goalPct = achievement vs target, or (OKR) the average of the KPI's sub-goals
    const pct = g ? goalPct(db, g, rg.actual, t.achievementCap) : null
    const calc = t.ratingMethod === 'MANUAL' ? undefined : suggestRating(pct, scale)?.value
    const chosen = who === 'self' ? rg.selfRating : t.ratingMethod === 'CALCULATED' ? calc : rg.managerRating
    // weightage off: every goal counts equally
    return { goalId: rg.goalId, title: g?.title ?? '', weight: c.rules.weightageEnabled ? g?.weight ?? 0 : 1, pct, calc, rating: chosen ?? calc }
  })
  const rated = goals.filter((g) => typeof g.rating === 'number')
  const tw = rated.reduce((a, b) => a + b.weight, 0)
  const goalScore = tw ? round(rated.reduce((a, b) => a + b.weight * (b.rating as number), 0) / tw, 2) : null
  const cr = f.competencies.map((k) => (who === 'self' ? k.selfRating : k.managerRating)).filter((x): x is number => typeof x === 'number')
  const compScore = cr.length ? round(cr.reduce((a, b) => a + b, 0) / cr.length, 2) : null
  const gw = t.goalsWeight / 100, cw = t.competencyWeight / 100
  let overall: number | null = null
  if (goalScore !== null && (compScore !== null || cw === 0)) overall = round(gw * goalScore + cw * (compScore ?? 0), 2)
  else if (goalScore !== null && f.competencies.length === 0) overall = goalScore
  return { goals, goalScore, compScore, overall, calcRating: roundOverall(c, overall) }
}

/* ---------------- self-assessment (J1-J4) ---------------- */
type SelfPatch = Partial<Pick<ReviewForm, 'goals' | 'competencies' | 'self'>>
export function saveSelf(db: Db, id: ID, patch: SelfPatch, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.employeeId !== by) return fail('Only the employee can edit the self-assessment.')
  if (!['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status)) return fail('The self-assessment is already submitted.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const w = stepOpen(db, c, 'self')
  if (!w.open) return fail(`This step closed on ${fmtD(w.until)}.`)
  if (patch.goals) f.goals = patch.goals.map((g) => ({ ...g }))
  if (patch.competencies) f.competencies = patch.competencies.map((k) => ({ ...k }))
  if (patch.self) f.self = { ...f.self, ...patch.self }
  if (f.status === 'NOT_STARTED') log(db, f, by, 'Started self-assessment', 'SELF_IN_PROGRESS')
  return ok('Self-assessment saved.')
}

export function selfIssues(db: Db, f: ReviewForm): { msg: string; ref?: string }[] {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const self = c.reviewTemplate.steps.selfAssessment
  const out: { msg: string; ref?: string }[] = []
  f.goals.forEach((rg) => {
    const g = db.goals.find((x) => x.id === rg.goalId)
    const fromSubs = c.model === 'OKR' && !!g?.subGoals?.length // OKR: result comes from the sub-goals
    if (!fromSubs && !rg.actual?.trim()) out.push({ msg: `Enter the final result for '${g?.title}'.`, ref: rg.goalId }) // R17
    else if (self && (!rg.selfRating || !rg.selfComment?.trim())) out.push({ msg: `Add a self-rating and comment for '${g?.title}'.`, ref: rg.goalId }) // R19
  })
  if (self) f.competencies.forEach((k) => {
    if (!k.selfRating || !k.example?.trim()) out.push({ msg: `Add a self-rating and comment for '${db.competencies.find((x) => x.id === k.competencyId)?.name}'.`, ref: k.competencyId })
  })
  if (self && !f.self.achievements?.trim()) out.push({ msg: 'Summarise your key achievements.', ref: 'overall' })
  if (c.reviewTemplate.steps.feedback360 && f.nominationsStatus === 'NONE') out.push({ msg: `Nominate ${c.reviewTemplate.steps.feedbackMin}-${c.reviewTemplate.steps.feedbackMax} feedback providers.`, ref: 'nominations' })
  return out
}

export function submitSelf(db: Db, id: ID, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (!['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status)) return fail('Already submitted.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const w = stepOpen(db, c, 'self')
  if (!w.open) return fail(`This step closed on ${fmtD(w.until)}.`)
  const issues = selfIssues(db, f)
  if (issues.length) return fail(issues[0]!.msg)
  f.self.submittedOn = nowISO(db)
  log(db, f, by, 'Submitted self-assessment', 'SELF_SUBMITTED')
  notify(db, 'N21', f.managerId, { employee: emp(db, f.employeeId)?.name ?? '', date: fmtD(c.phases.YEAR_END.managerEnd ?? c.phases.YEAR_END.end) }, '/ess/team/reviews')
  return ok('Self-assessment submitted to your manager.')
}

/* ---------------- 360 feedback (J3, K1) ---------------- */
export function nominate(db: Db, id: ID, list: Omit<Nomination, 'status'>[], by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const st = c.reviewTemplate.steps
  if (!st.feedback360) return fail('360 feedback is switched off for this cycle.')
  if (f.nominationsStatus === 'APPROVED') return fail('Your manager has already approved the list.')
  const ids = list.map((n) => n.employeeId)
  if (ids.length < st.feedbackMin || ids.length > st.feedbackMax) return fail(`Nominate ${st.feedbackMin} to ${st.feedbackMax} people.`)
  if (ids.includes(f.employeeId) || (f.managerId && ids.includes(f.managerId))) return fail('You cannot nominate yourself or your own manager.')
  f.nominations = list.map((n) => ({ ...n, status: 'PROPOSED' }))
  f.nominationsStatus = 'PROPOSED'
  log(db, f, by, `Nominated ${ids.length} feedback provider(s)`)
  notifyText(db, 'N20', f.managerId, 'Approve feedback providers', `${emp(db, f.employeeId)?.name} nominated ${ids.length} feedback providers. Approve the list in Team Reviews.`, '/ess/team/reviews?tab=nominations')
  return ok('Nominations sent to your manager for approval.')
}

export function decideNominations(db: Db, id: ID, approved: ID[], by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.managerId !== by) return fail('Only the manager approves the list.')
  if (f.nominationsStatus !== 'PROPOSED') return fail('No list waiting for approval.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const end = c.phases.YEAR_END.managerEnd ?? c.phases.YEAR_END.end
  f.nominations.forEach((n) => { n.status = approved.includes(n.employeeId) ? 'APPROVED' : 'REJECTED' })
  f.nominationsStatus = 'APPROVED'
  const name = emp(db, f.employeeId)?.name ?? ''
  f.nominations.filter((n) => n.status === 'APPROVED').forEach((n) => {
    if (db.feedback360.some((r) => r.reviewId === f.id && r.providerId === n.employeeId)) return
    db.feedback360.push({ id: uid('f360'), reviewId: f.id, providerId: n.employeeId, relationship: n.relationship, status: 'REQUESTED', ratings: [], requestedOn: nowISO(db) })
    notify(db, 'N20', n.employeeId, { employee: name, date: fmtD(end) }, '/ess/feedback?tab=360')
  })
  log(db, f, by, `Approved ${approved.length} feedback provider(s)`)
  return ok(`${approved.length} feedback request(s) sent.`)
}

export function submit360(db: Db, id: ID, data: { ratings: { competencyId: ID; rating: number }[]; continueDoing?: string; startDoing?: string; stopDoing?: string }, by: ID): Result {
  const r = db.feedback360.find((x) => x.id === id)
  if (!r) return fail('Request not found.')
  if (r.providerId !== by) return fail('This request is for someone else.')
  if (r.status === 'SUBMITTED') return fail('Already submitted.')
  const f = db.reviews.find((x) => x.id === r.reviewId)!
  const missing = f.competencies.find((k) => !data.ratings.some((x) => x.competencyId === k.competencyId && x.rating > 0))
  if (missing) return fail(`Rate '${db.competencies.find((x) => x.id === missing.competencyId)?.name}'.`)
  Object.assign(r, data, { status: 'SUBMITTED', submittedOn: nowISO(db) })
  return ok('Thank you. Your feedback was submitted.')
}

/** R23: 360 is shown only in aggregate and only with enough responses. */
export function aggregate360(db: Db, f: ReviewForm) {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const all = db.feedback360.filter((r) => r.reviewId === f.id)
  const done = all.filter((r) => r.status === 'SUBMITTED')
  const shown = done.length >= c.reviewTemplate.steps.anonymousMin
  const avg: Record<ID, number> = {}
  if (shown) f.competencies.forEach((k) => {
    const v = done.map((r) => r.ratings.find((x) => x.competencyId === k.competencyId)?.rating).filter((x): x is number => !!x)
    if (v.length) avg[k.competencyId] = round(v.reduce((a, b) => a + b, 0) / v.length, 1)
  })
  return {
    requested: all.length, submitted: done.length, shown, min: c.reviewTemplate.steps.anonymousMin, avg,
    comments: shown ? done.flatMap((r) => [r.continueDoing && `Continue: ${r.continueDoing}`, r.startDoing && `Start: ${r.startDoing}`, r.stopDoing && `Stop: ${r.stopDoing}`].filter(Boolean) as string[]) : [],
  }
}

/* ---------------- manager assessment (L1-L4) ---------------- */
type MgrPatch = Partial<Pick<ReviewForm, 'goals' | 'competencies' | 'manager'>>
const managerEditable: ReviewStatus[] = ['SELF_SUBMITTED', 'MANAGER_IN_PROGRESS']

export function saveManager(db: Db, id: ID, patch: MgrPatch, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.managerId !== by) return fail('Only the manager can assess.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const allowed = c.reviewTemplate.steps.selfAssessment ? managerEditable : [...managerEditable, 'NOT_STARTED', 'SELF_IN_PROGRESS']
  if (!allowed.includes(f.status)) return fail('The assessment cannot be edited in this status.')
  const w = stepOpen(db, c, 'manager')
  if (!w.open) return fail(`This step closed on ${fmtD(w.until)}.`)
  if (patch.goals) f.goals = patch.goals.map((g) => ({ ...g }))
  if (patch.competencies) f.competencies = patch.competencies.map((k) => ({ ...k }))
  if (patch.manager) f.manager = { ...f.manager, ...patch.manager }
  if (f.status !== 'MANAGER_IN_PROGRESS') log(db, f, by, 'Started manager assessment', 'MANAGER_IN_PROGRESS')
  return ok('Assessment saved.')
}

export function managerIssues(db: Db, f: ReviewForm): { msg: string; ref?: string }[] {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const t = c.reviewTemplate
  const sc = reviewScores(db, f, 'manager')
  const out: { msg: string; ref?: string }[] = []
  f.goals.forEach((rg) => {
    const g = sc.goals.find((x) => x.goalId === rg.goalId)!
    const fromSubs = c.model === 'OKR' && !!db.goals.find((x) => x.id === rg.goalId)?.subGoals?.length
    if (!fromSubs && !rg.actual?.trim()) out.push({ msg: `Final actual missing for '${g.title}'. Send it back to the employee or enter it.`, ref: rg.goalId })
    if (t.ratingMethod !== 'CALCULATED' && !rg.managerRating) out.push({ msg: `Rate '${g.title}'.`, ref: rg.goalId })
    if (t.ratingMethod === 'HYBRID' && rg.managerRating && g.calc !== undefined && rg.managerRating !== g.calc) {
      if (t.overrideLimit > 0 && Math.abs(rg.managerRating - g.calc) > t.overrideLimit) out.push({ msg: `'${g.title}': you can change the calculated rating (${g.calc}) by at most ±${t.overrideLimit}.`, ref: rg.goalId })
      else if (!rg.overrideReason?.trim()) out.push({ msg: `Add a reason for changing the calculated rating of '${g.title}'.`, ref: rg.goalId }) // R21
    }
    if (!rg.managerComment?.trim()) out.push({ msg: `Add a comment on '${g.title}'.`, ref: rg.goalId })
  })
  f.competencies.forEach((k) => {
    if (!k.managerRating || !k.managerComment?.trim()) out.push({ msg: `Rate and comment on '${db.competencies.find((x) => x.id === k.competencyId)?.name}'.`, ref: k.competencyId })
  })
  const m = f.manager
  if (!m.proposedRating) out.push({ msg: 'Choose the proposed overall rating.', ref: 'overall' })
  else if ((t.justificationRatings.includes(m.proposedRating) || (sc.calcRating !== null && m.proposedRating !== sc.calcRating)) && !m.justification?.trim())
    out.push({ msg: 'Please justify this rating.', ref: 'overall' }) // R22
  if (!m.strengths?.trim() || !m.devAreas?.trim()) out.push({ msg: 'Write strengths and development areas.', ref: 'overall' })
  if (t.steps.potential && !m.potential) out.push({ msg: 'Assess potential (low / medium / high).', ref: 'overall' })
  if (t.steps.promotion && m.promotion?.recommended && (!m.promotion.grade || !m.promotion.reason?.trim())) out.push({ msg: 'Add the proposed grade and a reason for the promotion.', ref: 'overall' })
  return out
}

/** After manager (and L2) submit: into calibration, or straight to Calibrated when calibration is off. */
function afterManagerApproved(db: Db, f: ReviewForm, by: ID) {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  f.calibration.preRating = f.manager.proposedRating
  f.calibration.rating = f.manager.proposedRating
  f.calibration.potential = f.manager.potential
  if (!c.calibration.enabled) {
    f.finalRating = f.manager.proposedRating
    log(db, f, by, 'No calibration in this cycle: rating final', 'CALIBRATED')
    return
  }
  const pool = db.pools.find((p) => p.cycleId === f.cycleId && p.memberIds.includes(f.employeeId))
  if (pool?.status === 'OPEN') { f.calibration.poolId = pool.id; log(db, f, by, `Added to calibration pool ${pool.name}`, 'IN_CALIBRATION') }
  else log(db, f, by, 'Waiting for calibration', 'MANAGER_SUBMITTED')
}

export function submitManager(db: Db, id: ID, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.managerId !== by) return fail('Only the manager can submit.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  if (!managerEditable.includes(f.status) && !(!c.reviewTemplate.steps.selfAssessment && ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(f.status))) return fail('Nothing to submit in this status.')
  const w = stepOpen(db, c, 'manager')
  if (!w.open) return fail(`This step closed on ${fmtD(w.until)}.`)
  if (c.reviewTemplate.ratingMethod === 'CALCULATED') {
    const sc = reviewScores(db, f, 'manager')
    f.goals.forEach((g) => { g.managerRating = sc.goals.find((x) => x.goalId === g.goalId)?.calc })
  }
  const issues = managerIssues(db, f)
  if (issues.length) return fail(issues[0]!.msg)
  f.manager.submittedOn = nowISO(db)
  f.manager.sentBackReason = undefined
  const name = emp(db, f.employeeId)?.name ?? ''
  const mgr = emp(db, by)?.name ?? ''
  if (f.l2ReviewerId) {
    log(db, f, by, 'Submitted manager assessment', 'PENDING_L2')
    notify(db, 'N23', f.l2ReviewerId, { manager: mgr, employee: name }, '/ess/team/reviews?tab=l2')
    return ok(`Submitted. ${emp(db, f.l2ReviewerId)?.name} reviews it next (second level).`)
  }
  log(db, f, by, 'Submitted manager assessment')
  afterManagerApproved(db, f, by)
  notify(db, 'N23', hrbpOf(db, emp(db, f.employeeId)), { manager: mgr, employee: name }, '/erp/review')
  return ok('Assessment submitted. The rating stays hidden from the employee until HR releases it.')
}

export function sendBackToEmployee(db: Db, id: ID, by: ID, reason: string): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.managerId !== by) return fail('Only the manager can send it back.')
  if (!managerEditable.includes(f.status)) return fail('Only a submitted self-assessment can be sent back.')
  if (!reason.trim()) return fail('Tell the employee what to correct.')
  f.self.submittedOn = undefined
  log(db, f, by, 'Sent back to employee for correction', 'SELF_IN_PROGRESS', reason)
  notifyText(db, 'N24', f.employeeId, 'Self-assessment returned', `${emp(db, by)?.name} returned your self-assessment: ${reason}`, '/ess/review')
  return ok('Sent back to the employee.')
}

/** M1: second-level decision. */
export function l2Decide(db: Db, id: ID, by: ID, decision: 'APPROVED' | 'SENT_BACK', comment: string): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.status !== 'PENDING_L2' || f.l2ReviewerId !== by) return fail('This review is not waiting for you.')
  if (decision === 'SENT_BACK' && !comment.trim()) return fail('A comment is required to send back.')
  f.l2 = { decision, comment, at: nowISO(db) }
  const name = emp(db, f.employeeId)?.name ?? ''
  if (decision === 'SENT_BACK') {
    f.manager.sentBackReason = comment
    log(db, f, by, 'Second level sent back to manager', 'MANAGER_IN_PROGRESS', comment)
    notify(db, 'N24', f.managerId, { reviewer: emp(db, by)?.name ?? '', employee: name, comment }, `/ess/team/reviews/${f.id}`)
    return ok('Sent back to the manager.')
  }
  log(db, f, by, 'Second level approved', undefined, comment)
  afterManagerApproved(db, f, by)
  notify(db, 'N23', hrbpOf(db, emp(db, f.employeeId)), { manager: emp(db, f.managerId)?.name ?? '', employee: name }, '/erp/review')
  return ok('Approved. The review moves to calibration.')
}

/** R24: previous manager gives input on a transferred employee. */
export function addPreviousManagerInput(db: Db, id: ID, by: ID, comment: string): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (emp(db, f.employeeId)?.previousManagerId !== by) return fail('Only the previous manager can add this input.')
  if (!comment.trim()) return fail('Write your input.')
  f.previousManagerInput = { managerId: by, comment, at: nowISO(db) }
  notifyText(db, 'N23', f.managerId, 'Previous manager input added', `${emp(db, by)?.name} added input for ${emp(db, f.employeeId)?.name}.`, `/ess/team/reviews/${f.id}`)
  return ok('Input shared with the current manager.')
}

/* =====================================================================
   Calibration (N1-N4)
   ===================================================================== */
export const PERF_LEVEL = (r?: number) => (r === undefined ? null : r <= 2 ? 'LOW' : r === 3 ? 'MEDIUM' : 'HIGH') as Level3 | null
export const NINE_BOX: Record<Level3, Record<Level3, string>> = {
  HIGH: { LOW: 'Enigma', MEDIUM: 'Growth employee', HIGH: 'Star' },
  MEDIUM: { LOW: 'Dilemma', MEDIUM: 'Core player', HIGH: 'High performer' },
  LOW: { LOW: 'Underperformer', MEDIUM: 'Effective', HIGH: 'Trusted professional' },
}

export function poolKeyOf(c: Cycle, e: Employee) {
  const by = c.calibration.poolBy
  return by === 'BU' ? e.businessUnit : by === 'DEPARTMENT' ? e.department : `${e.businessUnit} · ${e.gradeBand}`
}

/** S-A6 Auto-build: one pool per group for rated reviews not yet in a pool. */
export function autoBuildPools(db: Db, cycleId: ID, by: ID): Result {
  const c = db.cycles.find((x) => x.id === cycleId)
  if (!c) return fail('Cycle not found.')
  const pooled = new Set(db.pools.filter((p) => p.cycleId === cycleId).flatMap((p) => p.memberIds))
  const groups = new Map<string, ID[]>()
  db.reviews.filter((r) => r.cycleId === cycleId && r.rated && !pooled.has(r.employeeId)).forEach((r) => {
    const e = emp(db, r.employeeId)!
    const k = poolKeyOf(c, e)
    groups.set(k, [...(groups.get(k) ?? []), e.id])
  })
  if (!groups.size) return fail('Every rated employee is already in a pool.')
  groups.forEach((ids, name) => {
    const first = emp(db, ids[0]!)!
    const participants = new Set<ID>()
    ids.forEach((i) => { const m = emp(db, i)?.managerId; if (m && !ids.includes(m)) participants.add(m); const h = hodOf(db, i); if (h) participants.add(h) })
    db.pools.push({
      id: uid('pool'), cycleId, name, memberIds: ids, facilitatorId: hrbpOf(db, first) ?? by,
      participantIds: [...participants].filter((p) => p !== (hrbpOf(db, first) ?? by)), sessionDate: null, status: 'DRAFT',
    })
  })
  return ok(`${groups.size} pool(s) created. Check the members and schedule the sessions.`)
}

export function savePool(db: Db, p: CalibrationPool, _by: ID): Result & { id?: ID } {
  if (!p.name.trim()) return fail('Give the pool a name.')
  if (!p.memberIds.length) return fail('Add at least one employee.')
  const clash = db.pools.find((x) => x.id !== p.id && x.cycleId === p.cycleId && x.memberIds.some((m) => p.memberIds.includes(m)))
  if (clash) return fail(`Each employee can be in one pool only: ${p.memberIds.filter((m) => clash.memberIds.includes(m)).map((m) => emp(db, m)?.name).join(', ')} already in "${clash.name}".`)
  const i = db.pools.findIndex((x) => x.id === p.id)
  if (i >= 0) {
    if (db.pools[i]!.status === 'LOCKED') return fail('A locked pool cannot be changed.')
    db.pools[i] = { ...p }
    return { ok: true, message: 'Pool saved.', id: p.id }
  }
  const id = uid('pool')
  db.pools.push({ ...p, id, status: 'DRAFT' })
  return { ok: true, message: 'Pool created.', id }
}

export function deletePool(db: Db, id: ID): Result {
  const p = db.pools.find((x) => x.id === id)
  if (!p) return fail('Pool not found.')
  if (p.status !== 'DRAFT') return fail('Only draft pools can be deleted.')
  db.pools = db.pools.filter((x) => x.id !== id)
  return ok('Pool deleted.')
}

export function schedulePool(db: Db, id: ID, date: string, _by: ID): Result {
  const p = db.pools.find((x) => x.id === id)
  if (!p) return fail('Pool not found.')
  if (!date) return fail('Choose the session date.')
  p.sessionDate = date
  const fac = emp(db, p.facilitatorId)?.name ?? ''
  ;[...p.participantIds, p.facilitatorId].forEach((x) => notify(db, 'N25', x, { pool: p.name, date: fmtD(date) }, '/ess/team/reviews'))
  return ok(`Session scheduled for ${fmtD(date)}. ${p.participantIds.length + 1} participant(s) notified by ${fac || 'the facilitator'}.`)
}

/** Opening a pool pulls submitted assessments into calibration. */
export function openPool(db: Db, id: ID, by: ID): Result {
  const p = db.pools.find((x) => x.id === id)
  if (!p) return fail('Pool not found.')
  if (p.status !== 'DRAFT') return fail('Pool already open.')
  p.status = 'OPEN'
  let n = 0
  db.reviews.filter((r) => r.cycleId === p.cycleId && p.memberIds.includes(r.employeeId)).forEach((r) => {
    r.calibration.poolId = p.id
    if (r.status === 'MANAGER_SUBMITTED') { log(db, r, by, `Calibration pool ${p.name} opened`, 'IN_CALIBRATION'); n++ }
  })
  return ok(`Pool opened. ${n} assessment(s) moved into calibration.`)
}

export function poolReviews(db: Db, p: CalibrationPool) {
  return db.reviews.filter((r) => r.cycleId === p.cycleId && p.memberIds.includes(r.employeeId))
}
const poolRating = (r: ReviewForm) => r.calibration.rating ?? r.manager.proposedRating

/** N2: distribution vs guideline. */
export function poolDistribution(db: Db, p: CalibrationPool) {
  const c = db.cycles.find((x) => x.id === p.cycleId)!
  const rs = poolReviews(db, p).filter((r) => poolRating(r) !== undefined)
  const n = rs.length
  return c.calibration.guideline.map((g) => {
    const count = rs.filter((r) => Math.round(poolRating(r)!) === g.rating).length
    const pct = n ? round((count / n) * 100, 0) : 0
    return { ...g, count, pct, outside: n > 0 && (pct < g.min || pct > g.max) }
  })
}

/** N2: managers whose average is far from the pool average. */
export function managerPatterns(db: Db, p: CalibrationPool) {
  const rs = poolReviews(db, p).filter((r) => r.manager.proposedRating)
  const avg = rs.length ? rs.reduce((a, r) => a + r.manager.proposedRating!, 0) / rs.length : 0
  const by = new Map<ID, number[]>()
  rs.forEach((r) => { if (r.managerId) by.set(r.managerId, [...(by.get(r.managerId) ?? []), r.manager.proposedRating!]) })
  return [...by.entries()].map(([m, v]) => {
    const a = round(v.reduce((x, y) => x + y, 0) / v.length, 2)
    return { managerId: m, count: v.length, avg: a, diff: round(a - avg, 2), flag: Math.abs(a - avg) >= 0.5 }
  }).concat([]).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
}

/** N3: move an employee between rating levels / 9-box cells. Every change needs a reason (R25). */
export function moveRating(db: Db, reviewId: ID, to: { rating?: number; potential?: Level3 }, reason: string, by: ID): Result {
  const f = db.reviews.find((x) => x.id === reviewId)
  if (!f) return fail('Review not found.')
  const p = db.pools.find((x) => x.id === f.calibration.poolId)
  if (!p || p.status !== 'OPEN') return fail('The pool is not open for calibration.')
  if (f.status !== 'IN_CALIBRATION') return fail('Only submitted assessments can be calibrated.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  if (c.calibration.reasonMandatory && !reason.trim()) return fail('Add a reason for this change.')
  const change = {
    at: nowISO(db), by, reason, poolId: p.id,
    from: to.rating !== undefined && to.rating !== f.calibration.rating ? f.calibration.rating : undefined,
    to: to.rating !== undefined && to.rating !== f.calibration.rating ? to.rating : undefined,
    fromPotential: to.potential && to.potential !== f.calibration.potential ? f.calibration.potential : undefined,
    toPotential: to.potential && to.potential !== f.calibration.potential ? to.potential : undefined,
  }
  if (change.to === undefined && change.toPotential === undefined) return fail('Nothing changed.')
  if (change.to !== undefined) f.calibration.rating = change.to
  if (change.toPotential !== undefined) f.calibration.potential = change.toPotential
  f.calibration.changes.push(change)
  log(db, f, by, `Calibration change${change.to !== undefined ? `: rating ${change.from} → ${change.to}` : ''}${change.toPotential ? ` · potential ${change.fromPotential ?? '-'} → ${change.toPotential}` : ''}`, undefined, reason)
  return ok('Change recorded.')
}

/** N4: lock the pool. Final rating = calibrated rating; managers are told about changes (N26). */
export function lockPool(db: Db, id: ID, by: ID, justification?: string): Result {
  const p = db.pools.find((x) => x.id === id)
  if (!p) return fail('Pool not found.')
  if (p.status !== 'OPEN') return fail('Only an open pool can be locked.')
  const c = db.cycles.find((x) => x.id === p.cycleId)!
  const rs = poolReviews(db, p).filter((r) => r.rated)
  const waiting = rs.filter((r) => r.status !== 'IN_CALIBRATION')
  if (waiting.length) return fail(`${waiting.length} assessment(s) are not in calibration yet (${waiting.map((r) => emp(db, r.employeeId)?.name).join(', ')}).`)
  const outside = poolDistribution(db, p).filter((d) => d.outside)
  if (outside.length && c.calibration.enforcement === 'BLOCK' && !justification?.trim())
    return fail(`The distribution is outside the guideline for rating ${outside.map((o) => o.rating).join(', ')}. Add a justification to lock.`)
  p.status = 'LOCKED'
  p.lockedOn = nowISO(db)
  p.lockedBy = by
  const changesByMgr = new Map<ID, number>()
  rs.forEach((r) => {
    r.finalRating = r.calibration.rating
    log(db, r, by, `Calibrated: final rating ${r.finalRating}`, 'CALIBRATED', justification)
    if (r.managerId) changesByMgr.set(r.managerId, (changesByMgr.get(r.managerId) ?? 0) + (r.calibration.changes.some((x) => x.to !== undefined) ? 1 : 0))
  })
  changesByMgr.forEach((n, m) => notify(db, 'N26', m, { n }, '/ess/team/reviews'))
  return ok(`Pool locked. ${rs.length} rating(s) final. Managers informed.`)
}

/* =====================================================================
   Release, discussion, acknowledgement, appeal (O1-P2)
   ===================================================================== */
export function releaseToManagers(db: Db, ids: ID[], by: ID): Result {
  const rs = db.reviews.filter((r) => ids.includes(r.id) && r.status === 'CALIBRATED' && !r.releasedToManagerOn)
  if (!rs.length) return fail('Nothing to release: pick calibrated reviews not yet released to managers.')
  const mgrs = new Set<ID>()
  rs.forEach((r) => { r.releasedToManagerOn = nowISO(db); log(db, r, by, 'Released to manager'); if (r.managerId) mgrs.add(r.managerId) })
  const c = db.cycles.find((x) => x.id === rs[0]!.cycleId)!
  mgrs.forEach((m) => notifyText(db, 'N27', m, 'Team ratings released to you', `Final ratings for ${c.name} are available to you. Prepare your review discussions.`, '/ess/team/reviews'))
  return ok(`${rs.length} rating(s) released to ${mgrs.size} manager(s).`)
}

export function releaseToEmployees(db: Db, ids: ID[], by: ID): Result {
  const c0 = db.reviews.find((r) => ids.includes(r.id))
  if (!c0) return fail('Nothing selected.')
  const c = db.cycles.find((x) => x.id === c0.cycleId)!
  const rs = db.reviews.filter((r) => ids.includes(r.id) && r.status === 'CALIBRATED')
  if (!rs.length) return fail('Nothing to release: pick calibrated reviews.')
  const notYet = rs.filter((r) => !r.releasedToManagerOn)
  if (c.calibration.release.managersFirst && notYet.length) return fail(`Release to managers first (${notYet.length} not yet released to their manager).`) // R26
  rs.forEach((r) => {
    r.releasedOn = nowISO(db)
    r.releasedToManagerOn ??= r.releasedOn
    log(db, r, by, 'Released to employee', 'RELEASED')
    notify(db, 'N27', r.employeeId, { cycle: c.name }, '/ess/review')
  })
  return ok(`${rs.length} review(s) released to employees.`)
}

/** What the employee may see (R23 / R26 and the visibility setting). */
export function ratingVisibleToEmployee(db: Db, f: ReviewForm) {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  if (!f.releasedOn) return false
  if (c.reviewTemplate.visibility === 'AFTER_DISCUSSION') return atOrAfter(f.status, 'DISCUSSED') || f.status === 'CLOSED'
  return true
}

export function recordDiscussion(db: Db, id: ID, d: { date?: string; notes?: string; plan: string[] }, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.managerId !== by) return fail('Only the manager records the discussion.')
  if (!['RELEASED', 'DISCUSSED'].includes(f.status)) return fail('Record the discussion after the review is released.')
  if (!d.date) return fail('Enter the discussion date.')
  f.discussion = { date: d.date, notes: d.notes, plan: d.plan.filter((x) => x.trim()) }
  if (f.status === 'RELEASED') log(db, f, by, 'Review discussion recorded', 'DISCUSSED')
  notifyText(db, 'N27', f.employeeId, 'Review discussion recorded', `${emp(db, by)?.name} recorded your review discussion. See My Review to acknowledge.`, '/ess/review')
  return ok('Discussion recorded.')
}

export function acknowledgeReview(db: Db, id: ID, comment: string, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.employeeId !== by) return fail('Only the employee acknowledges.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  if (c.calibration.release.discussionRequired && f.status === 'RELEASED') return fail('Your manager records the review discussion first.')
  if (!['RELEASED', 'DISCUSSED', 'APPEAL_RESOLVED'].includes(f.status)) return fail('Nothing to acknowledge.')
  f.ack = { on: nowISO(db), comment }
  log(db, f, by, 'Acknowledged the review', f.status === 'APPEAL_RESOLVED' ? undefined : 'ACKNOWLEDGED', comment)
  const name = emp(db, by)?.name ?? ''
  notify(db, 'N28', f.managerId, { employee: name }, '/ess/team/reviews')
  notify(db, 'N28', hrbpOf(db, emp(db, by)), { employee: name }, '/erp/review')
  return ok('Acknowledged. This confirms you have seen the review.')
}

export function appealDeadline(db: Db, f: ReviewForm) {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  if (!f.releasedOn) return null
  return new Date(Date.parse(f.releasedOn.slice(0, 10)) + c.calibration.release.appealWindowDays * 86400000).toISOString().slice(0, 10)
}

export function raiseAppeal(db: Db, id: ID, reason: string, evidence: string, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (f.employeeId !== by) return fail('Only the employee can appeal.')
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  if (!c.calibration.release.appealsEnabled) return fail('Appeals are not enabled for this cycle.')
  if (f.appeal) return fail('You have already raised an appeal this cycle.') // R28
  if (!['RELEASED', 'DISCUSSED', 'ACKNOWLEDGED'].includes(f.status)) return fail('You can appeal once the review is released.')
  const dl = appealDeadline(db, f)
  if (dl && todayISO(db) > dl) return fail(`The appeal window closed on ${fmtD(dl)}.`)
  if (!reason.trim()) return fail('Explain why you are appealing.')
  f.appeal = { raisedOn: nowISO(db), reason, evidence, status: 'OPEN' }
  log(db, f, by, 'Raised an appeal', 'APPEALED', reason)
  const e = emp(db, by)
  const rv = c.calibration.release.appealReviewers
  if (rv !== 'HOD') notify(db, 'N29', hrbpOf(db, e), { employee: e?.name ?? '', cycle: c.name }, '/erp/appeals')
  if (rv !== 'HRBP') notify(db, 'N29', hodOf(db, by), { employee: e?.name ?? '', cycle: c.name }, '/erp/appeals')
  return ok('Appeal raised. HR and your head of department will contact you.')
}

export function resolveAppeal(db: Db, id: ID, decision: 'UPHELD' | 'CHANGED', revisedRating: number | undefined, note: string, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f || !f.appeal) return fail('Appeal not found.')
  if (f.appeal.status === 'RESOLVED') return fail('Already resolved.')
  if (!note.trim()) return fail('Add a resolution note.')
  if (decision === 'CHANGED' && (!revisedRating || revisedRating === f.finalRating)) return fail('Choose the revised rating.')
  Object.assign(f.appeal, { status: 'RESOLVED', decision, revisedRating: decision === 'CHANGED' ? revisedRating : undefined, note, resolvedOn: nowISO(db), resolvedBy: by })
  if (decision === 'CHANGED') {
    f.finalRating = revisedRating
    // R30 / P2: a changed rating updates compensation inputs automatically
    db.compRecords.filter((r) => r.employeeId === f.employeeId && !['FINALISED', 'LETTER_ISSUED', 'SENT_TO_PAYROLL'].includes(r.status) && db.compCycles.find((cc) => cc.id === r.compCycleId)?.perfCycleId === f.cycleId)
      .forEach((r) => { r.finalRating = revisedRating!; r.history.push({ at: nowISO(db), by, action: `Final rating changed to ${revisedRating} by appeal` }) })
  }
  log(db, f, by, `Appeal resolved: ${decision === 'CHANGED' ? `rating changed to ${revisedRating}` : 'rating upheld'}`, 'APPEAL_RESOLVED', note)
  const msg = decision === 'CHANGED' ? `rating changed to ${revisedRating}` : 'rating upheld'
  notify(db, 'N30', f.employeeId, { decision: msg }, '/ess/review')
  notify(db, 'N30', f.managerId, { decision: `${emp(db, f.employeeId)?.name}: ${msg}` }, '/ess/team/reviews')
  return ok('Appeal resolved.')
}

/** R29: only the PMS Admin reopens a released review, with a reason. */
export function reopenReview(db: Db, id: ID, reason: string, by: ID): Result {
  const f = db.reviews.find((x) => x.id === id)
  if (!f) return fail('Review not found.')
  if (!db.pmsAdmins.includes(by)) return fail('Only the PMS Admin can reopen a review.')
  if (!reason.trim()) return fail('A reason is required.')
  if (['NOT_STARTED', 'SELF_IN_PROGRESS', 'CLOSED'].includes(f.status)) return fail('Nothing to reopen.')
  const fin = db.compRecords.find((r) => r.employeeId === f.employeeId && ['FINALISED', 'LETTER_ISSUED', 'SENT_TO_PAYROLL'].includes(r.status))
  if (fin) return fail('Compensation is already finalised for this employee; use a C&B correction instead.')
  f.finalRating = undefined
  f.releasedOn = undefined
  f.releasedToManagerOn = undefined
  f.manager.submittedOn = undefined
  log(db, f, by, 'Reopened by PMS Admin', 'MANAGER_IN_PROGRESS', reason)
  db.compRecords.filter((r) => r.employeeId === f.employeeId).forEach((r) => { r.eligible = false; r.ineligibleReason = 'Review reopened'; r.history.push({ at: nowISO(db), by, action: 'Removed: review reopened' }) })
  notifyText(db, 'N24', f.managerId, 'Review reopened', `HR reopened the review of ${emp(db, f.employeeId)?.name}: ${reason}`, `/ess/team/reviews/${f.id}`)
  return ok('Review reopened. The manager can edit and resubmit.')
}

/** N22: reminders to whoever acts next. */
export function remindReviews(db: Db, ids: ID[]): Result {
  let n = 0
  db.reviews.filter((r) => ids.includes(r.id)).forEach((r) => {
    const a = nextActor(db, r)
    if (!a.who) return
    const c = db.cycles.find((x) => x.id === r.cycleId)!
    const p = c.phases.YEAR_END
    const date = ['NOT_STARTED', 'SELF_IN_PROGRESS'].includes(r.status) ? p.selfEnd : p.managerEnd
    notify(db, 'N22', a.who, { step: REVIEW_LABEL[r.status].replace('In Progress', '').trim() + ` (${emp(db, r.employeeId)?.name})`, date: fmtD(date ?? p.end) })
    n++
  })
  return n ? ok(`${n} reminder(s) sent.`) : fail('No one to remind for the selected reviews.')
}

/** S3: close the review cycle. */
export function closeReviewCycle(db: Db, cycleId: ID, by: ID): Result {
  const c = db.cycles.find((x) => x.id === cycleId)
  if (!c) return fail('Cycle not found.')
  const open = db.reviews.filter((r) => r.cycleId === cycleId && r.rated && !['ACKNOWLEDGED', 'APPEAL_RESOLVED', 'RELEASED', 'DISCUSSED'].includes(r.status))
  if (open.length) return fail(`${open.length} review(s) are not released yet.`)
  const appeals = db.reviews.filter((r) => r.cycleId === cycleId && r.status === 'APPEALED')
  if (appeals.length) return fail('Resolve the open appeals first.')
  db.reviews.filter((r) => r.cycleId === cycleId).forEach((r) => log(db, r, by, 'Cycle closed', 'CLOSED'))
  c.phases.YEAR_END.status = 'CLOSED'
  c.phases.YEAR_END.closedOn = nowISO(db)
  c.status = 'CLOSED'
  return ok('Performance cycle closed. Final ratings stay viewable in history.')
}

/* ---------------- small helpers for screens ---------------- */
export const reviewOf = (db: Db, cycleId: ID, empId: ID) => db.reviews.find((r) => r.cycleId === cycleId && r.employeeId === empId)
export const teamReviews = (db: Db, cycleId: ID, managerId: ID) => {
  const ids = new Set(reportees(db, managerId).map((e) => e.id))
  return db.reviews.filter((r) => r.cycleId === cycleId && (ids.has(r.employeeId) || r.managerId === managerId))
}
/** Year-end cycle an employee works in: a cycle with an active / reviewing Year-End phase, else the latest with a review. */
export function reviewCycleOf(db: Db, empId?: ID): Cycle | undefined {
  const withReview = db.cycles.filter((c) => db.reviews.some((r) => r.cycleId === c.id && (!empId || r.employeeId === empId || r.managerId === empId)))
  return withReview.find((c) => c.phases.YEAR_END.status === 'ACTIVE') ?? withReview.sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
}
export const fmtTemplate = fill
