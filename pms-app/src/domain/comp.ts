/* =====================================================================
   Compensation integration (BRD Part 2, Q1-S3, R30-R36): guidelines from
   the merit matrix, bonus formula, promotion rules, budget, approval chain
   Manager › HOD › C&B › Finance (exceptions), finalise, letters, payroll.
   ===================================================================== */
import type { ApprovalLevel, CompCycle, CompRecord, CompSettings, Db, Employee, ID, SalaryBand } from './types'
import { emp, notify, nowISO, todayISO, type Result } from './workflow'
import { hodOf, monthsServed, notifyText } from './review'
import { daysBetween, round, uid } from './utils'

const ok = (message?: string): Result => ({ ok: true, message })
const fail = (message: string): Result => ({ ok: false, message })

export const inr = (n?: number | null) => (n === undefined || n === null || isNaN(n) ? '-' : '₹' + Math.round(n).toLocaleString('en-IN'))
export const pct = (n?: number | null, d = 1) => (n === undefined || n === null || isNaN(n) ? '-' : `${round(n, d)}%`)
const fmtD = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '-')

/* ---------------- guideline maths ---------------- */
export const bandOf = (s: CompSettings, grade: string): SalaryBand | undefined => s.bands.find((b) => b.grade === grade)
export const compaRatio = (fixed: number, b?: SalaryBand) => (b && b.mid ? round(fixed / b.mid, 2) : null)

export function meritGuideline(s: CompSettings, rating: number, cr: number | null) {
  if (s.lowRatingRule && rating <= 1) return { target: 0, min: 0, max: 0, band: '-' } // R35
  const rows = [...s.meritMatrix].sort((a, b) => b.crFrom - a.crFrom)
  const row = cr === null ? rows[rows.length - 1]! : rows.find((r) => cr >= r.crFrom) ?? rows[rows.length - 1]!
  const target = row.pct[Math.max(0, Math.min(4, Math.round(rating) - 1))] ?? 0
  return { target, min: Math.max(0, round(target - s.meritRange, 1)), max: round(target + s.meritRange, 1), band: row.label }
}

/** R33: rating and time in grade. */
export function promotionEligibility(s: CompSettings, e: Employee, rating: number, effective: string) {
  const years = e.gradeSince ? daysBetween(e.gradeSince, effective) / 365.25 : 0
  if (rating < s.promotion.minRating) return { eligible: false, reason: `final rating ${rating} is below ${s.promotion.minRating}`, years }
  if (years < s.promotion.minYearsInGrade) return { eligible: false, reason: `${round(years, 1)} year(s) in grade, minimum ${s.promotion.minYearsInGrade}`, years }
  return { eligible: true, reason: '', years }
}

export interface CompRow {
  rec: CompRecord
  e: Employee
  band?: SalaryBand
  cr: number | null
  guide: { target: number; min: number; max: number; band: string }
  meritPct: number
  increment: number
  promoIncrement: number
  newFixed: number
  bonusGuide: number
  bonus: number
  multiplier: number
  outOfRange: boolean
  bonusOut: boolean
  promoElig: { eligible: boolean; reason: string; years: number }
  promoException: boolean
  needsJustification: boolean
}

