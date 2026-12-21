/* ERP › Goal Library (§5.5): grid, add / edit form, duplicate, activate, bulk upload, export. */
import { useMemo, useRef, useState } from 'react'
import { run, useDb } from '../../store/db'
import {
  deleteLibraryGoal, importLibrary, LIBRARY_TEMPLATE_COLUMNS, prepareLibraryImport, saveLibraryGoal, toggleLibraryGoal,
  type FieldErrors, type ImportRow,
} from '../../domain/admin'
import type { LibraryGoal, LockableField } from '../../domain/types'
import { fmtDate } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import {
  ActiveBadge, Check, DateInput, ErpModal, Field, FormButtons, Grid, Guide, IconBtn, MultiSelectField, OutlineBtn, PageHeader, PrimaryBtn,
  RowActions, Select, TextArea, TextInput, Toggle, downloadCsv, parseCsv, type Col,
} from '../ui/kit'
import { CategoryChip } from '../masters/CategoryPage'

const LOCKABLE: { key: LockableField; label: string }[] = [
  { key: 'title', label: 'Title' }, { key: 'description', label: 'Description' }, { key: 'category', label: 'Category' },
  { key: 'kpi', label: 'KPI' }, { key: 'uom', label: 'Unit' }, { key: 'direction', label: 'Direction' }, { key: 'target', label: 'Target' },
]

const blank = (): LibraryGoal => ({
  id: '', code: '', title: '', description: '', categoryId: '', kpi: '', uomId: '', directionId: '', suggestedTarget: '',
  jobFamilies: [], gradeBands: [], departments: [], active: true,
})

/** Target input that matches the unit (number / date / Yes-No). */
export function TargetField({ uomId, value, onChange, label, error, required, hint }: { uomId: string; value: string; onChange: (v: string) => void; label: string; error?: string; required?: boolean; hint?: string }) {
  const db = useDb()
  const uom = db.uoms.find((u) => u.id === uomId)
  if (uom?.dataType === 'DATE') return <DateInput label={label} required={required} value={value} error={error} hint={hint} onChange={(v) => onChange(v ?? '')} />
  if (uom?.dataType === 'BOOLEAN') return <Select label={label} required={required} value={value} error={error} hint={hint} options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]} onChange={onChange} />
  const suffix = uom?.dataType === 'PERCENT' ? ' (%)' : uom?.symbol && uom.dataType === 'CURRENCY' ? ` (${uom.symbol})` : uom?.dataType === 'SCALE' ? ` (${uom.scaleMin}-${uom.scaleMax})` : ''
  return <TextInput label={label + suffix} required={required} value={value} error={error} hint={hint ?? (uom?.exampleTarget ? `e.g. ${uom.exampleTarget}` : undefined)} disabled={!uom} placeholder={uom ? '' : 'Pick the unit first'} onChange={onChange} />
}

export const showTarget = (db: ReturnType<typeof useDb.getState>, uomId: string, v?: string) => {
  if (!v) return '-'
  const u = db.uoms.find((x) => x.id === uomId)
  if (u?.dataType === 'DATE') return fmtDate(v)
  if (u?.dataType === 'PERCENT') return `${v}%`
  if (u?.dataType === 'CURRENCY') return `${u.symbol ?? ''} ${v}`
  return v
}

