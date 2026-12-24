/* =====================================================================
   ERP (admin) domain logic: permissions, audit, masters, goal library,
   cycles and admin configuration. Pure functions over an immer draft of
   the Db, returning a Result, like workflow.ts. UI Design §5.
   ===================================================================== */
import type {
  AdminConfig, Competency, Cycle, Db, ErpPersona, ISODate, PeriodType, GoalCategory, ID, LibraryGoal, PermAction, PermFeature, PermissionMatrix,
  PhaseKey, RatingScale, TargetDirection, Uom,
} from './types'
import { targetFormatError } from './rules'
import { eligibleEmployees, notify, nowISO, todayISO, type Result } from './workflow'
import { defaultConfig } from './seed'
import { fmtDate, parseISO, toISO, uid } from './utils'

const ok = (message?: string): Result => ({ ok: true, message })
const fail = (message: string): Result => ({ ok: false, message })

/* ---------------- permissions (§5.3) ---------------- */
export const PERM_FEATURES: { key: PermFeature; label: string; hint: string }[] = [
  { key: 'CYCLE', label: 'Cycle set-up', hint: 'Create, edit, launch and close cycles and phases' },
  { key: 'TRACKER', label: 'Cycle tracker', hint: 'Monitor goal sheets of the population' },
  { key: 'LIBRARY', label: 'Goal library', hint: 'Maintain library goals, bulk upload' },
  { key: 'MASTERS', label: 'Masters', hint: 'UOM, target direction, category, rating criteria' },
  { key: 'CONFIG', label: 'Admin configuration', hint: 'Organisation-level defaults' },
  { key: 'PERSONAS', label: 'Personas & access', hint: 'User mapping, permissions, L2 rules' },
  { key: 'REOPEN', label: 'Reopen sheet', hint: 'Approve = reopen directly; Create = request reopen' },
  { key: 'CHANGE_APPROVER', label: 'Change approver', hint: 'Re-route a goal sheet' },
  { key: 'REMIND', label: 'Send reminders', hint: 'Manual and bulk reminders (N10)' },
  { key: 'EXPORT', label: 'Export', hint: 'Download grids as CSV' },
  { key: 'REVIEW', label: 'Review tracker', hint: 'Year-end review progress, reminders, reopen (R29)' },
  { key: 'RELEASE', label: 'Release ratings', hint: 'Release to managers, then employees (R26)' },
  { key: 'CALIBRATION', label: 'Calibration', hint: 'Pools, sessions and the calibration board' },
  { key: 'APPEALS', label: 'Appeals', hint: 'Resolve rating appeals (P2)' },
  { key: 'COMP_SETUP', label: 'Compensation set-up', hint: 'Bands, merit matrix, budgets, open to managers' },
  { key: 'COMP_APPROVE', label: 'Compensation approvals', hint: 'Approve = approve as C&B / Finance; Edit = finalise' },
  { key: 'COMP_LETTERS', label: 'Letters & payroll', hint: 'Generate letters, send to payroll' },
]
export const PERM_ACTIONS: PermAction[] = ['view', 'create', 'edit', 'delete', 'approve']

export function defaultPermissions(): PermissionMatrix {
  const all: PermAction[] = ['view', 'create', 'edit', 'delete', 'approve']
  const admin = Object.fromEntries(PERM_FEATURES.map((f) => [f.key, [...all]])) as Record<PermFeature, PermAction[]>
  const none = Object.fromEntries(PERM_FEATURES.map((f) => [f.key, []])) as unknown as Record<PermFeature, PermAction[]>
  const hrbp: Record<PermFeature, PermAction[]> = {
    ...none, CYCLE: ['view'], TRACKER: ['view'], LIBRARY: ['view'],
    REOPEN: ['view', 'create'], REMIND: ['view', 'create'], EXPORT: ['view'],
    REVIEW: ['view'], CALIBRATION: ['view', 'create', 'edit'], APPEALS: ['view', 'edit'],
  }
  const cb: Record<PermFeature, PermAction[]> = {
    ...none, EXPORT: ['view'], REVIEW: ['view'], COMP_SETUP: [...all], COMP_APPROVE: ['view', 'edit', 'approve'], COMP_LETTERS: [...all],
  }
  const fin: Record<PermFeature, PermAction[]> = { ...none, EXPORT: ['view'], COMP_SETUP: ['view'], COMP_APPROVE: ['view', 'approve'] }
  return { PMS_ADMIN: admin, HRBP: hrbp, CB: cb, FINANCE: fin }
}

export const ERP_PERSONA_LABEL: Record<ErpPersona, string> = { PMS_ADMIN: 'PMS Admin', HRBP: 'HR Business Partner', CB: 'C&B Team', FINANCE: 'Finance / CHRO Approver' }

/** ERP persona of a user (PMS Admin wins over HRBP). */
export const erpPersonaOf = (db: Db, userId: ID | null | undefined): ErpPersona | null =>
  !userId ? null : db.pmsAdmins.includes(userId) ? 'PMS_ADMIN' : db.hrbps.some((h) => h.employeeId === userId) ? 'HRBP'
    : db.cbTeam.includes(userId) ? 'CB' : db.financeApprovers.includes(userId) ? 'FINANCE' : null

export function can(db: Db, userId: ID | null | undefined, f: PermFeature, a: PermAction = 'view'): boolean {
  const p = erpPersonaOf(db, userId)
  return !!p && db.permissions[p][f].includes(a)
}

