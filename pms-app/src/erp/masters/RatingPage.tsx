/* ERP › Masters › Rating Criteria (§5.6.4): scale header, levels repeater, band check, preview. */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { ratingBandIssues, saveMaster, type FieldErrors } from '../../domain/admin'
import type { RatingLevel, RatingScale } from '../../domain/types'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { ErpModal, FormButtons, Grid, Guide, IconBtn, NumberInput, PageHeader, PrimaryBtn, Radios, RowActions, Select, TextInput, Toggle, type Col } from '../ui/kit'
import { StatusToggle, UsageCell, useMasterActions } from './common'

const PRESET: Record<number, RatingLevel[]> = {
  3: [
    { value: 3, label: 'Exceeds', description: 'Exceeds targets.', minPct: 100, maxPct: 999, color: '#12B76A' },
    { value: 2, label: 'Meets', description: 'Meets targets.', minPct: 80, maxPct: 99.9, color: '#3398FF' },
    { value: 1, label: 'Below', description: 'Below targets.', minPct: 0, maxPct: 79.9, color: '#F04438' },
  ],
  4: [
    { value: 4, label: 'Outstanding', description: '', minPct: 110, maxPct: 999, color: '#12B76A' },
    { value: 3, label: 'Strong', description: '', minPct: 95, maxPct: 109.9, color: '#25C685' },
    { value: 2, label: 'Developing', description: '', minPct: 75, maxPct: 94.9, color: '#F79009' },
    { value: 1, label: 'Unsatisfactory', description: '', minPct: 0, maxPct: 74.9, color: '#F04438' },
  ],
  5: [
    { value: 5, label: 'Exceptional', description: '', minPct: 110, maxPct: 999, color: '#12B76A' },
    { value: 4, label: 'Exceeds Expectations', description: '', minPct: 100, maxPct: 109.9, color: '#25C685' },
    { value: 3, label: 'Meets Expectations', description: '', minPct: 90, maxPct: 99.9, color: '#3398FF' },
    { value: 2, label: 'Partially Meets', description: '', minPct: 70, maxPct: 89.9, color: '#F79009' },
    { value: 1, label: 'Does Not Meet', description: '', minPct: 0, maxPct: 69.9, color: '#F04438' },
  ],
}
const blank = (): RatingScale => ({ id: '', name: '', points: 5, appliesTo: 'BOTH', levels: structuredClone(PRESET[5]!), commentMandatoryExtremes: true, allowDecimal: false, active: true })
const APPLIES = { GOAL: 'Goal rating', OVERALL: 'Overall rating', BOTH: 'Goal & overall' }

/** The scale as employees see it at year-end. */
export function ScalePreview({ levels }: { levels: RatingLevel[] }) {
  return (
    <div className="pms-erp-scale">
      {[...levels].sort((a, b) => a.value - b.value).map((l) => (
        <div key={l.value} className="pms-erp-scale__step" style={{ borderTopColor: l.color }}>
          <b style={{ color: l.color }}>{l.value}</b>
          <span>{l.label || '-'}</span>
          <small>{l.maxPct >= 999 ? `≥ ${l.minPct}%` : `${l.minPct}% - ${l.maxPct}%`}</small>
        </div>
      ))}
    </div>
  )
}