export function LibraryPage() {
  const { db, me, can } = useErp()
  const [form, setForm] = useState<LibraryGoal | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')
  const [cat, setCat] = useState('')
  const [bulk, setBulk] = useState(false)

  const families = useMemo(() => [...new Set(db.employees.map((e) => e.jobFamily))].sort(), [db.employees])
  const bands = useMemo(() => [...new Set(db.employees.map((e) => e.gradeBand))].sort(), [db.employees])
  const depts = useMemo(() => [...new Set(db.employees.map((e) => e.department))].sort(), [db.employees])
  const toOpts = (a: string[]) => a.map((x) => ({ value: x, label: x }))

  const rows = useMemo(() => db.library
    .filter((l) => (status === 'ALL' ? true : status === 'ACTIVE' ? l.active : !l.active) && (!cat || l.categoryId === cat))
    .map((l) => ({
      ...l,
      categoryName: db.categories.find((c) => c.id === l.categoryId)?.name ?? '',
      uomName: db.uoms.find((u) => u.id === l.uomId)?.name ?? '',
      directionName: db.directions.find((d) => d.id === l.directionId)?.name ?? '',
      familyLabel: l.jobFamilies.join(', ') || 'All',
      usedOn: db.goals.filter((g) => g.libraryGoalId === l.id).length,
      cyclesLabel: db.cycles.filter((c) => c.status !== 'ARCHIVED' && (c.libraryMode === 'ALL' ? l.active : c.libraryGoalIds.includes(l.id))).map((c) => c.reviewPeriod).join(', ') || '-',
    })), [db, status, cat])
  type Row = (typeof rows)[number]

  const set = (p: Partial<LibraryGoal>) => setForm((f) => (f ? { ...f, ...p } : f))
  const open = (g?: LibraryGoal, copy = false) => {
    setErrors({})
    if (!g) return setForm(blank())
    const c = structuredClone(g)
    setForm(copy ? { ...c, id: '', code: '', title: `${c.title} (copy)` } : c)
  }
  const save = (again = false) => {
    const r = run((d) => saveLibraryGoal(d, form!, me.id))
    if (!r.ok) { setErrors(r.errors ?? {}); toast.error(r.message!); return }
    toast.success(r.message!)
    if (again) { setErrors({}); setForm({ ...blank(), categoryId: form!.categoryId, uomId: form!.uomId, directionId: form!.directionId, jobFamilies: form!.jobFamilies }) }
    else setForm(null)
  }
  const exportAll = () => downloadCsv('goal-library.csv', [...LIBRARY_TEMPLATE_COLUMNS, 'Status'], db.library.map((l) => [
    l.code, l.title, l.description, db.categories.find((c) => c.id === l.categoryId)?.name, l.kpi, db.uoms.find((u) => u.id === l.uomId)?.name,
    db.directions.find((d) => d.id === l.directionId)?.name, l.suggestedTarget, l.baseline, l.jobFamilies.join(';'), l.gradeBands.join(';'), l.departments.join(';'), l.active ? 'Active' : 'Inactive',
  ]))

  const cols: Col<Row>[] = [
    { field: 'code', header: 'Code', width: '90px' },
    { field: 'title', header: 'Title', body: (r) => <div><div className="fw-semibold">{r.title}</div><small className="text-muted pms-erp-clamp">{r.description}</small></div>, width: '24%' },
    { field: 'categoryName', header: 'Category', body: (r) => <CategoryChip c={db.categories.find((c) => c.id === r.categoryId)} /> },
    { field: 'kpi', header: 'KPI' },
    { field: 'uomName', header: 'UOM · Direction', body: (r) => <div>{r.uomName}<br /><small className="text-muted">{r.directionName}</small></div> },
    { header: 'Suggested Target', body: (r) => showTarget(db, r.uomId, r.suggestedTarget) },
    { field: 'familyLabel', header: 'Job Family' },
    { field: 'cyclesLabel', header: 'Linked Cycles' },
    { header: 'Status', body: (r) => <ActiveBadge active={r.active} /> },
    {
      header: 'Actions', width: '150px',
      body: (r) => (
        <RowActions
          extra={<>
            <IconBtn icon="pi-copy" title="Duplicate" disabled={!can('LIBRARY', 'create')} onClick={() => open(r, true)} />
            <IconBtn icon={r.active ? 'pi-eye-slash' : 'pi-eye'} title={r.active ? 'Deactivate (hide from employees)' : 'Activate'} disabled={!can('LIBRARY', 'edit')}
              onClick={() => toast.result(run((d) => toggleLibraryGoal(d, r.id, me.id)), 'Status updated')} />
          </>}
          onEdit={() => open(r)} canEdit={can('LIBRARY', 'edit')}
          onDelete={() => confirmDialog({
            title: 'Confirm Deletion',
            message: <>Are you sure you want to delete <span className="delete-message-name-code">"{r.title}"</span>?{r.usedOn > 0 && <> It is used on {r.usedOn} goal sheet(s), so it can only be deactivated.</>}</>,
            onAccept: () => toast.result(run((d) => deleteLibraryGoal(d, r.id, me.id))),
          })}
          canDelete={can('LIBRARY', 'delete')}
        />
      ),
    },
  ]

  const uom = form ? db.uoms.find((u) => u.id === form.uomId) : undefined
  const dirOpts = db.directions.filter((d) => d.active && (!uom || uom.allowedDirectionIds.includes(d.id))).map((d) => ({ value: d.id, label: d.name }))
  const editable = form?.editable ?? db.config.goalRules.libraryEditable
  const canCreate = can('LIBRARY', 'create')

  return (
    <div className="pms-master">
      <PageHeader
        title="Goal Library"
        crumbs={['Goal Library']}
        actions={<>
          <OutlineBtn icon="pi-download" onClick={exportAll} disabled={!can('EXPORT')}>Export</OutlineBtn>
          <OutlineBtn icon="pi-upload" onClick={() => setBulk(true)} disabled={!canCreate} title={canCreate ? undefined : NO_PERM}>Bulk Upload</OutlineBtn>
        </>}
      />
      {db.library.length === 0 ? (
        <Guide title="Build your library once and reuse it every year">Add goals one by one, or upload them in bulk using the template.</Guide>
      ) : (
        <Guide title="Library first: the fastest way for employees">
          Employees see active goals that match their job family (blank = everyone). Picking one fills title, KPI, unit and direction; employees edit only the fields you leave unlocked.
          Inactive goals are hidden from employees but stay on existing goal sheets.
        </Guide>
      )}
      <Grid
        rows={rows}
        cols={cols}
        header={
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <div style={{ width: 200 }}><Select value={cat} clear placeholder="All categories" options={db.categories.map((c) => ({ value: c.id, label: c.name }))} onChange={setCat} /></div>
            <div style={{ width: 150 }}><Select value={status} options={[{ value: 'ALL', label: 'All statuses' }, { value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} onChange={(v) => setStatus(v as typeof status)} /></div>
            <PrimaryBtn onClick={() => open()} disabled={!canCreate} title={canCreate ? undefined : NO_PERM}>New Library Goal</PrimaryBtn>
          </div>
        }
      />

      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? `Edit Library Goal · ${form.code}` : 'New Library Goal'} size="xl"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} onPrimary={() => save()} primary="Save"
          extra={!form?.id && <button type="button" className="btn pms-erp-outline" onClick={() => save(true)}>Save & add another</button>} />}>
        {form && (
          <div className="row g-3">
            <div className="col-12"><h6 className="pms-erp-section">Goal</h6></div>
            <div className="col-md-8"><TextInput label="Title" required value={form.title} error={errors.title} placeholder="Start with a verb, e.g. Reduce month-end closing days"
              hint="SMART: Specific, Measurable, Achievable, Relevant, Time-bound." onChange={(v) => set({ title: v })} /></div>
            <div className="col-md-4"><TextInput label="Goal Code" value={form.code} error={errors.code} placeholder="Auto-generated" onChange={(v) => set({ code: v.toUpperCase() })} /></div>
            <div className="col-md-8"><TextArea label="Description" required value={form.description} error={errors.description} rows={2} onChange={(v) => set({ description: v })} /></div>
            <div className="col-md-4"><Select label="Category" required value={form.categoryId} error={errors.categoryId} options={db.categories.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => set({ categoryId: v })} /></div>

            <div className="col-12"><h6 className="pms-erp-section">Measure <small className="text-muted fw-normal">· pick the unit first; only valid directions are offered</small></h6></div>
            <div className="col-md-4"><TextInput label="KPI" required value={form.kpi} error={errors.kpi} placeholder={uom?.exampleKpi ?? 'What will be measured'} onChange={(v) => set({ kpi: v })} /></div>
            <div className="col-md-4"><Select label="Unit of Measure" required value={form.uomId} error={errors.uomId} options={db.uoms.filter((u) => u.active).map((u) => ({ value: u.id, label: u.name }))}
              onChange={(v) => { const u = db.uoms.find((x) => x.id === v); set({ uomId: v, directionId: u?.allowedDirectionIds.length === 1 ? u.allowedDirectionIds[0]! : u?.allowedDirectionIds.includes(form.directionId) ? form.directionId : '', suggestedTarget: '', baseline: undefined }) }} /></div>
            <div className="col-md-4"><Select label="Target Direction" required value={form.directionId} error={errors.directionId} options={dirOpts} disabled={!uom} placeholder={uom ? 'Select' : 'Pick the unit first'}
              hint={db.directions.find((d) => d.id === form.directionId)?.description} onChange={(v) => set({ directionId: v })} /></div>
            <div className="col-md-4"><TargetField label="Suggested Target" uomId={form.uomId} value={form.suggestedTarget} error={errors.suggestedTarget} onChange={(v) => set({ suggestedTarget: v })} /></div>
            <div className="col-md-4"><TargetField label="Baseline (optional)" uomId={form.uomId} value={form.baseline ?? ''} error={errors.baseline} hint="Last year's value, shown to employees for context." onChange={(v) => set({ baseline: v || undefined })} /></div>

            <div className="col-12"><h6 className="pms-erp-section">Mapping <small className="text-muted fw-normal">· leave blank to show the goal to everyone</small></h6></div>
            <div className="col-md-4"><MultiSelectField label="Job Family" value={form.jobFamilies} options={toOpts(families)} allLabel="All job families" onChange={(v) => set({ jobFamilies: v })} /></div>
            <div className="col-md-4"><MultiSelectField label="Grade Band" value={form.gradeBands} options={toOpts(bands)} allLabel="All grade bands" onChange={(v) => set({ gradeBands: v })} /></div>
            <div className="col-md-4"><MultiSelectField label="Department" value={form.departments} options={toOpts(depts)} allLabel="All departments" onChange={(v) => set({ departments: v })} /></div>

            <div className="col-12">
              <h6 className="pms-erp-section">Employee edit rights</h6>
              <Field hint={form.editable ? 'Custom for this goal.' : 'Using the default from Goal Rules.'}>
                <div className="d-flex flex-wrap gap-4">
                  {LOCKABLE.map((f) => (
                    <Check key={f.key} label={<>{editable.includes(f.key) ? <i className="pi pi-lock-open me-1" /> : <i className="pi pi-lock me-1" />}{f.label}</>}
                      value={editable.includes(f.key)} onChange={(v) => set({ editable: v ? [...editable, f.key] : editable.filter((x) => x !== f.key) })} />
                  ))}
                </div>
              </Field>
              {form.editable && <button type="button" className="pms-erp-link" onClick={() => set({ editable: undefined })}>Use the default from Goal Rules</button>}
            </div>
            <div className="col-md-4"><Toggle label="Active" value={form.active} tip="Inactive goals are hidden from employees." onChange={(v) => set({ active: v })} /></div>
          </div>
        )}
      </ErpModal>

      <BulkUpload open={bulk} onClose={() => setBulk(false)} me={me.id} />
    </div>
  )
}