/** Departments an HRBP may see; null = everyone (PMS Admin). */
export function populationOf(db: Db, userId: ID | null | undefined): string[] | null {
  if (!userId || db.pmsAdmins.includes(userId) || db.cbTeam.includes(userId) || db.financeApprovers.includes(userId)) return null
  const h = db.hrbps.find((x) => x.employeeId === userId)
  if (!h || h.departments.includes('*')) return null
  return h.departments
}

/* ---------------- audit ---------------- */
export function audit(db: Db, by: ID, area: string, action: string, detail?: string) {
  db.audit.unshift({ id: uid('au'), at: nowISO(db), by, area, action, detail })
  if (db.audit.length > 500) db.audit.length = 500
}

/* ---------------- masters (§5.6) ---------------- */
export type MasterKind = 'uoms' | 'directions' | 'categories' | 'ratingScales' | 'competencies'
export const MASTER_LABEL: Record<MasterKind, string> = {
  uoms: 'Unit of Measure', directions: 'Target Direction', categories: 'Goal Category', ratingScales: 'Rating Criteria', competencies: 'Competency',
}
type MasterItem = Uom | TargetDirection | GoalCategory | RatingScale | Competency

const liveSheetIds = (db: Db) => {
  const live = new Set(db.cycles.filter((c) => c.status === 'ACTIVE').map((c) => c.id))
  return new Set(db.sheets.filter((s) => live.has(s.cycleId)).map((s) => s.id))
}

/** Where a master value is used. Used values can be deactivated but never deleted. */
export function masterUsage(db: Db, kind: MasterKind, id: ID): string[] {
  const out: string[] = []
  const live = liveSheetIds(db)
  const goals = db.goals.filter((g) => live.has(g.sheetId))
  const count = (n: number, what: string) => n > 0 && out.push(`${n} ${what}`)
  if (kind === 'uoms') {
    count(db.library.filter((l) => l.uomId === id).length, 'library goal(s)')
    count(goals.filter((g) => g.uomId === id).length, 'goal(s) in a live cycle')
  }
  if (kind === 'directions') {
    count(db.uoms.filter((u) => u.allowedDirectionIds.includes(id)).length, 'unit(s) of measure')
    count(db.library.filter((l) => l.directionId === id).length, 'library goal(s)')
    count(goals.filter((g) => g.directionId === id).length, 'goal(s) in a live cycle')
  }
  if (kind === 'categories') {
    count(db.library.filter((l) => l.categoryId === id).length, 'library goal(s)')
    count(goals.filter((g) => g.categoryId === id).length, 'goal(s) in a live cycle')
  }
  if (kind === 'ratingScales') {
    if (db.config.reviewTemplate.ratingScaleId === id) out.push('admin configuration')
    count(db.cycles.filter((c) => c.status !== 'ARCHIVED' && c.reviewTemplate.ratingScaleId === id).length, 'cycle(s)')
  }
  if (kind === 'competencies') {
    const live = new Set(db.cycles.filter((c) => c.status === 'ACTIVE').map((c) => c.id))
    count(db.reviews.filter((r) => live.has(r.cycleId) && r.competencies.some((k) => k.competencyId === id)).length, 'review form(s) in a live cycle')
  }
  return out
}

export type FieldErrors = Record<string, string>
const req = (e: FieldErrors, k: string, v: unknown, label: string) => {
  if (v === undefined || v === null || String(v).trim() === '' || (Array.isArray(v) && v.length === 0)) e[k] = `${label} is required.`
}
const dupName = (list: { id: ID; name: string }[], item: { id: ID; name: string }) =>
  list.some((x) => x.id !== item.id && x.name.trim().toLowerCase() === item.name.trim().toLowerCase())

export function validateUom(db: Db, u: Uom): FieldErrors {
  const e: FieldErrors = {}
  req(e, 'name', u.name, 'UOM name')
  req(e, 'dataType', u.dataType, 'Data type')
  req(e, 'allowedDirectionIds', u.allowedDirectionIds, 'Allowed target directions')
  if (u.name && dupName(db.uoms, u)) e.name = 'A unit with this name already exists.'
  if (u.dataType === 'SCALE') {
    if (u.scaleMin === undefined || u.scaleMax === undefined) e.scale = 'Scale range is required.'
    else if (u.scaleMin >= u.scaleMax) e.scale = 'Scale minimum must be below the maximum.'
  }
  if (u.dataType === 'CURRENCY' && !u.symbol?.trim()) e.symbol = 'Currency symbol is required.'
  return e
}

export function validateDirection(db: Db, d: TargetDirection): FieldErrors {
  const e: FieldErrors = {}
  req(e, 'name', d.name, 'Direction name')
  req(e, 'formula', d.formula, 'Achievement formula')
  req(e, 'description', d.description, 'Description')
  if (d.name && dupName(db.directions, d)) e.name = 'A direction with this name already exists.'
  if (!d.capPct || d.capPct < 100 || d.capPct > 200) e.capPct = 'Cap must be between 100% and 200%.'
  if (d.formula === 'EXACT' && (d.tolerancePct === undefined || d.tolerancePct < 0 || d.tolerancePct > 50)) e.tolerancePct = 'Tolerance must be between 0 and 50%.'
  if (d.formula === 'DATE') {
    const s = d.delaySlabs ?? []
    if (!s.length) e.delaySlabs = 'Add at least one delay slab.'
    else {
      const sorted = [...s].sort((a, b) => a.upToDays - b.upToDays)
      if (sorted.some((x, i) => x.upToDays <= 0 || (i > 0 && x.upToDays === sorted[i - 1]!.upToDays))) e.delaySlabs = 'Delay days must be positive and unique.'
      else if (sorted.some((x, i) => x.pct < 0 || x.pct > 100 || (i > 0 && x.pct > sorted[i - 1]!.pct))) e.delaySlabs = 'Achievement % must be 0-100 and fall as the delay grows.'
    }
  }
  return e
}

