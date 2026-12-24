/* =====================================================================
   PMS model (goal-setting approach) and the Product Owner (super admin).
   - One model for the whole company, set by the Product Owner only.
   - Each cycle copies the company model when it is created and keeps it,
     so a later change applies to upcoming (draft) cycles only and never
     to cycles that are running or completed.
   - Goal setting differs by model; check-ins, review and compensation
     are common to all models.
   ===================================================================== */
import type { Db, Employee, ID, PmsModel } from './types'
import { audit } from './admin'
import { nowISO, type Result } from './workflow'

export const PRODUCT_OWNER_ID = 'PO'

/** The Product Owner is the product vendor's user, not an employee of the client, so is kept out of db.employees. */
export const PRODUCT_OWNER: Employee = {
  id: PRODUCT_OWNER_ID, code: 'PO', name: 'Product Owner', designation: 'Super Admin', department: 'Product',
  businessUnit: '-', legalEntity: '-', location: '-', grade: '-', gradeBand: '-', jobFamily: '-',
  employeeType: 'Permanent', doj: '2020-01-01', managerId: null, email: 'product.owner@example.com',
}

export const isSuperAdmin = (userId: ID | null | undefined) => userId === PRODUCT_OWNER_ID

export const MODEL_INFO: Record<PmsModel, { label: string; short: string; summary: string; structure: string[] }> = {
  OKR: {
    label: 'OKR', short: 'OKR',
    summary: 'Objectives and Key Results. Qualitative objectives, each measured by a few key results scored by % progress.',
    structure: ['Objective', 'Key results under each objective', 'Progress scored as %'],
  },
  MPCP: {
    label: 'TQM (MPCP)', short: 'MPCP',
    summary: 'Managing Points and Checking Points. Result measures (managing points) with the process measures (checking points) that drive them.',
    structure: ['Managing points (results)', 'Checking points (process measures) under each', 'TQM-based review of both'],
  },
  BSC: {
    label: 'Balanced Scorecard', short: 'BSC',
    summary: 'Goals grouped under the four perspectives, each perspective carrying its own weight.',
    structure: ['Financial', 'Customer', 'Internal Process', 'Learning & Growth', 'Weight per perspective'],
  },
}

/** Product Owner changes the company model. Draft cycles follow; launched and completed cycles keep theirs. */
export function setPmsModel(db: Db, model: PmsModel, by: ID): Result {
  if (!isSuperAdmin(by)) return { ok: false, message: 'Only the Product Owner can change the PMS model.' }
  const from = db.pmsModel.model
  if (from === model) return { ok: false, message: `${MODEL_INFO[model].label} is already the PMS model.` }
  db.pmsModel = { model, updatedOn: nowISO(db), updatedBy: by }
  const drafts = db.cycles.filter((c) => c.status === 'DRAFT')
  drafts.forEach((c) => { c.model = model })
  audit(db, by, 'PMS Model', 'Changed PMS model', `${MODEL_INFO[from].label} → ${MODEL_INFO[model].label}; ${drafts.length} draft cycle(s) updated`)
  return {
    ok: true,
    message: `PMS model set to ${MODEL_INFO[model].label}.${drafts.length ? ` ${drafts.length} draft cycle(s) switched.` : ''} Launched and completed cycles keep their model.`,
  }
}
