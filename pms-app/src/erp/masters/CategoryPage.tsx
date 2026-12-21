/* ERP › Masters › Goal Category (§5.6.3) */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { saveMaster, type FieldErrors } from '../../domain/admin'
import type { GoalCategory } from '../../domain/types'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { ErpModal, Field, FormButtons, Grid, Guide, NumberInput, PageHeader, PrimaryBtn, RowActions, TextArea, TextInput, Toggle, type Col } from '../ui/kit'
import { StatusToggle, UsageCell, useMasterActions } from './common'

const blank = (order: number): GoalCategory => ({ id: '', name: '', code: '', description: '', color: '#008B8B', mandatory: false, order, active: true })

export const CategoryChip = ({ c }: { c?: GoalCategory }) =>
  c ? <span className="pms-erp-chip" style={{ color: c.color, borderColor: c.color + '55', background: c.color + '14' }}>{c.name}</span> : <span className="text-muted">-</span>

export function CategoryPage() {
  const { db, me, can } = useErp()
  const acts = useMasterActions('categories', me.id)
  const [form, setForm] = useState<GoalCategory | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const rows = useMemo(() => [...db.categories].sort((a, b) => a.order - b.order).map((c) => ({
    ...c, limits: c.minWeight !== undefined || c.maxWeight !== undefined ? `${c.minWeight ?? 0}% - ${c.maxWeight ?? 100}%` : '-',
  })), [db.categories])
  type Row = (typeof rows)[number]
  const set = (p: Partial<GoalCategory>) => setForm((f) => (f ? { ...f, ...p } : f))
  const open = (c?: GoalCategory) => { setErrors({}); setForm(c ? structuredClone(c) : blank(db.categories.length + 1)) }
  const save = () => {
    const r = run((d) => saveMaster(d, 'categories', form!, me.id))
    if (r.ok) { toast.success(r.message!); setForm(null) } else { setErrors(r.errors ?? {}); toast.error(r.message!) }
  }

  const cols: Col<Row>[] = [
    { field: 'order', header: 'Order', width: '90px', filter: false },
    { field: 'name', header: 'Category', body: (r) => <CategoryChip c={r} /> },
    { field: 'code', header: 'Code', width: '110px' },
    { field: 'description', header: 'Description' },
    { header: 'Weight Limit', body: (r) => r.limits },
    { header: 'Mandatory', body: (r) => (r.mandatory ? 'Yes' : 'No'), width: '110px' },
    { header: 'Used By', body: (r) => <UsageCell db={db} kind="categories" id={r.id} /> },
    { header: 'Status', body: (r) => <StatusToggle active={r.active} disabled={!can('MASTERS', 'edit')} onClick={() => acts.toggle(r.id, r.name, r.active)} /> },
    { header: 'Actions', body: (r) => <RowActions onEdit={() => open(r)} canEdit={can('MASTERS', 'edit')} onDelete={() => acts.remove(r.id, r.name)} canDelete={can('MASTERS', 'delete')} /> },
  ]

  const limitsOn = db.config.goalRules.categoryWeightLimits
  return (
    <div className="pms-master">
      <PageHeader title="Goal Category" crumbs={['Masters', 'Goal Category']} />
      <Guide title="Categories group goals and colour the chips in ESS">
        Weight limits apply only when <b>Category weight limits</b> is switched on in Goal Rules (currently <b>{limitsOn ? 'On' : 'Off'}</b>).
        A mandatory category means every goal sheet must contain at least one goal from it.
      </Guide>
      <Grid rows={rows} cols={cols} header={<PrimaryBtn onClick={() => open()} disabled={!can('MASTERS', 'create')} title={can('MASTERS', 'create') ? undefined : NO_PERM}>New Goal Category</PrimaryBtn>} />

      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit Goal Category' : 'New Goal Category'} size="lg"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} onPrimary={save} />}>
        {form && (
          <div className="row g-3">
            <div className="col-md-6"><TextInput label="Category Name" required value={form.name} error={errors.name} placeholder="e.g. Customer" onChange={(v) => set({ name: v })} /></div>
            <div className="col-md-3"><TextInput label="Code" required value={form.code} error={errors.code} maxLength={6} onChange={(v) => set({ code: v.toUpperCase() })} /></div>
            <div className="col-md-3"><NumberInput label="Display Order" value={form.order} min={1} onChange={(v) => set({ order: v ?? 1 })} /></div>
            <div className="col-md-12"><TextArea label="Description" value={form.description} rows={2} onChange={(v) => set({ description: v })} /></div>
            <div className="col-md-4">
              <Field label="Colour" hint="Used for the category chip in ESS.">
                <div className="d-flex align-items-center gap-2">
                  <input type="color" className="pms-erp-color" value={form.color} onChange={(e) => set({ color: e.target.value })} aria-label="Category colour" />
                  <CategoryChip c={{ ...form, name: form.name || 'Preview' }} />
                </div>
              </Field>
            </div>
            <div className="col-md-4"><NumberInput label="Min Weight %" value={form.minWeight} suffix="%" min={0} max={100} error={errors.weight} onChange={(v) => set({ minWeight: v ?? undefined })} /></div>
            <div className="col-md-4"><NumberInput label="Max Weight %" value={form.maxWeight} suffix="%" min={0} max={100}
              tip="Total weight of goals in this category, e.g. L&D max 10%. Enforced only when Category weight limits is On." onChange={(v) => set({ maxWeight: v ?? undefined })} /></div>
            <div className="col-md-6"><Toggle label="Mandatory Category" value={form.mandatory} tip="Every goal sheet must contain at least one goal of this category." onChange={(v) => set({ mandatory: v })} /></div>
            <div className="col-md-6"><Toggle label="Active" value={form.active} onChange={(v) => set({ active: v })} /></div>
          </div>
        )}
      </ErpModal>
    </div>
  )
}