export function validateCategory(db: Db, c: GoalCategory): FieldErrors {
  const e: FieldErrors = {}
  req(e, 'name', c.name, 'Category name')
  req(e, 'code', c.code, 'Code')
  if (c.name && dupName(db.categories, c)) e.name = 'A category with this name already exists.'
  if (c.code && db.categories.some((x) => x.id !== c.id && x.code.toLowerCase() === c.code.trim().toLowerCase())) e.code = 'Code must be unique.'
  if (c.minWeight !== undefined && c.maxWeight !== undefined && c.minWeight > c.maxWeight) e.weight = 'Min weight cannot exceed max weight.'
  if ((c.maxWeight ?? 0) > 100 || (c.minWeight ?? 0) < 0) e.weight = 'Weights must be between 0 and 100%.'
  return e
}

/** Rating bands must be continuous: no gaps, no overlaps (§5.6.4). */
export function ratingBandIssues(levels: RatingScale['levels']): string[] {
  const out: string[] = []
  const s = [...levels].sort((a, b) => a.minPct - b.minPct)
  if (s.length && s[0]!.minPct !== 0) out.push('The lowest band must start at 0%.')
  s.forEach((l, i) => {
    if (l.minPct > l.maxPct) out.push(`"${l.label || l.value}": from % is above to %.`)
    const next = s[i + 1]
    if (next) {
      const gap = Math.round((next.minPct - l.maxPct) * 10) / 10
      if (gap > 0.1) out.push(`Gap between ${l.maxPct}% and ${next.minPct}%.`)
      if (gap <= 0) out.push(`Overlap between "${l.label || l.value}" and "${next.label || next.value}".`)
    }
  })
  const vals = levels.map((l) => l.value)
  if (new Set(vals).size !== vals.length) out.push('Rating values must be unique.')
  return out
}

export function validateRatingScale(db: Db, r: RatingScale): FieldErrors {
  const e: FieldErrors = {}
  req(e, 'name', r.name, 'Scale name')
  if (r.name && dupName(db.ratingScales, r)) e.name = 'A scale with this name already exists.'
  if (r.levels.length !== r.points) e.levels = `A ${r.points}-point scale needs ${r.points} levels (has ${r.levels.length}).`
  else if (r.levels.some((l) => !l.label.trim())) e.levels = 'Every level needs a label.'
  else {
    const b = ratingBandIssues(r.levels)
    if (b.length) e.levels = b.join(' ')
  }
  return e
}

export function validateCompetency(db: Db, c: Competency): FieldErrors {
  const e: FieldErrors = {}
  req(e, 'name', c.name, 'Competency name')
  req(e, 'description', c.description, 'Description')
  if (c.name && dupName(db.competencies, c)) e.name = 'A competency with this name already exists.'
  if (!c.behaviours.filter((b) => b.trim()).length) e.behaviours = 'Add at least one behaviour.'
  return e
}

const VALIDATE: Record<MasterKind, (db: Db, x: never) => FieldErrors> = {
  uoms: validateUom as never, directions: validateDirection as never, categories: validateCategory as never, ratingScales: validateRatingScale as never,
  competencies: validateCompetency as never,
}

export function saveMaster(db: Db, kind: MasterKind, item: MasterItem, by: ID): Result & { errors?: FieldErrors } {
  const errors = VALIDATE[kind](db, item as never)
  if (Object.keys(errors).length) return { ok: false, message: 'Please fix the highlighted fields.', errors }
  const list = db[kind] as MasterItem[]
  const i = list.findIndex((x) => x.id === item.id)
  if (i >= 0) {
    const was = list[i]!
    if (was.active && !item.active && kind === 'ratingScales' && masterUsage(db, kind, item.id).includes('admin configuration'))
      return fail('This scale is the default in Admin Configuration. Choose another default first.')
    list[i] = item
    audit(db, by, MASTER_LABEL[kind], 'Updated', item.name)
    return ok(`${MASTER_LABEL[kind]} updated successfully`)
  }
  list.push({ ...item, id: item.id || uid(kind.slice(0, 3) + '-') } as never)
  audit(db, by, MASTER_LABEL[kind], 'Created', item.name)
  return ok(`${MASTER_LABEL[kind]} saved successfully`)
}

export function toggleMaster(db: Db, kind: MasterKind, id: ID, by: ID): Result {
  const list = db[kind] as MasterItem[]
  const it = list.find((x) => x.id === id)
  if (!it) return fail('Not found.')
  if (it.active && kind === 'ratingScales' && db.config.reviewTemplate.ratingScaleId === id)
    return fail('This scale is the default in Admin Configuration. Choose another default first.')
  it.active = !it.active
  audit(db, by, MASTER_LABEL[kind], it.active ? 'Activated' : 'Deactivated', it.name)
  return ok(`${it.name} is now ${it.active ? 'active' : 'inactive'}.`)
}

export function deleteMaster(db: Db, kind: MasterKind, id: ID, by: ID): Result {
  const list = db[kind] as MasterItem[]
  const it = list.find((x) => x.id === id)
  if (!it) return fail('Not found.')
  if ('system' in it && it.system) return fail('System default values cannot be deleted. Deactivate it instead.')
  const used = masterUsage(db, kind, id)
  if (used.length) return fail(`In use by ${used.join(', ')}. Deactivate it instead.`)
  const i = list.findIndex((x) => x.id === id)
  list.splice(i, 1)
  audit(db, by, MASTER_LABEL[kind], 'Deleted', it.name)
  return ok(`${MASTER_LABEL[kind]} deleted successfully`)
}

