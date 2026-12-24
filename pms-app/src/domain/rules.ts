/* Business rules & validations (BRD sheet "Business Rules", R1-R18). Pure functions. */
import type { Cycle, Db, Goal, GoalCategory, LockableField, TargetDirection, Uom } from './types'
import { parseISO, sum } from './utils'

export interface Lookups {
  uoms: Uom[]
  directions: TargetDirection[]
  categories: GoalCategory[]
}

export const lookups = (db: Db): Lookups => ({ uoms: db.uoms, directions: db.directions, categories: db.categories })

export type GoalErrors = Partial<Record<keyof Goal | 'general', string>>

/** R5: target value must match the unit of measure */
export function targetFormatError(uom: Uom | undefined, value: string | undefined, label = 'Target'): string | undefined {
  if (!uom || value === undefined || String(value).trim() === '') return undefined
  const v = String(value).trim()
  switch (uom.dataType) {
    case 'NUMBER':
    case 'CURRENCY':
    case 'DURATION':
      return isNaN(Number(v.replace(/,/g, ''))) ? `${label} must be a number for ${uom.name}.` : undefined
    case 'PERCENT': {
      const n = Number(v.replace('%', ''))
      return isNaN(n) || n < 0 ? `${label} must be a percentage.` : undefined
    }
    case 'DATE':
      return parseISO(v) ? undefined : `${label} must be a date for deadline goals.`
    case 'MILESTONE': {
      const n = Number(v)
      return !Number.isInteger(n) || n < 1 ? `${label} must be the number of milestones (1 or more).` : undefined
    }
    case 'SCALE': {
      const n = Number(v), mn = uom.scaleMin ?? 1, mx = uom.scaleMax ?? 5
      return isNaN(n) || n < mn || n > mx ? `${label} must be between ${mn} and ${mx}.` : undefined
    }
    case 'BOOLEAN':
      return /^(yes|no)$/i.test(v) ? undefined : `${label} must be Yes or No.`
  }
  return undefined
}

/** R3, R4, R5, R6 and mandatory fields for one goal ("on save" checks). */
export function validateGoal(g: Partial<Goal>, cycle: Cycle, lk: Lookups): GoalErrors {
  const e: GoalErrors = {}
  const r = cycle.rules
  if (!g.title?.trim()) e.title = 'Title is required.'
  if (!g.description?.trim()) e.description = 'Description is required.'
  if (!g.categoryId) e.categoryId = 'Select a category.'
  const okr = cycle.model === 'OKR'
  // OKR: the goal itself is the KPI, so its title is the KPI name
  if (!okr && !g.kpi?.trim()) e.kpi = 'Add a KPI and target value to this goal.'
  if (okr && !g.objectiveId) e.objectiveId = 'Select the objective this KPI belongs to.'
  if (!g.uomId) e.uomId = 'Select a unit of measure.'
  if (!g.directionId) e.directionId = 'Select a target direction.'
  const uom = lk.uoms.find((u) => u.id === g.uomId)
  if (uom && g.directionId && !uom.allowedDirectionIds.includes(g.directionId))
    e.directionId = `This direction is not allowed for ${uom.name}.`
  if (r.targetMandatory && !String(g.target ?? '').trim()) e.target = 'Add a KPI and target value to this goal.'
  const tf = targetFormatError(uom, g.target)
  if (tf) e.target = tf
  const be = targetFormatError(uom, g.baseline, 'Baseline'); if (be) e.baseline = be
  if (r.weightageEnabled) {
    const w = Number(g.weight)
    if (isNaN(w) || w < r.minWeight || w > r.maxWeight) e.weight = `Weight must be between ${r.minWeight}% and ${r.maxWeight}%.`
  }
  if (!g.startDate || !g.endDate) e.startDate = 'Start and end dates are required.'
  else if (g.startDate < cycle.startDate || g.endDate > cycle.endDate)
    e.startDate = `Dates must fall within ${cycle.startDate.split('-').reverse().join('/')} - ${cycle.endDate.split('-').reverse().join('/')}.`
  else if (g.endDate < g.startDate) e.endDate = 'End date must be after start date.'
  if (r.alignment === 'MANDATORY' && !g.alignedToGoalId) e.alignedToGoalId = 'Align this goal to a parent goal.'
  const subs = g.subGoals ?? []
  if (r.allowCascading && subs.length > r.maxSubGoals) e.subGoals = `A goal can have at most ${r.maxSubGoals} sub-goal(s).`
  else if (subs.some((x) => !x.title.trim())) e.subGoals = 'Give every sub-goal a title.'
  else if (okr && subs.some((x) => !x.assigneeId)) e.subGoals = 'Assign every sub-goal to an employee.'
  else if (okr && r.targetMandatory && subs.some((x) => !String(x.target ?? '').trim())) e.subGoals = 'Give every sub-goal a target.'
  else if (g.startDate && g.endDate && subs.some((x) => x.dueDate && (x.dueDate < g.startDate! || x.dueDate > g.endDate!)))
    e.subGoals = 'Sub-goal due dates must fall within the goal\'s start and end dates.'
  return e
}

export interface SheetIssue { code: string; message: string; goalId?: string }

/** Full pre-submit validation (R1, R2, R4-R6, R10, category limits). */
export function validateSheet(goals: Goal[], cycle: Cycle, lk: Lookups): SheetIssue[] {
  const r = cycle.rules
  const issues: SheetIssue[] = []
  if (goals.length < r.minGoals || goals.length > r.maxGoals)
    issues.push({ code: 'R1', message: `You need between ${r.minGoals} and ${r.maxGoals} goals. You have ${goals.length}.` })
  if (r.weightageEnabled) {
    const tw = sum(goals.map((g) => g.weight))
    if (tw !== r.totalWeight) issues.push({ code: 'R2', message: `Total weight is ${tw}%. It must be ${r.totalWeight}%.` })
  }
  goals.forEach((g) => {
    if (g.needsConfirmation) issues.push({ code: 'R10', goalId: g.id, message: `Set a weight and confirm the target for '${g.title}'.` })
    const errs = validateGoal(g, cycle, lk)
    Object.values(errs).forEach((m) => m && issues.push({ code: 'R4', goalId: g.id, message: `${g.title}: ${m}` }))
  })
  if (r.categoryWeightLimits) {
    lk.categories.filter((c) => c.active).forEach((c) => {
      const w = sum(goals.filter((g) => g.categoryId === c.id).map((g) => g.weight))
      if (c.maxWeight !== undefined && c.maxWeight !== null && w > c.maxWeight)
        issues.push({ code: 'CAT', message: `${c.name} goals total ${w}%; the maximum is ${c.maxWeight}%.` })
      if (c.minWeight && w < c.minWeight && w > 0)
        issues.push({ code: 'CAT', message: `${c.name} goals total ${w}%; the minimum is ${c.minWeight}%.` })
    })
  }
  lk.categories.filter((c) => c.active && c.mandatory).forEach((c) => {
    if (!goals.some((g) => g.categoryId === c.id))
      issues.push({ code: 'CAT', message: `Add at least one ${c.name} goal.` })
  })
  return issues
}

/** Can the employee edit this field of the goal? */
export const canEditField = (g: Goal, f: LockableField) => !g.editable || g.editable.includes(f)

/** R8: can the employee delete this goal? */
export const canDelete = (g: Goal) =>
  !((g.source === 'ASSIGNED' && g.mandatory) || g.source === 'ORGANISATION')
