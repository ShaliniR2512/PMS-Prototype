/* =====================================================================
   Part 2 configuration editors (BRD "Admin Configuration"), shared by
   Admin Configuration (org defaults) and Cycle Set-up › Check-in & Review
   (per-cycle copy). Controlled: value in, onChange out.
   ===================================================================== */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Editor } from 'primereact/editor'
import type { CalibrationSettings, CheckinSettings, CompExclusion, CompSettings, ReviewTemplate } from '../../domain/types'
import { defaultConfig } from '../../domain/seed'
import { calibrationErrors, compSettingsErrors, reviewTemplateErrors } from '../../domain/admin'
import { useDb } from '../../store/db'
import { Check, Guide, MultiSelectField, NumberInput, Radios, Select, Switch } from '../ui/kit'
import { Setting, SettingGroup } from './forms'

const DEF = defaultConfig()
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const GRADES = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8']

function Errors({ list }: { list: string[] }) {
  if (!list.length) return null
  return <Guide tone="error" title="Fix before saving"><ul className="mb-0 ps-3">{list.map((e) => <li key={e}>{e}</li>)}</ul></Guide>
}

/* ---------------- Check-ins & Mid-year ---------------- */
export function CheckinsForm({ value: c, onChange, disabled }: { value: CheckinSettings; onChange: (v: CheckinSettings) => void; disabled?: boolean }) {
  const d = DEF.checkins
  const set = (p: Partial<CheckinSettings>) => onChange({ ...c, ...p })
  const f = c.midYearFields
  return (
    <>
      <SettingGroup title="Regular check-ins" icon="pi-calendar">
        <Setting label="Check-in frequency" desc="Employees update progress on approved goals once per period. Ad hoc = whenever they like." isDefault={c.frequency === d.frequency}>
          <Radios value={c.frequency} disabled={disabled} onChange={(v) => set({ frequency: v })} options={[{ value: 'MONTHLY', label: 'Monthly' }, { value: 'QUARTERLY', label: 'Quarterly' }, { value: 'ADHOC', label: 'Ad hoc' }]} />
        </Setting>
        <Setting label="Manager response required" desc="A check-in is complete only when the manager comments." isDefault={c.managerResponseRequired === d.managerResponseRequired}>
          <Switch label="Manager response required" value={c.managerResponseRequired} disabled={disabled} onChange={(v) => set({ managerResponseRequired: v })} />
        </Setting>
      </SettingGroup>
      <SettingGroup title="Continuous feedback" icon="pi-comments">
        <Setting label="Continuous feedback" desc="Anyone can give feedback to a colleague at any time, linked to a goal or competency." isDefault={c.continuousFeedback === d.continuousFeedback}>
          <Switch label="Continuous feedback" value={c.continuousFeedback} disabled={disabled} onChange={(v) => set({ continuousFeedback: v })} />
        </Setting>
        {c.continuousFeedback && (
          <Setting label="Default visibility" desc="The giver can change it per note." isDefault={c.feedbackVisibility === d.feedbackVisibility}>
            <Radios value={c.feedbackVisibility} disabled={disabled} onChange={(v) => set({ feedbackVisibility: v })} options={[{ value: 'MANAGER', label: 'Manager only' }, { value: 'SHARED', label: 'Shared with the employee' }]} />
          </Setting>
        )}
      </SettingGroup>
      <SettingGroup title="Mid-year review" icon="pi-flag">
        <Setting label="Mid-year fields" desc="What the employee fills in when the Mid-Year phase is open." isDefault={same(f, d.midYearFields)}>
          <div className="d-flex flex-wrap gap-3">
            {([['actual', 'Actual to date'], ['status', 'Status'], ['comment', 'Comment per goal'], ['summary', 'Overall summary'], ['changeRequest', 'Request goal change']] as const).map(([k, l]) => (
              <Check key={k} label={l} value={f[k]} disabled={disabled} onChange={(v) => set({ midYearFields: { ...f, [k]: v } })} />
            ))}
          </div>
        </Setting>
        <Setting label="Indicative mid-year rating" desc="Manager gives a non-binding rating at mid-year. Off by default to keep the focus on development." isDefault={c.indicativeRating === d.indicativeRating}>
          <Switch label="Indicative rating" value={c.indicativeRating} disabled={disabled} onChange={(v) => set({ indicativeRating: v })} />
        </Setting>
      </SettingGroup>
    </>
  )
}

