/* =====================================================================
   AppDialog: the only dialog component PMS screens should use.

   Why: the app's compiled CSS has a global rule
     .p-dialog .p-dialog-content { padding: 0 0 2rem }  (+ padding-bottom:0 !important)
   which removes the body padding of every PrimeReact Dialog. The real
   app works around it per screen (e.g. "p-dialog-content p-3" or a
   screen-specific class such as approval-popup-dialog). AppDialog does
   it once, through the scoped .pms-dialog class in public/pms.css, so
   header, body and footer padding are always consistent.
   ===================================================================== */
import type { ReactNode } from 'react'
import { Dialog } from 'primereact/dialog'

const SIZES = { sm: 'min(480px, 95vw)', md: 'min(600px, 95vw)', lg: 'min(820px, 96vw)', xl: 'min(1100px, 96vw)' }

export function AppDialog({ open, onClose, header, footer, size = 'md', className, children, dismissable = true }: {
  open: boolean
  onClose: () => void
  header: ReactNode
  /** action buttons, right-aligned (primary action last) */
  footer?: ReactNode
  size?: keyof typeof SIZES
  className?: string
  children: ReactNode
  dismissable?: boolean
}) {
  return (
    <Dialog
      visible={open}
      onHide={onClose}
      header={header}
      footer={footer ? <div className="pms-dialog__actions">{footer}</div> : undefined}
      className={`pms-dialog ${className ?? ''}`}
      style={{ width: SIZES[size] }}
      dismissableMask={dismissable}
      draggable={false}
      resizable={false}
      blockScroll
    >
      {children}
    </Dialog>
  )
}
