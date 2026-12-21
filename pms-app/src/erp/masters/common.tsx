/* Shared behaviour of the four masters (§5.6): status toggle and delete with in-use protection. */
import { run } from '../../store/db'
import { deleteMaster, masterUsage, toggleMaster, type MasterKind } from '../../domain/admin'
import { confirmDialog, toast } from '../../shared/components/feedback'
import type { Db } from '../../domain/types'
import { StatusPill } from '../ui/kit'

export function useMasterActions(kind: MasterKind, me: string) {
  return {
    toggle: (id: string, name: string, active: boolean) =>
      confirmDialog({
        title: active ? 'Deactivate?' : 'Activate?',
        tone: active ? 'warning' : 'primary',
        confirmLabel: 'Yes',
        message: active
          ? <>Deactivate <span className="delete-message-name-code">"{name}"</span>? It stays on existing goals but cannot be picked for new ones.</>
          : <>Activate <span className="delete-message-name-code">"{name}"</span>? It becomes available for new goals.</>,
        onAccept: () => toast.result(run((d) => toggleMaster(d, kind, id, me)), 'Status updated'),
      }),
    remove: (id: string, name: string) =>
      confirmDialog({
        title: 'Confirm Deletion',
        message: <>Are you sure you want to delete <span className="delete-message-name-code">"{name}"</span>?</>,
        onAccept: () => toast.result(run((d) => deleteMaster(d, kind, id, me))),
      }),
  }
}

/** Clickable Active / Inactive pill (the app's clickable StatusBadge). */
export function StatusToggle({ active, onClick, disabled }: { active: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="pms-erp-pill-btn" disabled={disabled} title={disabled ? 'No edit permission' : active ? 'Click to deactivate' : 'Click to activate'} onClick={onClick}>
      <StatusPill text={active ? 'Active' : 'Inactive'} color={active ? 'success' : 'danger'} />
    </button>
  )
}

export function UsageCell({ db, kind, id, system }: { db: Db; kind: MasterKind; id: string; system?: boolean }) {
  const u = masterUsage(db, kind, id)
  return (
    <span className="pms-erp-usage" title={u.join(', ') || 'Not used yet'}>
      {system && <span className="pms-erp-tag">System default</span>}
      {u.length ? u.join(' · ') : <span className="text-muted">Not used</span>}
    </span>
  )
}