/* ---------------- goal library (§5.5) ---------------- */
export function validateLibraryGoal(db: Db, g: LibraryGoal): FieldErrors {
  const e: FieldErrors = {}
  req(e, 'title', g.title, 'Title')
  req(e, 'description', g.description, 'Description')
  req(e, 'categoryId', g.categoryId, 'Category')
  req(e, 'kpi', g.kpi, 'KPI')
  req(e, 'uomId', g.uomId, 'Unit of measure')
  req(e, 'directionId', g.directionId, 'Target direction')
  if (g.title && db.library.some((x) => x.id !== g.id && x.title.trim().toLowerCase() === g.title.trim().toLowerCase()))
    e.title = 'A library goal with this title already exists.'
  if (g.code && db.library.some((x) => x.id !== g.id && x.code.toLowerCase() === g.code.trim().toLowerCase())) e.code = 'Goal code must be unique.'
  const uom = db.uoms.find((u) => u.id === g.uomId)
  if (uom && g.directionId && !uom.allowedDirectionIds.includes(g.directionId)) e.directionId = `${uom.name} does not allow this direction.`
  const t = targetFormatError(uom, g.suggestedTarget, 'Suggested target')
  if (t) e.suggestedTarget = t
  const b = targetFormatError(uom, g.baseline, 'Baseline')
  if (b) e.baseline = b
  return e
}

export const nextLibraryCode = (db: Db) => {
  const n = db.library.map((l) => Number(l.code.replace(/\D/g, ''))).filter((x) => !isNaN(x))
  return 'G' + String(Math.max(100, ...n) + 1)
}

export function saveLibraryGoal(db: Db, g: LibraryGoal, by: ID): Result & { errors?: FieldErrors } {
  const errors = validateLibraryGoal(db, g)
  if (Object.keys(errors).length) return { ok: false, message: 'Please fix the highlighted fields.', errors }
  const i = db.library.findIndex((x) => x.id === g.id)
  if (i >= 0) {
    db.library[i] = g
    audit(db, by, 'Goal Library', 'Updated', `${g.code} ${g.title}`)
    return ok('Library goal updated successfully')
  }
  const code = g.code?.trim() || nextLibraryCode(db)
  db.library.push({ ...g, id: 'lib-' + uid(), code })
  audit(db, by, 'Goal Library', 'Created', `${code} ${g.title}`)
  return ok('Library goal saved successfully')
}

export function toggleLibraryGoal(db: Db, id: ID, by: ID): Result {
  const g = db.library.find((x) => x.id === id)
  if (!g) return fail('Not found.')
  g.active = !g.active
  audit(db, by, 'Goal Library', g.active ? 'Activated' : 'Deactivated', `${g.code} ${g.title}`)
  return ok(g.active ? 'Goal activated. Employees can pick it again.' : 'Goal deactivated. It is hidden from employees.')
}

export function deleteLibraryGoal(db: Db, id: ID, by: ID): Result {
  const g = db.library.find((x) => x.id === id)
  if (!g) return fail('Not found.')
  const used = db.goals.filter((x) => x.libraryGoalId === id).length
  if (used) return fail(`Used on ${used} goal sheet(s). Deactivate it instead.`)
  db.library = db.library.filter((x) => x.id !== id)
  db.cycles.forEach((c) => { c.libraryGoalIds = c.libraryGoalIds.filter((x) => x !== id) })
  audit(db, by, 'Goal Library', 'Deleted', `${g.code} ${g.title}`)
  return ok('Library goal deleted successfully')
}

/** Bulk upload columns, in template order. */
export const LIBRARY_TEMPLATE_COLUMNS = [
  'Code', 'Title', 'Description', 'Category', 'KPI', 'UOM', 'Target Direction', 'Suggested Target', 'Baseline', 'Job Families', 'Grade Bands', 'Departments',
] as const

export interface ImportRow { line: number; goal: LibraryGoal; errors: string[] }

/** Parse + validate uploaded rows (names are matched to masters, case-insensitive). */
export function prepareLibraryImport(db: Db, rows: string[][]): ImportRow[] {
  const byName = <T extends { id: ID; name: string }>(list: T[], v: string) =>
    list.find((x) => x.name.toLowerCase() === v.trim().toLowerCase() || x.id === v.trim())
  const split = (v?: string) => (v ?? '').split(/[;|]/).map((x) => x.trim()).filter(Boolean)
  const seenTitles = new Set<string>()
  return rows.map((r, i) => {
    const [code, title, description, category, kpi, uom, dir, target, baseline, fams, bands, depts] = r.map((x) => (x ?? '').trim())
    const errors: string[] = []
    const cat = byName(db.categories, category ?? '')
    const u = byName(db.uoms, uom ?? '')
    const d = byName(db.directions, dir ?? '')
    if (category && !cat) errors.push(`Unknown category "${category}"`)
    if (uom && !u) errors.push(`Unknown UOM "${uom}"`)
    if (dir && !d) errors.push(`Unknown direction "${dir}"`)
    const goal: LibraryGoal = {
      id: '', code: code ?? '', title: title ?? '', description: description ?? '', categoryId: cat?.id ?? '', kpi: kpi ?? '',
      uomId: u?.id ?? '', directionId: d?.id ?? '', suggestedTarget: target ?? '', baseline: baseline || undefined,
      jobFamilies: split(fams), gradeBands: split(bands), departments: split(depts), active: true,
    }
    const v = validateLibraryGoal(db, goal)
    Object.entries(v).forEach(([k, m]) => {
      if (k === 'categoryId' && category) return
      if (k === 'uomId' && uom) return
      if (k === 'directionId' && dir && !d) return
      errors.push(m)
    })
    const key = goal.title.trim().toLowerCase()
    if (key && seenTitles.has(key)) errors.push('Duplicate title in this file.')
    seenTitles.add(key)
    return { line: i + 2, goal, errors }
  })
}

