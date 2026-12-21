/* ERP › Masters › Target Direction (§5.6.2), with the "Test formula" calculator. */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { saveMaster, type FieldErrors } from '../../domain/admin'
import { achievementPct } from '../../domain/scoring'
import type { DirectionFormula, TargetDirection, Uom } from '../../domain/types'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { DateInput, ErpModal, FormButtons, Grid, Guide, IconBtn, NumberInput, PageHeader, PrimaryBtn, Radios, RowActions, Select, TextArea, TextInput, Toggle, type Col } from '../ui/kit'
import { StatusToggle, UsageCell, useMasterActions } from './common'

export const FORMULAS: { value: DirectionFormula; label: string; text: string }[] = [
  { value: 'HIGHER', label: 'Actual ÷ Target × 100', text: 'Higher is better' },
  { value: 'LOWER', label: 'Target ÷ Actual × 100', text: 'Lower is better' },
  { value: 'EXACT', label: 'Tolerance band', text: 'Meet exact' },
  { value: 'DATE', label: 'Date slab', text: 'Achieve by date' },
  { value: 'MILESTONE', label: 'Milestone %', text: 'Milestone' },
  { value: 'BOOLEAN', label: 'Yes = 100%, No = 0%', text: 'Yes / No' },
]
const F_LABEL = Object.fromEntries(FORMULAS.map((f) => [f.value, f.label])) as Record<DirectionFormula, string>

const blank = (): TargetDirection => ({ id: '', name: '', formula: 'HIGHER', capPct: 120, description: '', active: true })

/** Mini calculator: shows the achievement % this direction gives for a target and an actual. */
function FormulaTester({ dir }: { dir: TargetDirection }) {
  const isDate = dir.formula === 'DATE'
  const [t, setT] = useState<string>(isDate ? '2027-02-28' : '100')
  const [a, setA] = useState<string>(isDate ? '2027-03-20' : '110')
  const fake: Uom = { id: 'x', name: 'x', dataType: isDate ? 'DATE' : dir.formula === 'BOOLEAN' ? 'BOOLEAN' : 'NUMBER', allowedDirectionIds: [], decimals: 2, active: true }
  const pct = achievementPct(t, a, fake, dir, 999)
  return (
    <div className="pms-erp-tester">
      <div className="pms-erp-tester__title"><i className="pi pi-calculator" /> Test formula</div>
      <div className="row g-2 align-items-end">
        {isDate ? (
          <>
            <div className="col-5"><DateInput label="Target date" value={t} onChange={(v) => setT(v ?? '')} /></div>
            <div className="col-5"><DateInput label="Delivered on" value={a} onChange={(v) => setA(v ?? '')} /></div>
          </>
        ) : dir.formula === 'BOOLEAN' ? (
          <div className="col-10"><Select label="Actual" value={a} options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]} onChange={setA} /></div>
        ) : (
          <>
            <div className="col-5"><TextInput label={dir.formula === 'MILESTONE' ? 'Milestones planned' : 'Target'} value={t} onChange={setT} /></div>
            <div className="col-5"><TextInput label={dir.formula === 'MILESTONE' ? 'Milestones done' : 'Actual'} value={a} onChange={setA} /></div>
          </>
        )}
        <div className="col-2 text-center">
          <div className="pms-erp-tester__out">{pct === null ? '-' : `${pct}%`}</div>
          <small className="text-muted">achievement</small>
        </div>
      </div>
      <small className="text-muted">Capped at {dir.capPct}% for this direction. Employees and managers see the same calculation at year-end.</small>
    </div>
  )
}

