/* =====================================================================
   Goal UI shared by employee and manager screens:
   - formatTarget: UOM-aware display
   - GoalCard: one goal with source tag, measure, weight, review chips
   - GoalFormDrawer: create / edit form (S-E4) with live validation
   ===================================================================== */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Sidebar } from 'primereact/sidebar'
import { InputNumber } from 'primereact/inputnumber'
import { Slider } from 'primereact/slider'
import type { Cycle, Db, Goal, GoalCategory, LockableField, SubGoal, TargetDirection, Uom } from '../../domain/types'
import { validateGoal, lookups, canEditField, type GoalErrors } from '../../domain/rules'
import { fmtDate, sum, uid } from '../../domain/utils'
import { findObjective, isOkr, OBJECTIVE_KIND_LABEL, type ObjectiveRef } from '../../domain/okr'
import { DateField, SelectField, TextAreaField, TextField, Info } from '../components/Fields'

/* ---------- formatting ---------- */
export function formatValue(v: string | undefined, uom?: Uom) {
  if (v === undefined || v === null || String(v).trim() === '') return '-'
  if (!uom) return v
  switch (uom.dataType) {
    case 'CURRENCY': return `₹ ${v}`
    case 'PERCENT': return `${String(v).replace('%', '')}%`
    case 'DATE': return fmtDate(v)
    case 'MILESTONE': return `${v} milestone${v === '1' ? '' : 's'}`
    case 'SCALE': return `${v} / ${uom.scaleMax ?? 5}`
    default: return v
  }
}

const FIELD_LABEL: Record<string, string> = {
  title: 'Title', description: 'Description', categoryId: 'Category', kpi: 'KPI', uomId: 'Unit', directionId: 'Direction',
  target: 'Target', weight: 'Weight', baseline: 'Baseline', startDate: 'Start date', endDate: 'End date', threshold: 'Threshold', stretch: 'Stretch', subGoals: 'Sub-goals', objectiveId: 'Objective',
}

export const SOURCE_TAG: Record<Goal['source'], { label: string; icon: string; cls: string }> = {
  LIBRARY: { label: 'Library', icon: 'book', cls: 'lib' },
  CUSTOM: { label: 'Custom', icon: 'pencil', cls: 'custom' },
  ASSIGNED: { label: 'Assigned', icon: 'user-plus', cls: 'assigned' },
  SUGGESTED: { label: 'Suggested', icon: 'lightbulb', cls: 'suggested' },
  SHARED: { label: 'Shared', icon: 'share-alt', cls: 'shared' },
  COPIED: { label: 'Copied', icon: 'copy', cls: 'copied' },
  ORGANISATION: { label: 'Organisation', icon: 'building', cls: 'org' },
}

export function SourceTag({ g }: { g: Goal }) {
  const t = SOURCE_TAG[g.source]
  const text = g.source === 'ASSIGNED' ? `Assigned by ${g.sourceLabel}` : g.source === 'SHARED' ? `Shared by ${g.sourceLabel}` : g.source === 'SUGGESTED' ? `Suggested by ${g.sourceLabel}` : g.source === 'COPIED' ? g.sourceLabel ?? 'Copied' : t.label
  return <span className={`pms-source pms-source--${t.cls}`}><i className={`pi pi-${t.icon}`} /> {text}</span>
}

export function CategoryChip({ cat }: { cat?: GoalCategory }) {
  if (!cat) return null
  return <span className="pms-cat" style={{ color: cat.color, background: cat.color + '18', borderColor: cat.color + '55' }}>{cat.name}</span>
}

/* ---------- Goal card ---------- */
interface CardProps {
  goal: Goal
  db: Db
  index?: number
  /** employee may edit weight / open form */
  editable?: boolean
  onEdit?: () => void
  onDelete?: () => void
  onShare?: () => void
  onWeight?: (w: number) => void
  /** manager review controls */
  review?: { onDecision: (d: 'OK' | 'REVISE') => void; onComment: (c: string) => void; onEdit?: () => void; onDelete?: () => void }
  /** employee reply to a REVISE comment */
  onReply?: (text: string) => void
  showChanges?: boolean
  weightEnabled?: boolean
  footer?: ReactNode
  highlight?: boolean
  /** OKR: hide the objective line (the page already groups KPIs by objective) */
  hideObjective?: boolean
}