export function importLibrary(db: Db, rows: ImportRow[], by: ID): Result {
  const good = rows.filter((r) => !r.errors.length)
  if (!good.length) return fail('No valid rows to import.')
  good.forEach((r) => {
    const code = r.goal.code || nextLibraryCode(db)
    db.library.push({ ...r.goal, id: 'lib-' + uid(), code })
  })
  audit(db, by, 'Goal Library', 'Bulk upload', `${good.length} goal(s) imported, ${rows.length - good.length} skipped`)
  return ok(`${good.length} goal(s) imported.`)
}

/* ---------------- cycles (§5.4) ---------------- */
export const PHASE_LABEL: Record<PhaseKey, string> = { GOAL_SETTING: 'Goal Setting', MID_YEAR: 'Mid-Year Check-in', YEAR_END: 'Year-End Review' }

export const PERIOD_OPTIONS: { value: PeriodType; label: string }[] = [
  { value: 'FY', label: 'Financial year (Apr-Mar)' },
  { value: 'CY', label: 'Calendar year (Jan-Dec)' },
  { value: 'CUSTOM', label: 'Custom' },
]

/** Fixed dates of a financial or calendar year starting in `year`. */
export function yearPeriodDates(type: 'FY' | 'CY', year: number): { startDate: ISODate; endDate: ISODate } {
  return type === 'FY' ? { startDate: `${year}-04-01`, endDate: `${year + 1}-03-31` } : { startDate: `${year}-01-01`, endDate: `${year}-12-31` }
}

/** Label shown as the cycle's review period, e.g. "FY 2026-27", "CY 2026" or "01/04/2026 - 30/09/2026". */
export function periodLabel(type: PeriodType, startDate: ISODate, endDate: ISODate): string {
  const y = Number(startDate.slice(0, 4))
  if (type === 'FY') return `FY ${y}-${String(y + 1).slice(2)}`
  if (type === 'CY') return `CY ${y}`
  return `${fmtDate(startDate)} - ${fmtDate(endDate)}`
}

export interface NewCycleInput {
  name: string
  periodType: PeriodType
  startDate: ISODate
  endDate: ISODate
  copyFromId: ID | null
}

export function newCycleDraft(db: Db, inp: NewCycleInput): Cycle {
  const { startDate, endDate } = inp
  const period = periodLabel(inp.periodType, startDate, endDate)
  const src = inp.copyFromId ? db.cycles.find((c) => c.id === inp.copyFromId) : undefined
  type Base = Pick<Cycle, 'rules' | 'approval' | 'checkins' | 'reviewTemplate' | 'calibration' | 'instructions'>
  const base: Base = src
    ? { rules: src.rules, approval: src.approval, checkins: src.checkins, reviewTemplate: src.reviewTemplate, calibration: src.calibration, instructions: src.instructions }
    : { rules: db.config.goalRules, approval: db.config.approval, checkins: db.config.checkins, reviewTemplate: db.config.reviewTemplate, calibration: db.config.calibration, instructions: db.config.instructions }
  const ph = (key: PhaseKey) => ({ key, enabled: key === 'GOAL_SETTING', start: null, end: null, approvalTill: null, status: 'NOT_STARTED' as const })
  return {
    id: '', model: db.pmsModel.model, name: inp.name.trim() || `Performance Cycle ${period}`, reviewPeriod: period, periodType: inp.periodType,
    startDate, endDate, goalPlanName: `Goal Setting ${period}`, status: 'DRAFT',
    eligibility: src ? structuredClone(src.eligibility) : {
      legalEntities: [], businessUnits: [], departments: [], locations: [], grades: [], employeeTypes: ['Permanent', 'Contract'],
      dojCutoff: null, excludeOnNotice: true, excludedIds: [], includedIds: [],
    },
    rules: structuredClone(base.rules), approval: structuredClone(base.approval), checkins: structuredClone(base.checkins),
    reviewTemplate: structuredClone(base.reviewTemplate), calibration: structuredClone(base.calibration),
    instructions: structuredClone(base.instructions),
    libraryMode: src?.libraryMode ?? 'ALL', libraryGoalIds: src ? [...src.libraryGoalIds] : [],
    orgGoals: src ? structuredClone(src.orgGoals) : [],
    orgObjectives: src ? structuredClone(src.orgObjectives ?? []) : [],
    phases: { GOAL_SETTING: ph('GOAL_SETTING'), MID_YEAR: ph('MID_YEAR'), YEAR_END: ph('YEAR_END') },
    createdOn: '',
  }
}

export function cycleDetailErrors(db: Db, c: Cycle): FieldErrors {
  const e: FieldErrors = {}
  req(e, 'name', c.name, 'Cycle name')
  req(e, 'goalPlanName', c.goalPlanName, 'Goal plan name')
  req(e, 'startDate', c.startDate, 'Start date')
  req(e, 'endDate', c.endDate, 'End date')
  if (c.startDate && c.endDate && c.startDate >= c.endDate) e.endDate = 'End date must be after the start date.'
  if (c.name && db.cycles.some((x) => x.id !== c.id && x.name.trim().toLowerCase() === c.name.trim().toLowerCase())) e.name = 'A cycle with this name already exists.'
  const overlap = db.cycles.find((x) => x.id !== c.id && x.status === 'ACTIVE' && c.startDate && c.endDate && !(x.endDate < c.startDate || x.startDate > c.endDate))
  if (overlap && c.status !== 'CLOSED') e.startDate = `Dates overlap the active cycle "${overlap.name}".`
  return e
}

