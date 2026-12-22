/* =====================================================================
   Configuration editors shared by Admin Configuration (§5.7, org defaults)
   and Cycle Set-up tabs (§5.4.2, per-cycle overrides). Controlled: value in,
   onChange out. Each setting shows description, control and a "Default"
   marker when it equals the recommended default.
   ===================================================================== */
import { useState, type ReactNode } from 'react'
import { Editor } from 'primereact/editor'
import type { ApprovalSettings, GoalRules, InstructionSettings, LockableField } from '../../domain/types'
import { defaultConfig } from '../../domain/seed'
import { Check, IconBtn, NumberInput, Radios, Select, Switch, TextInput, Tip } from '../ui/kit'

const DEF = defaultConfig()
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** One setting row: label + description on the left, control on the right. */
export function Setting({ label, desc, isDefault, children, tip, error }: { label: ReactNode; desc?: ReactNode; isDefault?: boolean; children: ReactNode; tip?: string; error?: string }) {
  return (
    <div className="pms-erp-setting">
      <div className="pms-erp-setting__text">
        <div className="pms-erp-setting__label">
          {label}{tip && <Tip text={tip} />}
          {isDefault !== undefined && (isDefault ? <span className="pms-erp-default">Default</span> : <span className="pms-erp-changed">Changed</span>)}
        </div>
        {desc && <div className="pms-erp-setting__desc">{desc}</div>}
        {error && <div className="invalid-feedback d-block">{error}</div>}
      </div>
      <div className="pms-erp-setting__ctl">{children}</div>
    </div>
  )
}

export function SettingGroup({ title, children, icon }: { title: string; children: ReactNode; icon?: string }) {
  return (
    <div className="pms-erp-group">
      <div className="pms-erp-group__title">{icon && <i className={`pi ${icon}`} />}{title}</div>
      {children}
    </div>
  )
}

const LOCKABLE: { key: LockableField; label: string }[] = [
  { key: 'title', label: 'Title' }, { key: 'description', label: 'Description' }, { key: 'category', label: 'Category' },
  { key: 'kpi', label: 'KPI' }, { key: 'uom', label: 'Unit' }, { key: 'direction', label: 'Direction' }, { key: 'target', label: 'Target' },
]

