/* ERP screen context: shared DB, signed-in admin, permission checks, HRBP population. */
import { useMemo } from 'react'
import { useDb } from '../store/db'
import { useCurrentUser } from '../store/hooks'
import { can as canDo, erpPersonaOf, populationOf } from '../domain/admin'
import type { CompStatus, Employee, PermAction, PermFeature, ReviewStatus, SheetStatus } from '../domain/types'
import type { BadgeKind } from './ui/kit'

export function useErp() {
  const db = useDb()
  const me = useCurrentUser()!
  return useMemo(() => {
    const population = populationOf(db, me?.id)
    return {
      db,
      me,
      persona: erpPersonaOf(db, me?.id),
      can: (f: PermFeature, a: PermAction = 'view') => canDo(db, me?.id, f, a),
      population,
      /** employee is inside the signed-in user's population (HRBP scope) */
      inScope: (e?: Employee) => !!e && (!population || population.includes(e.department)),
    }
  }, [db, me])
}

export const NO_PERM = 'You do not have permission for this action. Ask a PMS Admin (Personas & Access).'

export const SHEET_BADGE: Record<SheetStatus, [string, BadgeKind]> = {
  NOT_STARTED: ['Not Started', 'draft'],
  DRAFT: ['Draft', 'draft'],
  PENDING_APPROVAL: ['Pending Approval', 'pending'],
  PENDING_L2: ['Pending L2', 'pending'],
  SENT_BACK: ['Sent Back', 'revert'],
  APPROVED: ['Approved', 'approved'],
  APPROVED_EDITED: ['Approved (Edited)', 'completed'],
  CHANGE_REQUESTED: ['Change Requested', 'inprogress'],
}

export const REVIEW_BADGE: Record<ReviewStatus, BadgeKind> = {
  NOT_STARTED: 'draft', SELF_IN_PROGRESS: 'inprogress', SELF_SUBMITTED: 'pending', MANAGER_IN_PROGRESS: 'inprogress',
  MANAGER_SUBMITTED: 'pending', PENDING_L2: 'pending', IN_CALIBRATION: 'exceptional', CALIBRATED: 'exceptional',
  RELEASED: 'completed', DISCUSSED: 'completed', ACKNOWLEDGED: 'approved', APPEALED: 'revert', APPEAL_RESOLVED: 'approved', CLOSED: 'resigned',
}
export const COMP_BADGE: Record<CompStatus, BadgeKind> = {
  NOT_STARTED: 'draft', MANAGER_IN_PROGRESS: 'inprogress', MANAGER_SUBMITTED: 'pending', PENDING_APPROVAL: 'pending', SENT_BACK: 'revert',
  APPROVED: 'approved', FINALISED: 'completed', LETTER_ISSUED: 'completed', SENT_TO_PAYROLL: 'approved',
}
