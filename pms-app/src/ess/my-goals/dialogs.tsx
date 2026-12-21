/* Dialogs & drawers used by My Goals (S-E2, S-E3, S-E5, share, submit checklist, change request). */
import { useMemo, useState } from 'react'
import { AppDialog } from '../../shared/components/AppDialog'
import { Sidebar } from 'primereact/sidebar'
import { TabView, TabPanel } from 'primereact/tabview'
import { Checkbox } from 'primereact/checkbox'
import { InputSwitch } from 'primereact/inputswitch'
import type { Cycle, Db, Employee, Goal, GoalSheet, LibraryGoal } from '../../domain/types'
import { validateSheet, lookups } from '../../domain/rules'
import { fmtDateTime } from '../../domain/utils'
import { CategoryChip, formatValue } from '../../shared/pms/goal-ui'
import { MultiSelectField, SelectField, TextAreaField, CheckField } from '../../shared/components/Fields'
import { Avatar, EmptyState } from '../../shared/pms/widgets'

/* ---------- S-E2 choose source ---------- */
export function AddGoalChooser({ open, onClose, cycle, onPick }: { open: boolean; onClose: () => void; cycle: Cycle; onPick: (k: 'LIBRARY' | 'CUSTOM' | 'COPY') => void }) {
  const src = cycle.rules.allowedSources
  return (
    <AppDialog open={open} onClose={onClose} header="Add a goal" size="md">
      <p className="pms-hint mb-3">Pick the quickest way to start. You can edit the details afterwards.</p>
      <div className="pms-choose">
        {src.library && (
          <button type="button" className="pms-choose__card is-recommended" onClick={() => onPick('LIBRARY')}>
            <span className="pms-choose__badge">Recommended · fastest</span>
            <i className="pi pi-book" />
            <b>From Library</b>
            <span>Ready-made goals for your role. KPI, unit and target are filled in; you only set weight and target.</span>
          </button>
        )}
        {src.custom && (
          <button type="button" className="pms-choose__card" onClick={() => onPick('CUSTOM')}>
            <i className="pi pi-pencil" />
            <b>Create my own</b>
            <span>Write a goal that is not in the library. A SMART guide helps you.</span>
          </button>
        )}
      </div>
      {src.copy && (
        <button type="button" className="pms-link-btn mt-3" onClick={() => onPick('COPY')}>
          <i className="pi pi-copy" /> Copy goals from a previous year instead
        </button>
      )}
    </AppDialog>
  )
}

