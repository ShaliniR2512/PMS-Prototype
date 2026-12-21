/* =====================================================================
   Shared PMS database: one Zustand store persisted to localStorage.
   - ERP and ESS read and write the same store, so data entered in one
     portal is immediately available in the other.
   - Cross-tab sync: other tabs rehydrate on the browser "storage" event,
     so ERP in one tab and ESS in another stay in step.
   - Schema version: on an incompatible change, bump SCHEMA_VERSION and
     the store is re-seeded (prototype policy).
   ===================================================================== */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { produce } from 'immer'
import type { Db } from '../domain/types'
import { buildSeed, SCHEMA_VERSION } from '../domain/seed'
import type { Result } from '../domain/workflow'

export const DB_KEY = 'pms-db'

export const useDb = create<Db>()(
  persist(() => buildSeed(), {
    name: DB_KEY,
    version: SCHEMA_VERSION,
    storage: createJSONStorage(() => localStorage),
    migrate: (persisted, version) => (version === SCHEMA_VERSION ? (persisted as Db) : buildSeed()),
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
  if (data.schemaVersion !== SCHEMA_VERSION) throw new Error(`Export is schema v${data.schemaVersion}; this build expects v${SCHEMA_VERSION}.`)
  useDb.setState(data, true)
}

/* ---- cross-tab sync ---- */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY) void useDb.persist.rehydrate()
  })
}