export function GoalCard(p: CardProps) {
  const { goal: g, db } = p
  const uom = db.uoms.find((u) => u.id === g.uomId)
  const dir = db.directions.find((d) => d.id === g.directionId)
  const cat = db.categories.find((c) => c.id === g.categoryId)
  const revise = g.review?.decision === 'REVISE'
  const [w, setW] = useState<number | null>(g.weight)
  useEffect(() => setW(g.weight), [g.weight])
  const changed = (f: string) => p.showChanges && g.changes?.some((c) => c.field === f)
  const cycle = db.cycles.find((c) => c.id === db.sheets.find((s) => s.id === g.sheetId)?.cycleId)
  const okr = isOkr(cycle)
  const objective = okr && cycle ? findObjective(db, cycle, g.objectiveId) : undefined
  const ownerId = db.sheets.find((s) => s.id === g.sheetId)?.employeeId
  const personName = (id?: string) => db.employees.find((e) => e.id === id)?.name ?? '-'

  return (
    <div className={`pms-goal ${revise ? 'is-revise' : ''} ${g.needsConfirmation ? 'is-pending' : ''} ${p.highlight ? 'is-highlight' : ''}`} id={`goal-${g.id}`}>
      <div className="pms-goal__top">
        <div className="pms-goal__tags">
          {p.index !== undefined && <span className="pms-goal__num">{p.index + 1}</span>}
          <CategoryChip cat={cat} />
          <SourceTag g={g} />
          {g.mandatory && <span className="pms-mini-tag"><i className="pi pi-lock" /> Mandatory</span>}
          {g.needsConfirmation && <span className="pms-mini-tag pms-mini-tag--warn"><i className="pi pi-exclamation-triangle" /> Set weight & confirm target</span>}
          {g.review?.decision === 'OK' && <span className="pms-mini-tag pms-mini-tag--ok"><i className="pi pi-check" /> OK</span>}
          {revise && <span className="pms-mini-tag pms-mini-tag--danger"><i className="pi pi-replay" /> Needs revision</span>}
          {p.showChanges && !!g.changes?.length && <span className="pms-mini-tag pms-mini-tag--info"><i className="pi pi-pencil" /> Edited by manager</span>}
        </div>
        <div className="pms-goal__actions">
          {p.onShare && <button type="button" className="ws-action-btn" title="Share with colleagues" onClick={p.onShare}><i className="pi pi-share-alt" /></button>}
          {p.editable && p.onEdit && <button type="button" className="ws-action-btn" title="Edit goal" onClick={p.onEdit}><i className="pi pi-pencil" /></button>}
          {p.editable && p.onDelete && <button type="button" className="ws-action-btn ws-action-btn-reject" title="Delete goal" onClick={p.onDelete}><i className="pi pi-trash" /></button>}
          {p.review?.onEdit && <button type="button" className="ws-action-btn" title="Edit this goal" onClick={p.review.onEdit}><i className="pi pi-pencil" /></button>}
          {p.review?.onDelete && <button type="button" className="ws-action-btn ws-action-btn-reject" title="Remove goal" onClick={p.review.onDelete}><i className="pi pi-trash" /></button>}
        </div>
      </div>
      {okr && !p.hideObjective && (
        <div className={`pms-goal__objective ${changed('objectiveId') ? 'is-changed' : ''}`}>
          <i className="pi pi-bullseye" /> Objective: <b>{objective?.title ?? 'Not selected'}</b>
        </div>
      )}
      <h6 className={`pms-goal__title ${changed('title') ? 'is-changed' : ''}`}>{g.title}</h6>
      <p className="pms-goal__desc">{g.description}</p>
      <div className="pms-goal__measure">
        {!okr && <div className={changed('kpi') ? 'is-changed' : ''}><span>KPI</span><b>{g.kpi}</b></div>}
        <div><span>Unit · Direction</span><b>{uom?.name ?? '-'} · {dir?.name ?? '-'}</b></div>
        <div><span>{okr ? 'Start value' : 'Baseline'}</span><b>{formatValue(g.baseline, uom)}</b></div>
        <div className={changed('target') ? 'is-changed' : ''}><span>Target</span><b className="pms-target">{formatValue(g.target, uom)}</b></div>
        <div><span>Period</span><b>{fmtDate(g.startDate)} - {fmtDate(g.endDate)}</b></div>
        {p.weightEnabled !== false && (
          <div className={`pms-goal__weight ${changed('weight') ? 'is-changed' : ''}`}>
            <span>Weight</span>
            {p.editable && p.onWeight ? (
              <InputNumber
                value={w}
                onValueChange={(e) => setW(e.value ?? 0)}
                // InputNumber fires onBlur before it commits its value, so read the typed text directly
                onBlur={(e) => {
                  const typed = Number(String(e.target.value).replace(/[^0-9.]/g, '')) || 0
                  setW(typed)
                  if (typed !== g.weight) p.onWeight!(typed)
                }}
                suffix="%"
                min={0}
                max={100}
                inputClassName="pms-weight-input"
                aria-label="Weight"
              />
            ) : <b>{g.weight}%</b>}
          </div>
        )}
      </div>

      {!!g.subGoals?.length && (
        <div className={`pms-subgoals ${changed('subGoals') ? 'is-changed' : ''}`}>
          <span className="pms-subgoals__h"><i className="pi pi-sitemap" /> Sub-goals ({g.subGoals.length})</span>
          <ol>
            {g.subGoals.map((sg) => (
              <li key={sg.id}>
                <b>{sg.title}</b>
                {okr && sg.assigneeId && <span> · {sg.assigneeId === ownerId ? 'Self' : <>Assigned to <b>{personName(sg.assigneeId)}</b> (KPI on their sheet)</>}</span>}
                {sg.target && <span> · Target {sg.target}</span>}
                {sg.dueDate && <span> · Due {fmtDate(sg.dueDate)}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {p.showChanges && !!g.changes?.length && (
        <div className="pms-changes">
          {g.changes.map((c) => (
            <span key={c.field}><b>{FIELD_LABEL[c.field] ?? c.field}:</b> <s>{formatChange(c.field, c.from, uom, db)}</s> → <b>{formatChange(c.field, c.to, uom, db)}</b></span>
          ))}
        </div>
      )}

      {revise && g.review?.comment && !p.review && (
        <div className="pms-comment-chip">
          <i className="pi pi-comment" />
          <div>
            <b>Manager comment</b>
            <div>{g.review.comment}</div>
            {p.onReply && (
              <input className="p-inputtext p-component pms-reply" placeholder="Reply to your manager (optional)" defaultValue={g.review.reply ?? ''} onBlur={(e) => p.onReply!(e.target.value)} />
            )}
          </div>
        </div>
      )}

      {p.review && (
        <div className="pms-review">
          <div className="pms-review__toggle" role="radiogroup" aria-label="Decision">
            <button type="button" className={g.review?.decision === 'OK' ? 'is-ok' : ''} onClick={() => p.review!.onDecision('OK')}><i className="pi pi-check" /> OK</button>
            <button type="button" className={revise ? 'is-revise' : ''} onClick={() => p.review!.onDecision('REVISE')}><i className="pi pi-replay" /> Needs revision</button>
          </div>
          {(revise || g.review?.comment) && (
            <input
              className={`p-inputtext p-component custom-input pms-review__comment ${revise && !g.review?.comment?.trim() ? 'p-invalid' : ''}`}
              placeholder={revise ? 'What should change? (required)' : 'Comment (optional)'}
              defaultValue={g.review?.comment ?? ''}
              onBlur={(e) => p.review!.onComment(e.target.value)}
            />
          )}
          {g.review?.reply && <div className="pms-hint mt-1"><i className="pi pi-reply" /> Employee: {g.review.reply}</div>}
        </div>
      )}
      {p.footer}
    </div>
  )
}

function formatChange(field: string, v: string, uom: Uom | undefined, db: Db) {
  if (field === 'target' || field === 'baseline') return formatValue(v, uom)
  if (field === 'weight') return v + '%'
  if (field === 'categoryId') return db.categories.find((c) => c.id === v)?.name ?? v
  if (field === 'uomId') return db.uoms.find((c) => c.id === v)?.name ?? v
  if (field === 'directionId') return db.directions.find((c) => c.id === v)?.name ?? v
  if (field === 'startDate' || field === 'endDate') return fmtDate(v)
  if (field === 'objectiveId') {
    const c = db.cycles.find((x) => x.orgObjectives.some((o) => o.id === v)) ?? db.cycles.find((x) => db.objectives.some((o) => o.id === v && o.cycleId === x.id))
    return (c && findObjective(db, c, v)?.title) ?? v
  }
  return v.length > 40 ? v.slice(0, 40) + '…' : v
}

/* ---------- Target input (UOM-aware) ---------- */
export function TargetInput({ label, uom, value, onChange, error, locked, required, info, hint }: { label: string; uom?: Uom; value?: string; onChange: (v: string) => void; error?: string; locked?: boolean; required?: boolean; info?: string; hint?: ReactNode }) {
  if (uom?.dataType === 'DATE') return <DateField label={label} value={value} onChange={onChange} error={error} locked={locked} required={required} info={info} hint={hint} />
  if (uom?.dataType === 'BOOLEAN')
    return <SelectField label={label} value={value} options={[{ label: 'Yes', value: 'Yes' }, { label: 'No', value: 'No' }]} onChange={onChange} error={error} locked={locked} required={required} info={info} hint={hint} />
  return (
    <TextField
      label={label} value={value} onChange={onChange} error={error} locked={locked} required={required} info={info} hint={hint}
      prefix={uom?.dataType === 'CURRENCY' ? '₹' : undefined}
      suffix={uom?.dataType === 'PERCENT' ? '%' : uom?.dataType === 'MILESTONE' ? 'milestones' : uom?.dataType === 'SCALE' ? `/ ${uom.scaleMax ?? 5}` : undefined}
      placeholder={uom?.exampleTarget ? `e.g. ${uom.exampleTarget}` : undefined}
    />
  )
}

/* ---------- Goal form drawer (S-E4) ---------- */
/** `newObjective`: OKR, title of an objective the employee is creating with this KPI (objectiveId is NEW_OBJECTIVE). */
export type GoalDraft = Partial<Goal> & { newObjective?: string }
export const NEW_OBJECTIVE = '__new'

interface FormProps {
  open: boolean
  onClose: () => void
  db: Db
  cycle: Cycle
  initial: GoalDraft
  /** other goals on the sheet (for running weight total) */
  otherGoals: Goal[]
  /** alignment options (manager's goals) */
  alignOptions?: { label: string; value: string }[]
  title: string
  asManager?: boolean
  /** OKR: objectives to pick from, and whether the user may add one of their own */
  objectives?: ObjectiveRef[]
  canAddObjective?: boolean
  /** OKR: people a sub-goal can be assigned to, and the KPI owner (shown as "Self") */
  people?: { label: string; value: string }[]
  ownerId?: string
  onSave: (g: GoalDraft, addAnother: boolean) => boolean
}

const SMART = [
  ['S', 'Specific', 'What exactly will you achieve?'],
  ['M', 'Measurable', 'Which number tells you it is done?'],
  ['A', 'Achievable', 'Is it stretching but realistic?'],
  ['R', 'Relevant', 'Does it support team goals?'],
  ['T', 'Time-bound', 'By when?'],
]

export function GoalFormDrawer(p: FormProps) {
  const [g, setG] = useState<GoalDraft>(p.initial)
  const [errors, setErrors] = useState<GoalErrors>({})
  const [touched, setTouched] = useState(false)
  useEffect(() => { if (p.open) { setG(p.initial); setErrors({}); setTouched(false) } }, [p.open, p.initial])

  const rules = p.cycle.rules
  const lk = lookups(p.db)
  const uom = p.db.uoms.find((u) => u.id === g.uomId)
  const fromLibrary = g.source === 'LIBRARY'
  const lockedF = (f: LockableField) => !p.asManager && !canEditField(g as Goal, f)
  const okr = isOkr(p.cycle)
  const set = <K extends keyof GoalDraft>(k: K, v: GoalDraft[K]) => setG((x) => {
    const n = { ...x, [k]: v }
    if (okr && k === 'title') n.kpi = v as string
    if (k === 'uomId') {
      const u = p.db.uoms.find((uu) => uu.id === v)
      if (u && n.directionId && !u.allowedDirectionIds.includes(n.directionId)) n.directionId = u.allowedDirectionIds[0]
      if (u && !n.directionId) n.directionId = u.allowedDirectionIds[0]
    }
    if (touched) setErrors(validateGoal(n, p.cycle, lk))
    return n
  })

  const subs = g.subGoals ?? []
  const setSubs = (list: SubGoal[]) => set('subGoals', list.length ? list : undefined)
  const setSub = (i: number, patch: Partial<SubGoal>) => setSubs(subs.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  // shown when the cycle allows cascading, or to let existing sub-goals be tidied after it was turned off
  const showSubs = rules.allowCascading || subs.length > 0
  const people = (p.people ?? []).map((o) => (o.value === p.ownerId ? { ...o, label: `Self (${o.label})` } : o))

  const others = sum(p.otherGoals.filter((o) => o.id !== g.id).map((o) => o.weight))
  const remaining = rules.totalWeight - others - (Number(g.weight) || 0)

  const dirOptions = useMemo(
    () => p.db.directions.filter((d) => d.active && (!uom || uom.allowedDirectionIds.includes(d.id))).map((d) => ({ label: d.name, value: d.id })),
    [p.db.directions, uom],
  )
  const dir: TargetDirection | undefined = p.db.directions.find((d) => d.id === g.directionId)

  const newObjErr = okr && g.objectiveId === NEW_OBJECTIVE && !g.newObjective?.trim() ? 'Enter your objective.' : undefined
  const save = (another: boolean) => {
    setTouched(true)
    const e = { ...validateGoal(g, p.cycle, lk), ...(newObjErr ? { objectiveId: newObjErr } : {}) }
    setErrors(e)
    if (Object.values(e).some(Boolean)) return
    if (p.onSave(okr ? { ...g, kpi: g.title } : g, another) && another) { setG({ ...p.initial }); setTouched(false); setErrors({}) }
  }

  const libBadge = fromLibrary ? <span className="pms-from-lib">From library</span> : null

  return (
    <Sidebar visible={p.open} position="right" onHide={p.onClose} className="pms-drawer" style={{ width: 'min(760px, 100vw)' }} header={<b>{p.title}</b>} blockScroll>
      <div className="pms-form">
        {!fromLibrary && !p.asManager && g.source === 'CUSTOM' && (
          <div className="pms-smart">
            {SMART.map(([l, t, d]) => <div key={l} title={d}><b>{l}</b><span>{t}</span><small>{d}</small></div>)}
          </div>
        )}
        <section>
          <h6 className="pms-form__h"><span>1</span> {okr ? 'Objective & KPI' : 'Goal'}</h6>
          <div className="row g-3">
            {okr && (
              <div className="col-12">
                <SelectField label="Objective" required value={g.objectiveId} onChange={(v) => set('objectiveId', v)} error={errors.objectiveId} filter
                  options={[
                    ...(p.objectives ?? []).map((o) => ({ label: `${o.title} · ${OBJECTIVE_KIND_LABEL[o.kind]}`, value: o.id })),
                    ...(p.canAddObjective ? [{ label: '+ Add my own objective', value: NEW_OBJECTIVE }] : []),
                  ]}
                  info="The objective this KPI contributes to. Pick an organisation or manager objective, or add your own." />
                {g.objectiveId === NEW_OBJECTIVE && (
                  <div className="mt-2"><TextField label="My objective" required value={g.newObjective} maxLength={150} onChange={(v) => set('newObjective', v)} error={touched ? newObjErr : undefined} placeholder="e.g. Make month-end close effortless" /></div>
                )}
              </div>
            )}
            <div className="col-12">
              <TextField label={okr ? 'KPI' : 'Goal title'} required value={g.title} onChange={(v) => set('title', v)} error={errors.title} locked={lockedF('title')} badge={libBadge} maxLength={120} placeholder={okr ? 'e.g. Close the books within 3 working days' : 'e.g. Reduce month-end closing days'} />
            </div>
            <div className="col-12">
              <TextAreaField label="Description" required value={g.description} onChange={(v) => set('description', v)} error={errors.description} locked={lockedF('description')} placeholder="What will you do and why does it matter?" />
            </div>
            <div className="col-md-6">
              <SelectField label="Category" required value={g.categoryId} onChange={(v) => set('categoryId', v)} error={errors.categoryId} locked={lockedF('category')}
                options={p.db.categories.filter((c) => c.active).sort((a, b) => a.order - b.order).map((c) => ({ label: c.name, value: c.id }))} />
            </div>
            {rules.alignment !== 'HIDDEN' && (
              <div className="col-md-6">
                <SelectField label="Aligned to (parent goal)" required={rules.alignment === 'MANDATORY'} value={g.alignedToGoalId} showClear
                  options={p.alignOptions ?? []} placeholder={p.alignOptions?.length ? 'Select your manager\'s goal' : 'No approved manager goals yet'}
                  onChange={(v) => set('alignedToGoalId', v || undefined)} error={errors.alignedToGoalId}
                  info="Link this goal to one of your manager's approved goals so that alignment is visible." />
              </div>
            )}
          </div>
        </section>

        <section>
          <h6 className="pms-form__h"><span>2</span> Measure <small>{okr ? 'a metric (unit, start value, target) or a milestone (Yes / No unit)' : 'one KPI, one unit, one target'}</small></h6>
          <div className="row g-3">
            {!okr && <div className="col-12">
              <TextField label="KPI" required value={g.kpi} onChange={(v) => set('kpi', v)} error={errors.kpi} locked={lockedF('kpi')} placeholder={uom?.exampleKpi ? `e.g. ${uom.exampleKpi}` : 'What will you measure?'} />
            </div>}
            <div className="col-md-6">
              <SelectField label="Unit of measure" required value={g.uomId} onChange={(v) => set('uomId', v)} error={errors.uomId} locked={lockedF('uom')}
                options={p.db.uoms.filter((u) => u.active).map((u) => ({ label: u.name, value: u.id }))}
                hint="Pick the unit first; only valid directions are offered." />
            </div>
            <div className="col-md-6">
              <SelectField label="Target direction" required value={g.directionId} onChange={(v) => set('directionId', v)} error={errors.directionId} locked={lockedF('direction')}
                options={dirOptions} info={dir?.description ?? 'How achievement is calculated at year-end.'} />
            </div>
            <div className="col-md-6">
              <TargetInput label={okr ? 'Start value' : 'Baseline'} uom={uom} value={g.baseline} onChange={(v) => set('baseline', v)} error={errors.baseline}
                hint="Optional. Shows your manager how stretching the target is." />
            </div>
            <div className="col-md-6">
              <TargetInput label="Target" required={rules.targetMandatory} uom={uom} value={g.target} onChange={(v) => set('target', v)} error={errors.target} locked={lockedF('target')}
                info={okr && subs.length ? 'With sub-goals, this KPI\'s progress is the average progress of its sub-goals.' : 'The value you commit to. Achievement % at year-end is calculated from this.'} />
            </div>
          </div>
        </section>

        <section>
          <h6 className="pms-form__h"><span>3</span> Plan</h6>
          <div className="row g-3">
            {rules.weightageEnabled && (
              <div className="col-12">
                <div className="custom-form-input">
                  <label className="custom-label">Weight<span style={{ color: 'red' }}> *</span> <Info text={`Each goal ${rules.minWeight}%-${rules.maxWeight}%. All goals must add up to ${rules.totalWeight}%.`} /></label>
                  <div className="pms-weight-row">
                    <Slider value={Number(g.weight) || 0} onChange={(e) => set('weight', e.value as number)} min={0} max={rules.maxWeight} step={5} className="flex-grow-1" />
                    <InputNumber value={Number(g.weight) || 0} onValueChange={(e) => set('weight', e.value ?? 0)} suffix="%" min={0} max={100} inputClassName={`custom-input pms-weight-input ${errors.weight ? 'p-invalid' : ''}`} />
                  </div>
                  {errors.weight ? <small className="p-error">{errors.weight}</small> : (
                    <small className={remaining < 0 ? 'p-error' : 'pms-hint'}>
                      {remaining === 0 ? 'Weights will add up to 100%.' : remaining > 0 ? `Remaining weight after this goal: ${remaining}%` : `Over by ${-remaining}%`}
                    </small>
                  )}
                </div>
              </div>
            )}
            <div className="col-md-6"><DateField label="Start date" required value={g.startDate} min={p.cycle.startDate} max={p.cycle.endDate} onChange={(v) => set('startDate', v)} error={errors.startDate} /></div>
            <div className="col-md-6"><DateField label="End date" required value={g.endDate} min={p.cycle.startDate} max={p.cycle.endDate} onChange={(v) => set('endDate', v)} error={errors.endDate} /></div>
          </div>
        </section>

        {showSubs && (
          <section>
            <h6 className="pms-form__h"><span>4</span> Sub-goals <small>{rules.allowCascading ? `optional · up to ${rules.maxSubGoals} per ${okr ? 'KPI' : 'goal'}` : 'cascading is turned off for this cycle: existing sub-goals can be edited or removed'}</small></h6>
            {okr && <p className="pms-hint mb-2">Assign each sub-goal to yourself or to a colleague. A colleague gets it as a KPI on their own goal sheet. This KPI's progress is the average progress of its sub-goals.</p>}
            {subs.map((sg, i) => (
              <div key={sg.id} className="row g-2 pms-subgoal-row">
                <div className={okr ? 'col-md-4' : 'col-md-5'}><TextField label={`Sub-goal ${i + 1}`} required value={sg.title} maxLength={120} placeholder="e.g. Automate bank reconciliation" onChange={(v) => setSub(i, { title: v })} /></div>
                {okr && (
                  <div className="col-md-3"><SelectField label="Assigned to" required value={sg.assigneeId} filter options={people} onChange={(v) => setSub(i, { assigneeId: v })}
                    hint={sg.linkedGoalId ? 'On their goal sheet' : undefined} /></div>
                )}
                <div className={okr ? 'col-md-2' : 'col-md-3'}><TextField label="Target" required={okr && rules.targetMandatory} value={sg.target} placeholder={okr && rules.targetMandatory ? undefined : 'Optional'} onChange={(v) => setSub(i, { target: v || undefined })} /></div>
                <div className={okr ? 'col-md-2' : 'col-md-3'}><DateField label="Due date" value={sg.dueDate} min={g.startDate ?? p.cycle.startDate} max={g.endDate ?? p.cycle.endDate} onChange={(v) => setSub(i, { dueDate: v || undefined })} /></div>
                <div className="col-md-1 pms-subgoal-row__del">
                  <button type="button" className="ws-action-btn ws-action-btn-reject" title="Remove sub-goal" onClick={() => setSubs(subs.filter((_, j) => j !== i))}><i className="pi pi-trash" /></button>
                </div>
              </div>
            ))}
            {errors.subGoals && <small className="p-error d-block mb-2">{errors.subGoals}</small>}
            {rules.allowCascading && (subs.length < rules.maxSubGoals
              ? <button type="button" className="btn-outline-secondary px-3" onClick={() => setSubs([...subs, { id: uid('sg'), title: '', assigneeId: okr ? p.ownerId : undefined }])}><i className="pi pi-plus" /> Add sub-goal</button>
              : <small className="pms-hint">Maximum of {rules.maxSubGoals} sub-goal(s) reached.</small>)}
          </section>
        )}

        <section>
          <h6 className="pms-form__h"><span>{showSubs ? 5 : 4}</span> Notes</h6>
          <TextAreaField label="Comments" value={g.notes} onChange={(v) => set('notes', v)} placeholder="Anything your manager should know (optional)" rows={2} />
        </section>
      </div>
      <div className="pms-drawer__foot">
        <button type="button" className="cancel-btn" onClick={p.onClose}>Cancel</button>
        <span className="d-flex gap-2">
          {!g.id && !p.asManager && <button type="button" className="btn-outline-secondary px-3" onClick={() => save(true)}>Save & add another</button>}
          <button type="button" className="apply-btn" onClick={() => save(false)}><i className="pi pi-check" /> Save</button>
        </span>
      </div>
    </Sidebar>
  )
}