/* ---------- S-E3 library picker ---------- */
export function LibraryPicker({ open, onClose, db, cycle, me, existing, onAdd }: {
  open: boolean; onClose: () => void; db: Db; cycle: Cycle; me: Employee; existing: Goal[]; onAdd: (items: LibraryGoal[]) => void
}) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('')
  const [mine, setMine] = useState(true)
  const [sel, setSel] = useState<string[]>([])
  const [focus, setFocus] = useState<string | null>(null)

  const onSheet = new Set(existing.map((g) => g.libraryGoalId).filter(Boolean))
  const items = useMemo(() => {
    const base = db.library.filter((l) => l.active && (cycle.libraryMode === 'ALL' || cycle.libraryGoalIds.includes(l.id)))
    const s = q.toLowerCase()
    return base.filter((l) =>
      (!cat || l.categoryId === cat) &&
      (!mine || (l.jobFamilies.length === 0 || l.jobFamilies.includes(me.jobFamily)) && (l.gradeBands.length === 0 || l.gradeBands.includes(me.gradeBand))) &&
      (!s || `${l.title} ${l.kpi} ${l.description}`.toLowerCase().includes(s)))
  }, [db.library, cycle, q, cat, mine, me])

  const f = db.library.find((l) => l.id === (focus ?? sel[sel.length - 1])) ?? items[0]
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const close = () => { setSel([]); setFocus(null); onClose() }

  return (
    <AppDialog open={open} onClose={close} header="Goal Library" size="xl" className="pms-libdlg"
      footer={
        <>
          <span className="pms-dialog__hint">{sel.length === 1 ? 'You will complete the goal in the next step.' : sel.length > 1 ? 'Goals are added to your sheet; set each weight there.' : 'Select one or more goals.'}</span>
          <button className="cancel-btn" onClick={close}>Cancel</button>
          <button className="apply-btn" disabled={!sel.length} onClick={() => { onAdd(db.library.filter((l) => sel.includes(l.id))); close() }}>
            <i className="pi pi-plus" /> Add selected ({sel.length})
          </button>
        </>
      }>
      <div className="pms-lib">
        <div className="pms-lib__left">
          <div className="pms-lib__filters">
            <div className="_searchContainer_10iqu_1 flex-grow-1">
              <svg className="_searchIcon_10iqu_17" stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" height="1em" width="1em"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
              <input className="_searchInput_10iqu_23" placeholder="Search goals, KPIs..." value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
            </div>
            <div style={{ minWidth: 200 }}>
              <SelectField label="Category" value={cat} showClear placeholder="All categories" onChange={setCat}
                options={db.categories.filter((c) => c.active).map((c) => ({ label: c.name, value: c.id }))} />
            </div>
          </div>
          <label className="pms-check mb-2">
            <InputSwitch checked={mine} onChange={(e) => setMine(!!e.value)} />
            <span>Only goals for my role <small className="pms-hint">({me.jobFamily} · {me.gradeBand})</small></span>
          </label>
          <div className="pms-lib__list">
            {items.length === 0 && <EmptyState icon="search" title="No matching goals" text="Clear the filters or create your own goal." />}
            {items.map((l) => {
              const uom = db.uoms.find((u) => u.id === l.uomId)
              const already = onSheet.has(l.id)
              return (
                <div key={l.id} className={`pms-lib__item ${sel.includes(l.id) ? 'is-selected' : ''} ${f?.id === l.id ? 'is-focus' : ''} ${already ? 'is-disabled' : ''}`}
                  onClick={() => { setFocus(l.id); if (!already) toggle(l.id) }}>
                  <Checkbox checked={sel.includes(l.id)} disabled={already} onChange={() => !already && toggle(l.id)} onClick={(e) => e.stopPropagation()} />
                  <div className="flex-grow-1">
                    <div className="pms-lib__title">{l.title}{already && <span className="pms-mini-tag ms-2">On your sheet</span>}</div>
                    <div className="pms-lib__meta"><CategoryChip cat={db.categories.find((c) => c.id === l.categoryId)} /> {l.kpi} · {uom?.name} · suggested {formatValue(l.suggestedTarget, uom)}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <div className="pms-lib__preview">
          {f ? (
            <>
              <CategoryChip cat={db.categories.find((c) => c.id === f.categoryId)} />
              <h5 className="mt-2">{f.title}</h5>
              <p>{f.description}</p>
              <dl className="pms-dl">
                <dt>KPI</dt><dd>{f.kpi}</dd>
                <dt>Unit</dt><dd>{db.uoms.find((u) => u.id === f.uomId)?.name}</dd>
                <dt>Direction</dt><dd>{db.directions.find((d) => d.id === f.directionId)?.name}</dd>
                <dt>Suggested target</dt><dd>{formatValue(f.suggestedTarget, db.uoms.find((u) => u.id === f.uomId))}</dd>
                {f.baseline && <><dt>Baseline</dt><dd>{formatValue(f.baseline, db.uoms.find((u) => u.id === f.uomId))}</dd></>}
                <dt>For</dt><dd>{f.jobFamilies.length ? f.jobFamilies.join(', ') : 'All roles'}</dd>
              </dl>
              <div className="pms-note"><i className="pi pi-lock" /> You can edit: {(f.editable ?? cycle.rules.libraryEditable).join(', ') || 'weight only'}. Other fields are set by HR.</div>
            </>
          ) : <EmptyState icon="book" title="Select a goal to preview" />}
        </div>
      </div>
    </AppDialog>
  )
}

/* ---------- S-E5 suggestions ---------- */
export function SuggestionsDrawer({ open, onClose, db, me, onAdd, onDismiss, editable }: {
  open: boolean; onClose: () => void; db: Db; me: Employee; editable: boolean
  onAdd: (ids: string[]) => void; onDismiss: (id: string, reason?: string) => void
}) {
  const list = db.suggestions.filter((s) => s.toEmployeeId === me.id && s.status === 'PENDING')
  const [sel, setSel] = useState<string[]>([])
  const render = (kind: 'SHARED' | 'SUGGESTED') => {
    const items = list.filter((s) => s.kind === kind)
    if (!items.length) return <EmptyState icon="inbox" title="Nothing here yet" text={kind === 'SHARED' ? 'Goals colleagues share with you will appear here.' : 'Goals your manager or HR suggests will appear here.'} />
    return items.map((s) => {
      const from = db.employees.find((e) => e.id === s.fromEmployeeId)
      const uom = db.uoms.find((u) => u.id === s.goal.uomId)
      return (
        <div key={s.id} className={`pms-sugg ${sel.includes(s.id) ? 'is-selected' : ''}`}>
          <Checkbox checked={sel.includes(s.id)} disabled={!editable} onChange={() => setSel((x) => x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id])} />
          <div className="flex-grow-1">
            <div className="pms-sugg__from"><Avatar name={from?.name ?? '?'} size={22} /> <b>{from?.name}</b> <small>{fmtDateTime(s.createdOn)}</small></div>
            <div className="pms-sugg__title">{s.goal.title}</div>
            <div className="pms-sugg__meta">{s.goal.kpi} · target {formatValue(s.goal.target, uom)}{kind === 'SUGGESTED' ? ` · suggested weight ${s.goal.weight}%` : ''}</div>
            {s.message && <div className="pms-sugg__msg">“{s.message}”</div>}
            <div className="d-flex gap-2 mt-2">
              <button className="apply-btn pms-btn-sm" disabled={!editable} onClick={() => onAdd([s.id])}><i className="pi pi-plus" /> Add as my goal</button>
              <button className="cancel-btn pms-btn-sm" onClick={() => onDismiss(s.id)}>Dismiss</button>
            </div>
          </div>
        </div>
      )
    })
  }
  return (
    <Sidebar visible={open} position="right" onHide={onClose} className="pms-drawer" style={{ width: 'min(520px, 100vw)' }} header={<b>Suggestions</b>}>
      {!editable && <div className="pms-banner pms-banner--info mb-3"><i className="pi pi-info-circle" /> Your sheet is not editable right now, so suggestions cannot be added.</div>}
      <p className="pms-hint">Goals others want you to consider. Added goals land on your sheet; set their weight there.</p>
      <TabView className="pms-tabs">
        <TabPanel header={`Shared with me (${list.filter((s) => s.kind === 'SHARED').length})`}>{render('SHARED')}</TabPanel>
        <TabPanel header={`Suggested for me (${list.filter((s) => s.kind === 'SUGGESTED').length})`}>{render('SUGGESTED')}</TabPanel>
      </TabView>
      {sel.length > 1 && (
        <div className="pms-drawer__foot">
          <span className="pms-hint">{sel.length} selected</span>
          <button className="apply-btn" onClick={() => { onAdd(sel); setSel([]) }}><i className="pi pi-plus" /> Add selected</button>
        </div>
      )}
    </Sidebar>
  )
}

/* ---------- share ---------- */
export function ShareDialog({ open, onClose, db, me, goal, onShare }: { open: boolean; onClose: () => void; db: Db; me: Employee; goal?: Goal; onShare: (to: string[], msg: string) => void }) {
  const [to, setTo] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const opts = db.employees.filter((e) => e.id !== me.id).map((e) => ({ label: `${e.name} (${e.department})`, value: e.id }))
  return (
    <AppDialog open={open} onClose={onClose} header="Share goal with colleagues" size="sm"
      footer={<><button className="cancel-btn" onClick={onClose}>Cancel</button><button className="apply-btn" disabled={!to.length} onClick={() => { onShare(to, msg); setTo([]); setMsg('') }}><i className="pi pi-share-alt" /> Share</button></>}>
      <p className="pms-hint">“{goal?.title}” will appear in each colleague's <b>Suggestions › Shared with me</b>. They get their own copy.</p>
      <MultiSelectField label="Colleagues" required value={to} options={opts} onChange={setTo} placeholder="Search people" />
      <div className="mt-3"><TextAreaField label="Message" value={msg} onChange={setMsg} placeholder="Why are you sharing it? (optional)" rows={2} /></div>
    </AppDialog>
  )
}

/* ---------- pre-submit checklist ---------- */
export function SubmitDialog({ open, onClose, db, cycle, sheet, goals, approverName, onSubmit, onJump }: {
  open: boolean; onClose: () => void; db: Db; cycle: Cycle; sheet: GoalSheet; goals: Goal[]; approverName: string
  onSubmit: (comment: string) => void; onJump: (goalId: string) => void
}) {
  const [comment, setComment] = useState('')
  const issues = validateSheet(goals, cycle, lookups(db))
  const r = cycle.rules
  const total = goals.reduce((a, g) => a + g.weight, 0)
  const checks = [
    { ok: goals.length >= r.minGoals && goals.length <= r.maxGoals, text: `Goal count: ${goals.length} (allowed ${r.minGoals}-${r.maxGoals})` },
    ...(r.weightageEnabled ? [{ ok: total === r.totalWeight, text: `Total weight: ${total}% (must be ${r.totalWeight}%)` }] : []),
    { ok: !issues.some((i) => i.code === 'R4'), text: 'Every goal has a KPI, unit, target and valid dates' },
    { ok: !issues.some((i) => i.code === 'R10'), text: 'Copied and suggested goals are confirmed' },
  ]
  const resubmit = sheet.status === 'SENT_BACK'
  return (
    <AppDialog open={open} onClose={onClose} header={resubmit ? 'Resubmit goals' : sheet.status === 'CHANGE_REQUESTED' ? 'Submit goal changes' : 'Submit goals for approval'} size="md"
      footer={<><button className="cancel-btn" onClick={onClose}>Cancel</button><button className="apply-btn" disabled={issues.length > 0} onClick={() => onSubmit(comment)}><i className="pi pi-send" /> {resubmit ? 'Resubmit' : 'Submit'} to {approverName}</button></>}>
      <h6 className="mb-2">Checklist</h6>
      <ul className="pms-checklist">
        {checks.map((c) => <li key={c.text} className={c.ok ? 'is-ok' : 'is-bad'}><i className={`pi ${c.ok ? 'pi-check-circle' : 'pi-times-circle'}`} /> {c.text}</li>)}
      </ul>
      {issues.length > 0 && (
        <div className="pms-issues">
          <b>Fix these before submitting</b>
          {issues.map((i, k) => (
            <div key={k} className="pms-issue">
              <span>{i.message}</span>
              {i.goalId && <button className="pms-link-btn" onClick={() => onJump(i.goalId!)}>Go to goal</button>}
            </div>
          ))}
        </div>
      )}
      {issues.length === 0 && (
        <>
          <div className="pms-banner pms-banner--ok mb-3"><i className="pi pi-check-circle" /> All checks passed. Your goals will go to <b>{approverName}</b>.</div>
          <TextAreaField label={resubmit ? 'Response to your manager' : 'Comment for your manager'} value={comment} onChange={setComment} placeholder="Optional" rows={2} />
        </>
      )}
    </AppDialog>
  )
}

/* ---------- request change (E1) ---------- */
export function RequestChangeDialog({ open, onClose, goals, onSubmit }: { open: boolean; onClose: () => void; goals: Goal[]; onSubmit: (reason: string, ids: string[]) => void }) {
  const [reason, setReason] = useState('')
  const [ids, setIds] = useState<string[]>([])
  return (
    <AppDialog open={open} onClose={onClose} header="Request a change to approved goals" size="md"
      footer={<><button className="cancel-btn" onClick={onClose}>Cancel</button><button className="apply-btn" disabled={!reason.trim() || !ids.length} onClick={() => onSubmit(reason, ids)}>Open change request</button></>}>
      <p className="pms-hint">The selected goals reopen for editing. Your manager approves the changes again.</p>
      <h6>Goals to change</h6>
      <div className="d-flex flex-column gap-1 mb-3">
        {goals.map((g) => <CheckField key={g.id} label={g.title} checked={ids.includes(g.id)} onChange={(v) => setIds((x) => v ? [...x, g.id] : x.filter((y) => y !== g.id))} />)}
      </div>
      <TextAreaField label="Reason" required value={reason} onChange={setReason} placeholder="e.g. Role change, new territory" rows={2} />
    </AppDialog>
  )
}