/** Every derived value of a worksheet row (S-CB2). */
export function compRow(db: Db, cc: CompCycle, rec: CompRecord): CompRow {
  const s = cc.settings
  const e = emp(db, rec.employeeId)!
  const band = bandOf(s, e.grade)
  const cr = compaRatio(rec.currentFixed, band)
  const guide = meritGuideline(s, rec.finalRating, cr)
  const pro = rec.prorationMonths / 12
  const meritPct = rec.recMeritPct ?? guide.target
  const increment = rec.eligible ? round(rec.currentFixed * (meritPct / 100) * pro, 0) : 0
  const promoIncrement = rec.eligible && rec.promotion.flag ? round(rec.currentFixed * ((rec.promotion.increasePct ?? 0) / 100), 0) : 0
  const multiplier = s.bonusMultipliers[Math.max(0, Math.min(4, Math.round(rec.finalRating) - 1))] ?? 0
  const bonusGuide = rec.eligible ? round(rec.currentFixed * ((band?.targetBonusPct ?? 0) / 100) * s.companyFactor * multiplier * pro, 0) : 0
  const bonus = rec.recBonus ?? bonusGuide
  const outOfRange = rec.eligible && rec.recMeritPct !== undefined && (rec.recMeritPct < guide.min || rec.recMeritPct > guide.max)
  const bonusOut = rec.eligible && rec.recBonus !== undefined && Math.abs(rec.recBonus - bonusGuide) > 1
  const promoElig = promotionEligibility(s, e, rec.finalRating, cc.effectiveDate)
  const promoException = rec.promotion.flag && (!promoElig.eligible || (rec.promotion.increasePct ?? 0) < s.promotion.minIncrease || (rec.promotion.increasePct ?? 0) > s.promotion.maxIncrease)
  return {
    rec, e, band, cr, guide, meritPct, increment, promoIncrement, newFixed: rec.currentFixed + increment + promoIncrement,
    bonusGuide, bonus, multiplier, outOfRange, bonusOut, promoElig, promoException, needsJustification: outOfRange || bonusOut || promoException,
  }
}

/** Budget per business unit (merit only; promotions from a separate pool). R32. */
export function budgetSummary(db: Db, cc: CompCycle, filter?: (r: CompRecord) => boolean) {
  const rows = db.compRecords.filter((r) => r.compCycleId === cc.id && r.eligible && (!filter || filter(r))).map((r) => compRow(db, cc, r))
  const bus = [...new Set(rows.map((r) => r.e.businessUnit))].sort()
  const by = bus.map((bu) => {
    const rs = rows.filter((r) => r.e.businessUnit === bu)
    const pctBu = cc.budgetPools.find((p) => p.businessUnit === bu)?.pct ?? cc.settings.budgetPct
    const fixed = rs.reduce((a, r) => a + r.rec.currentFixed, 0)
    const pool = round(fixed * pctBu / 100, 0)
    const allocated = rs.reduce((a, r) => a + r.increment, 0)
    return { bu, pct: pctBu, people: rs.length, fixed, pool, allocated, remaining: pool - allocated, utilisation: pool ? round((allocated / pool) * 100, 1) : 0, over: allocated > pool * (1 + cc.settings.budgetTolerancePct / 100) }
  })
  const tot = by.reduce((a, b) => ({ fixed: a.fixed + b.fixed, pool: a.pool + b.pool, allocated: a.allocated + b.allocated }), { fixed: 0, pool: 0, allocated: 0 })
  return {
    by, ...tot, remaining: tot.pool - tot.allocated, utilisation: tot.pool ? round((tot.allocated / tot.pool) * 100, 1) : 0,
    outOfGuideline: rows.filter((r) => r.needsJustification).length, rows,
    meritByRating: [1, 2, 3, 4, 5].map((k) => {
      const rs = rows.filter((r) => Math.round(r.rec.finalRating) === k)
      return { rating: k, n: rs.length, avg: rs.length ? round(rs.reduce((a, r) => a + r.meritPct, 0) / rs.length, 1) : null }
    }),
  }
}

/* ---------------- set-up (S-CB1) ---------------- */
export function newCompCycle(db: Db, perfCycleId: ID, _by: ID): Result & { id?: ID } {
  const pc = db.cycles.find((c) => c.id === perfCycleId)
  if (!pc) return fail('Choose the performance cycle.')
  if (db.compCycles.some((c) => c.perfCycleId === perfCycleId)) return fail('A compensation cycle already exists for this performance cycle.')
  const y = Number(pc.endDate.slice(0, 4))
  const settings = structuredClone(db.config.compensation)
  const bus = [...new Set(db.employees.map((e) => e.businessUnit))].sort()
  const id = uid('cc')
  db.compCycles.push({
    id, name: `Compensation Review ${y}`, perfCycleId, effectiveDate: `${y}-${settings.effectiveMonthDay}`, status: 'DRAFT', settings,
    budgetPools: bus.map((b) => ({ businessUnit: b, pct: settings.budgetPct })), windowEnd: null, createdOn: nowISO(db),
  })
  return { ok: true, message: 'Compensation cycle created as Draft.', id }
}

