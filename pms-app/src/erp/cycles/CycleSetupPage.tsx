/* ERP › Cycle Setup › Create / Edit Cycle (§5.4.2): tabbed set-up with completion
   indicators, Save Draft always available, Launch on the Phases tab. */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { TabView, TabPanel } from 'primereact/tabview'
import { run } from '../../store/db'
import {
  audit, completeCycleIfDone, cycleDetailErrors, cycleTabState, PERIOD_OPTIONS, PHASE_LABEL, ruleErrors, saveCycle, yeStepErrors, type CycleTab,
} from '../../domain/admin'
import type { Cycle, Employee, GoalTemplate, Objective, PhaseKey } from '../../domain/types'
import { closePhase, eligibleEmployees, launchPhase, meetsEligibilityCriteria } from '../../domain/workflow'
import { fmtDate, fmtDateTime, uid } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import {
  Badge, Card, Check, DateInput, Empty, ErpModal, FormButtons, Grid, Guide, MultiSelectField, NumberInput, PageHeader,
  PrimaryBtn, Radios, RowActions, Select, TextArea, TextInput, Toggle,
} from '../ui/kit'
import { ApprovalForm, GoalRulesForm, InstructionsForm } from '../config/forms'
import { CalibrationForm, CheckinsForm, ReviewTemplateForm } from '../config/reviewForms'
import { closeReviewCycle } from '../../domain/review'
import { CYCLE_BADGE } from './CyclesPage'
import { MODEL_INFO } from '../../domain/model'
import { isOkr } from '../../domain/okr'
import { CategoryChip } from '../masters/CategoryPage'
import { TargetField, showTarget } from '../pages/LibraryPage'

const ALL_TABS: { key: CycleTab; label: string }[] = [
  { key: 'details', label: 'Details' }, { key: 'eligibility', label: 'Eligibility' }, { key: 'rules', label: 'Goal Rules' },
  { key: 'objectives', label: 'Objectives' },
  { key: 'approval', label: 'Approval' }, { key: 'review', label: 'Check-in & Review' }, { key: 'notifications', label: 'Notifications' },
  { key: 'instructions', label: 'Instructions' }, { key: 'library', label: 'Library & Org Goals' }, { key: 'phases', label: 'Phases' },
]
const STATE_ICON = { ok: ['pi-check-circle', '#12B76A', 'Complete'], warn: ['pi-exclamation-circle', '#F79009', 'Check this tab'], error: ['pi-times-circle', '#F04438', 'Needs attention before launch'] } as const