export function ruleErrors(c: Cycle): FieldErrors {
  const r = c.rules, e: FieldErrors = {}
  if (r.minGoals < 1 || r.minGoals > r.maxGoals) e.goals = 'Minimum goals must be at least 1 and not above the maximum.'
  if (r.weightageEnabled) {
    if (r.minWeight > r.maxWeight) e.weight = 'Minimum weight per goal cannot exceed the maximum.'
    if (r.maxWeight * r.maxGoals < r.totalWeight) e.weight = `With ${r.maxGoals} goals of at most ${r.maxWeight}% the total cannot reach ${r.totalWeight}%.`
    if (r.minWeight * r.minGoals > r.totalWeight) e.weight = `${r.minGoals} goals of at least ${r.minWeight}% already exceed ${r.totalWeight}%.`
  }
  if (!Object.values(r.allowedSources).some(Boolean)) e.sources = 'Allow at least one goal source.'
  if (r.allowCascading && !(r.maxSubGoals >= 1)) e.subGoals = 'Allow at least 1 sub-goal per goal.'
  return e
}

export type CycleTab = 'details' | 'eligibility' | 'rules' | 'objectives' | 'approval' | 'review' | 'notifications' | 'instructions' | 'library' | 'phases'

/** Completion state per set-up tab: 'ok' | 'warn' (optional gap) | 'error' (blocks launch). */
export function cycleTabState(db: Db, c: Cycle): Record<CycleTab, 'ok' | 'warn' | 'error'> {
  const elig = eligibleEmployees(db, c)
  const gs = c.phases.GOAL_SETTING
  const linked = c.libraryMode === 'ALL' ? db.library.filter((l) => l.active).length : c.libraryGoalIds.length
  const orgW = c.orgGoals.reduce((a, g) => a + g.weight, 0)
  return {
    details: Object.keys(cycleDetailErrors(db, c)).length ? 'error' : 'ok',
    eligibility: elig.length === 0 ? 'error' : elig.some((e) => !e.managerId) ? 'warn' : 'ok',
    rules: Object.keys(ruleErrors(c)).length ? 'error' : 'ok',
    objectives: c.orgObjectives.length ? 'ok' : 'warn',
    approval: c.approval.approvalRequired ? 'ok' : 'warn',
    review: reviewTemplateErrors(db, c.reviewTemplate).length ? 'error' : calibrationErrors(c.calibration).length ? 'error' : 'ok',
    notifications: 'ok',
    instructions: c.instructions.goals.replace(/<[^>]+>/g, '').trim() ? 'ok' : 'warn',
    library: linked === 0 ? 'warn' : orgW >= c.rules.totalWeight ? 'error' : 'ok',
    phases: !gs.start || !gs.end ? 'error' : gs.start < c.startDate || gs.end > c.endDate || (gs.approvalTill && gs.approvalTill < gs.end) ? 'error' : yeStepErrors(c).length ? 'error' : 'ok',
  }
}

/** Year-End step windows must sit inside the phase and in order (R20). */
export function yeStepErrors(c: Cycle): string[] {
  const p = c.phases.YEAR_END
  if (!p.enabled || !p.start || !p.end) return []
  const out: string[] = []
  const steps: [string, string | null | undefined][] = [['Self-assessment', p.selfEnd], ['Manager assessment', p.managerEnd], ['Calibration', p.calibrationEnd]]
  let prev = p.start
  steps.forEach(([l, d]) => {
    if (!d) return
    if (d < prev) out.push(`${l} deadline must be after the previous step.`)
    if (d > p.end!) out.push(`${l} deadline must be inside the Year-End window.`)
    prev = d
  })
  return out
}

export function reviewTemplateErrors(db: Db, t: AdminConfig['reviewTemplate']): string[] {
  const out: string[] = []
  if (!db.ratingScales.some((r) => r.id === t.ratingScaleId && r.active)) out.push('Choose an active rating scale.')
  if (t.goalsWeight + t.competencyWeight !== 100) out.push('Goals and competency weights must add up to 100%.')
  if (t.achievementCap < 100 || t.achievementCap > 300) out.push('Achievement cap must be between 100% and 300%.')
  const r = [...t.rounding].sort((a, b) => a.from - b.from)
  if (r.some((x, i) => i > 0 && x.rating <= r[i - 1]!.rating)) out.push('Rounding: higher scores must give higher ratings.')
  if (t.steps.feedback360 && (t.steps.feedbackMin < 1 || t.steps.feedbackMin > t.steps.feedbackMax)) out.push('360: minimum providers must be at least 1 and not above the maximum.')
  return out
}

export function calibrationErrors(c: AdminConfig['calibration']): string[] {
  const out: string[] = []
  if (c.enabled) {
    if (c.guideline.some((g) => g.min > g.max || g.min < 0 || g.max > 100)) out.push('Guideline: each min must be 0-100 and not above its max.')
    if (c.guideline.reduce((a, g) => a + g.min, 0) > 100) out.push('Guideline minimums add up to more than 100%.')
    if (c.guideline.reduce((a, g) => a + g.max, 0) < 100) out.push('Guideline maximums add up to less than 100%.')
  }
  if (c.release.appealsEnabled && (c.release.appealWindowDays < 1 || c.release.appealWindowDays > 60)) out.push('Appeal window must be 1 to 60 days.')
  if (!/^\d{2}-\d{2}$/.test(c.eligibility.ratingCutoff)) out.push('Rating cut-off must be a day of the year (MM-DD).')
  return out
}