export function saveCompCycle(db: Db, cc: CompCycle): Result {
  const i = db.compCycles.findIndex((x) => x.id === cc.id)
  if (i < 0) return fail('Cycle not found.')
  if (db.compCycles[i]!.status === 'FINALISED' || db.compCycles[i]!.status === 'CLOSED') return fail('A finalised cycle cannot be changed.')
  if (!cc.effectiveDate) return fail('Set the effective date.')
  if (cc.settings.bands.some((b) => !(b.min > 0 && b.min <= b.mid && b.mid <= b.max))) return fail('Each salary band needs min ≤ mid ≤ max.')
  db.compCycles[i] = structuredClone(cc)
  return ok('Compensation set-up saved.')
}

/** Q1: load final released ratings (R30) and apply eligibility / proration (R34). */
export function loadRatings(db: Db, ccId: ID, by: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)
  if (!cc || !cc.perfCycleId) return fail('Cycle not found.')
  if (cc.status === 'FINALISED' || cc.status === 'CLOSED') return fail('The cycle is finalised.')
  const pc = db.cycles.find((x) => x.id === cc.perfCycleId)!
  const ex = pc.calibration.eligibility.compExclusions
  let added = 0, updated = 0
  db.reviews.filter((r) => r.cycleId === pc.id && r.rated && r.finalRating !== undefined && r.releasedOn).forEach((rv) => {
    const e = emp(db, rv.employeeId)!
    const reason = ex.includes('NOTICE') && e.onNotice ? 'On notice period'
      : ex.includes('SEPARATED') && e.separatedOn && e.separatedOn <= cc.effectiveDate ? 'Separated before the effective date'
      : ex.includes('LONG_LEAVE') && e.onLongLeave ? 'On unpaid long leave' : undefined
    const existing = db.compRecords.find((r) => r.compCycleId === cc.id && r.employeeId === e.id)
    if (existing) {
      if (existing.finalRating !== rv.finalRating) { existing.finalRating = rv.finalRating!; existing.history.push({ at: nowISO(db), by, action: `Final rating updated to ${rv.finalRating}` }); updated++ }
      return
    }
    const prom = rv.manager.promotion?.recommended
    db.compRecords.push({
      id: uid('cr'), compCycleId: cc.id, employeeId: e.id, managerId: e.managerId, status: 'NOT_STARTED', eligible: !reason, ineligibleReason: reason,
      prorationMonths: pc.calibration.eligibility.proration ? monthsServed(e, pc) : 12, finalRating: rv.finalRating!, currentFixed: e.fixedPay ?? 0,
      promotion: prom ? { flag: true, newGrade: rv.manager.promotion?.grade, newDesignation: rv.manager.promotion?.designation, increasePct: cc.settings.promotion.minIncrease } : { flag: false },
      pendingLevels: [], approvals: [], history: [{ at: nowISO(db), by, action: 'Loaded from final rating' }],
    })
    added++
  })
  return added || updated ? ok(`${added} employee(s) loaded${updated ? `, ${updated} rating(s) updated` : ''}.`) : ok('No new released ratings to load.')
}

