/* ERP › Masters › Unit of Measure (§5.6.1) */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { saveMaster, type FieldErrors } from '../../domain/admin'
import type { Uom, UomDataType } from '../../domain/types'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { ErpModal, FormButtons, Grid, Guide, MultiSelectField, NumberInput, PageHeader, PrimaryBtn, RowActions, Select, TextInput, Toggle, type Col } from '../ui/kit'
import { StatusToggle, UsageCell, useMasterActions } from './common'

export const DATA_TYPES: { value: UomDataType; label: string; hint: string }[] = [
  { value: 'NUMBER', label: 'Numeric', hint: 'Whole or decimal numbers (count, units)' },
  { value: 'PERCENT', label: 'Percentage', hint: 'Value in % (0-100+)' },
  { value: 'CURRENCY', label: 'Currency', hint: 'Money; shows the currency symbol' },
  { value: 'DURATION', label: 'Duration', hint: 'Days or hours' },
  { value: 'DATE', label: 'Date', hint: 'A deadline; target is a date' },
  { value: 'MILESTONE', label: 'Milestone', hint: 'Number of stages to complete' },
  { value: 'SCALE', label: 'Scale', hint: 'Rating on a fixed range, e.g. 1-5' },
  { value: 'BOOLEAN', label: 'Boolean', hint: 'Yes / No' },
]
const DT_LABEL = Object.fromEntries(DATA_TYPES.map((d) => [d.value, d.label])) as Record<UomDataType, string>

const blank = (): Uom => ({ id: '', name: '', dataType: 'NUMBER', allowedDirectionIds: [], decimals: 0, active: true })

export function UomPage() {
  const { db, me, can } = useErp()
  const acts = useMasterActions('uoms', me.id)
  const [form, setForm] = useState<Uom | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const dirOpts = useMemo(() => db.directions.map((d) => ({ value: d.id, label: d.name + (d.active ? '' : ' (inactive)') })), [db.directions])
  const rows = useMemo(() => db.uoms.map((u) => ({
    ...u, dataTypeLabel: DT_LABEL[u.dataType], directionsLabel: u.allowedDirectionIds.map((i) => db.directions.find((d) => d.id === i)?.name).join(', '),
  })), [db.uoms, db.directions])
  type Row = (typeof rows)[number]

  const set = (p: Partial<Uom>) => setForm((f) => (f ? { ...f, ...p } : f))
  const save = () => {
    const r = run((d) => saveMaster(d, 'uoms', form!, me.id))
    if (r.ok) { toast.success(r.message!); setForm(null) } else { setErrors(r.errors ?? {}); toast.error(r.message!) }
  }
  const open = (u?: Uom) => { setErrors({}); setForm(u ? structuredClone(u) : blank()) }

  const cols: Col<Row>[] = [
    { field: 'name', header: 'UOM Name' },
    { field: 'dataTypeLabel', header: 'Data Type' },
    { field: 'directionsLabel', header: 'Allowed Directions' },
    { field: 'exampleKpi', header: 'Example KPI' },
    { header: 'Used By', body: (r) => <UsageCell db={db} kind="uoms" id={r.id} system={r.system} /> },
    { header: 'Status', body: (r) => <StatusToggle active={r.active} disabled={!can('MASTERS', 'edit')} onClick={() => acts.toggle(r.id, r.name, r.active)} /> },
    { header: 'Actions', body: (r) => <RowActions onEdit={() => open(r)} canEdit={can('MASTERS', 'edit')} onDelete={() => acts.remove(r.id, r.name)} canDelete={can('MASTERS', 'delete') && !r.system} deleteTitle={r.system ? 'System defaults cannot be deleted' : 'Delete'} /> },
  ]

  const dt = form && DATA_TYPES.find((d) => d.value === form.dataType)
  return (
    <div className="pms-master">
      <PageHeader title="Unit of Measure" crumbs={['Masters', 'Unit of Measure']} />
      <Guide title="Units drive the target input in ESS">
        The data type decides which control employees get for the target (number box, date picker, Yes / No) and how the target is validated.
        Allowed directions limit the choices in the goal form, so a "Time" goal can only be "Lower is better". Units in use can be deactivated but not deleted.
      </Guide>
      <Grid
        rows={rows}
        cols={cols}
        header={<PrimaryBtn onClick={() => open()} disabled={!can('MASTERS', 'create')} title={can('MASTERS', 'create') ? undefined : NO_PERM}>New Unit of Measure</PrimaryBtn>}
      />

      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit Unit of Measure' : 'New Unit of Measure'} size="lg"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} primary="Save" onPrimary={save} />}>
        {form && (
          <div className="row g-3">
            <div className="col-md-6"><TextInput label="UOM Name" required value={form.name} error={errors.name} placeholder="e.g. Percentage (%)" onChange={(v) => set({ name: v })} /></div>
            <div className="col-md-6">
              <Select label="Data Type" required value={form.dataType} error={errors.dataType} options={DATA_TYPES} hint={dt?.hint}
                tip="Decides the target input control in the ESS goal form and how values are validated."
                onChange={(v) => set({ dataType: v as UomDataType, symbol: v === 'CURRENCY' ? form.symbol ?? '₹' : undefined, scaleMin: v === 'SCALE' ? 1 : undefined, scaleMax: v === 'SCALE' ? 5 : undefined })} />
            </div>
            <div className="col-md-12">
              <MultiSelectField label="Allowed Target Directions" required value={form.allowedDirectionIds} error={errors.allowedDirectionIds} options={dirOpts}
                hint="Only these directions are offered when this unit is picked. e.g. Time → Lower is better; Date → Achieve by date." onChange={(v) => set({ allowedDirectionIds: v })} />
            </div>
            {['NUMBER', 'PERCENT', 'CURRENCY', 'DURATION', 'SCALE'].includes(form.dataType) && (
              <div className="col-md-4"><NumberInput label="Decimal Places" value={form.decimals} min={0} max={4} onChange={(v) => set({ decimals: v ?? 0 })} /></div>
            )}
            {form.dataType === 'CURRENCY' && (
              <div className="col-md-4"><TextInput label="Currency Symbol" required value={form.symbol ?? ''} error={errors.symbol} maxLength={3} onChange={(v) => set({ symbol: v })} /></div>
            )}
            {form.dataType === 'SCALE' && (
              <>
                <div className="col-md-4"><NumberInput label="Scale Minimum" required value={form.scaleMin} error={errors.scale} onChange={(v) => set({ scaleMin: v ?? undefined })} /></div>
                <div className="col-md-4"><NumberInput label="Scale Maximum" required value={form.scaleMax} onChange={(v) => set({ scaleMax: v ?? undefined })} /></div>
              </>
            )}
            <div className="col-md-6"><TextInput label="Example KPI" value={form.exampleKpi ?? ''} placeholder="e.g. Customer satisfaction %" hint="Shown as a hint to employees." onChange={(v) => set({ exampleKpi: v })} /></div>
            <div className="col-md-6"><TextInput label="Example Target" value={form.exampleTarget ?? ''} placeholder="e.g. 95" onChange={(v) => set({ exampleTarget: v })} /></div>
            <div className="col-md-6"><Toggle label="Active" value={form.active} onChange={(v) => set({ active: v })} /></div>
          </div>
        )}
      </ErpModal>
    </div>
  )
}