export function CycleSetupPage() {
  const { id } = useParams<{ id: string }>()
  const { db, me, can } = useErp()
  const nav = useNavigate()
  const saved = db.cycles.find((c) => c.id === id)
  const [draft, setDraft] = useState<Cycle | null>(null)
  const [tab, setTab] = useState(0)
  useEffect(() => { if (saved) setDraft(structuredClone(saved)) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // phase status lives in the store (launch / close): copy it into the draft, keep edited dates
  useEffect(() => {
    if (!saved) return
    setDraft((d) => {
      if (!d) return d
      let changed = d.status !== saved.status
      const phases = { ...d.phases }
      ;(Object.keys(phases) as PhaseKey[]).forEach((k) => {
        const s = saved.phases[k]
        if (s.status !== phases[k].status || s.launchedOn !== phases[k].launchedOn) {
          phases[k] = { ...phases[k], status: s.status, enabled: s.enabled, launchedOn: s.launchedOn, launchedBy: s.launchedBy, closedOn: s.closedOn }
          changed = true
        }
      })
      return changed ? { ...d, status: saved.status, phases } : d
    })
  }, [saved])
  const dirty = useMemo(() => !!draft && !!saved && JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved])
  const state = useMemo(() => (draft ? cycleTabState(db, draft) : null), [db, draft])

  if (!saved) return <Empty icon="pi-search" title="Cycle not found" action={<PrimaryBtn icon={null} onClick={() => nav('/erp/cycles')}>Back to cycles</PrimaryBtn>} />
  if (!draft || !state) return null

  const ro = !can('CYCLE', 'edit') || draft.status === 'CLOSED' || draft.status === 'ARCHIVED'
  const set = (p: Partial<Cycle>) => setDraft((d) => (d ? { ...d, ...p } : d))
  // model-specific tabs: Objectives only for OKR cycles
  const TABS = ALL_TABS.filter((t) => t.key !== 'objectives' || isOkr(draft))
  const blockers = TABS.filter((t) => state[t.key] === 'error')
  const save = () => {
    const r = run((d) => saveCycle(d, draft, me.id))
    toast.result(r, 'Saved')
    return r.ok
  }

  const tabHeader = (t: (typeof TABS)[number], i: number) => {
    const [icon, color, title] = STATE_ICON[state[t.key]]
    return (
      <span className="pms-erp-tabhead" title={title}>
        <span className="pms-erp-tabhead__n">{i + 1}</span>{t.label}
        <i className={`pi ${icon}`} style={{ color }} />
      </span>
    )
  }

  const panels: Record<CycleTab, ReactNode> = {
    details: <DetailsTab c={draft} set={set} ro={ro} />,
    eligibility: <EligibilityTab c={draft} set={set} ro={ro} />,
    rules: (
      <>
        <Guide title="Inherited from defaults">Changes here apply to this cycle only. Admin Configuration keeps the organisation defaults.</Guide>
        <div className="d-flex justify-content-end mb-2">
          {!ro && <button type="button" className="pms-erp-link" onClick={() => set({ rules: structuredClone(db.config.goalRules) })}><i className="pi pi-refresh" /> Reset to Admin Configuration defaults</button>}
        </div>
        <GoalRulesForm value={draft.rules} onChange={(rules) => set({ rules })} disabled={ro} errors={ruleErrors(draft)} />
      </>
    ),
    objectives: <ObjectivesTab c={draft} set={set} ro={ro} />,
    approval: (
      <>
        <Guide title="Inherited from Approval Workflow">Second-level approvers come from the rules in Personas & Access.</Guide>
        <ApprovalForm value={draft.approval} onChange={(approval) => set({ approval })} disabled={ro} />
      </>
    ),
    review: <ReviewTab c={draft} set={set} ro={ro} />,
    notifications: (
      <>
        <Guide title="Organisation-wide">Channels, reminders and templates are shared by every cycle. Edit them in Admin Configuration › Notifications & Templates.</Guide>
        <div className="pms-erp-summary">
          <div><span>Channels</span><b>{Object.entries(db.config.notifications.channels).filter(([, v]) => v).map(([k]) => ({ email: 'Email', inApp: 'In-app', push: 'Push', teams: 'Teams' } as Record<string, string>)[k]).join(', ')}</b></div>
          <div><span>Employee reminders</span><b>{db.config.notifications.employeeReminderDays.join(', ')} days before close</b></div>
          <div><span>Manager reminders</span><b>{db.config.notifications.managerReminderDays.join(', ')} days after submission</b></div>
          <div><span>Escalation</span><b>HRBP after {db.config.notifications.escalationDays} days</b></div>
          <div><span>Active templates</span><b>{db.config.notifications.templates.filter((t) => t.active).length} of {db.config.notifications.templates.length}</b></div>
        </div>
        <button type="button" className="pms-erp-link mt-2" onClick={() => nav('/erp/config/notifications')}><i className="pi pi-external-link" /> Open Notifications & Templates</button>
      </>
    ),
    instructions: <InstructionsForm value={draft.instructions} onChange={(instructions) => set({ instructions })} disabled={ro} />,
    library: <LibraryTab c={draft} set={set} ro={ro} />,
    phases: <PhasesTab c={draft} set={set} ro={!can('CYCLE', 'edit') || draft.status === 'ARCHIVED'} dirty={dirty} blockers={blockers.map((b) => b.label)} />,
  }

  return (
    <div className="pms-master">
      <PageHeader
        title={draft.name || 'New cycle'}
        crumbs={['Cycle Setup', 'Performance Cycles', draft.reviewPeriod]}
        sub={<><Badge text={CYCLE_BADGE[draft.status][0]} kind={CYCLE_BADGE[draft.status][1]} /> <span className="ms-2">{fmtDate(draft.startDate)} - {fmtDate(draft.endDate)}</span> <span className="pms-erp-model-tag ms-2" title="PMS model this cycle runs under">{MODEL_INFO[draft.model].label}</span>{dirty && <span className="pms-erp-dirty">Unsaved changes</span>}</>}
        actions={<>
          <button type="button" className="btn pms-erp-outline" onClick={() => nav('/erp/cycles')}><i className="pi pi-arrow-left me-1" /> Cycles</button>
          {!ro && <button type="button" className="btn btn-primary submit-button pms-erp-btn" disabled={!dirty} title={dirty ? undefined : 'No changes to save'} onClick={save}><i className="pi pi-save me-1" /> Save Draft</button>}
        </>}
      />
      {ro && <Guide tone="warn" title="Read only">{!can('CYCLE', 'edit') ? NO_PERM : `This cycle is ${draft.status.toLowerCase()}. Copy it to start a new cycle with the same settings.`}</Guide>}
      {draft.status === 'ACTIVE' && !ro && (
        <Guide tone="warn" title="This cycle is live">
          Changes to rules, approval and instructions apply to goal sheets from the moment you save. Eligibility changes create sheets for newly eligible employees when you use <b>Sync eligible employees</b> on the Eligibility tab.
        </Guide>
      )}
      <div className="pms-erp-tabs goal-list-tab mt-0">
        <TabView activeIndex={tab} onTabChange={(e) => setTab(e.index)} scrollable>
          {TABS.map((t, i) => (
            <TabPanel key={t.key} header={tabHeader(t, i)}>
              <div className="pms-erp-tabpanel">{panels[t.key]}</div>
            </TabPanel>
          ))}
        </TabView>
        {!ro && (
          <div className="pms-erp-sticky-foot">
            <FormButtons
              extra={tab < TABS.length - 1 ? <button type="button" className="btn pms-erp-outline" onClick={() => setTab(tab + 1)}>Next: {TABS[tab + 1]!.label} <i className="pi pi-arrow-right ms-1" /></button> : undefined}
              secondary={dirty ? 'Discard changes' : null}
              onSecondary={() => setDraft(structuredClone(saved))}
              primary="Save Draft"
              onPrimary={save}
              disabled={!dirty}
              reason="No changes to save."
            />
          </div>
        )}
      </div>
    </div>
  )
}

type TabProps = { c: Cycle; set: (p: Partial<Cycle>) => void; ro: boolean }

/* ---------------- 1. Details ---------------- */
function DetailsTab({ c, set, ro }: TabProps) {
  const { db } = useErp()
  const e = cycleDetailErrors(db, c)
  return (
    <div className="row g-3">
      <div className="col-md-6"><TextInput label="Cycle Name" required value={c.name} error={e.name} disabled={ro} onChange={(v) => set({ name: v })} /></div>
      <div className="col-md-6"><TextInput label="Goal Plan Name" required value={c.goalPlanName} error={e.goalPlanName} disabled={ro} hint="The title employees see on their goal sheet." onChange={(v) => set({ goalPlanName: v })} /></div>
      <div className="col-md-4"><Select label="Review Period Type" value={c.periodType} disabled options={PERIOD_OPTIONS} onChange={() => undefined} hint="Fixed when the cycle is created." /></div>
      <div className="col-md-4"><DateInput label="Cycle Start Date" required value={c.startDate} error={e.startDate} disabled={ro || c.status !== 'DRAFT'} onChange={(v) => set({ startDate: v ?? '' })} /></div>
      <div className="col-md-4"><DateInput label="Cycle End Date" required value={c.endDate} error={e.endDate} min={c.startDate} disabled={ro || c.status !== 'DRAFT'} onChange={(v) => set({ endDate: v ?? '' })} /></div>
      <div className="col-md-4"><TextInput label="Review Period Label" value={c.reviewPeriod} disabled={ro} hint="Shown in the ESS period selector." onChange={(v) => set({ reviewPeriod: v })} /></div>
      <div className="col-12"><small className="pms-erp-hint">Dates must not overlap another active cycle. Goal sheet dates default to the cycle dates.</small></div>
    </div>
  )
}

/* ---------------- 2. Eligibility ---------------- */
function EligibilityTab({ c, set, ro }: TabProps) {
  const { db, me } = useErp()
  const [list, setList] = useState(false)
  const el = c.eligibility
  const setEl = (p: Partial<Cycle['eligibility']>) => set({ eligibility: { ...el, ...p } })
  // Options = values in the employee master + anything already selected (e.g. 'Contract' with no contractors yet),
  // otherwise the MultiSelect renders an unmatched value as "null".
  const SEL: Record<string, string[]> = { legalEntity: el.legalEntities, businessUnit: el.businessUnits, department: el.departments, location: el.locations, grade: el.grades, employeeType: [...el.employeeTypes, 'Permanent', 'Contract', 'Intern'] }
  const uniq = (k: 'legalEntity' | 'businessUnit' | 'department' | 'location' | 'grade' | 'employeeType') =>
    [...new Set([...db.employees.map((e) => e[k]), ...SEL[k]].filter(Boolean))].sort().map((v) => ({ value: v, label: v }))
  const elig = eligibleEmployees(db, c)
  const included = el.includedIds ?? []
  const empOpt = (e: Employee) => ({ value: e.id, label: `${e.name} (${e.code})` })
  // an employee can be in one list only; include offers only those the criteria leave out (plus any already chosen)
  const includeOpts = db.employees.filter((e) => !el.excludedIds.includes(e.id) && (included.includes(e.id) || !meetsEligibilityCriteria(e, c))).map(empOpt)
  const excludeOpts = db.employees.filter((e) => !included.includes(e.id)).map(empOpt)
  const manual = elig.filter((e) => included.includes(e.id) && !meetsEligibilityCriteria(e, c)).length
  const noMgr = elig.filter((e) => !e.managerId)
  const missing = c.status === 'ACTIVE' ? elig.filter((e) => !db.sheets.some((s) => s.cycleId === c.id && s.employeeId === e.id)) : []
  return (
    <div className="row g-4">
      <div className="col-lg-8">
        <div className="row g-3">
          <div className="col-md-6"><MultiSelectField label="Legal Entity" value={el.legalEntities} options={uniq('legalEntity')} allLabel="All legal entities" disabled={ro} onChange={(v) => setEl({ legalEntities: v })} /></div>
          <div className="col-md-6"><MultiSelectField label="Business Unit" value={el.businessUnits} options={uniq('businessUnit')} allLabel="All business units" disabled={ro} onChange={(v) => setEl({ businessUnits: v })} /></div>
          <div className="col-md-6"><MultiSelectField label="Department" value={el.departments} options={uniq('department')} allLabel="All departments" disabled={ro} onChange={(v) => setEl({ departments: v })} /></div>
          <div className="col-md-6"><MultiSelectField label="Location" value={el.locations} options={uniq('location')} allLabel="All locations" disabled={ro} onChange={(v) => setEl({ locations: v })} /></div>
          <div className="col-md-6"><MultiSelectField label="Grade" value={el.grades} options={uniq('grade')} allLabel="All grades" disabled={ro} onChange={(v) => setEl({ grades: v })} /></div>
          <div className="col-md-6"><MultiSelectField label="Employee Type" value={el.employeeTypes} options={uniq('employeeType')} allLabel="All employee types" disabled={ro} onChange={(v) => setEl({ employeeTypes: v })} /></div>
          <div className="col-md-6"><DateInput label="Date-of-Joining Cut-off" value={el.dojCutoff} disabled={ro} hint="Employees who joined after this date are not eligible." onChange={(v) => setEl({ dojCutoff: v })} /></div>
          <div className="col-md-6 d-flex align-items-end"><Toggle label="Exclude employees on notice period" value={el.excludeOnNotice} disabled={ro} onChange={(v) => setEl({ excludeOnNotice: v })} /></div>
          <div className="col-md-12"><MultiSelectField label="Include Specific Employees" value={included} options={includeOpts} disabled={ro} hint="Adds employees who do not meet the criteria above, e.g. a new joiner after the cut-off. They get a goal sheet like everyone else." onChange={(v) => setEl({ includedIds: v })} /></div>
          <div className="col-md-12"><MultiSelectField label="Exclude Specific Employees" value={el.excludedIds} options={excludeOpts} disabled={ro} hint="e.g. long leave. Excluded employees get no goal sheet." onChange={(v) => setEl({ excludedIds: v })} /></div>
        </div>
      </div>
      <div className="col-lg-4">
        <div className="pms-erp-preview">
          <div className="pms-erp-preview__num">{elig.length}</div>
          <div>eligible employee(s) of {db.employees.length}</div>
          {manual > 0 && <small className="pms-erp-hint">incl. {manual} added specifically</small>}
          <button type="button" className="pms-erp-link mt-1" onClick={() => setList(true)}><i className="pi pi-list" /> View list</button>
        </div>
        {noMgr.length > 0 && (
          <Guide tone="warn" title={`${noMgr.length} without a manager`}>
            {noMgr.map((e) => e.name).join(', ')}. Their sheets route to the {c.approval.noManagerRouting === 'HRBP' ? 'HRBP' : 'PMS Admin'} (Approval › No-manager routing).
          </Guide>
        )}
        {elig.length === 0 && <Guide tone="error" title="Nobody is eligible">Relax the filters: at least one employee is needed to launch.</Guide>}
        {missing.length > 0 && (
          <Guide tone="info" title={`${missing.length} newly eligible without a sheet`}>
            {missing.map((e) => e.name).join(', ')}.
            <div className="mt-2">
              <button type="button" className="btn pms-erp-outline btn-sm" disabled={ro} onClick={() => {
                const r = run((d) => { const s = saveCycle(d, c, me.id); return s.ok ? launchPhase(d, c.id, 'GOAL_SETTING', me.id) : s })
                toast.result(r, 'Synced')
              }}>Sync eligible employees</button>
            </div>
          </Guide>
        )}
      </div>
      <ErpModal open={list} onClose={() => setList(false)} title={`Eligible employees (${elig.length})`} size="lg" staticBackdrop={false}>
        <Grid rows={elig} title="Employees" cols={[
          { field: 'code', header: 'Code' }, { field: 'name', header: 'Name' }, { field: 'department', header: 'Department' }, { field: 'grade', header: 'Grade' },
          { header: 'Manager', body: (e) => db.employees.find((m) => m.id === e.managerId)?.name ?? <span className="text-warning">No manager</span> },
          { header: 'Basis', body: (e) => (meetsEligibilityCriteria(e, c) ? 'Criteria' : <Badge text="Included specifically" kind="inprogress" />) },
        ]} />
      </ErpModal>
    </div>
  )
}

/* ---------------- Objectives (OKR cycles only) ---------------- */
function ObjectivesTab({ c, set, ro }: TabProps) {
  const { db } = useErp()
  const [edit, setEdit] = useState<{ i: number; o: Objective } | null>(null)
  const list = c.orgObjectives
  const used = (id: string) => db.goals.filter((g) => g.objectiveId === id && db.sheets.some((s) => s.id === g.sheetId && s.cycleId === c.id)).length
  const ownCount = db.objectives.filter((o) => o.cycleId === c.id).length
  const dup = edit && list.some((o, j) => j !== edit.i && o.title.trim().toLowerCase() === edit.o.title.trim().toLowerCase())
  const err = edit && (!edit.o.title.trim() ? 'Objective is required.' : dup ? 'This objective already exists.' : undefined)
  return (
    <>
      <Guide title="Organisation objectives">
        Employees pick an objective for every KPI they set. List the organisation's objectives here; employees can also add their own,
        and a manager's own objectives are offered to their team.{ownCount > 0 && <> Employees have added <b>{ownCount}</b> objective(s) of their own in this cycle.</>}
      </Guide>
      <table className="table pms-erp-mini-table">
        <thead><tr><th>Objective</th><th>Description</th><th style={{ width: 110 }}>KPIs linked</th><th style={{ width: 110 }} /></tr></thead>
        <tbody>
          {list.length === 0 && <tr><td colSpan={4} className="text-muted">No organisation objectives. Employees will only be able to use their own and their manager's objectives.</td></tr>}
          {list.map((o, i) => {
            const n = used(o.id)
            return (
              <tr key={o.id}>
                <td className="fw-semibold">{o.title}</td>
                <td>{o.description || '-'}</td>
                <td>{n}</td>
                <td><RowActions onEdit={() => setEdit({ i, o: { ...o } })} canEdit={!ro}
                  onDelete={() => (n ? toast.error('Objective in use', `${n} KPI(s) are linked to it. Move them to another objective first.`) : set({ orgObjectives: list.filter((_, j) => j !== i) }))} canDelete={!ro} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!ro && <button type="button" className="pms-erp-link" onClick={() => setEdit({ i: -1, o: { id: uid('obj'), title: '' } })}><i className="pi pi-plus" /> Add objective</button>}
      <ErpModal open={!!edit} onClose={() => setEdit(null)} title={edit?.i === -1 ? 'Add objective' : 'Edit objective'}
        footer={edit && <FormButtons secondary="Cancel" onSecondary={() => setEdit(null)} disabled={!!err}
          onPrimary={() => { set({ orgObjectives: edit.i === -1 ? [...list, edit.o] : list.map((o, j) => (j === edit.i ? edit.o : o)) }); setEdit(null) }} />}>
        {edit && (
          <div className="row g-3">
            <div className="col-12"><TextInput label="Objective" required value={edit.o.title} maxLength={150} error={edit.o.title ? err ?? undefined : undefined} placeholder="e.g. Delight and retain our customers" onChange={(v) => setEdit({ ...edit, o: { ...edit.o, title: v } })} /></div>
            <div className="col-12"><TextArea label="Description" value={edit.o.description ?? ''} onChange={(v) => setEdit({ ...edit, o: { ...edit.o, description: v || undefined } })} /></div>
          </div>
        )}
      </ErpModal>
    </>
  )
}

/* ---------------- 8. Library & Org Goals ---------------- */
const blankOrg = (): GoalTemplate => ({ title: '', description: '', categoryId: '', kpi: '', uomId: '', directionId: '', target: '', weight: 10 })

function LibraryTab({ c, set, ro }: TabProps) {
  const { db } = useErp()
  const [fam, setFam] = useState('')
  const [org, setOrg] = useState<{ i: number; g: GoalTemplate } | null>(null)
  const active = db.library.filter((l) => l.active)
  const libRows = active.filter((l) => !fam || l.jobFamilies.length === 0 || l.jobFamilies.includes(fam)).map((l) => ({ ...l, cat: db.categories.find((x) => x.id === l.categoryId)?.name ?? '', fams: l.jobFamilies.join(', ') || 'All' }))
  const selected = libRows.filter((l) => c.libraryGoalIds.includes(l.id))
  const linked = c.libraryMode === 'ALL' ? active.length : c.libraryGoalIds.length
  const orgW = c.orgGoals.reduce((a, g) => a + g.weight, 0)
  const orgErr = (g: GoalTemplate) => !g.title.trim() ? 'Title is required.' : !g.categoryId || !g.uomId || !g.directionId || !g.kpi.trim() ? 'Category, KPI, unit and direction are required.' : !g.target ? 'Target is required.' : g.weight < 1 ? 'Weight must be at least 1%.' : ''
  type LRow = (typeof libRows)[number]

  return (
    <div className="row g-4">
      <div className="col-12">
        <h6 className="pms-erp-section">Library goals available in this cycle <small className="text-muted fw-normal">· {linked} linked</small></h6>
        <Radios value={c.libraryMode} disabled={ro} onChange={(v) => set({ libraryMode: v, libraryGoalIds: v === 'SELECTED' && c.libraryGoalIds.length === 0 ? active.map((l) => l.id) : c.libraryGoalIds })}
          options={[{ value: 'ALL', label: `All active library goals (${active.length})` }, { value: 'SELECTED', label: 'Selected goals only' }]} />
        {linked === 0 && <Guide tone="warn" title="No library goals linked">Employees will have to write every goal themselves.</Guide>}
        {c.libraryMode === 'SELECTED' && (
          <div className="mt-2">
            <Grid<LRow>
              rows={libRows}
              title={`Selected ${c.libraryGoalIds.length}`}
              selection={selected}
              onSelection={ro ? undefined : (s) => set({ libraryGoalIds: [...c.libraryGoalIds.filter((x) => !libRows.some((r) => r.id === x)), ...s.map((x) => x.id)] })}
              header={<div style={{ width: 220 }}><Select value={fam} clear placeholder="All job families" options={[...new Set(db.employees.map((e) => e.jobFamily))].map((x) => ({ value: x, label: x }))} onChange={setFam} /></div>}
              cols={[{ field: 'code', header: 'Code', width: '90px' }, { field: 'title', header: 'Title' }, { field: 'cat', header: 'Category' }, { field: 'fams', header: 'Job Family' }]}
            />
          </div>
        )}
      </div>
      <div className="col-12">
        <h6 className="pms-erp-section">Organisation goals <small className="text-muted fw-normal">· pushed to every eligible sheet at launch; employees can only see them (weight is fixed)</small></h6>
        {orgW >= c.rules.totalWeight && <Guide tone="error" title="Organisation goals use the whole weight">Total {orgW}% leaves nothing for the employee's own goals.</Guide>}
        <table className="table pms-erp-mini-table">
          <thead><tr><th>Title</th><th>Category</th><th>KPI · Target</th><th style={{ width: 90 }}>Weight</th><th style={{ width: 110 }} /></tr></thead>
          <tbody>
            {c.orgGoals.length === 0 && <tr><td colSpan={5} className="text-muted">No organisation goals. Add one to cascade a company-wide goal (e.g. compliance) to everyone.</td></tr>}
            {c.orgGoals.map((g, i) => (
              <tr key={i}>
                <td className="fw-semibold">{g.title}</td>
                <td><CategoryChip c={db.categories.find((x) => x.id === g.categoryId)} /></td>
                <td>{g.kpi} · {showTarget(db, g.uomId, g.target)}</td>
                <td>{g.weight}%</td>
                <td><RowActions onEdit={() => setOrg({ i, g: { ...g } })} canEdit={!ro} onDelete={() => set({ orgGoals: c.orgGoals.filter((_, j) => j !== i) })} canDelete={!ro} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!ro && <button type="button" className="pms-erp-link" onClick={() => setOrg({ i: -1, g: blankOrg() })}><i className="pi pi-plus" /> Add organisation goal</button>}
        {c.status === 'ACTIVE' && <small className="d-block pms-erp-hint mt-1">Already launched: new organisation goals are added to sheets created from now on.</small>}
      </div>

      <ErpModal open={!!org} onClose={() => setOrg(null)} title={org?.i === -1 ? 'Add organisation goal' : 'Edit organisation goal'} size="lg"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setOrg(null)} primary="Apply" disabled={!!org && !!orgErr(org.g)} reason={org ? orgErr(org.g) : ''}
          onPrimary={() => { set({ orgGoals: org!.i === -1 ? [...c.orgGoals, org!.g] : c.orgGoals.map((g, j) => (j === org!.i ? org!.g : g)) }); setOrg(null) }} />}>
        {org && (() => {
          const g = org.g, up = (p: Partial<GoalTemplate>) => setOrg({ ...org, g: { ...g, ...p } })
          const uom = db.uoms.find((u) => u.id === g.uomId)
          return (
            <div className="row g-3">
              <div className="col-md-8"><TextInput label="Title" required value={g.title} onChange={(v) => up({ title: v })} /></div>
              <div className="col-md-4"><Select label="Category" required value={g.categoryId} options={db.categories.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name }))} onChange={(v) => up({ categoryId: v })} /></div>
              <div className="col-md-12"><TextArea label="Description" value={g.description} rows={2} onChange={(v) => up({ description: v })} /></div>
              <div className="col-md-4"><TextInput label="KPI" required value={g.kpi} onChange={(v) => up({ kpi: v })} /></div>
              <div className="col-md-4"><Select label="Unit of Measure" required value={g.uomId} options={db.uoms.filter((u) => u.active).map((u) => ({ value: u.id, label: u.name }))} onChange={(v) => { const u = db.uoms.find((x) => x.id === v); up({ uomId: v, directionId: u?.allowedDirectionIds[0] ?? '', target: '' }) }} /></div>
              <div className="col-md-4"><Select label="Target Direction" required value={g.directionId} disabled={!uom} options={db.directions.filter((d) => uom?.allowedDirectionIds.includes(d.id)).map((d) => ({ value: d.id, label: d.name }))} onChange={(v) => up({ directionId: v })} /></div>
              <div className="col-md-4"><TargetField label="Target" required uomId={g.uomId} value={g.target} onChange={(v) => up({ target: v })} /></div>
              <div className="col-md-4"><NumberInput label="Weight" required value={g.weight} suffix="%" min={1} max={c.rules.totalWeight} onChange={(v) => up({ weight: v ?? 0 })} /></div>
            </div>
          )
        })()}
      </ErpModal>
    </div>
  )
}

/* ---------------- 9. Phases ---------------- */
function PhasesTab({ c, set, ro, dirty, blockers }: TabProps & { dirty: boolean; blockers: string[] }) {
  const { db, me } = useErp()
  const setPh = (k: PhaseKey, p: Partial<Cycle['phases'][PhaseKey]>) => set({ phases: { ...c.phases, [k]: { ...c.phases[k], ...p } } })
  const elig = eligibleEmployees(db, c)
  const newSheets = elig.filter((e) => !db.sheets.some((s) => s.cycleId === c.id && s.employeeId === e.id)).length
  const sheets = db.sheets.filter((s) => s.cycleId === c.id)
  const approved = sheets.filter((s) => ['APPROVED', 'APPROVED_EDITED'].includes(s.status)).length
  const yeErrors = yeStepErrors(c)

  const launch = (k: PhaseKey) => {
    const p = c.phases[k]
    if (!p.start || !p.end) return toast.error('Set the window dates first')
    if (k === 'GOAL_SETTING' && blockers.length) return toast.error('Complete the set-up first', `Tabs needing attention: ${blockers.join(', ')}`)
    confirmDialog({
      title: `Launch ${PHASE_LABEL[k]}?`, tone: 'primary', confirmLabel: 'Launch',
      message: k === 'GOAL_SETTING'
        ? <>Goal sheets will be created for <b>{newSheets}</b> eligible employee(s){c.orgGoals.length ? <> with {c.orgGoals.length} organisation goal(s)</> : null}. N1 "Goal setting is open" will be sent. {dirty && 'Unsaved changes are saved first.'}</>
        : k === 'MID_YEAR' ? <>The mid-year update opens on approved goals for {approved} employee(s). N12 will be sent.</>
        : <>Review forms will be created for <b>{approved}</b> employee(s) with an approved goal sheet, pre-filled with their goals and competencies. Goals become read-only. N19 will be sent. Step deadlines: self-assessment {fmtDate(c.phases.YEAR_END.selfEnd)}, manager {fmtDate(c.phases.YEAR_END.managerEnd)}, calibration {fmtDate(c.phases.YEAR_END.calibrationEnd)}.</>,
      onAccept: () => {
        const r = run((d) => {
          const s = saveCycle(d, c, me.id)
          if (!s.ok) return s
          const l = launchPhase(d, c.id, k, me.id)
          if (l.ok) audit(d, me.id, 'Cycle', `Launched ${PHASE_LABEL[k]}`, c.name)
          return l
        })
        toast.result(r, 'Launched')
      },
    })
  }
  const close = (k: PhaseKey) => {
    const pending = k === 'GOAL_SETTING' ? sheets.filter((s) => !['APPROVED', 'APPROVED_EDITED'].includes(s.status)).length : 0
    confirmDialog({
      title: `Close ${PHASE_LABEL[k]}?`, confirmLabel: 'Close',
      message: k === 'GOAL_SETTING' ? `The window closes now. ${pending} sheet(s) are not approved yet and will be flagged; N11 is sent.` : k === 'YEAR_END' ? 'The year-end review closes and the cycle is marked Closed. Every rated review must be released and every appeal resolved. Final ratings stay viewable in history.' : 'The check-in window closes now.',
      onAccept: () => toast.result(run((d) => {
        if (k === 'YEAR_END') { const r = closeReviewCycle(d, c.id, me.id); if (r.ok) audit(d, me.id, 'Cycle', 'Closed Year-End Review', c.name); return r }
        const r = closePhase(d, c.id, k); audit(d, me.id, 'Cycle', `Closed ${PHASE_LABEL[k]}`, c.name); completeCycleIfDone(d, c.id, me.id); return r
      }), 'Closed'),
    })
  }

  return (
    <>
      <Guide title="Windows control what employees can do in ESS">
        Set the dates, save, then <b>Launch</b>. Launching Goal Setting creates goal sheets and makes the cycle Active. To extend a window, change its end date and save.
      </Guide>
      {blockers.length > 0 && <Guide tone="error" title="Before launching Goal Setting">Complete these tabs: {blockers.join(', ')}.</Guide>}
      {yeErrors.length > 0 && <Guide tone="error" title="Year-End step deadlines">{yeErrors.join(' ')}</Guide>}
      <table className="table pms-erp-phase-table">
        <thead><tr><th style={{ width: 70 }}>Enable</th><th>Phase</th><th>Window start</th><th>Window end</th><th>Extra dates / options</th><th>Status</th><th className="text-end">Action</th></tr></thead>
        <tbody>
          {(['GOAL_SETTING', 'MID_YEAR', 'YEAR_END'] as PhaseKey[]).map((k) => {
            const p = c.phases[k]
            const locked = ro || p.status === 'CLOSED'
            const st = { NOT_STARTED: ['Not started', 'draft'], ACTIVE: ['Active', 'inprogress'], CLOSED: ['Closed', 'completed'] } as const
            return (
              <tr key={k}>
                <td><Check label="" value={p.enabled} disabled={locked || p.status !== 'NOT_STARTED' || k === 'GOAL_SETTING'} onChange={(v) => setPh(k, { enabled: v })} /></td>
                <td className="fw-semibold">{PHASE_LABEL[k]}{p.launchedOn && <small className="d-block text-muted fw-normal">Launched {fmtDate(p.launchedOn)}</small>}</td>
                <td><DateInput value={p.start} disabled={locked || !p.enabled || p.status === 'ACTIVE'} min={c.startDate} max={c.endDate} onChange={(v) => setPh(k, { start: v })} /></td>
                <td><DateInput value={p.end} disabled={locked || !p.enabled} min={p.start ?? c.startDate} max={k === 'YEAR_END' ? null : c.endDate} onChange={(v) => setPh(k, { end: v })} /></td>
                <td>
                  {k === 'GOAL_SETTING' ? (
                    <DateInput value={p.approvalTill} disabled={locked} min={p.end} max={c.endDate} placeholder="Manager approval till" hint="Managers can still approve until this date." onChange={(v) => setPh(k, { approvalTill: v })} />
                  ) : k === 'MID_YEAR' ? <small className="text-muted">Actual to date, status, comments, summary, change requests</small> : (
                    <div className="pms-erp-ye-steps">
                      {([['selfEnd', 'Self-assessment by'], ['managerEnd', 'Manager assessment by'], ['calibrationEnd', 'Calibration by']] as const).map(([f, l]) => (
                        <DateInput key={f} label={l} value={p[f]} disabled={locked || !p.enabled} min={p.start} max={p.end} onChange={(v) => setPh(k, { [f]: v })} />
                      ))}
                      <small className="text-muted">Each step closes on its date (R20). To extend, move the date and save.</small>
                    </div>
                  )}
                </td>
                <td><Badge text={st[p.status][0]} kind={st[p.status][1]} /></td>
                <td className="text-end">
                  {ro ? '-' : p.status === 'NOT_STARTED' ? (
                    <button type="button" className="btn btn-primary submit-button pms-erp-btn" disabled={!p.enabled || !p.start || !p.end}
                      title={!p.enabled ? 'Enable the phase first' : !p.start || !p.end ? 'Set the window dates first' : undefined} onClick={() => launch(k)}>
                      <i className="pi pi-play me-1" />Launch
                    </button>
                  ) : p.status === 'ACTIVE' ? (
                    <div className="d-flex gap-2 justify-content-end">
                      {dirty && <button type="button" className="btn pms-erp-outline" title="Save the new end date" onClick={() => toast.result(run((d) => saveCycle(d, c, me.id)), 'Window extended')}>Extend</button>}
                      <button type="button" className="btn pms-erp-outline" title="Close this window now" onClick={() => close(k)}><i className="pi pi-lock me-1" />Close</button>
                    </div>
                  ) : '-'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <Card className="mt-3" title="Cycle history">
        <ul className="pms-erp-timeline">
          {db.audit.filter((a) => a.area === 'Cycle' && a.detail?.startsWith(c.name)).slice(0, 12).map((a) => (
            <li key={a.id}><b>{a.action}</b><small>{db.employees.find((e) => e.id === a.by)?.name} · {fmtDateTime(a.at)}</small></li>
          ))}
        </ul>
      </Card>
    </>
  )
}

/* ---------------- Check-in & Review tab: per-cycle copy of the Part 2 sections ---------------- */
const REVIEW_SUB = [
  { key: 'checkins', label: 'Check-ins & Mid-year' },
  { key: 'template', label: 'Review Template' },
  { key: 'calibration', label: 'Calibration & Release' },
] as const
function ReviewTab({ c, set, ro }: TabProps) {
  const [sub, setSub] = useState<(typeof REVIEW_SUB)[number]['key']>('checkins')
  const started = c.phases.YEAR_END.status !== 'NOT_STARTED'
  return (
    <>
      <Guide title="Copied from Admin Configuration">
        This cycle keeps its own copy of the check-in, review template and calibration settings. Changes here affect this cycle only.
        {started && <> The Year-End Review has started: change the template only to correct a mistake, as forms already exist.</>}
      </Guide>
      <div className="pms-erp-seg mb-3" role="tablist">
        {REVIEW_SUB.map((x) => <button key={x.key} type="button" role="tab" aria-selected={sub === x.key} className={sub === x.key ? 'is-on' : ''} onClick={() => setSub(x.key)}>{x.label}</button>)}
      </div>
      {sub === 'checkins' && <CheckinsForm value={c.checkins} onChange={(checkins) => set({ checkins })} disabled={ro} />}
      {sub === 'template' && <ReviewTemplateForm value={c.reviewTemplate} onChange={(reviewTemplate) => set({ reviewTemplate })} disabled={ro} />}
      {sub === 'calibration' && <CalibrationForm value={c.calibration} onChange={(calibration) => set({ calibration })} disabled={ro} />}
    </>
  )
}