export function openCompCycle(db: Db, ccId: ID, windowEnd: string, _by: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)
  if (!cc) return fail('Cycle not found.')
  if (cc.status !== 'DRAFT') return fail('Already open.')
  const recs = db.compRecords.filter((r) => r.compCycleId === cc.id)
  if (!recs.length) return fail('Load the final ratings first.')
  if (!windowEnd) return fail('Set the date managers must submit by.')
  cc.status = 'OPEN'
  cc.windowEnd = windowEnd
  cc.openedOn = nowISO(db)
  new Set(recs.filter((r) => r.eligible).map((r) => r.managerId)).forEach((m) => notify(db, 'N31', m, { date: fmtD(windowEnd) }, '/ess/team/compensation'))
  return ok('Worksheets opened to managers.')
}

/* ---------------- manager worksheet (Q3) ---------------- */
const editableBy = (r: CompRecord) => ['NOT_STARTED', 'MANAGER_IN_PROGRESS', 'SENT_BACK'].includes(r.status)

export function saveRecommendation(db: Db, recId: ID, patch: Partial<Pick<CompRecord, 'recMeritPct' | 'recBonus' | 'promotion' | 'justification'>>, by: ID): Result {
  const r = db.compRecords.find((x) => x.id === recId)
  if (!r) return fail('Record not found.')
  const cc = db.compCycles.find((x) => x.id === r.compCycleId)!
  if (cc.status !== 'OPEN') return fail('The compensation worksheet is not open.')
  if (r.managerId !== by) return fail('Only the manager recommends.')
  if (!r.eligible) return fail(`Not eligible: ${r.ineligibleReason}.`)
  if (!editableBy(r)) return fail('Already submitted.')
  Object.assign(r, structuredClone(patch))
  if (r.status === 'NOT_STARTED') { r.status = 'MANAGER_IN_PROGRESS'; r.history.push({ at: nowISO(db), by, action: 'Started recommendation' }) }
  return ok('Saved.')
}

export function applyGuidelineAll(db: Db, ccId: ID, managerId: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)!
  let n = 0
  db.compRecords.filter((r) => r.compCycleId === ccId && r.managerId === managerId && r.eligible && editableBy(r)).forEach((r) => {
    const row = compRow(db, cc, { ...r, recMeritPct: undefined, recBonus: undefined })
    r.recMeritPct = row.guide.target
    r.recBonus = row.bonusGuide
    if (r.status === 'NOT_STARTED') r.status = 'MANAGER_IN_PROGRESS'
    n++
  })
  return n ? ok(`Guideline applied to ${n} employee(s).`) : fail('Nothing to apply.')
}

/** Approval chain for one record (R31, R32): HOD and C&B, Finance for exceptions. */
function levelsFor(db: Db, cc: CompCycle, r: CompRecord, overBudget: boolean): ApprovalLevel[] {
  const ch = cc.settings.approvalChain
  const out: ApprovalLevel[] = []
  const hod = hodOf(db, r.employeeId)
  if (ch.hod && hod && hod !== r.managerId) out.push('HOD')
  if (ch.cb) out.push('CB')
  const row = compRow(db, cc, r)
  if (ch.financeForExceptions && (row.needsJustification || overBudget)) out.push('FINANCE')
  return out
}

export function submitRecommendations(db: Db, ccId: ID, managerId: ID, by: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)
  if (!cc) return fail('Cycle not found.')
  if (cc.status !== 'OPEN') return fail('The worksheet is not open.')
  const mine = db.compRecords.filter((r) => r.compCycleId === ccId && r.managerId === managerId && r.eligible && editableBy(r))
  if (!mine.length) return fail('Nothing to submit.')
  for (const r of mine) {
    const row = compRow(db, cc, r)
    if (r.recMeritPct === undefined) return fail(`Recommend a merit % for ${row.e.name}.`)
    if (row.needsJustification && !r.justification?.trim()) return fail(`${row.e.name}: ${row.outOfRange ? 'merit is outside the guideline range' : row.promoException ? `promotion exception (${row.promoElig.reason || 'increase outside the range'})` : 'bonus differs from the guideline'}. Add a justification.`) // R31 / R33
  }
  const budget = budgetSummary(db, cc)
  let toFinance = 0
  mine.forEach((r) => {
    const over = budget.by.find((b) => b.bu === emp(db, r.employeeId)?.businessUnit)?.over ?? false
    r.pendingLevels = levelsFor(db, cc, r, over)
    if (r.pendingLevels.includes('FINANCE')) toFinance++
    r.status = r.pendingLevels.length ? 'PENDING_APPROVAL' : 'APPROVED'
    r.history.push({ at: nowISO(db), by, action: 'Submitted recommendation', comment: r.justification })
  })
  notifyApprovers(db, cc, mine.map((r) => r.id))
  return ok(`${mine.length} recommendation(s) submitted${toFinance ? `; ${toFinance} need Finance / CHRO approval` : ''}.`)
}

