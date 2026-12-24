/* OKR seed data: organisation objectives for OKR cycles, and existing goals placed under them by category. */
import type { Db, Objective } from './types'

const ORG_OBJECTIVES: (Objective & { categoryId: string })[] = [
  { id: 'obj-grow', categoryId: 'cat-business', title: 'Grow revenue profitably', description: 'Increase revenue and margin across our markets.' },
  { id: 'obj-customer', categoryId: 'cat-customer', title: 'Delight and retain our customers', description: 'Win new customers and keep the ones we have.' },
  { id: 'obj-ops', categoryId: 'cat-process', title: 'Run lean, reliable operations', description: 'Faster, cheaper and error-free delivery.' },
  { id: 'obj-people', categoryId: 'cat-people', title: 'Build an engaged, compliant team', description: 'Engaged people who meet every compliance requirement.' },
  { id: 'obj-skills', categoryId: 'cat-learning', title: 'Build the skills we need next', description: 'Certifications and capabilities for next year.' },
]

/** Gives every OKR cycle the organisation objectives (if it has none) and puts its goals under them by category. */
export function seedOkr(db: Db) {
  db.objectives ??= []
  db.cycles.forEach((c) => {
    c.orgObjectives ??= []
    if (c.model !== 'OKR') return
    if (!c.orgObjectives.length) c.orgObjectives = ORG_OBJECTIVES.map(({ categoryId: _c, ...o }) => ({ ...o }))
    const sheetIds = new Set(db.sheets.filter((s) => s.cycleId === c.id).map((s) => s.id))
    db.goals.forEach((g) => {
      if (!sheetIds.has(g.sheetId) || g.objectiveId) return
      const o = ORG_OBJECTIVES.find((x) => x.categoryId === g.categoryId && c.orgObjectives.some((y) => y.id === x.id)) ?? c.orgObjectives[0]
      if (o) g.objectiveId = o.id
    })
  })
}