export function compSettingsErrors(s: AdminConfig['compensation']): string[] {
  const out: string[] = []
  if (s.meritMatrix.some((m) => m.pct.length !== 5 || m.pct.some((x) => x < 0 || x > 50))) out.push('Merit matrix: each cell must be 0-50%.')
  if (s.meritMatrix.some((m) => m.pct.some((x, i) => i > 0 && x < m.pct[i - 1]!))) out.push('Merit matrix: higher ratings should not get a lower merit %.')
  if (s.bonusMultipliers.length !== 5 || s.bonusMultipliers.some((x) => x < 0 || x > 3)) out.push('Bonus multipliers must be 0 to 3.')
  if (s.promotion.minIncrease > s.promotion.maxIncrease) out.push('Promotion: minimum increase is above the maximum.')
  if (s.budgetPct <= 0 || s.budgetPct > 50) out.push('Budget must be between 0 and 50% of fixed pay.')
  if (s.bands.some((b) => !(b.min > 0 && b.min <= b.mid && b.mid <= b.max))) out.push('Salary bands need min ≤ mid ≤ max.')
  return out
}

export function saveCycle(db: Db, c: Cycle, by: ID): Result & { id?: ID } {
  const e = cycleDetailErrors(db, c)
  if (Object.keys(e).length) return { ok: false, message: Object.values(e)[0] }
  const i = db.cycles.findIndex((x) => x.id === c.id)
  if (i >= 0) {
    db.cycles[i] = c
    audit(db, by, 'Cycle', 'Updated cycle', c.name)
    return { ok: true, message: 'Cycle saved', id: c.id }
  }
  const id = 'cyc-' + uid()
  db.cycles.push({ ...c, id, createdOn: nowISO(db) })
  audit(db, by, 'Cycle', 'Created cycle', c.name)
  return { ok: true, message: 'Cycle created as Draft', id }
}

export function copyCycle(db: Db, id: ID, by: ID): Result & { id?: ID } {
  const src = db.cycles.find((c) => c.id === id)
  if (!src) return fail('Cycle not found.')
  let dates: { startDate: ISODate; endDate: ISODate }
  if (src.periodType === 'CUSTOM') {
    // next custom period: starts the day after the source ends and lasts as long
    const s = parseISO(src.startDate)!, e = parseISO(src.endDate)!
    const ns = new Date(e); ns.setDate(ns.getDate() + 1)
    const ne = new Date(ns); ne.setDate(ne.getDate() + Math.round((e.getTime() - s.getTime()) / 86400000))
    dates = { startDate: toISO(ns), endDate: toISO(ne) }
  } else dates = yearPeriodDates(src.periodType, Number(src.startDate.slice(0, 4)) + 1)
  const draft = newCycleDraft(db, { name: '', periodType: src.periodType, ...dates, copyFromId: src.id })
  let name = draft.name, n = 2
  while (db.cycles.some((c) => c.name === name)) name = `${draft.name} (${n++})`
  return saveCycle(db, { ...draft, name }, by)
}

export function archiveCycle(db: Db, id: ID, by: ID): Result {
  const c = db.cycles.find((x) => x.id === id)
  if (!c) return fail('Cycle not found.')
  if (c.status === 'ACTIVE') return fail('Close all phases of an active cycle before archiving it.')
  c.status = 'ARCHIVED'
  audit(db, by, 'Cycle', 'Archived cycle', c.name)
  return ok('Cycle archived')
}

export function deleteCycle(db: Db, id: ID, by: ID): Result {
  const c = db.cycles.find((x) => x.id === id)
  if (!c) return fail('Cycle not found.')
  if (c.status !== 'DRAFT' || db.sheets.some((s) => s.cycleId === id)) return fail('Only draft cycles without goal sheets can be deleted. Archive it instead.')
  db.cycles = db.cycles.filter((x) => x.id !== id)
  audit(db, by, 'Cycle', 'Deleted cycle', c.name)
  return ok('Cycle deleted successfully')
}

/** Closing Year-End completes the cycle. */
export function completeCycleIfDone(db: Db, id: ID, by: ID) {
  const c = db.cycles.find((x) => x.id === id)
  if (c && c.phases.YEAR_END.status === 'CLOSED' && c.status === 'ACTIVE') {
    c.status = 'CLOSED'
    audit(db, by, 'Cycle', 'Cycle closed', c.name)
  }
}

/** HRBP cannot reopen directly: the request goes to the PMS Admins. */
export function requestReopen(db: Db, sheetId: ID, by: ID, reason: string): Result {
  const s = db.sheets.find((x) => x.id === sheetId)
  if (!s) return fail('Sheet not found.')
  if (!reason.trim()) return fail('A reason is required.')
  const name = db.employees.find((e) => e.id === s.employeeId)?.name ?? ''
  s.history.push({ at: nowISO(db), by, action: 'Reopen requested by HRBP', comment: reason })
  db.pmsAdmins.forEach((a) => notify(db, 'N9', a, { employee: name, goal: `goal sheet (reopen requested: ${reason})` }, '/erp/tracker'))
  audit(db, by, 'Cycle Tracker', 'Requested reopen', `${name}: ${reason}`)
  return ok('Reopen request sent to the PMS Admin.')
}