export function approverFor(db: Db, r: CompRecord, level: ApprovalLevel): ID[] {
  if (level === 'HOD') { const h = hodOf(db, r.employeeId); return h ? [h] : [] }
  if (level === 'CB') return db.cbTeam
  return db.financeApprovers
}

function notifyApprovers(db: Db, _cc: CompCycle, ids: ID[]) {
  const per = new Map<ID, number>()
  db.compRecords.filter((r) => ids.includes(r.id) && r.status === 'PENDING_APPROVAL').forEach((r) => {
    approverFor(db, r, r.pendingLevels[0]!).forEach((a) => per.set(a, (per.get(a) ?? 0) + 1))
  })
  per.forEach((n, a) => notifyText(db, 'N32', a, 'Compensation approval pending', `${n} recommendation(s) await your approval.`, db.cbTeam.includes(a) || db.financeApprovers.includes(a) ? '/erp/comp/approvals' : '/ess/team/compensation?tab=approvals'))
}

export const waitingFor = (db: Db, r: CompRecord, userId: ID) =>
  r.status === 'PENDING_APPROVAL' && !!r.pendingLevels[0] && approverFor(db, r, r.pendingLevels[0]).includes(userId)

/** R1: approve (optionally with edits) or send back. */
export function decideRecords(db: Db, ids: ID[], by: ID, decision: 'APPROVED' | 'SENT_BACK', comment = '', edits?: Record<ID, { recMeritPct?: number; recBonus?: number }>): Result {
  const recs = db.compRecords.filter((r) => ids.includes(r.id))
  if (!recs.length) return fail('Nothing selected.')
  const notMine = recs.filter((r) => !waitingFor(db, r, by))
  if (notMine.length) return fail(`${notMine.length} record(s) are not waiting for you.`)
  if (decision === 'SENT_BACK' && !comment.trim()) return fail('A comment is required to send back.')
  const cc = db.compCycles.find((x) => x.id === recs[0]!.compCycleId)!
  const mgrs = new Set<ID>()
  recs.forEach((r) => {
    const level = r.pendingLevels[0]!
    const ed = edits?.[r.id]
    if (ed && decision === 'APPROVED') {
      if (ed.recMeritPct !== undefined) r.recMeritPct = ed.recMeritPct
      if (ed.recBonus !== undefined) r.recBonus = ed.recBonus
      r.approvals.push({ level, by, decision: 'EDITED', comment, at: nowISO(db) })
    }
    if (decision === 'SENT_BACK') {
      r.approvals.push({ level, by, decision, comment, at: nowISO(db) })
      r.status = 'SENT_BACK'
      r.pendingLevels = []
      r.history.push({ at: nowISO(db), by, action: `Sent back by ${level}`, comment })
    } else {
      if (!ed) r.approvals.push({ level, by, decision, comment, at: nowISO(db) })
      r.pendingLevels = r.pendingLevels.slice(1)
      // an edit by an approver can create an exception that needs Finance
      if (!r.pendingLevels.length && compRow(db, cc, r).needsJustification && cc.settings.approvalChain.financeForExceptions && level !== 'FINANCE' && !r.approvals.some((a) => a.level === 'FINANCE')) r.pendingLevels = ['FINANCE']
      r.status = r.pendingLevels.length ? 'PENDING_APPROVAL' : 'APPROVED'
      r.history.push({ at: nowISO(db), by, action: `Approved by ${level}`, comment })
    }
    if (r.managerId) mgrs.add(r.managerId)
  })
  notifyApprovers(db, cc, ids)
  mgrs.forEach((m) => notifyText(db, 'N32', m, 'Compensation decision', `Your recommendations were ${decision === 'APPROVED' ? 'approved' : 'sent back'}${comment ? `: ${comment}` : ''}.`, '/ess/team/compensation'))
  return ok(`${recs.length} recommendation(s) ${decision === 'APPROVED' ? 'approved' : 'sent back'}.`)
}

