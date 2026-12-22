/* =====================================================================
   Shared PMS database: one Zustand store persisted to localStorage.
   - ERP and ESS read and write the same store, so data entered in one
     portal is immediately available in the other.
   - Cross-tab sync: other tabs rehydrate on the browser "storage" event,
     so ERP in one tab and ESS in another stay in step.
   - Schema version: on an incompatible change, bump SCHEMA_VERSION and
     the store is re-seeded (prototype policy), unless upgradeDb below
     knows how to bring the older version forward.
   ===================================================================== */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { produce } from 'immer'
import type { Db, GoalRules } from '../domain/types'
import { buildSeed, SCHEMA_VERSION } from '../domain/seed'
import type { Result } from '../domain/workflow'

export const DB_KEY = 'pms-db'

/** v3 → v4: goal cascading settings added; KPIs-per-goal and threshold/stretch settings removed. */
function upgradeDb(data: Db, version: number): Db | null {
  if (version !== 3) return null
  const fix = (r: GoalRules) => {
    const old = r as GoalRules & { kpisPerGoal?: number; thresholdStretch?: boolean }
    delete old.kpisPerGoal
    delete old.thresholdStretch
    r.allowCascading ??= false
    r.maxSubGoals ??= 3
  }
  fix(data.config.goalRules)
  data.cycles.forEach((c) => fix(c.rules))
  data.schemaVersion = SCHEMA_VERSION
  return data
}

export const useDb = create<Db>()(
  persist(() => buildSeed(), {
    name: DB_KEY,
    version: SCHEMA_VERSION,
    storage: createJSONStorage(() => localStorage),
    migrate: (persisted, version) => (version === SCHEMA_VERSION ? (persisted as Db) : upgradeDb(persisted as Db, version) ?? buildSeed()),
  }),
)

// dev only: lets the browser test scripts read the live store
if (import.meta.env.DEV) (window as unknown as { __pmsDb: typeof useDb }).__pmsDb = useDb

/** Apply a mutation (immer draft) to the DB. */
export function mutate(fn: (d: Db) => void) {
  useDb.setState((s) => produce(s, fn), true)
}

/** Run a workflow action that returns a Result; state is only committed when ok. */
export function run<R extends Result>(fn: (d: Db) => R): R {
  let out: R = { ok: false } as R
  useDb.setState((s) => {
    let committed = s
    const next = produce(s, (d) => {
      out = fn(d as Db)
    })
    if (out.ok) committed = next
    return committed
  }, true)
  return out
}

export function resetDb() {
  useDb.setState(buildSeed(), true)
}

export function exportDb() {
  return JSON.stringify(useDb.getState(), null, 2)
}

export function importDb(json: string) {
  const data = JSON.parse(json) as Db
  if (!data || !Array.isArray(data.employees) || !Array.isArray(data.cycles)) throw new Error('Not a PMS prototype export file.')
  const db = data.schemaVersion === SCHEMA_VERSION ? data : upgradeDb(data, data.schemaVersion)
  if (!db) throw new Error(`Export is schema v${data.schemaVersion}; this build expects v${SCHEMA_VERSION}.`)
  useDb.setState(db, true)
}

/* ---- cross-tab sync ---- */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY) void useDb.persist.rehydrate()
  })
}
