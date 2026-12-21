/* Prototype tools drawer: switch persona/portal, simulated date, reset/export/import data. */
import { useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sidebar } from 'primereact/sidebar'
import { useDb, mutate, resetDb, exportDb, importDb } from '../../store/db'
import { useSession, type Portal } from '../../store/session'
import { personasOf, PERSONA_LABEL } from '../../store/hooks'
import { DateField, SelectField } from '../components/Fields'
import { confirmDialog, toast } from '../components/feedback'
import { toISO } from '../../domain/utils'

export function DevPanel({ open, onOpen }: { open: boolean; onOpen: (v: boolean) => void }) {
  const nav = useNavigate()
  const db = useDb()
  const { portal, userId, signIn } = useSession()
  const fileRef = useRef<HTMLInputElement>(null)

  const options = useMemo(() => {
    const list = portal === 'ERP'
      ? db.employees.filter((e) => db.pmsAdmins.includes(e.id) || db.hrbps.some((h) => h.employeeId === e.id))
      : db.employees
    return list.map((e) => ({
      value: e.id,
      label: `${e.name} - ${personasOf(db, e.id).filter((p) => p !== 'EMPLOYEE').map((p) => PERSONA_LABEL[p]).join(', ') || 'Employee'}`,
    }))
  }, [db, portal])

  const go = (p: Portal, id: string) => {
    signIn(p, id)
    onOpen(false)
    nav(p === 'ERP' ? '/erp/dashboard' : '/ess/my-goals')
  }

  const download = () => {
    const blob = new Blob([exportDb()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `pms-prototype-data-${toISO(new Date())}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <button type="button" className="pms-dev-fab" title="Prototype tools" onClick={() => onOpen(true)}>
        <i className="pi pi-sliders-h" />
      </button>
      <Sidebar visible={open} position="right" onHide={() => onOpen(false)} className="pms-dev" header={<b>Prototype tools</b>} style={{ width: 380 }}>
        <p className="pms-hint mb-3">These controls exist only in the prototype. Data is stored in this browser (localStorage) and shared by every open tab, so you can keep ERP in one tab and ESS in another.</p>

        <h6 className="pms-dev__h">Persona</h6>
        <SelectField label={`Act as (${portal ?? '-'})`} value={userId} options={options} filter onChange={(v) => portal && go(portal, v)} />
        <div className="d-flex gap-2 mt-2 flex-wrap">
          <button className="btn-outline-secondary px-3 py-1" onClick={() => { onOpen(false); nav('/') }}>
            <i className="pi pi-th-large me-1" /> Portal & persona picker
          </button>
          <button className="btn-outline-secondary px-3 py-1" onClick={() => window.open(`${location.pathname}#/?portal=${portal === 'ERP' ? 'ESS' : 'ERP'}`, '_blank')}>
            <i className="pi pi-external-link me-1" /> Open {portal === 'ERP' ? 'ESS' : 'ERP'} in new tab
          </button>
        </div>

        <h6 className="pms-dev__h">Simulated date</h6>
        <DateField
          label="Today is"
          value={db.simToday ?? toISO(new Date())}
          hint={db.simToday ? 'Simulated. Windows, deadlines and timestamps use this date.' : 'Using the real date.'}
          onChange={(v) => mutate((d) => { d.simToday = v || null })}
        />
        {db.simToday && (
          <button className="pms-link-btn mt-1" onClick={() => mutate((d) => { d.simToday = null })}>Use the real date</button>
        )}

        <h6 className="pms-dev__h">Data</h6>
        <div className="d-flex flex-column gap-2">
          <button className="btn-outline-secondary px-3 py-1 text-start" onClick={download}><i className="pi pi-download me-2" />Export data (JSON)</button>
          <button className="btn-outline-secondary px-3 py-1 text-start" onClick={() => fileRef.current?.click()}><i className="pi pi-upload me-2" />Import data (JSON)</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return
            try { importDb(await f.text()); toast.success('Data imported') } catch (err) { toast.error('Import failed', (err as Error).message) }
            e.target.value = ''
          }} />
          <button className="btn-outline-secondary px-3 py-1 text-start pms-danger-outline" onClick={() => confirmDialog({
            title: 'Reset demo data?',
            message: 'All changes made in ERP and ESS are replaced with the original seed data.',
            confirmLabel: 'Reset',
            onAccept: () => { resetDb(); toast.success('Demo data reset') },
          })}><i className="pi pi-refresh me-2" />Reset to seed data</button>
        </div>
      </Sidebar>
    </>
  )
}