/* ---------------- finalise, letters, payroll (R2, S1-S2) ---------------- */
export function finaliseCompCycle(db: Db, ccId: ID, by: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)
  if (!cc) return fail('Cycle not found.')
  if (!db.cbTeam.includes(by) && !db.pmsAdmins.includes(by)) return fail('Only the C&B team finalises.')
  if (cc.status !== 'OPEN') return fail('Only an open cycle can be finalised.')
  const open = db.compRecords.filter((r) => r.compCycleId === ccId && r.eligible && r.status !== 'APPROVED')
  if (open.length) return fail(`${open.length} recommendation(s) are not approved yet.`)
  db.compRecords.filter((r) => r.compCycleId === ccId && r.eligible).forEach((r) => { r.status = 'FINALISED'; r.history.push({ at: nowISO(db), by, action: 'Finalised' }) })
  cc.status = 'FINALISED'
  cc.finalisedOn = nowISO(db)
  cc.finalisedBy = by
  return ok('Compensation finalised. Changes now need an audited C&B correction.')
}

export function letterVars(db: Db, cc: CompCycle, row: CompRow) {
  const pc = db.cycles.find((c) => c.id === cc.perfCycleId)
  const scaleId = pc?.reviewTemplate.ratingScaleId ?? db.config.reviewTemplate.ratingScaleId
  const lv = db.ratingScales.find((s) => s.id === scaleId)?.levels.find((l) => l.value === Math.round(row.rec.finalRating))
  return {
    name: row.e.name, designation: row.e.designation, cycle: pc?.name ?? cc.name, rating: row.rec.finalRating, ratingLabel: lv?.label ?? '',
    oldCtc: inr(row.rec.currentFixed), newCtc: inr(row.newFixed), meritPct: pct(row.meritPct), increment: inr(row.increment),
    effectiveDate: fmtD(cc.effectiveDate), bonus: inr(row.bonus), newGrade: row.rec.promotion.newGrade ?? '', newDesignation: row.rec.promotion.newDesignation ?? row.e.designation,
    promotionPct: pct(row.rec.promotion.increasePct), months: row.rec.prorationMonths,
  }
}

const fillTpl = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? `{${k}}`))

/** S1: generate and publish letters. R36: only after finalisation. */
export function generateLetters(db: Db, ccId: ID, by: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)
  if (!cc) return fail('Cycle not found.')
  if (cc.status !== 'FINALISED') return fail('Letters can be issued only after the cycle is finalised.')
  const recs = db.compRecords.filter((r) => r.compCycleId === ccId && r.status === 'FINALISED')
  if (!recs.length) return fail('No finalised records without a letter.')
  let n = 0
  recs.forEach((r) => {
    const row = compRow(db, cc, r)
    const v = letterVars(db, cc, row)
    const mk = (type: 'INCREMENT' | 'BONUS' | 'PROMOTION', title: string, tpl: string) => {
      db.letters.push({ id: uid('lt'), compCycleId: cc.id, employeeId: r.employeeId, type, title, html: fillTpl(tpl, v), issuedOn: nowISO(db), effectiveDate: cc.effectiveDate })
      notify(db, 'N33', r.employeeId, { 'letter type': title.toLowerCase(), type: title.toLowerCase() }, '/ess/letters')
      n++
    }
    mk('INCREMENT', 'Increment letter', cc.settings.letters.increment)
    if (row.bonus > 0) mk('BONUS', 'Bonus letter', cc.settings.letters.bonus)
    if (r.promotion.flag) mk('PROMOTION', 'Promotion letter', cc.settings.letters.promotion)
    r.status = 'LETTER_ISSUED'
    r.history.push({ at: nowISO(db), by, action: 'Letters issued' })
  })
  return ok(`${n} letter(s) published to ${recs.length} employee(s).`)
}

