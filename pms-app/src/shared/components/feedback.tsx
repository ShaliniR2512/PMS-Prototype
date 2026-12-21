/* =====================================================================
   Global toast + the app's ConfirmationDialogue (delete-confirmation-dialog DOM).
   Usage anywhere: toast.success('Saved'), confirmDialog({ title, message, onAccept })
   ===================================================================== */
import { useRef, useEffect, useState, type ReactNode } from 'react'
import { Toast } from 'primereact/toast'
import { Dialog } from 'primereact/dialog'
import { ConfirmDialog } from 'primereact/confirmdialog'
import { useSession } from '../../store/session'
import { create } from 'zustand'
import type { Result } from '../../domain/workflow'

/* ---------- toast ---------- */
let toastRef: Toast | null = null
type Sev = 'success' | 'info' | 'warn' | 'error'
const show = (severity: Sev, summary: string, detail?: string, life = 3500) => toastRef?.show({ severity, summary, detail, life })
export const toast = {
  success: (s: string, d?: string) => show('success', s, d),
  info: (s: string, d?: string) => show('info', s, d),
  warn: (s: string, d?: string) => show('warn', s, d),
  error: (s: string, d?: string) => show('error', s, d, 5000),
  /** show the outcome of a workflow Result */
  result: (r: Result, okTitle = 'Done') => {
    if (r.ok) show('success', okTitle, r.message)
    else show('error', r.message ?? 'Action failed', r.issues?.slice(0, 3).map((i) => i.message).join(' · '), 6000)
  },
}

/* ---------- confirm ---------- */
interface ConfirmOpts {
  title: string
  message: ReactNode
  confirmLabel?: string
  tone?: 'warning' | 'primary'
  onAccept: () => void
}
const useConfirm = create<{ opts: ConfirmOpts | null; set: (o: ConfirmOpts | null) => void }>((set) => ({ opts: null, set: (opts) => set({ opts }) }))
export const confirmDialog = (o: ConfirmOpts) => useConfirm.getState().set(o)

export function FeedbackHost() {
  const ref = useRef<Toast>(null)
  useEffect(() => { toastRef = ref.current })
  const { opts, set } = useConfirm()
  const [busy, setBusy] = useState(false)
  const portal = useSession((x) => x.portal)
  if (portal === 'ERP') {
    // ERP: the admin-web ConfirmDialog (p-confirm-dialog, "Confirm Deletion" style)
    return (
      <>
        <Toast ref={ref} position="top-right" />
        <ConfirmDialog
          visible={!!opts}
          onHide={() => set(null)}
          header={opts?.title}
          message={<span>{opts?.message}</span>}
          icon={`pi ${opts?.tone === 'primary' ? 'pi-question-circle' : 'pi-exclamation-triangle'}`}
          acceptLabel={opts?.confirmLabel ?? 'Yes'}
          rejectLabel="No"
          acceptIcon="pi pi-check"
          rejectIcon="pi pi-times"
          acceptClassName={opts?.tone === 'primary' ? '' : 'p-button-danger'}
          rejectClassName="p-button-text"
          style={{ maxWidth: 520 }}
          accept={() => opts?.onAccept()}
        />
      </>
    )
  }
  return (
    <>
      <Toast ref={ref} position="top-right" />
      <Dialog
        visible={!!opts}
        onHide={() => set(null)}
        showHeader={false}
        className="delete-confirmation-dialog"
        style={{ width: 340, borderRadius: 16 }}
        dismissableMask
      >
        {opts && (
          <div className="delete-dialog-content">
            <div className="delete-icon-container" style={opts.tone === 'primary' ? { background: '#E6F7F7' } : undefined}>
              {opts.tone === 'primary' ? (
                <i className="pi pi-question-circle" style={{ fontSize: 28, color: '#008B8B' }} />
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="delete-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
              )}
            </div>
            <h3 className="delete-title">{opts.title}</h3>
            <div className="delete-message">{opts.message}</div>
            <div className="delete-actions mb-3">
              <button className="cancel-button" onClick={() => set(null)}>Cancel</button>
              <button
                className="confirm-button"
                disabled={busy}
                onClick={() => { setBusy(true); try { opts.onAccept() } finally { setBusy(false); set(null) } }}
              >
                {opts.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  )
}