/* ---------------- Goal Rules (§5.7.1) ---------------- */
export function GoalRulesForm({ value: r, onChange, disabled, errors = {} }: { value: GoalRules; onChange: (v: GoalRules) => void; disabled?: boolean; errors?: Record<string, string> }) {
  const d = DEF.goalRules
  const set = (p: Partial<GoalRules>) => onChange({ ...r, ...p })
  const src = r.allowedSources
  return (
    <>
      <SettingGroup title="Goal count & weightage" icon="pi-sliders-h">
        <Setting label="Minimum / maximum goals" desc="How many goals each sheet must contain." isDefault={r.minGoals === d.minGoals && r.maxGoals === d.maxGoals} error={errors.goals}>
          <div className="d-flex align-items-center gap-2 pms-erp-range">
            <NumberInput value={r.minGoals} min={1} max={20} disabled={disabled} onChange={(v) => set({ minGoals: v ?? 1 })} />
            <span>to</span>
            <NumberInput value={r.maxGoals} min={1} max={20} disabled={disabled} onChange={(v) => set({ maxGoals: v ?? 1 })} />
          </div>
        </Setting>
        <Setting label="Weightage enabled" desc="Each goal carries a weight; the sheet total must match." isDefault={r.weightageEnabled === d.weightageEnabled}>
          <Switch label="Weightage enabled" value={r.weightageEnabled} disabled={disabled} onChange={(v) => set({ weightageEnabled: v })} />
        </Setting>
        {r.weightageEnabled && (
          <>
            <Setting label="Total weightage" desc="Sheet total employees must reach before submitting." isDefault={r.totalWeight === d.totalWeight}>
              <div className="pms-erp-num"><NumberInput value={r.totalWeight} suffix="%" min={1} max={100} disabled={disabled} onChange={(v) => set({ totalWeight: v ?? 100 })} /></div>
            </Setting>
            <Setting label="Weight per goal" desc="Minimum and maximum weight of a single goal." isDefault={r.minWeight === d.minWeight && r.maxWeight === d.maxWeight} error={errors.weight}>
              <div className="d-flex align-items-center gap-2 pms-erp-range">
                <NumberInput value={r.minWeight} suffix="%" min={0} max={100} disabled={disabled} onChange={(v) => set({ minWeight: v ?? 0 })} />
                <span>to</span>
                <NumberInput value={r.maxWeight} suffix="%" min={0} max={100} disabled={disabled} onChange={(v) => set({ maxWeight: v ?? 100 })} />
              </div>
            </Setting>
          </>
        )}
        <Setting label="Target value mandatory" isDefault={r.targetMandatory === d.targetMandatory}>
          <Switch label="Target value mandatory" value={r.targetMandatory} disabled={disabled} onChange={(v) => set({ targetMandatory: v })} />
        </Setting>
        <Setting label="Allow goal cascading" desc="Employees can break each goal into sub-goals. Sub-goals carry no weight or rating of their own." isDefault={r.allowCascading === d.allowCascading}>
          <Switch label="Allow goal cascading" value={r.allowCascading} disabled={disabled} onChange={(v) => set({ allowCascading: v })} />
        </Setting>
        {r.allowCascading && (
          <Setting label="Maximum sub-goals per goal" desc="How many sub-goals one goal may have (at least 1)." isDefault={r.maxSubGoals === d.maxSubGoals} error={errors.subGoals}>
            <div className="pms-erp-num"><NumberInput value={r.maxSubGoals} min={1} max={10} disabled={disabled} onChange={(v) => set({ maxSubGoals: v ?? 1 })} /></div>
          </Setting>
        )}
        <Setting label="Category weight limits" desc="Enforce min / max weight per category from the Goal Category master." isDefault={r.categoryWeightLimits === d.categoryWeightLimits}>
          <Switch label="Category weight limits" value={r.categoryWeightLimits} disabled={disabled} onChange={(v) => set({ categoryWeightLimits: v })} />
        </Setting>
      </SettingGroup>

      <SettingGroup title="Goal sources & editing" icon="pi-sitemap">
        <Setting label="Allowed goal sources" desc="Ways an employee can add goals." isDefault={same(src, d.allowedSources)} error={errors.sources}>
          <div className="d-flex flex-wrap gap-3">
            {([['library', 'Library'], ['custom', 'Custom'], ['copy', 'Copy previous year'], ['shared', 'Shared'], ['suggested', 'Suggested']] as const).map(([k, l]) => (
              <Check key={k} label={l} value={src[k]} disabled={disabled} onChange={(v) => set({ allowedSources: { ...src, [k]: v } })} />
            ))}
          </div>
        </Setting>
        <Setting label="Library fields editable by employee" desc="Unticked fields are locked when a library goal is added. Each library goal can override this." isDefault={same([...r.libraryEditable].sort(), [...d.libraryEditable].sort())}>
          <div className="d-flex flex-wrap gap-3">
            {LOCKABLE.map((f) => (
              <Check key={f.key} label={f.label} value={r.libraryEditable.includes(f.key)} disabled={disabled}
                onChange={(v) => set({ libraryEditable: v ? [...r.libraryEditable, f.key] : r.libraryEditable.filter((x) => x !== f.key) })} />
            ))}
          </div>
        </Setting>
        <Setting label="Copy previous year: weight handling" isDefault={r.copyWeightHandling === d.copyWeightHandling}>
          <Radios value={r.copyWeightHandling} disabled={disabled} onChange={(v) => set({ copyWeightHandling: v })} options={[{ value: 'KEEP', label: 'Keep weights' }, { value: 'RESET', label: 'Reset to 0' }]} />
        </Setting>
        <Setting label="Alignment to parent goal" desc="Whether goals must link to a manager or organisation goal." isDefault={r.alignment === d.alignment}>
          <Radios value={r.alignment} disabled={disabled} onChange={(v) => set({ alignment: v })} options={[{ value: 'HIDDEN', label: 'Hidden' }, { value: 'OPTIONAL', label: 'Optional' }, { value: 'MANDATORY', label: 'Mandatory' }]} />
        </Setting>
        <Setting label="Goal visibility" isDefault={r.visibility === d.visibility}>
          <Radios value={r.visibility} disabled={disabled} onChange={(v) => set({ visibility: v })} options={[{ value: 'CHAIN', label: 'Employee, manager chain, HR' }, { value: 'DEPARTMENT', label: '+ Department' }]} />
        </Setting>
      </SettingGroup>
    </>
  )
}