/** S2: payroll and Core HR update (simulated interface). Arrears when the effective date has passed. */
export function sendToPayroll(db: Db, ccId: ID, by: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)
  if (!cc) return fail('Cycle not found.')
  const recs = db.compRecords.filter((r) => r.compCycleId === ccId && r.status === 'LETTER_ISSUED')
  if (!recs.length) return fail('Issue the letters first.')
  const arrearsMonths = Math.max(0, Math.floor(daysBetween(cc.effectiveDate, todayISO(db)) / 30.44))
  let errors = 0
  recs.forEach((r) => {
    const row = compRow(db, cc, r)
    const e = db.employees.find((x) => x.id === r.employeeId)!
    if (!e.fixedPay) { r.payroll = { status: 'ERROR', at: nowISO(db), message: 'No current pay record in payroll' }; errors++; return }
    e.fixedPay = row.newFixed
    if (r.promotion.flag && r.promotion.newGrade) { e.grade = r.promotion.newGrade; e.gradeSince = cc.effectiveDate; if (r.promotion.newDesignation) e.designation = r.promotion.newDesignation }
    const arrears = round(((row.increment + row.promoIncrement) / 12) * arrearsMonths, 0)
    r.payroll = { status: 'ACCEPTED', at: nowISO(db), message: arrearsMonths ? `Arrears ${inr(arrears)} for ${arrearsMonths} month(s)` : undefined }
    r.status = 'SENT_TO_PAYROLL'
    r.history.push({ at: nowISO(db), by, action: 'Sent to payroll and Core HR', comment: r.payroll.message })
  })
  db.cbTeam.forEach((c) => notify(db, 'N34', c, { n: recs.length - errors, e: errors }, '/erp/comp/letters'))
  return errors ? fail(`${recs.length - errors} sent; ${errors} error(s) to resolve.`) : ok(`${recs.length} record(s) sent to payroll and Core HR.`)
}

export function closeCompCycle(db: Db, ccId: ID): Result {
  const cc = db.compCycles.find((x) => x.id === ccId)
  if (!cc) return fail('Cycle not found.')
  if (db.compRecords.some((r) => r.compCycleId === ccId && r.eligible && r.status !== 'SENT_TO_PAYROLL')) return fail('Send every record to payroll first.')
  cc.status = 'CLOSED'
  return ok('Compensation cycle closed.')
}

export const COMP_LABEL: Record<CompRecord['status'], string> = {
  NOT_STARTED: 'Not Started', MANAGER_IN_PROGRESS: 'Manager In Progress', MANAGER_SUBMITTED: 'Manager Submitted', PENDING_APPROVAL: 'Pending Approval',
  SENT_BACK: 'Sent Back', APPROVED: 'Approved', FINALISED: 'Finalised', LETTER_ISSUED: 'Letter Issued', SENT_TO_PAYROLL: 'Sent to Payroll',
}
export const LEVEL_LABEL: Record<ApprovalLevel, string> = { HOD: 'HOD', CB: 'C&B', FINANCE: 'Finance / CHRO' }
export const statusLabel = (r: CompRecord) => (r.status === 'PENDING_APPROVAL' && r.pendingLevels[0] ? `Pending ${LEVEL_LABEL[r.pendingLevels[0]]}` : COMP_LABEL[r.status])