/* ---------------- admin configuration (§5.7) ---------------- */
export type ConfigSection = keyof AdminConfig
export const CONFIG_LABEL: Record<ConfigSection, string> = {
  goalRules: 'Goal Rules', approval: 'Approval Workflow', checkins: 'Check-ins & Mid-year', reviewTemplate: 'Review Template',
  calibration: 'Calibration & Release', compensation: 'Compensation Link', notifications: 'Notifications & Templates', instructions: 'Instructions & Help',
}

export function saveConfigSection<K extends ConfigSection>(db: Db, key: K, value: AdminConfig[K], by: ID): Result {
  if (key === 'goalRules') {
    const e = ruleErrors({ rules: value } as Cycle)
    if (Object.keys(e).length) return fail(Object.values(e)[0]!)
  }
  const errs = key === 'reviewTemplate' ? reviewTemplateErrors(db, value as AdminConfig['reviewTemplate'])
    : key === 'calibration' ? calibrationErrors(value as AdminConfig['calibration'])
    : key === 'compensation' ? compSettingsErrors(value as AdminConfig['compensation']) : []
  if (errs.length) return fail(errs[0]!)
  db.config[key] = structuredClone(value)
  audit(db, by, 'Admin Configuration', `Saved ${CONFIG_LABEL[key]}`)
  return ok(`${CONFIG_LABEL[key]} saved. New cycles will use these defaults.`)
}

export function resetConfigSection(db: Db, key: ConfigSection, by: ID): Result {
  const d = defaultConfig()
  ;(db.config as Record<ConfigSection, unknown>)[key] = d[key]
  audit(db, by, 'Admin Configuration', `Reset ${CONFIG_LABEL[key]} to recommended defaults`)
  return ok(`${CONFIG_LABEL[key]} reset to the recommended defaults.`)
}

/* ---------------- personas & access (§5.3) ---------------- */
export function setPmsAdmins(db: Db, ids: ID[], by: ID): Result {
  if (!ids.length) return fail('At least one PMS Admin is required.')
  if (!ids.includes(by)) return fail('You cannot remove yourself. Ask another PMS Admin.')
  db.pmsAdmins = [...ids]
  audit(db, by, 'Personas & Access', 'Updated PMS Admins', ids.map((i) => db.employees.find((e) => e.id === i)?.name).join(', '))
  return ok('PMS Admins updated')
}

export function saveHrbp(db: Db, employeeId: ID, departments: string[], by: ID): Result {
  if (!employeeId) return fail('Choose an employee.')
  if (!departments.length) return fail('Map at least one department (or All).')
  const i = db.hrbps.findIndex((h) => h.employeeId === employeeId)
  if (i >= 0) db.hrbps[i] = { employeeId, departments }
  else db.hrbps.push({ employeeId, departments })
  audit(db, by, 'Personas & Access', 'Saved HRBP mapping', `${db.employees.find((e) => e.id === employeeId)?.name}: ${departments.join(', ')}`)
  return ok('HRBP mapping saved')
}

export function removeHrbp(db: Db, employeeId: ID, by: ID): Result {
  db.hrbps = db.hrbps.filter((h) => h.employeeId !== employeeId)
  audit(db, by, 'Personas & Access', 'Removed HRBP', db.employees.find((e) => e.id === employeeId)?.name)
  return ok('HRBP removed')
}

export function savePermissions(db: Db, m: PermissionMatrix, by: ID): Result {
  if (!m.PMS_ADMIN.PERSONAS.includes('edit')) return fail('PMS Admin must keep edit access to Personas & Access.')
  db.permissions = structuredClone(m)
  audit(db, by, 'Personas & Access', 'Updated permission matrix')
  return ok('Permissions saved')
}

export function saveL2Rule(db: Db, r: { id: ID; grades: string[]; departments: string[]; approver: 'SKIP_LEVEL' | 'HOD' | 'NAMED'; namedApproverId?: ID }, by: ID): Result {
  if (!r.grades.length && !r.departments.length) return fail('Pick at least one grade or department for the rule.')
  if (r.approver === 'NAMED' && !r.namedApproverId) return fail('Choose the named approver.')
  const i = db.l2Rules.findIndex((x) => x.id === r.id)
  if (i >= 0) db.l2Rules[i] = r
  else db.l2Rules.push({ ...r, id: uid('l2-') })
  audit(db, by, 'Personas & Access', 'Saved L2 rule')
  return ok('Second-level approver rule saved. It applies to sheets created after this change.')
}

export function deleteL2Rule(db: Db, id: ID, by: ID): Result {
  db.l2Rules = db.l2Rules.filter((x) => x.id !== id)
  audit(db, by, 'Personas & Access', 'Deleted L2 rule')
  return ok('Rule deleted')
}

export function setCbTeam(db: Db, ids: ID[], by: ID): Result {
  db.cbTeam = [...ids]
  audit(db, by, 'Personas & Access', 'Updated C&B team', ids.map((i) => db.employees.find((e) => e.id === i)?.name).join(', ') || 'none')
  return ok('C&B team updated')
}

export function setFinanceApprovers(db: Db, ids: ID[], by: ID): Result {
  db.financeApprovers = [...ids]
  audit(db, by, 'Personas & Access', 'Updated Finance / CHRO approvers', ids.map((i) => db.employees.find((e) => e.id === i)?.name).join(', ') || 'none')
  return ok('Finance / CHRO approvers updated')
}

/* ---------------- dashboard helpers ---------------- */
export function daysLeft(db: Db, end: string | null | undefined) {
  if (!end) return null
  const t = new Date(todayISO(db)), e = new Date(end)
  return Math.round((e.getTime() - t.getTime()) / 86400000)
}