export function RatingPage() {
  const { db, me, can } = useErp()
  const acts = useMasterActions('ratingScales', me.id)
  const [form, setForm] = useState<RatingScale | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const rows = useMemo(() => db.ratingScales.map((r) => ({ ...r, appliesLabel: APPLIES[r.appliesTo], pointsLabel: `${r.points}-point`, isDefault: db.config.reviewTemplate.ratingScaleId === r.id })), [db.ratingScales, db.config.reviewTemplate.ratingScaleId])
  type Row = (typeof rows)[number]
  const set = (p: Partial<RatingScale>) => setForm((f) => (f ? { ...f, ...p } : f))
  const setLevel = (i: number, p: Partial<RatingLevel>) => set({ levels: form!.levels.map((l, j) => (j === i ? { ...l, ...p } : l)) })
  const open = (r?: RatingScale) => { setErrors({}); setForm(r ? structuredClone(r) : blank()) }
  const save = () => {
    const r = run((d) => saveMaster(d, 'ratingScales', form!, me.id))
    if (r.ok) { toast.success(r.message!); setForm(null) } else { setErrors(r.errors ?? {}); toast.error(r.message!) }
  }
  const liveIssues = form ? ratingBandIssues(form.levels) : []

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Scale Name', body: (r) => <>{r.name} {r.isDefault && <span className="pms-erp-tag">Default</span>}</> },
    { field: 'pointsLabel', header: 'Scale Type' },
    { field: 'appliesLabel', header: 'Applies To' },
    { header: 'Levels', body: (r) => <ScalePreview levels={r.levels} />, width: '38%' },
    { header: 'Used By', body: (r) => <UsageCell db={db} kind="ratingScales" id={r.id} /> },
    { header: 'Status', body: (r) => <StatusToggle active={r.active} disabled={!can('MASTERS', 'edit')} onClick={() => acts.toggle(r.id, r.name, r.active)} /> },
    { header: 'Actions', body: (r) => <RowActions onEdit={() => open(r)} canEdit={can('MASTERS', 'edit')} onDelete={() => acts.remove(r.id, r.name)} canDelete={can('MASTERS', 'delete')} /> },
  ]

  return (
    <div className="pms-master">
      <PageHeader title="Rating Criteria" crumbs={['Masters', 'Rating Criteria']} />
      <Guide title="Used for self and manager ratings at year-end">
        The rating is suggested automatically from the achievement % band; the manager can override it with a comment.
        Bands must be continuous, starting at 0%, with no gaps or overlaps.
      </Guide>
      <Grid rows={rows} cols={cols} header={<PrimaryBtn onClick={() => open()} disabled={!can('MASTERS', 'create')} title={can('MASTERS', 'create') ? undefined : NO_PERM}>New Rating Scale</PrimaryBtn>} />

      <ErpModal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit Rating Scale' : 'New Rating Scale'} size="xl"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setForm(null)} onPrimary={save} disabled={liveIssues.length > 0} reason="Fix the achievement % bands first." />}>
        {form && (
          <div className="row g-3">
            <div className="col-md-5"><TextInput label="Scale Name" required value={form.name} error={errors.name} placeholder="e.g. 5-point performance scale" onChange={(v) => set({ name: v })} /></div>
            <div className="col-md-3">
              <Select label="Scale Type" required value={String(form.points)} options={[3, 4, 5].map((n) => ({ value: String(n), label: `${n}-point` }))}
                hint="Changing the type loads the recommended levels." onChange={(v) => set({ points: Number(v), levels: structuredClone(PRESET[Number(v)]!) })} />
            </div>
            <div className="col-md-4"><Select label="Applies To" value={form.appliesTo} options={Object.entries(APPLIES).map(([value, label]) => ({ value, label }))} onChange={(v) => set({ appliesTo: v as RatingScale['appliesTo'] })} /></div>

            <div className="col-md-12">
              <label className="form-label">Rating Levels <span style={{ color: 'red' }}>*</span></label>
              <table className="table table-sm pms-erp-mini-table">
                <thead><tr><th style={{ width: 80 }}>Value</th><th>Label</th><th>Description / behavioural anchor</th><th style={{ width: 120 }}>From %</th><th style={{ width: 120 }}>To %</th><th style={{ width: 70 }}>Colour</th><th style={{ width: 48 }} /></tr></thead>
                <tbody>
                  {form.levels.map((l, i) => (
                    <tr key={i}>
                      <td><NumberInput value={l.value} min={0} onChange={(v) => setLevel(i, { value: v ?? 0 })} /></td>
                      <td><TextInput value={l.label} onChange={(v) => setLevel(i, { label: v })} /></td>
                      <td><TextInput value={l.description} placeholder="What this rating looks like" onChange={(v) => setLevel(i, { description: v })} /></td>
                      <td><NumberInput value={l.minPct} min={0} decimals={1} suffix="%" onChange={(v) => setLevel(i, { minPct: v ?? 0 })} /></td>
                      <td><NumberInput value={l.maxPct} min={0} decimals={1} suffix="%" placeholder="999 = no limit" onChange={(v) => setLevel(i, { maxPct: v ?? 0 })} /></td>
                      <td><input type="color" className="pms-erp-color" value={l.color} aria-label="Level colour" onChange={(e) => setLevel(i, { color: e.target.value })} /></td>
                      <td><IconBtn icon="pi-trash" tone="danger" title="Remove level" disabled={form.levels.length <= 2} onClick={() => set({ levels: form.levels.filter((_, j) => j !== i) })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="pms-erp-link" onClick={() => set({ levels: [...form.levels, { value: 0, label: '', description: '', minPct: 0, maxPct: 0, color: '#667085' }] })}>
                <i className="pi pi-plus" /> Add level
              </button>
              {(errors.levels || liveIssues.length > 0) && <div className="invalid-feedback d-block">{liveIssues.join(' ') || errors.levels}</div>}
            </div>

            <div className="col-md-4"><Toggle label="Comment mandatory for top / bottom ratings" value={form.commentMandatoryExtremes} onChange={(v) => set({ commentMandatoryExtremes: v })} /></div>
            <div className="col-md-4"><Toggle label="Allow decimal ratings" value={form.allowDecimal} onChange={(v) => set({ allowDecimal: v })} /></div>
            <div className="col-md-4"><Toggle label="Active" value={form.active} onChange={(v) => set({ active: v })} /></div>
            {form.allowDecimal && (
              <div className="col-md-12"><Radios label="Rounding" value="HALF_UP" onChange={() => undefined} options={[{ value: 'HALF_UP', label: 'Round half up (1 decimal)' }]} /></div>
            )}
            <div className="col-md-12">
              <label className="form-label">Preview (as employees see it)</label>
              <ScalePreview levels={form.levels} />
            </div>
          </div>
        )}
      </ErpModal>
    </div>
  )
}