/* ---------------- Approval Workflow (§5.7.2) ---------------- */
export function ApprovalForm({ value: a, onChange, disabled }: { value: ApprovalSettings; onChange: (v: ApprovalSettings) => void; disabled?: boolean }) {
  const d = DEF.approval
  const set = (p: Partial<ApprovalSettings>) => onChange({ ...a, ...p })
  const sw = (k: keyof ApprovalSettings, label: string, desc?: string) => (
    <Setting label={label} desc={desc} isDefault={a[k] === d[k]}>
      <Switch label={label} value={!!a[k]} disabled={disabled} onChange={(v) => set({ [k]: v } as Partial<ApprovalSettings>)} />
    </Setting>
  )
  return (
    <>
      <div className="pms-erp-flow">
        <span>Employee</span><i className="pi pi-arrow-right" />
        <span>Line manager</span><i className="pi pi-arrow-right" />
        {a.levels === 2 && <><span className="is-l2">L2 approver<small>by rule</small></span><i className="pi pi-arrow-right" /></>}
        <span className="is-done">Approved</span>
      </div>
      <SettingGroup title="Routing" icon="pi-directions">
        {sw('approvalRequired', 'Approval required', 'When off, submitted sheets are approved automatically.')}
        <Setting label="Approval levels" desc="Level 2 uses the second-level approver rules in Personas & Access." isDefault={a.levels === d.levels}>
          <div style={{ width: 260 }}><Select value={String(a.levels)} disabled={disabled || !a.approvalRequired} options={[{ value: '1', label: '1 level: line manager' }, { value: '2', label: '2 levels: + L2 approver by rule' }]} onChange={(v) => set({ levels: Number(v) as 1 | 2 })} /></div>
        </Setting>
        <Setting label="No-manager routing" desc="Where sheets of employees without a manager go." isDefault={a.noManagerRouting === d.noManagerRouting}>
          <div style={{ width: 260 }}><Select value={a.noManagerRouting} disabled={disabled} options={[{ value: 'HRBP', label: 'HR Business Partner' }, { value: 'PMS_ADMIN', label: 'PMS Admin' }]} onChange={(v) => set({ noManagerRouting: v as ApprovalSettings['noManagerRouting'] })} /></div>
        </Setting>
        <Setting label="Auto-approve after X days" desc="Pending sheets are approved automatically after this many days." isDefault={a.autoApproveDays === d.autoApproveDays}>
          <div className="d-flex align-items-center gap-2">
            <Switch label="Auto-approve" value={a.autoApproveDays !== null} disabled={disabled} onChange={(v) => set({ autoApproveDays: v ? 10 : null })} />
            {a.autoApproveDays !== null && <div className="pms-erp-num"><NumberInput value={a.autoApproveDays} min={1} max={60} suffix=" days" disabled={disabled} onChange={(v) => set({ autoApproveDays: v ?? 10 })} /></div>}
          </div>
        </Setting>
      </SettingGroup>
      <SettingGroup title="Manager & employee actions" icon="pi-user-edit">
        {sw('managerCanEdit', 'Manager can edit goals', 'Edit & approve; changes are shown to the employee as old → new.')}
        {sw('managerCanAdd', 'Manager can add goals')}
        <Setting label="Manager can delete goals" isDefault={a.managerCanDelete === d.managerCanDelete}>
          <Radios value={a.managerCanDelete} disabled={disabled} onChange={(v) => set({ managerCanDelete: v })} options={[{ value: 'NONE', label: 'No' }, { value: 'ASSIGNED', label: 'Assigned goals only' }, { value: 'ALL', label: 'Any goal' }]} />
        </Setting>
        {sw('sendBackCommentMandatory', 'Comment mandatory on send-back')}
        {sw('acknowledgeAfterEdit', 'Employee acknowledgement after manager edit')}
        {sw('allowWithdraw', 'Employee can withdraw submission')}
        {sw('bulkApprove', 'Bulk approve', 'Managers can approve several sheets at once from My Team Goals.')}
        {sw('allowChangeRequests', 'Mid-year goal change requests', 'Approved goals can be reopened by request; the manager re-approves.')}
      </SettingGroup>
    </>
  )
}

