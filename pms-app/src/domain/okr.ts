/* =====================================================================
   OKR goal setting (PMS model 'OKR').
   - Each goal is a KPI (key result) under an objective. Objectives come
     from the organisation (on the cycle), the employee, or their manager.
   - Sub-goals sit under a KPI and are assigned to an employee. One for
     another employee becomes a KPI on that employee's sheet (cascade;
     kept in step by syncCascade in workflow.ts).
   - A KPI with sub-goals takes its progress from them.
   Screens say "KPI", not "Key Result" (only model set-up and headings do).
   ===================================================================== */
import type { CheckinEntry, Cycle, Db, Employee, Goal, ID, Objective } from './types'
import { achievementPct } from './scoring'
import { nowISO, type Result } from './workflow'
import { round, uid } from './utils'

export const isOkr = (c?: Pick<Cycle, 'model'> | null) => c?.model === 'OKR'

export type ObjectiveKind = 'ORG' | 'MINE' | 'MANAGER' | 'OTHER'
export interface ObjectiveRef extends Objective { kind: ObjectiveKind; ownerId?: ID }
export const OBJECTIVE_KIND_LABEL: Record<ObjectiveKind, string> = { ORG: 'Organisation', MINE: 'Mine', MANAGER: "Manager's", OTHER: 'Cascaded' }

/** Any objective of the cycle by id, with its kind as seen by `viewer`. */
export function findObjective(db: Db, cycle: Cycle, id: ID | undefined, viewer?: Employee): ObjectiveRef | undefined {
  if (!id) return undefined
  const org = cycle.orgObjectives.find((o) => o.id === id)
  if (org) return { ...org, kind: 'ORG' }
  const own = db.objectives.find((o) => o.id === id && o.cycleId === cycle.id)
  if (!own) return undefined
  const kind: ObjectiveKind = own.ownerId === viewer?.id ? 'MINE' : own.ownerId === viewer?.managerId ? 'MANAGER' : 'OTHER'
  return { id: own.id, title: own.title, description: own.description, ownerId: own.ownerId, kind }
}

/** Objectives `me` can pick for a KPI: organisation, own, manager's, and any already used on their sheet. */
export function objectiveOptions(db: Db, cycle: Cycle, me: Employee, sheetGoals: Goal[]): ObjectiveRef[] {
  const ids = new Set<ID>()
  const out: ObjectiveRef[] = []
  const add = (id: ID) => {
    if (ids.has(id)) return
    const o = findObjective(db, cycle, id, me)
    if (o) { ids.add(id); out.push(o) }
  }
  cycle.orgObjectives.forEach((o) => add(o.id))
  db.objectives.filter((o) => o.cycleId === cycle.id && (o.ownerId === me.id || o.ownerId === me.managerId)).forEach((o) => add(o.id))
  sheetGoals.forEach((g) => g.objectiveId && add(g.objectiveId))
  return out
}

/** Employee creates an objective of their own (or gets back their existing one with the same title). */
export function addObjective(db: Db, cycleId: ID, ownerId: ID, title: string): Result & { id?: ID } {
  const t = title.trim()
  if (!t) return { ok: false, message: 'Enter the objective.' }
  const dup = db.objectives.find((o) => o.cycleId === cycleId && o.ownerId === ownerId && o.title.trim().toLowerCase() === t.toLowerCase())
  if (dup) return { ok: true, id: dup.id }
  const id = uid('obj')
  db.objectives.push({ id, cycleId, ownerId, title: t, createdOn: nowISO(db) })
  return { ok: true, id }
}

/* ---------------- progress ---------------- */
const entryAt = (c: { submittedOn?: string; reviewedOn?: string }) => c.submittedOn ?? c.reviewedOn ?? ''

/** Most recent check-in entry for a KPI. */
export function latestEntry(db: Db, goalId: ID): CheckinEntry | undefined {
  return db.checkins
    .filter((c) => c.entries.some((e) => e.goalId === goalId))
    .sort((a, b) => entryAt(b).localeCompare(entryAt(a)))[0]
    ?.entries.find((e) => e.goalId === goalId)
}

/** Latest actual of a KPI: the year-end review's actual, else the latest check-in's. */
export function latestActual(db: Db, goalId: ID): string | undefined {
  const rv = db.reviews.flatMap((r) => r.goals).find((g) => g.goalId === goalId && String(g.actual ?? '').trim())
  return rv?.actual ?? latestEntry(db, goalId)?.actual
}

/**
 * Progress % of a KPI. With sub-goals it is their average: a cascaded sub-goal counts its KPI's
 * progress on the assignee's sheet, the owner's own sub-goals count the % entered at check-in
 * (not yet entered = 0). Without sub-goals it is achievement vs target from `actual`.
 */
export function goalPct(db: Db, g: Goal, actual: string | undefined, cap = 120, subProgress?: Record<ID, number>, depth = 0): number | null {
  const subs = g.subGoals ?? []
  if (subs.length && depth < 6) {
    const own = subProgress ?? latestEntry(db, g.id)?.subProgress
    const vals = subs.map((s) => {
      if (s.linkedGoalId) {
        const linked = db.goals.find((x) => x.id === s.linkedGoalId)
        return linked ? goalPct(db, linked, latestActual(db, linked.id), cap, undefined, depth + 1) : null
      }
      return own?.[s.id] ?? null
    })
    if (vals.every((v) => v === null)) return null
    return round(vals.reduce<number>((a, v) => a + (v ?? 0), 0) / subs.length, 1)
  }
  const uom = db.uoms.find((u) => u.id === g.uomId)
  const dir = db.directions.find((d) => d.id === g.directionId)
  return achievementPct(g.target, actual, uom, dir, cap)
}

/** KPIs grouped by objective, in first-seen order; KPIs without one come last. */
export function groupByObjective(db: Db, cycle: Cycle, goals: Goal[], viewer?: Employee) {
  const groups: { objective?: ObjectiveRef; key: string; goals: Goal[] }[] = []
  goals.forEach((g) => {
    const key = g.objectiveId ?? '__none'
    let grp = groups.find((x) => x.key === key)
    if (!grp) { grp = { key, objective: findObjective(db, cycle, g.objectiveId, viewer), goals: [] }; groups.push(grp) }
    grp.goals.push(g)
  })
  return groups.sort((a, b) => Number(a.key === '__none') - Number(b.key === '__none'))
}
