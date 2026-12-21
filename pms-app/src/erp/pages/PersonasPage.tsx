/* ERP › Personas & Access (§5.3): persona list, permission matrix, user mapping, L2 rules. */
import { useMemo, useState } from 'react'
import { TabView, TabPanel } from 'primereact/tabview'
import { run } from '../../store/db'
import {
  defaultPermissions, deleteL2Rule, PERM_ACTIONS, PERM_FEATURES, removeHrbp, saveHrbp, saveL2Rule, savePermissions, setCbTeam, setFinanceApprovers, setPmsAdmins,
} from '../../domain/admin'
import type { ErpPersona, L2Rule, PermAction, PermissionMatrix } from '../../domain/types'
import { personasOf } from '../../store/hooks'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { Badge, Card, ErpModal, FormButtons, Grid, Guide, MultiSelectField, PageHeader, PrimaryBtn, Radios, RowActions, Select, Tip, type Col } from '../ui/kit'
import { AuditList } from '../config/ConfigPage'

const PERSONAS = [
  { key: 'PMS_ADMIN', name: 'PMS Admin', portal: 'ERP', desc: 'Full configuration; view all sheets; launch / close phases; reopen; change approver; bulk remind.' },
  { key: 'HRBP', name: 'HR Business Partner', portal: 'ERP (Admin-lite)', desc: 'Cycle tracker and review tracker for their population; reminders; request reopen; facilitates calibration; resolves appeals with the HOD.' },
  { key: 'CB', name: 'C&B Team', portal: 'ERP', desc: 'Compensation set-up (bands, matrix, budgets); loads ratings; approves recommendations; finalises; issues letters; sends to payroll.' },
  { key: 'FINANCE', name: 'Finance / CHRO Approver', portal: 'ERP', desc: 'Approves compensation exceptions: merit outside the guideline, promotion exceptions and over-budget business units.' },
  { key: 'EMPLOYEE', name: 'Employee', portal: 'ESS', desc: 'Create and edit own goals in Draft / Sent Back; submit; share; check-in; self-assessment.' },
  { key: 'MANAGER', name: 'Manager', portal: 'ESS', desc: 'Assign / suggest goals; approve, send back, edit & approve; check-in comments; manager rating.' },
  { key: 'L2_APPROVER', name: 'Second-level Approver', portal: 'ESS', desc: 'Approve / send back at level 2, when Approval levels = 2.' },
] as const

export function PersonasPage() {
  const { db, can } = useErp()
  const [tab, setTab] = useState(0)
  const ro = !can('PERSONAS', 'edit')
  const counts = useMemo(() => {
    const c: Record<string, number> = { PMS_ADMIN: db.pmsAdmins.length, HRBP: db.hrbps.length, CB: db.cbTeam.length, FINANCE: db.financeApprovers.length, EMPLOYEE: 0, MANAGER: 0, L2_APPROVER: 0 }
    db.employees.forEach((e) => personasOf(db, e.id).forEach((p) => { if (!['PMS_ADMIN', 'HRBP', 'CB', 'FINANCE'].includes(p)) c[p] = (c[p] ?? 0) + 1 }))
    return c
  }, [db])

  return (
    <div className="pms-master">
      <PageHeader title="Personas & Access" crumbs={['Personas & Access']} />
      <Guide title="Who plays which PMS role">
        Employees and Managers come from Core HR reporting lines; you don't need to map them here. Map PMS Admins, HR Business Partners, the C&B team and Finance / CHRO approvers, set what each ERP persona may do, and define who approves at level 2.
      </Guide>
      {ro && <Guide tone="warn" title="Read only">{NO_PERM}</Guide>}
      <div className="pms-erp-tabs goal-list-tab mt-0">
        <TabView activeIndex={tab} onTabChange={(e) => setTab(e.index)}>
          <TabPanel header="Personas">
            <div className="pms-erp-tabpanel">
              <Grid rows={PERSONAS.map((p) => ({ ...p, id: p.key, users: counts[p.key] ?? 0 }))} title="Personas" cols={[
                { field: 'name', header: 'Persona', body: (p) => <b>{p.name}</b> },
                { field: 'desc', header: 'Description' },
                { field: 'portal', header: 'Portal' },
                { header: 'Users Mapped', body: (p) => <>{p.users} {['EMPLOYEE', 'MANAGER', 'L2_APPROVER'].includes(p.key) && <small className="text-muted">(from Core HR)</small>}</> },
                { header: 'Status', body: () => <Badge text="Active" kind="approved" /> },
                { header: 'Actions', body: (p) => ['PMS_ADMIN', 'HRBP', 'CB', 'FINANCE'].includes(p.key) ? <button type="button" className="pms-erp-link" onClick={() => setTab(2)}>Map users</button> : p.key === 'L2_APPROVER' ? <button type="button" className="pms-erp-link" onClick={() => setTab(3)}>Rules</button> : <span className="text-muted small">Derived</span> },
              ]} />
            </div>
          </TabPanel>
          <TabPanel header="Permission Matrix"><div className="pms-erp-tabpanel"><MatrixTab ro={ro} /></div></TabPanel>
          <TabPanel header="User Mapping"><div className="pms-erp-tabpanel"><MappingTab ro={ro} /></div></TabPanel>
          <TabPanel header="Second-level Approver"><div className="pms-erp-tabpanel"><L2Tab ro={ro} /></div></TabPanel>
          <TabPanel header="Audit"><div className="pms-erp-tabpanel"><AuditList area="Personas & Access" /></div></TabPanel>
        </TabView>
      </div>
    </div>
  )
}

