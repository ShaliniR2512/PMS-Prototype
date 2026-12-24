/* Convenience selectors over the shared DB and the session. */
import { useMemo } from 'react'
import { useDb } from './db'
import { useSession } from './session'
import type { Cycle, Db, Employee, PersonaKey } from '../domain/types'
import { todayISO } from '../domain/workflow'
import { isSuperAdmin, PRODUCT_OWNER } from '../domain/model'

export const useCurrentUser = (): Employee | undefined => {
  const id = useSession((s) => s.userId)
  const emp = useDb((d) => d.employees.find((e) => e.id === id))
  return isSuperAdmin(id) ? PRODUCT_OWNER : emp
}

export const useToday = () => useDb((d) => todayISO(d))

/** The cycle employees work in: the ACTIVE cycle, else the latest one. */
export const activeCycleOf = (db: Db): Cycle | undefined =>
  // Two cycles can be active at once (last year in review, this year in goal setting): take the latest.
  [...db.cycles].filter((c) => c.status === 'ACTIVE').sort((a, b) => b.startDate.localeCompare(a.startDate))[0] ??
  [...db.cycles].filter((c) => c.status !== 'ARCHIVED').sort((a, b) => b.startDate.localeCompare(a.startDate))[0]

export const useActiveCycle = () => useDb(activeCycleOf)

export function personasOf(db: Db, id: string): PersonaKey[] {
  const out: PersonaKey[] = []
  if (db.pmsAdmins.includes(id)) out.push('PMS_ADMIN')
  if (db.hrbps.some((h) => h.employeeId === id)) out.push('HRBP')
  if (db.cbTeam.includes(id)) out.push('CB')
  if (db.financeApprovers.includes(id)) out.push('FINANCE')
  out.push('EMPLOYEE')
  if (db.employees.some((e) => e.managerId === id)) out.push('MANAGER')
  if (db.sheets.some((s) => s.l2ApproverId === id) || db.reviews.some((r) => r.l2ReviewerId === id)) out.push('L2_APPROVER')
  return out
}

export const usePersonas = (id?: string | null) => {
  const db = useDb()
  return useMemo(() => (id ? personasOf(db, id) : []), [db, id])
}

export const PERSONA_LABEL: Record<PersonaKey, string> = {
  PMS_ADMIN: 'PMS Admin',
  HRBP: 'HRBP',
  CB: 'C&B',
  FINANCE: 'Finance / CHRO',
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  L2_APPROVER: 'L2 Approver',
}
