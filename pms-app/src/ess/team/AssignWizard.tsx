/* ESS › My Team Goals › Assign / Cascade Goal (S-M3): 4-step wizard in a drawer. */
import { useEffect, useMemo, useState } from 'react'
import { Sidebar } from 'primereact/sidebar'
import { RadioButton } from 'primereact/radiobutton'
import { Checkbox } from 'primereact/checkbox'
import { InputNumber } from 'primereact/inputnumber'
import { useDb, run } from '../../store/db'
import { useCurrentUser } from '../../store/hooks'
import type { Cycle, Goal } from '../../domain/types'
import { assignGoal, reportees, allReportees, sheetEditable, type AssignInput } from '../../domain/workflow'
import { validateGoal, lookups } from '../../domain/rules'
import { AppStepper } from '../../shared/components/AppStepper'
import { SelectField, TextAreaField, TextField, Info } from '../../shared/components/Fields'
import { SheetStatusBadge } from '../../shared/components/StatusBadge'
import { toast } from '../../shared/components/feedback'
import { CategoryChip, TargetInput, formatValue } from '../../shared/pms/goal-ui'
import { Avatar } from '../../shared/pms/widgets'

type GoalPart = AssignInput['goal']
const STEPS = ['Goal', 'Recipients', 'Rules', 'Confirm']