function MatrixTab({ ro }: { ro: boolean }) {
  const { db, me } = useErp()
  const [m, setM] = useState<PermissionMatrix>(() => structuredClone(db.permissions))
  const [who, setWho] = useState<ErpPersona>('HRBP')
  const dirty = JSON.stringify(m) !== JSON.stringify(db.permissions)
  const toggle = (f: (typeof PERM_FEATURES)[number]['key'], a: PermAction, v: boolean) => setM((x) => {
    const n = structuredClone(x)
    let list = n[who][f]
    list = v ? [...new Set([...list, a, ...(a !== 'view' ? ['view' as const] : [])])] : list.filter((y) => y !== a && (a !== 'view'))
    if (a === 'view' && !v) list = []
    n[who][f] = list
    return n
  })
  return (
    <>
      <div className="d-flex align-items-center gap-3 mb-3">
        <Radios label="Persona" value={who} onChange={setWho} options={[{ value: 'PMS_ADMIN', label: 'PMS Admin' }, { value: 'HRBP', label: 'HR Business Partner' }, { value: 'CB', label: 'C&B Team' }, { value: 'FINANCE', label: 'Finance / CHRO' }]} />
        <small className="pms-erp-hint ms-auto">Ticking any action also grants View. Removing View removes everything.</small>
      </div>
      <table className="table pms-erp-matrix">
        <thead><tr><th>Feature</th>{PERM_ACTIONS.map((a) => <th key={a} className="text-center text-capitalize">{a}</th>)}</tr></thead>
        <tbody>
          {PERM_FEATURES.map((f) => (
            <tr key={f.key}>
              <td><b>{f.label}</b><Tip text={f.hint} /></td>
              {PERM_ACTIONS.map((a) => (
                <td key={a} className="text-center">
                  <input type="checkbox" className="form-check-input" aria-label={`${f.label} ${a}`} checked={m[who][f.key].includes(a)} disabled={ro || (who === 'PMS_ADMIN' && f.key === 'PERSONAS')}
                    onChange={(e) => toggle(f.key, a, e.target.checked)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!ro && (
        <FormButtons
          extra={<button type="button" className="btn pms-erp-outline" onClick={() => setM(defaultPermissions())}><i className="pi pi-refresh me-1" /> BRD defaults</button>}
          secondary={dirty ? 'Discard' : null} onSecondary={() => setM(structuredClone(db.permissions))}
          primary="Save permissions" disabled={!dirty} reason="No changes to save."
          onPrimary={() => toast.result(run((d) => savePermissions(d, m, me.id)))} />
      )}
    </>
  )
}

function MappingTab({ ro }: { ro: boolean }) {
  const { db, me } = useErp()
  const [admins, setAdmins] = useState<string[]>(db.pmsAdmins)
  const [cb, setCb] = useState<string[]>(db.cbTeam)
  const [fin, setFin] = useState<string[]>(db.financeApprovers)
  const [hrbp, setHrbp] = useState<{ employeeId: string; departments: string[]; isNew: boolean } | null>(null)
  const depts = [...new Set(db.employees.map((e) => e.department))].sort()
  const empOpts = db.employees.map((e) => ({ value: e.id, label: `${e.name} · ${e.designation}` }))
  const rows = db.hrbps.map((h) => ({ id: h.employeeId, name: db.employees.find((e) => e.id === h.employeeId)?.name ?? h.employeeId, pop: h.departments.includes('*') ? 'All departments' : h.departments.join(', '), h }))
  type Row = (typeof rows)[number]
  const cols: Col<Row>[] = [
    { field: 'name', header: 'HR Business Partner' },
    { field: 'pop', header: 'Population (departments)' },
    { header: 'Actions', body: (r) => <RowActions canEdit={!ro} canDelete={!ro} onEdit={() => setHrbp({ employeeId: r.id, departments: r.h.departments, isNew: false })}
      onDelete={() => confirmDialog({ title: 'Remove HRBP?', message: `${r.name} loses ERP access as HRBP.`, onAccept: () => toast.result(run((d) => removeHrbp(d, r.id, me.id))) })} /> },
  ]
  return (
    <div className="row g-4">
      <div className="col-12">
        <Card title="PMS Admins">
          <div className="row g-2 align-items-end">
            <div className="col-md-8"><MultiSelectField label="Users" value={admins} options={empOpts} disabled={ro} hint="Full ERP access. Keep at least one." onChange={setAdmins} /></div>
            <div className="col-md-4">
              {!ro && <button type="button" className="btn btn-primary submit-button pms-erp-btn" disabled={JSON.stringify(admins) === JSON.stringify(db.pmsAdmins)} onClick={() => toast.result(run((d) => setPmsAdmins(d, admins, me.id)))}>Save PMS Admins</button>}
            </div>
          </div>
        </Card>
      </div>
      <div className="col-md-6">
        <Card title="C&B Team">
          <MultiSelectField label="Users" value={cb} options={empOpts} disabled={ro} hint="Set up compensation, approve recommendations, finalise, issue letters." onChange={setCb} />
          {!ro && <button type="button" className="btn btn-primary submit-button pms-erp-btn mt-2" disabled={JSON.stringify(cb) === JSON.stringify(db.cbTeam)} onClick={() => toast.result(run((d) => setCbTeam(d, cb, me.id)))}>Save C&amp;B team</button>}
        </Card>
      </div>
      <div className="col-md-6">
        <Card title="Finance / CHRO Approvers">
          <MultiSelectField label="Users" value={fin} options={empOpts} disabled={ro} hint="Approve compensation exceptions and over-budget recommendations." onChange={setFin} />
          {!ro && <button type="button" className="btn btn-primary submit-button pms-erp-btn mt-2" disabled={JSON.stringify(fin) === JSON.stringify(db.financeApprovers)} onClick={() => toast.result(run((d) => setFinanceApprovers(d, fin, me.id)))}>Save approvers</button>}
        </Card>
      </div>
      <div className="col-12">
        <Grid rows={rows} cols={cols} title="HR Business Partners" header={<PrimaryBtn disabled={ro} onClick={() => setHrbp({ employeeId: '', departments: [], isNew: true })}>Add HRBP</PrimaryBtn>} />
      </div>
      <ErpModal open={!!hrbp} onClose={() => setHrbp(null)} title={hrbp?.isNew ? 'Add HR Business Partner' : 'Edit population'}
        footer={<FormButtons secondary="Cancel" onSecondary={() => setHrbp(null)} onPrimary={() => { const r = run((d) => saveHrbp(d, hrbp!.employeeId, hrbp!.departments, me.id)); toast.result(r); if (r.ok) setHrbp(null) }} />}>
        {hrbp && (
          <div className="row g-3">
            <div className="col-12"><Select label="Employee" required value={hrbp.employeeId} disabled={!hrbp.isNew} filter options={empOpts.filter((o) => !hrbp.isNew || !db.hrbps.some((h) => h.employeeId === o.value))} onChange={(v) => setHrbp({ ...hrbp, employeeId: v })} /></div>
            <div className="col-12"><MultiSelectField label="Population (departments)" required value={hrbp.departments} options={[{ value: '*', label: 'All departments' }, ...depts.map((d) => ({ value: d, label: d }))]}
              hint="The HRBP sees these employees in the Cycle Tracker and receives their no-manager sheets and escalations." onChange={(v) => setHrbp({ ...hrbp, departments: v.includes('*') && !hrbp.departments.includes('*') ? ['*'] : v.filter((x) => x !== '*' || v.length === 1) })} /></div>
          </div>
        )}
      </ErpModal>
    </div>
  )
}

function L2Tab({ ro }: { ro: boolean }) {
  const { db, me } = useErp()
  const [form, setForm] = useState<L2Rule | null>(null)
  const grades = [...new Set(db.employees.map((e) => e.grade))].sort().map((g) => ({ value: g, label: g }))
  const depts = [...new Set(db.employees.map((e) => e.department))].sort().map((d) => ({ value: d, label: d }))
  const label = { SKIP_LEVEL: "Skip-level (manager's manager)", HOD: 'Head of department', NAMED: 'Named user' }
  const levels2 = db.config.approval.levels === 2
  const rows = db.l2Rules.map((r) => ({ ...r, cond: [r.grades.length ? `Grade in [${r.grades.join(', ')}]` : '', r.departments.length ? `Department in [${r.departments.join(', ')}]` : ''].filter(Boolean).join(' and '), who: r.approver === 'NAMED' ? db.employees.find((e) => e.id === r.namedApproverId)?.name ?? '-' : label[r.approver] }))
  type Row = (typeof rows)[number]
  return (
    <>
      {!levels2 && <Guide tone="warn" title="Level 2 is switched off">Rules apply only when Approval levels = 2 (Admin Configuration › Approval Workflow, or per cycle).</Guide>}
      <Grid<Row> rows={rows} title="Rules" header={<PrimaryBtn disabled={ro} onClick={() => setForm({ id: '', grades: [], departments: [], approver: 'SKIP_LEVEL' })}>New Rule</PrimaryBtn>} cols={[
        { header: 'If', body: (r) => <span>{r.cond}</span> },
        { header: 'Then Level 2 =', body: (r) => <b>{r.who}</b> },
        { header: 'Actions', body: (r) => <RowActions canEdit={!ro} canDelete={!ro} onEdit={() => setForm(structuredClone(db.l2Rules.find((x) => x.id === r.id)!))}
          onDelete={() => confirmDialog({ title: 'Confirm Deletion', message: 'Delete this rule?', onAccept: () => toast.result(run((d) => deleteL2Rule(d, r.id, me.id))) })} /> },
      ]} />
      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit rule' : 'New second-level approver rule'} size="lg"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} onPrimary={() => { const r = run((d) => saveL2Rule(d, form!, me.id)); toast.result(r); if (r.ok) setForm(null) }} />}>
        {form && (
          <div className="row g-3">
            <div className="col-12"><small className="pms-erp-hint">If an employee matches <b>all</b> chosen conditions, their sheet needs a second approval after the manager.</small></div>
            <div className="col-md-6"><MultiSelectField label="If Grade in" value={form.grades} options={grades} onChange={(v) => setForm({ ...form, grades: v })} /></div>
            <div className="col-md-6"><MultiSelectField label="and Department in" value={form.departments} options={depts} allLabel="Any department" onChange={(v) => setForm({ ...form, departments: v })} /></div>
            <div className="col-12"><Radios label="Then Level 2 approver is" value={form.approver} onChange={(v) => setForm({ ...form, approver: v })} options={Object.entries(label).map(([value, l]) => ({ value: value as L2Rule['approver'], label: l }))} /></div>
            {form.approver === 'NAMED' && <div className="col-md-6"><Select label="Named approver" required value={form.namedApproverId} filter options={db.employees.map((e) => ({ value: e.id, label: e.name }))} onChange={(v) => setForm({ ...form, namedApproverId: v })} /></div>}
          </div>
        )}
      </ErpModal>
    </>
  )
}