/* ---------------- Instructions & Help (§5.7.5) ---------------- */
const INSTR_TABS: { key: 'goals' | 'team' | 'checkin' | 'yearEnd'; label: string; where: string }[] = [
  { key: 'goals', label: 'My Goals', where: 'top of My Goals' },
  { key: 'team', label: 'My Team Goals', where: 'top of My Team Goals' },
  { key: 'checkin', label: 'Check-in', where: 'check-in phase' },
  { key: 'yearEnd', label: 'Year-End', where: 'year-end phase' },
]

export function InstructionsForm({ value: v, onChange, disabled }: { value: InstructionSettings; onChange: (v: InstructionSettings) => void; disabled?: boolean }) {
  const [tab, setTab] = useState<(typeof INSTR_TABS)[number]['key']>('goals')
  const set = (p: Partial<InstructionSettings>) => onChange({ ...v, ...p })
  const cur = INSTR_TABS.find((t) => t.key === tab)!
  return (
    <div className="row g-4">
      <div className="col-lg-7">
        <div className="pms-erp-seg mb-2" role="tablist">
          {INSTR_TABS.map((t) => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'is-on' : ''} onClick={() => setTab(t.key)}>{t.label}</button>)}
        </div>
        <Editor
          key={tab}
          value={v[tab]}
          readOnly={disabled}
          style={{ height: 220 }}
          onTextChange={(e) => set({ [tab]: e.htmlValue ?? '' } as Partial<InstructionSettings>)}
        />
        <small className="pms-erp-hint">Shown in the collapsible instruction panel at the {cur.where} in ESS.</small>

        <div className="mt-3">
          <label className="form-label">Help links</label>
          {v.links.map((l, i) => (
            <div key={i} className="d-flex gap-2 mb-2 align-items-start">
              <div className="flex-grow-1"><TextInput value={l.label} placeholder="Label, e.g. User guide (PDF)" disabled={disabled} onChange={(x) => set({ links: v.links.map((y, j) => (j === i ? { ...y, label: x } : y)) })} /></div>
              <div className="flex-grow-1"><TextInput value={l.url} placeholder="https://" disabled={disabled} onChange={(x) => set({ links: v.links.map((y, j) => (j === i ? { ...y, url: x } : y)) })} /></div>
              <IconBtn icon="pi-trash" tone="danger" title="Remove link" disabled={disabled} onClick={() => set({ links: v.links.filter((_, j) => j !== i) })} />
            </div>
          ))}
          {!disabled && <button type="button" className="pms-erp-link" onClick={() => set({ links: [...v.links, { label: '', url: '' }] })}><i className="pi pi-plus" /> Add link</button>}
        </div>
        <div className="mt-3">
          <Check label="Enable first-time walkthrough (coach marks) in ESS" value={v.walkthrough} disabled={disabled} onChange={(x) => set({ walkthrough: x })} />
        </div>
      </div>
      <div className="col-lg-5">
        <label className="form-label">ESS preview</label>
        <div className="pms-erp-ess-preview">
          <div className="pms-erp-ess-preview__head"><i className="pi pi-info-circle" /> {tab === 'team' ? "Reviewing your team's goals" : tab === 'checkin' ? 'How to check in' : tab === 'yearEnd' ? 'How to complete your year-end review' : 'How to set your goals'}</div>
          <div className="pms-erp-ess-preview__body" dangerouslySetInnerHTML={{ __html: v[tab] || '<p class="text-muted">No text yet.</p>' }} />
          {v.links.filter((l) => l.label).length > 0 && (
            <div className="pms-erp-ess-preview__links">{v.links.filter((l) => l.label).map((l, i) => <span key={i}><i className="pi pi-external-link" /> {l.label}</span>)}</div>
          )}
        </div>
      </div>
    </div>
  )
}
