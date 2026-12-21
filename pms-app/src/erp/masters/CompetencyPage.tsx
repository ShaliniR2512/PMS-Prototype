/* ERP › Masters › Competencies (BRD Part 2: 4-6 competencies by job family, rated in the year-end review) */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { saveMaster, type FieldErrors } from '../../domain/admin'
import type { Competency } from '../../domain/types'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { ErpModal, Field, FormButtons, Grid, Guide, IconBtn, MultiSelectField, NumberInput, PageHeader, PrimaryBtn, RowActions, TextArea, TextInput, Toggle, type Col } from '../ui/kit'
import { StatusToggle, UsageCell, useMasterActions } from './common'

const blank = (order: number): Competency => ({ id: '', name: '', description: '', behaviours: [''], jobFamilies: [], leadersOnly: false, order, active: true })

export function CompetencyPage() {
  const { db, me, can } = useErp()
  const acts = useMasterActions('competencies', me.id)
  const [form, setForm] = useState<Competency | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const families = useMemo(() => [...new Set(db.employees.map((e) => e.jobFamily))].sort(), [db.employees])
  const rows = useMemo(() => [...db.competencies].sort((a, b) => a.order - b.order).map((c) => ({
    ...c, families: c.jobFamilies.length ? c.jobFamilies.join(', ') : 'All job families', who: c.leadersOnly ? 'People leaders' : 'Everyone',
  })), [db.competencies])
  type Row = (typeof rows)[number]
  const set = (p: Partial<Competency>) => setForm((f) => (f ? { ...f, ...p } : f))
  const open = (c?: Competency) => { setErrors({}); setForm(c ? structuredClone(c) : blank(db.competencies.length + 1)) }
  const save = () => {
    const clean = { ...form!, behaviours: form!.behaviours.filter((b) => b.trim()) }
    const r = run((d) => saveMaster(d, 'competencies', clean, me.id))
    if (r.ok) { toast.success(r.message!); setForm(null) } else { setErrors(r.errors ?? {}); toast.error(r.message!) }
  }

  const cols: Col<Row>[] = [
    { field: 'order', header: 'Order', width: '90px', filter: false },
    { field: 'name', header: 'Competency', body: (r) => <b>{r.name}</b> },
    { field: 'description', header: 'Description' },
    { header: 'Behaviours', body: (r) => <ul className="pms-erp-mini-list">{r.behaviours.map((b) => <li key={b}>{b}</li>)}</ul> },
    { field: 'families', header: 'Job Families' },
    { field: 'who', header: 'Applies To', width: '140px' },
    { header: 'Used By', body: (r) => <UsageCell db={db} kind="competencies" id={r.id} /> },
    { header: 'Status', body: (r) => <StatusToggle active={r.active} disabled={!can('MASTERS', 'edit')} onClick={() => acts.toggle(r.id, r.name, r.active)} /> },
    { header: 'Actions', body: (r) => <RowActions onEdit={() => open(r)} canEdit={can('MASTERS', 'edit')} onDelete={() => acts.remove(r.id, r.name)} canDelete={can('MASTERS', 'delete')} /> },
  ]

  const t = db.config.reviewTemplate
  return (
    <div className="pms-master">
      <PageHeader title="Competencies" crumbs={['Masters', 'Competencies']} />
      <Guide title="Competencies are rated in the year-end review">
        Each review form gets the active competencies of the employee's job family (blank = everyone); people-leader competencies only for managers.
        They count for <b>{t.competencyWeight}%</b> of the overall score (Review Template). Keep 4 to 6 per employee. Changes apply to review forms created after the change.
      </Guide>
      <Grid rows={rows} cols={cols} header={<PrimaryBtn onClick={() => open()} disabled={!can('MASTERS', 'create')} title={can('MASTERS', 'create') ? undefined : NO_PERM}>New Competency</PrimaryBtn>} />

      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit Competency' : 'New Competency'} size="lg"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} onPrimary={save} />}>
        {form && (
          <div className="row g-3">
            <div className="col-md-9"><TextInput label="Competency Name" required value={form.name} error={errors.name} placeholder="e.g. Customer Focus" onChange={(v) => set({ name: v })} /></div>
            <div className="col-md-3"><NumberInput label="Display Order" value={form.order} min={1} onChange={(v) => set({ order: v ?? 1 })} /></div>
            <div className="col-md-12"><TextArea label="Description" required value={form.description} error={errors.description} rows={2} onChange={(v) => set({ description: v })} /></div>
            <div className="col-md-12">
              <Field label="Behaviours" required error={errors.behaviours} hint="What good looks like. Shown to employees and raters on the review form.">
                {form.behaviours.map((b, i) => (
                  <div key={i} className="d-flex gap-2 mb-2 align-items-start">
                    <div className="flex-grow-1"><TextInput value={b} placeholder={`Behaviour ${i + 1}`} onChange={(v) => set({ behaviours: form.behaviours.map((x, j) => (j === i ? v : x)) })} /></div>
                    <IconBtn icon="pi-trash" tone="danger" title="Remove" disabled={form.behaviours.length === 1} onClick={() => set({ behaviours: form.behaviours.filter((_, j) => j !== i) })} />
                  </div>
                ))}
                <button type="button" className="pms-erp-link" onClick={() => set({ behaviours: [...form.behaviours, ''] })}><i className="pi pi-plus" /> Add behaviour</button>
              </Field>
            </div>
            <div className="col-md-6"><MultiSelectField label="Job Families" value={form.jobFamilies} options={families.map((f) => ({ value: f, label: f }))} allLabel="Blank = all job families" onChange={(v) => set({ jobFamilies: v })} /></div>
            <div className="col-md-3"><Toggle label="People Leaders Only" value={form.leadersOnly} tip="Only employees with direct reports are rated on it." onChange={(v) => set({ leadersOnly: v })} /></div>
            <div className="col-md-3"><Toggle label="Active" value={form.active} onChange={(v) => set({ active: v })} /></div>
          </div>
        )}
      </ErpModal>
    </div>
  )
}