/* ---------------- Review Template (S-A5) ---------------- */
const RT_TABS = [
  { key: 'scoring', label: 'Components & scoring' },
  { key: 'steps', label: 'Steps' },
  { key: 'visibility', label: 'Visibility' },
] as const

export function ReviewTemplateForm({ value: t, onChange, disabled }: { value: ReviewTemplate; onChange: (v: ReviewTemplate) => void; disabled?: boolean }) {
  const d = DEF.reviewTemplate
  const db = useDb()
  const [tab, setTab] = useState<(typeof RT_TABS)[number]['key']>('scoring')
  const set = (p: Partial<ReviewTemplate>) => onChange({ ...t, ...p })
  const st = t.steps
  const setSt = (p: Partial<ReviewTemplate['steps']>) => set({ steps: { ...st, ...p } })
  const scale = db.ratingScales.find((s) => s.id === t.ratingScaleId)
  const errs = reviewTemplateErrors(db, t)
  const rounding = [...t.rounding].sort((a, b) => a.from - b.from)
  return (
    <>
      <div className="pms-erp-seg mb-3" role="tablist">
        {RT_TABS.map((x) => <button key={x.key} type="button" role="tab" aria-selected={tab === x.key} className={tab === x.key ? 'is-on' : ''} onClick={() => setTab(x.key)}>{x.label}</button>)}
      </div>
      <Errors list={errs} />

      {tab === 'scoring' && (
        <>
          <SettingGroup title="Components & scale" icon="pi-chart-pie">
            <Setting label="Component weights" desc="Overall score = goals weight × goal score + competency weight × competency score. Must add up to 100%." isDefault={t.goalsWeight === d.goalsWeight && t.competencyWeight === d.competencyWeight}>
              <div className="d-flex align-items-center gap-2 pms-erp-range">
                <NumberInput label="Goals" value={t.goalsWeight} suffix="%" min={0} max={100} disabled={disabled} onChange={(v) => set({ goalsWeight: v ?? 0, competencyWeight: 100 - (v ?? 0) })} />
                <NumberInput label="Competencies" value={t.competencyWeight} suffix="%" min={0} max={100} disabled={disabled} onChange={(v) => set({ competencyWeight: v ?? 0, goalsWeight: 100 - (v ?? 0) })} />
              </div>
            </Setting>
            <Setting label="Rating scale" desc={<>From the <Link to="/erp/masters/rating">Rating Criteria</Link> master.</>} isDefault={t.ratingScaleId === d.ratingScaleId}>
              <div style={{ width: 260 }}><Select value={t.ratingScaleId} disabled={disabled} options={db.ratingScales.filter((s) => s.active || s.id === t.ratingScaleId).map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => set({ ratingScaleId: v })} /></div>
            </Setting>
            <Setting label="Half ratings" desc="Allow 3.5 and similar values." isDefault={t.halfRatings === d.halfRatings}>
              <Switch label="Half ratings" value={t.halfRatings} disabled={disabled} onChange={(v) => set({ halfRatings: v })} />
            </Setting>
          </SettingGroup>
          <SettingGroup title="Goal rating" icon="pi-calculator">
            <Setting label="Rating method" desc="Hybrid: the system calculates the goal rating from achievement %, the manager may change it within the limit with a reason (R21)." isDefault={t.ratingMethod === d.ratingMethod}>
              <Radios value={t.ratingMethod} disabled={disabled} onChange={(v) => set({ ratingMethod: v })} options={[{ value: 'CALCULATED', label: 'Calculated' }, { value: 'HYBRID', label: 'Hybrid' }, { value: 'MANUAL', label: 'Manual' }]} />
            </Setting>
            {t.ratingMethod === 'HYBRID' && (
              <Setting label="Override limit" desc="How far the manager may move from the calculated goal rating. 0 = no limit." isDefault={t.overrideLimit === d.overrideLimit}>
                <div className="pms-erp-num"><NumberInput value={t.overrideLimit} prefix="± " min={0} max={4} disabled={disabled} onChange={(v) => set({ overrideLimit: v ?? 0 })} /></div>
              </Setting>
            )}
            <Setting label="Achievement cap" desc="Achievement % above the cap counts as the cap (R18)." isDefault={t.achievementCap === d.achievementCap}>
              <div className="pms-erp-num"><NumberInput value={t.achievementCap} suffix="%" min={100} max={300} disabled={disabled} onChange={(v) => set({ achievementCap: v ?? 150 })} /></div>
            </Setting>
            <Setting label="Achievement % to goal rating" desc={<>Bands come from the scale. Change them in <Link to="/erp/masters/rating">Rating Criteria</Link>.</>}>
              <table className="table pms-erp-matrix pms-erp-celltable mb-0">
                <thead><tr><th>Achievement %</th><th>Goal rating</th></tr></thead>
                <tbody>
                  {(scale?.levels ?? []).slice().sort((a, b) => a.value - b.value).map((l) => (
                    <tr key={l.value}><td>{l.minPct}% {l.maxPct >= 999 ? 'and above' : `to ${l.maxPct}%`}</td><td><span className="pms-erp-dot" style={{ background: l.color }} /> {l.value} · {l.label}</td></tr>
                  ))}
                </tbody>
              </table>
            </Setting>
          </SettingGroup>
          <SettingGroup title="Overall rating" icon="pi-star">
            <Setting label="Overall score to final rating" desc="The calculated final rating is the highest row whose 'from' score the overall score reaches." isDefault={same(t.rounding, d.rounding)}>
              <table className="table pms-erp-matrix pms-erp-celltable mb-0">
                <thead><tr><th>From score</th><th>Final rating</th></tr></thead>
                <tbody>
                  {rounding.map((r, i) => (
                    <tr key={r.rating}>
                      <td style={{ width: 140 }}>
                        <NumberInput value={r.from} decimals={2} min={0} max={5} disabled={disabled || i === 0} onChange={(v) => set({ rounding: rounding.map((x, j) => (j === i ? { ...x, from: v ?? 0 } : x)) })} />
                      </td>
                      <td>{r.rating} · {scale?.levels.find((l) => l.value === r.rating)?.label ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Setting>
            <Setting label="Justification required for" desc="The manager must justify these final ratings and any change from the calculated rating (R22)." isDefault={same(t.justificationRatings, d.justificationRatings)}>
              <div className="d-flex flex-wrap gap-3">
                {(scale?.levels ?? []).slice().sort((a, b) => a.value - b.value).map((l) => (
                  <Check key={l.value} label={String(l.value)} value={t.justificationRatings.includes(l.value)} disabled={disabled}
                    onChange={(v) => set({ justificationRatings: v ? [...t.justificationRatings, l.value].sort() : t.justificationRatings.filter((x) => x !== l.value) })} />
                ))}
              </div>
            </Setting>
          </SettingGroup>
        </>
      )}

      {tab === 'steps' && (
        <>
          <SettingGroup title="Review steps" icon="pi-list-check">
            <Setting label="Self-assessment" desc="Employee enters final results, self-ratings and comments before the manager (R17, R19)." isDefault={st.selfAssessment === d.steps.selfAssessment}>
              <Switch label="Self-assessment" value={st.selfAssessment} disabled={disabled} onChange={(v) => setSt({ selfAssessment: v })} />
            </Setting>
            <Setting label="360 feedback" desc="Employee nominates providers, the manager approves, providers rate competencies." isDefault={st.feedback360 === d.steps.feedback360}>
              <Switch label="360 feedback" value={st.feedback360} disabled={disabled} onChange={(v) => setSt({ feedback360: v })} />
            </Setting>
            {st.feedback360 && (
              <Setting label="Providers and anonymity" desc="Responses are shown only in aggregate, and only once the minimum is reached (R23)." isDefault={st.feedbackMin === d.steps.feedbackMin && st.feedbackMax === d.steps.feedbackMax && st.anonymousMin === d.steps.anonymousMin}>
                <div className="d-flex align-items-end gap-2 pms-erp-range">
                  <NumberInput label="Min" value={st.feedbackMin} min={1} max={10} disabled={disabled} onChange={(v) => setSt({ feedbackMin: v ?? 1 })} />
                  <NumberInput label="Max" value={st.feedbackMax} min={1} max={10} disabled={disabled} onChange={(v) => setSt({ feedbackMax: v ?? 1 })} />
                  <NumberInput label="Show at" value={st.anonymousMin} min={1} max={10} suffix="+" disabled={disabled} onChange={(v) => setSt({ anonymousMin: v ?? 1 })} />
                </div>
              </Setting>
            )}
            <Setting label="Second-level review" desc="The manager's manager approves the assessment before calibration." isDefault={st.secondLevel === d.steps.secondLevel}>
              <Switch label="Second-level review" value={st.secondLevel} disabled={disabled} onChange={(v) => setSt({ secondLevel: v })} />
            </Setting>
            {st.secondLevel && (
              <Setting label="Second level applies to grades" isDefault={same(st.secondLevelGrades, d.steps.secondLevelGrades)}>
                <div style={{ width: 300 }}><MultiSelectField value={st.secondLevelGrades} options={GRADES.map((g) => ({ value: g, label: g }))} disabled={disabled} onChange={(v) => setSt({ secondLevelGrades: v })} /></div>
              </Setting>
            )}
          </SettingGroup>
          <SettingGroup title="Talent inputs from the manager" icon="pi-users">
            <Setting label="Potential (low / medium / high)" desc="Feeds the 9-box in calibration." isDefault={st.potential === d.steps.potential}>
              <Switch label="Potential" value={st.potential} disabled={disabled} onChange={(v) => setSt({ potential: v })} />
            </Setting>
            <Setting label="Promotion recommendation" isDefault={st.promotion === d.steps.promotion}>
              <Switch label="Promotion" value={st.promotion} disabled={disabled} onChange={(v) => setSt({ promotion: v })} />
            </Setting>
            <Setting label="Flight risk" isDefault={st.flightRisk === d.steps.flightRisk}>
              <Switch label="Flight risk" value={st.flightRisk} disabled={disabled} onChange={(v) => setSt({ flightRisk: v })} />
            </Setting>
          </SettingGroup>
        </>
      )}

      {tab === 'visibility' && (
        <SettingGroup title="Who sees what" icon="pi-eye">
          <Setting label="Self-ratings visible to the manager" desc="When off, the manager sees self-ratings only after submitting their own." isDefault={st.selfVisibleToManager === d.steps.selfVisibleToManager}>
            <Switch label="Self-ratings visible" value={st.selfVisibleToManager} disabled={disabled} onChange={(v) => setSt({ selfVisibleToManager: v })} />
          </Setting>
          <Setting label="Final rating visible to the employee" desc="Ratings stay hidden until HR releases them (R23, R26)." isDefault={t.visibility === d.visibility}>
            <Radios value={t.visibility} disabled={disabled} onChange={(v) => set({ visibility: v })} options={[{ value: 'AFTER_RELEASE', label: 'After release' }, { value: 'AFTER_DISCUSSION', label: 'After release and discussion' }]} />
          </Setting>
        </SettingGroup>
      )}
    </>
  )
}

/* ---------------- Calibration & Release ---------------- */
const EXCL: { value: CompExclusion; label: string }[] = [
  { value: 'NOTICE', label: 'On notice period' }, { value: 'SEPARATED', label: 'Separated before the effective date' }, { value: 'LONG_LEAVE', label: 'On unpaid long leave' },
]
const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']
const MON_LABEL = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function MonthDay({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [m, d] = value.split('-')
  const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'))
  return (
    <div className="d-flex gap-2">
      <div style={{ width: 90 }}><Select value={d} disabled={disabled} options={days.map((x) => ({ value: x, label: String(Number(x)) }))} onChange={(v) => onChange(`${m}-${v}`)} /></div>
      <div style={{ width: 110 }}><Select value={m} disabled={disabled} options={MONTHS.map((x, i) => ({ value: x, label: MON_LABEL[i]! }))} onChange={(v) => onChange(`${v}-${d}`)} /></div>
    </div>
  )
}

export function CalibrationForm({ value: c, onChange, disabled }: { value: CalibrationSettings; onChange: (v: CalibrationSettings) => void; disabled?: boolean }) {
  const d = DEF.calibration
  const set = (p: Partial<CalibrationSettings>) => onChange({ ...c, ...p })
  const rl = c.release, el = c.eligibility
  const setRl = (p: Partial<CalibrationSettings['release']>) => set({ release: { ...rl, ...p } })
  const setEl = (p: Partial<CalibrationSettings['eligibility']>) => set({ eligibility: { ...el, ...p } })
  const g = [...c.guideline].sort((a, b) => b.rating - a.rating)
  return (
    <>
      <Errors list={calibrationErrors(c)} />
      <SettingGroup title="Calibration" icon="pi-sliders-v">
        <Setting label="Calibration" desc="When off, the manager's (and second level's) rating becomes final." isDefault={c.enabled === d.enabled}>
          <Switch label="Calibration" value={c.enabled} disabled={disabled} onChange={(v) => set({ enabled: v })} />
        </Setting>
        {c.enabled && (
          <>
            <Setting label="Pools" desc="How Auto-build groups employees doing comparable work." isDefault={c.poolBy === d.poolBy && c.minPoolSize === d.minPoolSize}>
              <div className="d-flex align-items-end gap-2">
                <div style={{ width: 240 }}><Select label="Group by" value={c.poolBy} disabled={disabled} options={[{ value: 'BU_BAND', label: 'Business unit and grade band' }, { value: 'BU', label: 'Business unit' }, { value: 'DEPARTMENT', label: 'Department' }]} onChange={(v) => set({ poolBy: v as CalibrationSettings['poolBy'] })} /></div>
                <div className="pms-erp-num"><NumberInput label="Aim for at least" value={c.minPoolSize} min={1} max={200} disabled={disabled} onChange={(v) => set({ minPoolSize: v ?? 1 })} /></div>
              </div>
            </Setting>
            <Setting label="Guideline distribution" desc="A reference, not a forced curve. Pools outside it are flagged on the board." isDefault={same(c.guideline, d.guideline)}>
              <table className="table pms-erp-matrix pms-erp-celltable mb-0">
                <thead><tr><th>Rating</th><th>Min %</th><th>Max %</th></tr></thead>
                <tbody>
                  {g.map((r) => (
                    <tr key={r.rating}>
                      <td>{r.rating}</td>
                      <td style={{ width: 110 }}><NumberInput value={r.min} min={0} max={100} disabled={disabled} onChange={(v) => set({ guideline: c.guideline.map((x) => (x.rating === r.rating ? { ...x, min: v ?? 0 } : x)) })} /></td>
                      <td style={{ width: 110 }}><NumberInput value={r.max} min={0} max={100} disabled={disabled} onChange={(v) => set({ guideline: c.guideline.map((x) => (x.rating === r.rating ? { ...x, max: v ?? 0 } : x)) })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Setting>
            <Setting label="When a pool is outside the guideline" isDefault={c.enforcement === d.enforcement}>
              <Radios value={c.enforcement} disabled={disabled} onChange={(v) => set({ enforcement: v })} options={[{ value: 'WARN', label: 'Warn only' }, { value: 'BLOCK', label: 'Justification needed to lock' }]} />
            </Setting>
            <Setting label="Reason for every change" desc="Each rating or potential change on the board records a reason (R25)." isDefault={c.reasonMandatory === d.reasonMandatory}>
              <Switch label="Reason mandatory" value={c.reasonMandatory} disabled={disabled} onChange={(v) => set({ reasonMandatory: v })} />
            </Setting>
          </>
        )}
      </SettingGroup>
      <SettingGroup title="Release, discussion & appeal" icon="pi-send">
        <Setting label="Release to managers first" desc="Managers see final ratings before employees so they can prepare (R26)." isDefault={rl.managersFirst === d.release.managersFirst}>
          <Switch label="Managers first" value={rl.managersFirst} disabled={disabled} onChange={(v) => setRl({ managersFirst: v })} />
        </Setting>
        <Setting label="Discussion before acknowledgement" desc="The manager records the review conversation before the employee can acknowledge." isDefault={rl.discussionRequired === d.release.discussionRequired}>
          <Switch label="Discussion required" value={rl.discussionRequired} disabled={disabled} onChange={(v) => setRl({ discussionRequired: v })} />
        </Setting>
        <Setting label="Employee acknowledgement" desc="Acknowledging confirms receipt, not agreement (R27)." isDefault={rl.ackRequired === d.release.ackRequired}>
          <Switch label="Acknowledgement" value={rl.ackRequired} disabled={disabled} onChange={(v) => setRl({ ackRequired: v })} />
        </Setting>
        <Setting label="Appeals" desc="One appeal per cycle, within the window after release (R28)." isDefault={rl.appealsEnabled === d.release.appealsEnabled && rl.appealWindowDays === d.release.appealWindowDays && rl.appealReviewers === d.release.appealReviewers}>
          <div className="d-flex align-items-end gap-2 flex-wrap">
            <Switch label="Appeals" value={rl.appealsEnabled} disabled={disabled} onChange={(v) => setRl({ appealsEnabled: v })} />
            {rl.appealsEnabled && <>
              <div className="pms-erp-num"><NumberInput label="Window" value={rl.appealWindowDays} min={1} max={60} suffix=" days" disabled={disabled} onChange={(v) => setRl({ appealWindowDays: v ?? 7 })} /></div>
              <div style={{ width: 170 }}><Select label="Reviewed by" value={rl.appealReviewers} disabled={disabled} options={[{ value: 'HRBP_HOD', label: 'HRBP and HOD' }, { value: 'HRBP', label: 'HRBP' }, { value: 'HOD', label: 'HOD' }]} onChange={(v) => setRl({ appealReviewers: v as CalibrationSettings['release']['appealReviewers'] })} /></div>
            </>}
          </div>
        </Setting>
      </SettingGroup>
      <SettingGroup title="Eligibility" icon="pi-user-minus">
        <Setting label="Rating cut-off" desc="Employees who joined after this day of the cycle's first year are not rated this cycle (R34)." isDefault={el.ratingCutoff === d.eligibility.ratingCutoff}>
          <MonthDay value={el.ratingCutoff} disabled={disabled} onChange={(v) => setEl({ ratingCutoff: v })} />
        </Setting>
        <Setting label="Proration" desc="Increments and bonuses are prorated for months served." isDefault={el.proration === d.eligibility.proration}>
          <Switch label="Proration" value={el.proration} disabled={disabled} onChange={(v) => setEl({ proration: v })} />
        </Setting>
        <Setting label="Excluded from compensation" desc="Rated, but not given merit or bonus." isDefault={same(el.compExclusions, d.eligibility.compExclusions)}>
          <div className="d-flex flex-column gap-1">
            {EXCL.map((x) => <Check key={x.value} label={x.label} value={el.compExclusions.includes(x.value)} disabled={disabled} onChange={(v) => setEl({ compExclusions: v ? [...el.compExclusions, x.value] : el.compExclusions.filter((y) => y !== x.value) })} />)}
          </div>
        </Setting>
        <Setting label="Mid-year transfers" desc="Who rates an employee who changed manager during the cycle (R24)." isDefault={el.transferRule === d.eligibility.transferRule}>
          <Radios value={el.transferRule} disabled={disabled} onChange={(v) => setEl({ transferRule: v })} options={[{ value: 'PREVIOUS_INPUT', label: 'Current manager, with input from the previous one' }, { value: 'CURRENT_ONLY', label: 'Current manager only' }]} />
        </Setting>
      </SettingGroup>
    </>
  )
}

/* ---------------- Compensation Link ---------------- */
const LETTER_TABS = [{ key: 'increment', label: 'Increment' }, { key: 'bonus', label: 'Bonus' }, { key: 'promotion', label: 'Promotion' }] as const
const LETTER_VARS = ['{name}', '{designation}', '{cycle}', '{rating}', '{ratingLabel}', '{oldCtc}', '{newCtc}', '{meritPct}', '{increment}', '{effectiveDate}', '{bonus}', '{months}', '{newGrade}', '{newDesignation}', '{promotionPct}']

export function CompensationForm({ value: s, onChange, disabled, hideBands }: { value: CompSettings; onChange: (v: CompSettings) => void; disabled?: boolean; hideBands?: boolean }) {
  const d = DEF.compensation
  const db = useDb()
  const [lt, setLt] = useState<(typeof LETTER_TABS)[number]['key']>('increment')
  const set = (p: Partial<CompSettings>) => onChange({ ...s, ...p })
  const labels = db.ratingScales.find((x) => x.id === db.config.reviewTemplate.ratingScaleId)?.levels ?? []
  const lab = (r: number) => labels.find((l) => l.value === r)?.label ?? ''
  return (
    <>
      <Errors list={compSettingsErrors(s)} />
      <SettingGroup title="Merit increase" icon="pi-percentage">
        <Setting label="Rating source" desc="Only final ratings released to employees are used (R30).">
          <span className="text-muted">Final released rating</span>
        </Setting>
        <Setting label="Merit matrix" desc="Guideline merit % by final rating and compa-ratio (current fixed ÷ band midpoint). Lower in band = higher %." isDefault={same(s.meritMatrix, d.meritMatrix)}>
          <div className="table-responsive">
            <table className="table pms-erp-matrix pms-erp-celltable mb-0">
              <thead><tr><th>Compa-ratio</th>{[1, 2, 3, 4, 5].map((r) => <th key={r} title={lab(r)}>Rating {r}</th>)}</tr></thead>
              <tbody>
                {s.meritMatrix.map((row, i) => (
                  <tr key={row.crFrom}>
                    <td style={{ whiteSpace: 'nowrap' }}>{row.label}</td>
                    {row.pct.map((p, j) => (
                      <td key={j} style={{ width: 92 }}>
                        <NumberInput value={p} decimals={1} min={0} max={50} suffix="%" disabled={disabled}
                          onChange={(v) => set({ meritMatrix: s.meritMatrix.map((m, k) => (k === i ? { ...m, pct: m.pct.map((x, l) => (l === j ? v ?? 0 : x)) } : m)) })} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Setting>
        <Setting label="Allowed range" desc="Managers may recommend the guideline ± this many points; outside it needs a justification and Finance approval (R31)." isDefault={s.meritRange === d.meritRange}>
          <div className="pms-erp-num"><NumberInput value={s.meritRange} prefix="± " suffix=" pts" decimals={1} min={0} max={10} disabled={disabled} onChange={(v) => set({ meritRange: v ?? 0 })} /></div>
        </Setting>
        <Setting label="Merit budget" desc="Pool = eligible fixed pay × budget %. Allocation above pool + tolerance needs Finance / CHRO approval (R32)." isDefault={s.budgetPct === d.budgetPct && s.budgetTolerancePct === d.budgetTolerancePct}>
          <div className="d-flex align-items-end gap-2 pms-erp-range">
            <NumberInput label="Budget" value={s.budgetPct} suffix="%" decimals={1} min={0} max={50} disabled={disabled} onChange={(v) => set({ budgetPct: v ?? 0 })} />
            <NumberInput label="Tolerance" value={s.budgetTolerancePct} suffix="%" decimals={1} min={0} max={20} disabled={disabled} onChange={(v) => set({ budgetTolerancePct: v ?? 0 })} />
          </div>
        </Setting>
        <Setting label="Rating 1: no merit, no bonus" desc="Employees rated 1 get a performance improvement plan instead (R35)." isDefault={s.lowRatingRule === d.lowRatingRule}>
          <Switch label="Low rating rule" value={s.lowRatingRule} disabled={disabled} onChange={(v) => set({ lowRatingRule: v })} />
        </Setting>
      </SettingGroup>
      <SettingGroup title="Bonus" icon="pi-wallet">
        <Setting label="Formula" desc="Bonus = annual fixed × target bonus % (by grade) × company factor × individual multiplier × months served ÷ 12.">
          <div className="pms-erp-num"><NumberInput label="Company factor" value={s.companyFactor} decimals={2} min={0} max={2} disabled={disabled} onChange={(v) => set({ companyFactor: v ?? 1 })} /></div>
        </Setting>
        <Setting label="Individual multiplier by rating" isDefault={same(s.bonusMultipliers, d.bonusMultipliers)}>
          <div className="d-flex gap-2 flex-wrap">
            {s.bonusMultipliers.map((m, i) => (
              <div key={i} style={{ width: 92 }}><NumberInput label={`Rating ${i + 1}`} value={m} decimals={2} min={0} max={3} prefix="× " disabled={disabled} onChange={(v) => set({ bonusMultipliers: s.bonusMultipliers.map((x, j) => (j === i ? v ?? 0 : x)) })} /></div>
            ))}
          </div>
        </Setting>
      </SettingGroup>
      <SettingGroup title="Promotion" icon="pi-angle-double-up">
        <Setting label="Eligibility and increase" desc="Recommendations outside these rules are exceptions that need a justification (R33)." isDefault={same(s.promotion, d.promotion)}>
          <div className="d-flex align-items-end gap-2 flex-wrap pms-erp-range">
            <NumberInput label="Min rating" value={s.promotion.minRating} min={1} max={5} disabled={disabled} onChange={(v) => set({ promotion: { ...s.promotion, minRating: v ?? 4 } })} />
            <NumberInput label="Years in grade" value={s.promotion.minYearsInGrade} min={0} max={10} decimals={1} disabled={disabled} onChange={(v) => set({ promotion: { ...s.promotion, minYearsInGrade: v ?? 0 } })} />
            <NumberInput label="Increase from" value={s.promotion.minIncrease} suffix="%" min={0} max={50} disabled={disabled} onChange={(v) => set({ promotion: { ...s.promotion, minIncrease: v ?? 0 } })} />
            <NumberInput label="to" value={s.promotion.maxIncrease} suffix="%" min={0} max={50} disabled={disabled} onChange={(v) => set({ promotion: { ...s.promotion, maxIncrease: v ?? 0 } })} />
          </div>
        </Setting>
      </SettingGroup>
      <SettingGroup title="Approvals & timing" icon="pi-check-square">
        <Setting label="Approval chain" desc="Manager submits; each ticked level approves in turn. Finance / CHRO sees exceptions and over-budget recommendations only." isDefault={same(s.approvalChain, d.approvalChain)}>
          <div className="pms-erp-flow mb-2">
            <span>Manager</span><i className="pi pi-arrow-right" />
            {s.approvalChain.hod && <><span>HOD</span><i className="pi pi-arrow-right" /></>}
            {s.approvalChain.cb && <><span>C&amp;B</span><i className="pi pi-arrow-right" /></>}
            {s.approvalChain.financeForExceptions && <><span className="is-l2">Finance / CHRO<small>exceptions</small></span><i className="pi pi-arrow-right" /></>}
            <span className="is-done">Approved</span>
          </div>
          <div className="d-flex flex-wrap gap-3">
            <Check label="Head of department" value={s.approvalChain.hod} disabled={disabled} onChange={(v) => set({ approvalChain: { ...s.approvalChain, hod: v } })} />
            <Check label="C&B team" value={s.approvalChain.cb} disabled={disabled} onChange={(v) => set({ approvalChain: { ...s.approvalChain, cb: v } })} />
            <Check label="Finance / CHRO for exceptions" value={s.approvalChain.financeForExceptions} disabled={disabled} onChange={(v) => set({ approvalChain: { ...s.approvalChain, financeForExceptions: v } })} />
          </div>
        </Setting>
        <Setting label="Effective date" desc="Day of the year after the cycle ends when new pay applies. Late payroll runs pay arrears." isDefault={s.effectiveMonthDay === d.effectiveMonthDay}>
          <MonthDay value={s.effectiveMonthDay} disabled={disabled} onChange={(v) => set({ effectiveMonthDay: v })} />
        </Setting>
      </SettingGroup>
      {!hideBands && (
        <SettingGroup title="Salary bands" icon="pi-table">
          <Setting label="Bands by grade" desc="Annual fixed pay. Each compensation cycle copies these and can adjust them." isDefault={same(s.bands, d.bands)}>
            <div className="table-responsive">
              <table className="table pms-erp-matrix pms-erp-celltable mb-0">
                <thead><tr><th>Grade</th><th>Min (₹)</th><th>Mid (₹)</th><th>Max (₹)</th><th>Target bonus</th></tr></thead>
                <tbody>
                  {s.bands.map((b, i) => (
                    <tr key={b.grade}>
                      <td>{b.grade}</td>
                      {(['min', 'mid', 'max'] as const).map((k) => (
                        <td key={k} style={{ width: 150 }}><NumberInput value={b[k]} min={0} disabled={disabled} onChange={(v) => set({ bands: s.bands.map((x, j) => (j === i ? { ...x, [k]: v ?? 0 } : x)) })} /></td>
                      ))}
                      <td style={{ width: 110 }}><NumberInput value={b.targetBonusPct} suffix="%" min={0} max={100} disabled={disabled} onChange={(v) => set({ bands: s.bands.map((x, j) => (j === i ? { ...x, targetBonusPct: v ?? 0 } : x)) })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Setting>
        </SettingGroup>
      )}
      <SettingGroup title="Letter templates" icon="pi-file">
        <div className="pms-erp-seg mb-2" role="tablist">
          {LETTER_TABS.map((x) => <button key={x.key} type="button" role="tab" aria-selected={lt === x.key} className={lt === x.key ? 'is-on' : ''} onClick={() => setLt(x.key)}>{x.label}</button>)}
        </div>
        <Editor key={lt} value={s.letters[lt]} readOnly={disabled} style={{ height: 200 }} onTextChange={(e) => set({ letters: { ...s.letters, [lt]: e.htmlValue ?? '' } })} />
        <small className="pms-erp-hint">Placeholders are replaced when C&amp;B generates the letters:</small>
        <div className="d-flex flex-wrap gap-2 mt-1">
          {LETTER_VARS.map((p) => <button key={p} type="button" className="pms-erp-token" disabled={disabled} onClick={() => set({ letters: { ...s.letters, [lt]: s.letters[lt].replace(/<\/p>\s*$/, ` ${p}</p>`) } })}>{p}</button>)}
        </div>
      </SettingGroup>
    </>
  )
}