/* ---------------- bulk upload: template → upload → validate → import ---------------- */
function BulkUpload({ open, onClose, me }: { open: boolean; onClose: () => void; me: string }) {
  const db = useDb()
  const [step, setStep] = useState(1)
  const [rows, setRows] = useState<ImportRow[]>([])
  const [file, setFile] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const reset = () => { setStep(1); setRows([]); setFile('') }
  const close = () => { reset(); onClose() }

  const template = () => downloadCsv('goal-library-template.csv', [...LIBRARY_TEMPLATE_COLUMNS], [
    ['', 'Increase repeat orders', 'Grow repeat orders from existing customers.', 'Customer', 'Repeat orders (count)', 'Number', 'Higher is better', '120', '95', 'Sales', '', ''],
    ['', 'Reduce invoice errors', 'Cut errors in customer invoices.', 'Operational / Process', 'Invoice error rate %', 'Percentage (%)', 'Lower is better', '1.5', '3', 'Finance', '', ''],
  ])
  const onFile = async (f?: File) => {
    if (!f) return
    const all = parseCsv(await f.text())
    const body = all[0]?.[0]?.toLowerCase().includes('code') ? all.slice(1) : all
    setRows(prepareLibraryImport(db, body))
    setFile(f.name)
    setStep(3)
  }
  const bad = rows.filter((r) => r.errors.length).length
  const steps = ['Download template', 'Upload file', 'Validate & import']

  return (
    <ErpModal open={open} onClose={close} title="Bulk Upload · Goal Library" size="xl"
      footer={step === 3 ? (
        <FormButtons secondary="Upload another file" onSecondary={reset} primary={`Import ${rows.length - bad} valid row(s)`} disabled={rows.length - bad === 0} reason="No valid rows."
          onPrimary={() => { const r = run((d) => importLibrary(d, rows, me)); toast.result(r, 'Import complete'); if (r.ok) close() }} />
      ) : <FormButtons secondary="Cancel" onSecondary={close} primary="Next" onPrimary={() => setStep((s) => Math.min(3, s + 1))} disabled={step === 2} reason="Choose a file to continue." />}>
      <ol className="pms-erp-steps">
        {steps.map((s, i) => <li key={s} className={i + 1 < step ? 'is-done' : i + 1 === step ? 'is-active' : ''}><span>{i + 1 < step ? <i className="pi pi-check" /> : i + 1}</span>{s}</li>)}
      </ol>
      {step === 1 && (
        <div className="pms-erp-drop">
          <i className="pi pi-file-excel" />
          <b>Start from the template</b>
          <p>One row per goal. Category, UOM and Target Direction must match the master names exactly. Separate several job families with a semicolon.</p>
          <button type="button" className="btn button-primary" onClick={template}><i className="pi pi-download me-1" /> Download template (CSV)</button>
        </div>
      )}
      {step === 2 && (
        <div className="pms-erp-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void onFile(e.dataTransfer.files[0]) }}>
          <i className="pi pi-cloud-upload" />
          <b>Drop the filled template here</b>
          <p>CSV files saved from Excel are supported. Nothing is imported until you confirm in the next step.</p>
          <button type="button" className="btn button-primary" onClick={() => input.current?.click()}><i className="pi pi-folder-open me-1" /> Choose file</button>
          <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      )}
      {step === 3 && (
        <>
          <Guide tone={bad ? 'warn' : 'success'} title={`${file}: ${rows.length} row(s), ${rows.length - bad} valid, ${bad} with errors`}>
            {bad ? 'Rows with errors are skipped. Fix them in the file and upload again, or import the valid rows now.' : 'All rows are valid.'}
          </Guide>
          <div className="pms-erp-scroll">
            <table className="table table-sm pms-erp-mini-table">
              <thead><tr><th>Line</th><th>Title</th><th>KPI</th><th>Target</th><th>Result</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line} className={r.errors.length ? 'pms-erp-row-error' : ''}>
                    <td>{r.line}</td><td>{r.goal.title || <i className="text-muted">blank</i>}</td><td>{r.goal.kpi}</td><td>{r.goal.suggestedTarget}</td>
                    <td>{r.errors.length ? <span className="text-danger">{r.errors.join(' · ')}</span> : <span className="text-success"><i className="pi pi-check" /> Ready</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </ErpModal>
  )
}