export function AssignWizard({ open, mode: initialMode, onClose, cycle }: { open: boolean; mode: 'ASSIGN' | 'SUGGEST'; onClose: () => void; cycle: Cycle }) {
  const db = useDb()
  const me = useCurrentUser()!
  const [step, setStep] = useState(0)
  const [src, setSrc] = useState<'MINE' | 'LIBRARY' | 'NEW'>('MINE')
  const [pick, setPick] = useState<string>('')
  const [draft, setDraft] = useState<Partial<GoalPart>>({})
  const [scope, setScope] = useState<'DIRECT' | 'ALL'>('DIRECT')
  const [recipients, setRecipients] = useState<string[]>([])
  const [includeMe, setIncludeMe] = useState(false)
  const [mode, setMode] = useState<'ASSIGN' | 'SUGGEST'>(initialMode)
  const [editRights, setEditRights] = useState<AssignInput['editRights']>('WEIGHT_TARGET')
  const [weight, setWeight] = useState<number>(20)
  const [mandatory, setMandatory] = useState(false)
  const [message, setMessage] = useState('')
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (open) { setStep(0); setSrc('MINE'); setPick(''); setDraft({}); setRecipients([]); setIncludeMe(false); setMode(initialMode); setMessage(''); setErr(null); setMandatory(false) }
  }, [open, initialMode])

  const mySheet = db.sheets.find((s) => s.cycleId === cycle.id && s.employeeId === me.id)
  const myGoals: Goal[] = useMemo(() => (mySheet ? db.goals.filter((g) => g.sheetId === mySheet.id && g.source !== 'ORGANISATION') : []), [db.goals, mySheet])
  const people = scope === 'DIRECT' ? reportees(db, me.id) : allReportees(db, me.id)
  const uom = db.uoms.find((u) => u.id === draft.uomId)

  const choose = (id: string) => {
    setPick(id)
    if (src === 'MINE') {
      const g = myGoals.find((x) => x.id === id)!
      setDraft({ title: g.title, description: g.description, categoryId: g.categoryId, kpi: g.kpi, uomId: g.uomId, directionId: g.directionId, target: g.target, baseline: g.baseline, startDate: cycle.startDate, endDate: cycle.endDate, libraryGoalId: g.libraryGoalId })
    } else {
      const l = db.library.find((x) => x.id === id)!
      setDraft({ title: l.title, description: l.description, categoryId: l.categoryId, kpi: l.kpi, uomId: l.uomId, directionId: l.directionId, target: l.suggestedTarget, baseline: l.baseline, startDate: cycle.startDate, endDate: cycle.endDate, libraryGoalId: l.id })
    }
  }

  const next = () => {
    setErr(null)
    if (step === 0) {
      const e = validateGoal({ ...draft, weight: cycle.rules.minWeight, startDate: cycle.startDate, endDate: cycle.endDate }, cycle, lookups(db))
      delete e.weight
      const first = Object.values(e).find(Boolean)
      if (!draft.title || first) return setErr(first ?? 'Pick or create a goal.')
    }
    if (step === 1 && recipients.length + (includeMe ? 1 : 0) === 0) return setErr('Select at least one recipient.')
    if (step === 2 && (weight < cycle.rules.minWeight || weight > cycle.rules.maxWeight)) return setErr(`Suggested weight must be between ${cycle.rules.minWeight}% and ${cycle.rules.maxWeight}%.`)
    if (step < 3) return setStep(step + 1)
    const res = run((d) => assignGoal(d, cycle.id, me.id, {
      goal: { ...(draft as GoalPart), startDate: cycle.startDate, endDate: cycle.endDate, weight },
      recipients: [...recipients, ...(includeMe ? [me.id] : [])], mode, editRights, weight, mandatory, message,
      parentGoalId: src === 'MINE' ? pick : undefined,
    }))
    toast.result(res, mode === 'ASSIGN' ? 'Goal assigned' : 'Goal suggested')
    if (res.ok) onClose()
  }

  const setD = <K extends keyof GoalPart>(k: K, v: GoalPart[K]) => setDraft((x) => {
    const n = { ...x, [k]: v }
    if (k === 'uomId') { const u = db.uoms.find((uu) => uu.id === v); if (u) n.directionId = u.allowedDirectionIds[0] }
    return n
  })

  return (
    <Sidebar visible={open} position="right" onHide={onClose} className="pms-drawer" style={{ width: 'min(820px, 100vw)' }}
      header={<b>{mode === 'ASSIGN' ? 'Assign / cascade a goal' : 'Suggest a goal'}</b>} blockScroll>
      <AppStepper steps={STEPS} current={step} onPick={setStep} />
      <div className="pms-wizard">
        {step === 0 && (
          <>
            <div className="pms-radio-row">
              {([['MINE', 'One of my goals', 'Cascade your approved goal; copies stay linked for alignment.'], ['LIBRARY', 'From the library', 'Ready-made goal from HR.'], ['NEW', 'Create new', 'Write a new goal.']] as const).map(([k, t, d]) => (
                <label key={k} className={`pms-radio-card ${src === k ? 'is-on' : ''}`}>
                  <RadioButton checked={src === k} onChange={() => { setSrc(k); setPick(''); setDraft(k === 'NEW' ? { startDate: cycle.startDate, endDate: cycle.endDate } : {}) }} />
                  <span><b>{t}</b><small>{d}</small></span>
                </label>
              ))}
            </div>
            {src !== 'NEW' ? (
              <div className="pms-pick-list">
                {(src === 'MINE' ? myGoals : db.library.filter((l) => l.active)).map((g) => {
                  const u = db.uoms.find((x) => x.id === g.uomId)
                  const target = 'target' in g ? g.target : g.suggestedTarget
                  return (
                    <label key={g.id} className={`pms-pick ${pick === g.id ? 'is-on' : ''}`}>
                      <RadioButton checked={pick === g.id} onChange={() => choose(g.id)} />
                      <span className="flex-grow-1">
                        <b>{g.title}</b>
                        <small><CategoryChip cat={db.categories.find((c) => c.id === g.categoryId)} /> {g.kpi} · target {formatValue(target, u)}</small>
                      </span>
                    </label>
                  )
                })}
                {src === 'MINE' && myGoals.length === 0 && <p className="pms-hint">You have no goals on your own sheet yet. Use the library or create a new goal.</p>}
              </div>
            ) : null}
            {(src === 'NEW' || pick) && (
              <div className="pms-card mt-3">
                <h6 className="mb-3">Goal details {src !== 'NEW' && <small className="pms-hint">(you can adjust before sending)</small>}</h6>
                <div className="row g-3">
                  <div className="col-12"><TextField label="Title" required value={draft.title} onChange={(v) => setD('title', v)} /></div>
                  <div className="col-12"><TextAreaField label="Description" required value={draft.description} onChange={(v) => setD('description', v)} rows={2} /></div>
                  <div className="col-md-6"><SelectField label="Category" required value={draft.categoryId} onChange={(v) => setD('categoryId', v)} options={db.categories.filter((c) => c.active).map((c) => ({ label: c.name, value: c.id }))} /></div>
                  <div className="col-md-6"><TextField label="KPI" required value={draft.kpi} onChange={(v) => setD('kpi', v)} /></div>
                  <div className="col-md-4"><SelectField label="Unit" required value={draft.uomId} onChange={(v) => setD('uomId', v)} options={db.uoms.filter((u) => u.active).map((u) => ({ label: u.name, value: u.id }))} /></div>
                  <div className="col-md-4"><SelectField label="Direction" required value={draft.directionId} onChange={(v) => setD('directionId', v)} options={db.directions.filter((d) => !uom || uom.allowedDirectionIds.includes(d.id)).map((d) => ({ label: d.name, value: d.id }))} /></div>
                  <div className="col-md-4"><TargetInput label="Target" required uom={uom} value={draft.target} onChange={(v) => setD('target', v)} /></div>
                </div>
              </div>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <div className="ws-status-tabs mb-2">
              <button type="button" className={`ws-status-tab ${scope === 'DIRECT' ? 'active' : ''}`} onClick={() => setScope('DIRECT')}>Direct reports</button>
              <button type="button" className={`ws-status-tab ${scope === 'ALL' ? 'active' : ''}`} onClick={() => setScope('ALL')}>All reports</button>
            </div>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <label className="pms-check"><Checkbox checked={people.length > 0 && people.every((p) => recipients.includes(p.id))} onChange={(e) => setRecipients(e.checked ? people.map((p) => p.id) : [])} /> Select all ({people.length})</label>
              <label className="pms-check"><Checkbox checked={includeMe} onChange={(e) => setIncludeMe(!!e.checked)} /> Include myself</label>
            </div>
            <div className="pms-pick-list">
              {people.map((p) => {
                const s = db.sheets.find((x) => x.cycleId === cycle.id && x.employeeId === p.id)
                const ok = !!s && sheetEditable(s)
                return (
                  <label key={p.id} className={`pms-pick ${recipients.includes(p.id) ? 'is-on' : ''}`}>
                    <Checkbox checked={recipients.includes(p.id)} onChange={(e) => setRecipients((r) => e.checked ? [...r, p.id] : r.filter((x) => x !== p.id))} />
                    <Avatar name={p.name} size={28} />
                    <span className="flex-grow-1"><b>{p.name}</b><small>{p.designation} · {p.department}</small></span>
                    {s ? <SheetStatusBadge status={s.status} /> : <span className="pms-hint">No sheet</span>}
                    {!ok && <i className="pi pi-exclamation-triangle pms-text-warn" title="Sheet not editable: Assign will skip; Suggest still works" />}
                  </label>
                )
              })}
            </div>
            <p className="pms-hint mt-2"><i className="pi pi-info-circle" /> Assign works only for sheets that are Not Started, Draft or Sent Back. Suggestions can go to anyone.</p>
          </>
        )}

        {step === 2 && (
          <div className="row g-3">
            <div className="col-12">
              <div className="pms-radio-row">
                <label className={`pms-radio-card ${mode === 'ASSIGN' ? 'is-on' : ''}`}>
                  <RadioButton checked={mode === 'ASSIGN'} onChange={() => setMode('ASSIGN')} />
                  <span><b>Assign</b><small>Added to each sheet automatically, tagged “Assigned by you”.</small></span>
                </label>
                <label className={`pms-radio-card ${mode === 'SUGGEST' ? 'is-on' : ''}`}>
                  <RadioButton checked={mode === 'SUGGEST'} onChange={() => setMode('SUGGEST')} />
                  <span><b>Suggest</b><small>Goes to their Suggestions; they decide whether to add it.</small></span>
                </label>
              </div>
            </div>
            <div className="col-md-6">
              <SelectField label="What the employee may edit" value={editRights} onChange={(v) => setEditRights(v as AssignInput['editRights'])}
                options={[{ label: 'Weight only', value: 'WEIGHT' }, { label: 'Weight + target', value: 'WEIGHT_TARGET' }, { label: 'All fields', value: 'ALL' }]}
                info="Locked fields appear read-only on the employee's sheet." />
            </div>
            <div className="col-md-6">
              <div className="custom-form-input">
                <label className="custom-label">Suggested weight <Info text={`Between ${cycle.rules.minWeight}% and ${cycle.rules.maxWeight}%.`} /></label>
                <InputNumber value={weight} onValueChange={(e) => setWeight(e.value ?? 0)} suffix="%" min={0} max={100} inputClassName="custom-input" className="w-100" />
              </div>
            </div>
            {mode === 'ASSIGN' && (
              <div className="col-12"><label className="pms-check"><Checkbox checked={mandatory} onChange={(e) => setMandatory(!!e.checked)} /> Mandatory: the employee cannot delete this goal</label></div>
            )}
            <div className="col-12"><TextAreaField label="Message" value={message} onChange={setMessage} placeholder="Why this goal matters (optional)" rows={2} /></div>
          </div>
        )}

        {step === 3 && (
          <div className="pms-card">
            <h6>Summary</h6>
            <dl className="pms-dl">
              <dt>Goal</dt><dd><b>{draft.title}</b><br /><small>{draft.kpi} · target {formatValue(draft.target, uom)}</small></dd>
              <dt>Mode</dt><dd>{mode === 'ASSIGN' ? 'Assign (added automatically)' : 'Suggest (goes to Suggestions)'}</dd>
              <dt>Recipients</dt><dd>{[...recipients, ...(includeMe ? [me.id] : [])].map((id) => db.employees.find((e) => e.id === id)?.name).join(', ')}</dd>
              <dt>Employee may edit</dt><dd>{editRights === 'WEIGHT' ? 'Weight only' : editRights === 'WEIGHT_TARGET' ? 'Weight and target' : 'All fields'}</dd>
              <dt>Suggested weight</dt><dd>{weight}%</dd>
              {mode === 'ASSIGN' && <><dt>Mandatory</dt><dd>{mandatory ? 'Yes' : 'No'}</dd></>}
              {src === 'MINE' && <><dt>Alignment</dt><dd>Linked to your goal for cascading</dd></>}
            </dl>
          </div>
        )}
        {err && <div className="pms-banner pms-banner--danger mt-3"><i className="pi pi-exclamation-circle" /><div>{err}</div></div>}
      </div>
      <div className="pms-drawer__foot">
        <button type="button" className="cancel-btn" onClick={step === 0 ? onClose : () => setStep(step - 1)}>{step === 0 ? 'Cancel' : 'Back'}</button>
        <button type="button" className="apply-btn" onClick={next}>
          {step < 3 ? <>Next <i className="pi pi-arrow-right" /></> : <><i className="pi pi-check" /> {mode === 'ASSIGN' ? 'Assign' : 'Suggest'}</>}
        </button>
      </div>
    </Sidebar>
  )
}
