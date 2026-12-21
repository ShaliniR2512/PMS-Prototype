/* Re-creation of the app's components/common/StatusBadge.tsx (same DOM / classes). */
import type { SheetStatus } from '../../domain/types'

type Color = 'success' | 'danger' | 'warning' | 'info' | 'default' | 'purple' | 'teal' | 'orange'

const MAP: Record<string, Color> = {
  approved: 'success', completed: 'success', active: 'success', reviewed: 'success', released: 'success', acknowledged: 'success',
  closed: 'danger', rejected: 'danger', 'sent back': 'danger', overdue: 'danger', 'off track': 'danger',
  submitted: 'info', open: 'info', new: 'info', 'self submitted': 'info',
  pending: 'warning', 'pending approval': 'warning', 'pending l2': 'warning', 'in progress': 'warning', 'at risk': 'warning',
  draft: 'default', 'not started': 'default', inactive: 'default',
  'approved (edited)': 'teal', 'change requested': 'purple', 'on track': 'success',
}

export function StatusBadge({ status, color, icon }: { status: string; color?: Color; icon?: string }) {
  const c = color ?? MAP[status.toLowerCase()] ?? 'default'
  return (
    <span className={`custom-status status-${c}`}>
      {icon && <i className={`pi pi-${icon}`} />}
      {status}
    </span>
  )
}

export const SHEET_STATUS_LABEL: Record<SheetStatus, string> = {
  NOT_STARTED: 'Not Started',
  DRAFT: 'Draft',
  PENDING_APPROVAL: 'Pending Approval',
  PENDING_L2: 'Pending L2',
  SENT_BACK: 'Sent Back',
  APPROVED: 'Approved',
  APPROVED_EDITED: 'Approved (Edited)',
  CHANGE_REQUESTED: 'Change Requested',
}

export const SheetStatusBadge = ({ status }: { status: SheetStatus }) => <StatusBadge status={SHEET_STATUS_LABEL[status]} />