export function DirectionPage() {
  const { db, me, can } = useErp()
  const acts = useMasterActions('directions', me.id)
  const [form, setForm] = useState<TargetDirection | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const rows = useMemo(() => db.directions.map((d) => ({ ...d, formulaLabel: F_LABEL[d.formula] })), [db.directions])
  type Row = (typeof rows)[number]
  const set = (p: Partial<TargetDirection>) => setForm((f) => (f ? { ...f, ...p } : f))
  const open = (d?: TargetDirection) => { setErrors({}); setForm(d ? structuredClone(d) : blank()) }
  const save = () => {
    const r = run((d) => saveMaster(d, 'directions', form!, me.id))
    if (r.ok) { toast.success(r.message!); setForm(null) } else { setErrors(r.errors ?? {}); toast.error(r.message!) }
  }

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Direction Name' },
    { field: 'formulaLabel', header: 'Achievement Formula' },
    { header: 'Cap', body: (r) => `${r.capPct}%`, width: '80px' },
    { field: 'description', header: 'Description', body: (r) => <span className="pms-erp-clamp" title={r.description}>{r.description}</span> },
    { header: 'Used By', body: (r) => <UsageCell db={db} kind="directions" id={r.id} system={r.system} /> },
    { header: 'Status', body: (r) => <StatusToggle active={r.active} disabled={!can('MASTERS', 'edit')} onClick={() => acts.toggle(r.id, r.name, r.active)} /> },
    { header: 'Actions', body: (r) => <RowActions onEdit={() => open(r)} canEdit={can('MASTERS', 'edit')} onDelete={() => acts.remove(r.id, r.name)} canDelete={can('MASTERS', 'delete') && !r.system} /> },
  ]

  const slabs = form?.delaySlabs ?? []
  return (
    <div className="pms-master">
      <PageHeader title="Target Direction" crumbs={['Masters', 'Target Direction']} />
      <Guide title="Directions turn an actual into achievement %">
        Each direction uses one system formula. The description is shown to employees as a tooltip in the goal form. Use <b>Test formula</b> in the form to check the result before saving.
      </Guide>
      <Grid rows={rows} cols={cols} header={<PrimaryBtn onClick={() => open()} disabled={!can('MASTERS', 'create')} title={can('MASTERS', 'create') ? undefined : NO_PERM}>New Target Direction</PrimaryBtn>} />

      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit Target Direction' : 'New Target Direction'} size="lg"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} onPrimary={save} />}>
        {form && (
          <div className="row g-3">
            <div className="col-md-6"><TextInput label="Direction Name" required value={form.name} error={errors.name} placeholder="e.g. Higher is better" onChange={(v) => set({ name: v })} /></div>
            <div className="col-md-6">
              <Select label="Achievement Formula" required value={form.formula} error={errors.formula} disabled={form.system}
                hint={form.system ? 'System directions keep their formula.' : FORMULAS.find((f) => f.value === form.formula)?.text}
                options={FORMULAS.map((f) => ({ value: f.value, label: `${f.label} (${f.text})` }))}
                onChange={(v) => set({
                  formula: v as DirectionFormula,
                  tolerancePct: v === 'EXACT' ? form.tolerancePct ?? 5 : undefined,
                  delaySlabs: v === 'DATE' ? form.delaySlabs ?? [{ upToDays: 15, pct: 90 }, { upToDays: 30, pct: 75 }] : undefined,
                  milestoneScoring: v === 'MILESTONE' ? form.milestoneScoring ?? 'PERCENT_DONE' : undefined,
                })} />
            </div>
            {form.formula === 'EXACT' && (
              <div className="col-md-4"><NumberInput label="Tolerance Band (±%)" required value={form.tolerancePct} error={errors.tolerancePct} suffix="%" decimals={1}
                tip="Actuals within this band of the target score 100%." onChange={(v) => set({ tolerancePct: v ?? undefined })} /></div>
            )}
            <div className="col-md-4"><NumberInput label="Achievement Cap" required value={form.capPct} error={errors.capPct} suffix="%" min={100} max={200}
              tip="The highest achievement % a goal can reach, e.g. 120%." onChange={(v) => set({ capPct: v ?? 100 })} /></div>
            {form.formula === 'MILESTONE' && (
              <div className="col-md-12">
                <Radios label="Milestone Scoring" value={form.milestoneScoring ?? 'PERCENT_DONE'} onChange={(v) => set({ milestoneScoring: v })}
                  options={[{ value: 'PERCENT_DONE', label: '% of milestones done' }, { value: 'STEPS', label: '0 / 50 / 100 steps' }]} />
              </div>
            )}
            {form.formula === 'DATE' && (
              <div className="col-md-12">
                <label className="form-label">Delay Slabs <span style={{ color: 'red' }}>*</span></label>
                <table className="table table-sm pms-erp-mini-table">
                  <thead><tr><th>Delay up to (days)</th><th>Achievement %</th><th style={{ width: 48 }} /></tr></thead>
                  <tbody>
                    <tr className="text-muted"><td>On or before the date</td><td>100%</td><td /></tr>
                    {slabs.map((s, i) => (
                      <tr key={i}>
                        <td><NumberInput value={s.upToDays} min={1} onChange={(v) => set({ delaySlabs: slabs.map((x, j) => (j === i ? { ...x, upToDays: v ?? 0 } : x)) })} /></td>
                        <td><NumberInput value={s.pct} min={0} max={100} suffix="%" onChange={(v) => set({ delaySlabs: slabs.map((x, j) => (j === i ? { ...x, pct: v ?? 0 } : x)) })} /></td>
                        <td><IconBtn icon="pi-trash" tone="danger" title="Remove slab" onClick={() => set({ delaySlabs: slabs.filter((_, j) => j !== i) })} /></td>
                      </tr>
                    ))}
                    <tr className="text-muted"><td>Later than the last slab</td><td>0%</td><td /></tr>
                  </tbody>
                </table>
                {errors.delaySlabs && <div className="invalid-feedback d-block">{errors.delaySlabs}</div>}
                <button type="button" className="pms-erp-link" onClick={() => set({ delaySlabs: [...slabs, { upToDays: (slabs.at(-1)?.upToDays ?? 0) + 30, pct: Math.max(0, (slabs.at(-1)?.pct ?? 100) - 25) }] })}>
                  <i className="pi pi-plus" /> Add slab
                </button>
              </div>
            )}
            <div className="col-md-12"><TextArea label="Description / Example" required value={form.description} error={errors.description} rows={2}
              hint="Shown as a tooltip in the ESS goal form." onChange={(v) => set({ description: v })} /></div>
            <div className="col-md-6"><Toggle label="Active" value={form.active} onChange={(v) => set({ active: v })} /></div>
            <div className="col-md-12"><FormulaTester key={form.formula} dir={form} /></div>
          </div>
        )}
      </ErpModal>
    </div>
  )
}
