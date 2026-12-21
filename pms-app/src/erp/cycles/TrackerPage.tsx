/* ERP › Cycle Setup › Cycle Tracker (§5.4.3): monitor, remind, reopen, change approver.
   HRBP sees only their population and can only *request* a reopen. */
import { activeCycleOf } from '../../store/hooks'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { run } from '../../store/db'
import { audit, requestReopen } from '../../domain/admin'
import { REVIEW_LABEL } from '../../domain/review'
import type { GoalSheet, ReviewStatus, SheetStatus } from '../../domain/types'
import { changeApprover, remind, reopenSheet, sheetGoals, todayISO } from '../../domain/workflow'
import { daysBetween, fmtDate, fmtDateTime, sum } from '../../domain/utils'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM, SHEET_BADGE } from '../useErp'
import { Badge, Card, ErpModal, FormButtons, Grid, Guide, IconBtn, OutlineBtn, PageHeader, Select, TextArea, downloadCsv, type Col } from '../ui/kit'
import { CategoryChip } from '../masters/CategoryPage'
import { showTarget } from '../pages/LibraryPage'

type Phase = 'GS' | 'CI' | 'YE'
const GS_TILES: { key: string; label: string; st: SheetStatus[]; color: string }[] = [
  { key: 'ns', label: 'Not Started', st: ['NOT_STARTED'], color: '#667085' },
  { key: 'dr', label: 'Draft', st: ['DRAFT'], color: '#3538CD' },
  { key: 'pe', label: 'Pending', st: ['PENDING_APPROVAL'], color: '#B54708' },
  { key: 'l2', label: 'Pending L2', st: ['PENDING_L2'], color: '#B54708' },
  { key: 'sb', label: 'Sent Back', st: ['SENT_BACK'], color: '#B42318' },
  { key: 'ap', label: 'Approved', st: ['APPROVED', 'APPROVED_EDITED'], color: '#027A48' },
  { key: 'cr', label: 'Change Requested', st: ['CHANGE_REQUESTED'], color: '#6941C6' },
]

export function TrackerPage() {
  const { db, me, can, inScope, population } = useErp()
  const [params, setParams] = useSearchParams()
  const cycles = db.cycles.filter((c) => c.status !== 'DRAFT')
  const cycleId = params.get('cycle') ?? activeCycleOf(db)?.id ?? cycles[0]?.id ?? ''
  const cycle = db.cycles.find((c) => c.id === cycleId)
  const [phase, setPhase] = useState<Phase>('GS')
  const tile = params.get('status') ?? ''
  const [sel, setSel] = useState<Row[]>([])
  const [view, setView] = useState<GoalSheet | null>(null)
  const [reopen, setReopen] = useState<{ sheet: GoalSheet; reason: string } | null>(null)
  const [approver, setApprover] = useState<{ ids: string[]; to: string } | null>(null)
  const today = todayISO(db)
  const esc = db.config.notifications.escalationDays
  const isAdminReopen = can('REOPEN', 'approve')

  const all = useMemo(() => db.sheets.filter((s) => s.cycleId === cycleId).map((s) => {
    const e = db.employees.find((x) => x.id === s.employeeId)!
    const goals = sheetGoals(db, s.id)
    const pendingDays = ['PENDING_APPROVAL', 'PENDING_L2'].includes(s.status) && s.submittedOn ? daysBetween(s.submittedOn.slice(0, 10), today) : null
    return {
      id: s.id, sheet: s, e, name: e.name, code: e.code, department: e.department, manager: db.employees.find((m) => m.id === e.managerId)?.name ?? 'No manager (HRBP)',
      approver: db.employees.find((m) => m.id === (s.status === 'PENDING_L2' ? s.l2ApproverId : s.approverId))?.name ?? '-',
      statusLabel: SHEET_BADGE[s.status][0], goals: goals.length, weight: sum(goals.map((g) => g.weight)), submitted: s.submittedOn ? fmtDate(s.submittedOn) : '-',
      pendingDays,
      checkin: db.checkins.filter((c) => c.sheetId === s.id).sort((a, b) => (b.submittedOn ?? '').localeCompare(a.submittedOn ?? ''))[0]?.status ?? 'NOT_STARTED',
      yearEnd: db.reviews.find((r) => r.sheetId === s.id)?.status ?? 'NO_FORM',
    }
  }).filter((r) => inScope(r.e)), [db, cycleId, today, inScope])
  type Row = (typeof all)[number]

  const rows = tile ? all.filter((r) => GS_TILES.find((t) => t.key === tile)?.st.includes(r.sheet.status)) : all
  const setTile = (k: string) => { const p = new URLSearchParams(params); if (k && k !== tile) p.set('status', k); else p.delete('status'); setParams(p, { replace: true }); setSel([]) }

  const byDept = useMemo(() => {
    const m = new Map<string, { n: number; ok: number }>()
    all.forEach((r) => { const x = m.get(r.department) ?? { n: 0, ok: 0 }; x.n++; if (['APPROVED', 'APPROVED_EDITED'].includes(r.sheet.status)) x.ok++; m.set(r.department, x) })
    return [...m.entries()].sort()
  }, [all])
  const byMgr = useMemo(() => {
    const m = new Map<string, { n: number; ok: number; pend: number }>()
    all.forEach((r) => { const x = m.get(r.manager) ?? { n: 0, ok: 0, pend: 0 }; x.n++; if (['APPROVED', 'APPROVED_EDITED'].includes(r.sheet.status)) x.ok++; if (['PENDING_APPROVAL', 'PENDING_L2'].includes(r.sheet.status)) x.pend++; m.set(r.manager, x) })
    return [...m.entries()].sort((a, b) => b[1].pend - a[1].pend)
  }, [all])
  const overdue = all.filter((r) => r.pendingDays !== null && r.pendingDays > esc)

  const sendRemind = (ids: string[]) => { toast.result(run((d) => { const r = remind(d, ids); if (r.ok) audit(d, me.id, 'Cycle Tracker', 'Sent reminders', `${ids.length} sheet(s)`); return r }), 'Reminders sent'); setSel([]) }
  const doExport = (list: Row[]) => downloadCsv(`tracker-${cycle?.reviewPeriod ?? ''}.csv`, ['Employee', 'Code', 'Department', 'Manager', 'Status', 'Goals', 'Total weight', 'Submitted on', 'Days pending', 'Check-in', 'Year-end'],
    list.map((r) => [r.name, r.code, r.department, r.manager, r.statusLabel, r.goals, r.weight, r.submitted, r.pendingDays ?? '', r.checkin, r.yearEnd]))

  const phaseCol: Col<Row> = phase === 'GS'
    ? { header: 'Days Pending', body: (r) => (r.pendingDays === null ? '-' : <span className={r.pendingDays > esc ? 'text-danger fw-semibold' : ''} title={r.pendingDays > esc ? `Over ${esc} days: escalated` : undefined}>{r.pendingDays}</span>), width: '120px' }
    : phase === 'CI' ? { header: 'Check-in', body: (r) => <Badge text={r.checkin.replace('_', ' ').toLowerCase()} kind={r.checkin === 'REVIEWED' ? 'approved' : r.checkin === 'SUBMITTED' ? 'pending' : 'draft'} /> }
    : { header: 'Year-End', body: (r) => <Badge text={r.yearEnd === 'NO_FORM' ? 'No form' : REVIEW_LABEL[r.yearEnd as ReviewStatus]} kind={['ACKNOWLEDGED', 'APPEAL_RESOLVED', 'CLOSED', 'RELEASED', 'DISCUSSED'].includes(r.yearEnd) ? 'approved' : ['NOT_STARTED', 'NO_FORM'].includes(r.yearEnd) ? 'draft' : 'pending'} /> }

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Employee', body: (r) => <div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.code} · {r.e.designation}</small></div> },
    { field: 'department', header: 'Department' },
    { field: 'manager', header: 'Manager' },
    { field: 'statusLabel', header: 'Sheet Status', body: (r) => <Badge text={SHEET_BADGE[r.sheet.status][0]} kind={SHEET_BADGE[r.sheet.status][1]} /> },
    { field: 'goals', header: 'Goals', filter: false, width: '90px' },
    { header: 'Weight', body: (r) => <span className={r.weight === 100 ? 'text-success' : 'text-warning'}>{r.weight}%</span>, width: '90px' },
    { field: 'submitted', header: 'Submitted On', filter: false },
    phaseCol,
    {
      header: 'Actions', width: '170px',
      body: (r) => (
        <div className="d-flex gap-2 justify-content-center">
          <IconBtn icon="pi-eye" title="View sheet (read-only)" onClick={() => setView(r.sheet)} />
          <IconBtn icon="pi-bell" title="Send reminder" disabled={!can('REMIND', 'create') || ['APPROVED', 'APPROVED_EDITED'].includes(r.sheet.status)} onClick={() => sendRemind([r.id])} />
          <IconBtn icon="pi-replay" title={isAdminReopen ? 'Reopen sheet: moves it back to Draft. Employee and manager are notified; audit is kept.' : 'Request reopen (sent to the PMS Admin)'}
            disabled={!can('REOPEN', 'create') || !['APPROVED', 'APPROVED_EDITED', 'PENDING_APPROVAL', 'SENT_BACK'].includes(r.sheet.status)} onClick={() => setReopen({ sheet: r.sheet, reason: '' })} />
          <IconBtn icon="pi-user-edit" title="Change approver" disabled={!can('CHANGE_APPROVER', 'edit')} onClick={() => setApprover({ ids: [r.id], to: '' })} />
        </div>
      ),
    },
  ]

  if (!cycle) return <Guide title="No launched cycle yet">Launch Goal Setting on a cycle to start tracking.</Guide>
  const viewGoals = view ? sheetGoals(db, view.id) : []
  return (
    <div className="pms-master">
      <PageHeader
        title="Cycle Tracker"
        crumbs={['Cycle Setup', 'Cycle Tracker']}
        actions={<>
          <div style={{ width: 280 }}><Select value={cycleId} options={cycles.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => { setParams({ cycle: v }); setSel([]) }} /></div>
          <div className="pms-erp-seg" role="tablist">
            {([['GS', 'Goal Setting'], ['CI', 'Check-in'], ['YE', 'Year-End']] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={phase === k} className={phase === k ? 'is-on' : ''} onClick={() => setPhase(k)}>{l}</button>)}
          </div>
        </>}
      />
      {population && <Guide title="HRBP view">You see employees in {population.join(', ')}. Reopen requests go to the PMS Admin.</Guide>}

      <div className="pms-erp-tiles">
        {GS_TILES.map((t) => {
          const n = all.filter((r) => t.st.includes(r.sheet.status)).length
          return (
            <button key={t.key} type="button" className={`pms-erp-tile ${tile === t.key ? 'is-on' : ''}`} style={{ borderBottomColor: t.color }} onClick={() => setTile(t.key)} title="Click to filter the grid">
              <span>{t.label}</span><b style={{ color: t.color }}>{n}</b>
            </button>
          )
        })}
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-6">
          <Card title="Approved by department">
            {byDept.map(([d, x]) => (
              <div key={d} className="pms-erp-hbar"><span>{d}</span><div className="pms-erp-bar"><span style={{ width: `${Math.round((x.ok / x.n) * 100)}%` }} /><b>{Math.round((x.ok / x.n) * 100)}%</b></div><small>{x.ok}/{x.n}</small></div>
            ))}
          </Card>
        </div>
        <div className="col-lg-6">
          <Card title="By manager" actions={overdue.length > 0 && <span className="text-danger small"><i className="pi pi-exclamation-triangle" /> {overdue.length} overdue (&gt; {esc} days)</span>}>
            {byMgr.slice(0, 6).map(([m, x]) => (
              <div key={m} className="pms-erp-hbar"><span>{m}</span><div className="pms-erp-bar"><span style={{ width: `${Math.round((x.ok / x.n) * 100)}%` }} /><b>{Math.round((x.ok / x.n) * 100)}%</b></div><small>{x.pend ? <span className="text-warning">{x.pend} pending</span> : `${x.ok}/${x.n}`}</small></div>
            ))}
          </Card>
        </div>
      </div>

      <Grid<Row>
        rows={rows}
        cols={cols}
        title={tile ? <>Employees · {GS_TILES.find((t) => t.key === tile)?.label} <button type="button" className="pms-erp-link ms-2" onClick={() => setTile('')}>Clear filter</button></> : 'Employees'}
        selection={sel}
        onSelection={setSel}
        rowClass={(r) => (r.pendingDays !== null && r.pendingDays > esc ? 'pms-erp-row-warn' : '')}
        header={
          <div className="d-flex gap-2 flex-wrap">
            <OutlineBtn icon="pi-bell" disabled={!sel.length || !can('REMIND', 'create')} title={!can('REMIND', 'create') ? NO_PERM : sel.length ? undefined : 'Select employees first'} onClick={() => sendRemind(sel.map((r) => r.id))}>Send reminder ({sel.length})</OutlineBtn>
            <OutlineBtn icon="pi-user-edit" disabled={!sel.length || !can('CHANGE_APPROVER', 'edit')} title={!can('CHANGE_APPROVER', 'edit') ? NO_PERM : undefined} onClick={() => setApprover({ ids: sel.map((r) => r.id), to: '' })}>Change approver</OutlineBtn>
            <OutlineBtn icon="pi-download" disabled={!can('EXPORT')} onClick={() => doExport(sel.length ? sel : rows)}>Export {sel.length ? `(${sel.length})` : ''}</OutlineBtn>
          </div>
        }
      />

      <ErpModal open={!!view} onClose={() => setView(null)} size="xl" staticBackdrop={false}
        title={view ? <>{db.employees.find((e) => e.id === view.employeeId)?.name} · goal sheet <span className="ms-2"><Badge text={SHEET_BADGE[view.status][0]} kind={SHEET_BADGE[view.status][1]} /></span></> : ''}>
        {view && (
          <div className="row g-3">
            <div className="col-lg-8">
              <table className="table pms-erp-mini-table">
                <thead><tr><th>Goal</th><th>KPI · Target</th><th>Source</th><th style={{ width: 80 }}>Weight</th></tr></thead>
                <tbody>
                  {viewGoals.length === 0 && <tr><td colSpan={4} className="text-muted">No goals yet.</td></tr>}
                  {viewGoals.map((g) => (
                    <tr key={g.id}>
                      <td><div className="fw-semibold">{g.title}</div><CategoryChip c={db.categories.find((c) => c.id === g.categoryId)} /></td>
                      <td>{g.kpi}<br /><small className="text-muted">{showTarget(db, g.uomId, g.target)}</small></td>
                      <td>{g.sourceLabel ?? g.source}</td>
                      <td>{g.weight}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="col-lg-4">
              <h6 className="pms-erp-section">History</h6>
              <ul className="pms-erp-timeline">
                {[...view.history].reverse().map((h, i) => (
                  <li key={i}><b>{h.action}</b>{h.comment && <> · “{h.comment}”</>}<small>{h.by === 'SYSTEM' ? 'System' : db.employees.find((e) => e.id === h.by)?.name} · {fmtDateTime(h.at)}</small></li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </ErpModal>

      <ErpModal open={!!reopen} onClose={() => setReopen(null)} title={isAdminReopen ? 'Reopen goal sheet' : 'Request reopen'}
        footer={<FormButtons secondary="Cancel" onSecondary={() => setReopen(null)} primary={isAdminReopen ? 'Reopen' : 'Send request'} disabled={!reopen?.reason.trim()} reason="A reason is required."
          onPrimary={() => {
            const r = run((d) => {
              const x = isAdminReopen ? reopenSheet(d, reopen!.sheet.id, me.id, reopen!.reason) : requestReopen(d, reopen!.sheet.id, me.id, reopen!.reason)
              if (x.ok && isAdminReopen) audit(d, me.id, 'Cycle Tracker', 'Reopened sheet', `${db.employees.find((e) => e.id === reopen!.sheet.employeeId)?.name}: ${reopen!.reason}`)
              return x
            })
            toast.result(r); if (r.ok) setReopen(null)
          }} />}>
        {reopen && (
          <>
            <Guide tone="warn" title={isAdminReopen ? 'Moves the sheet back to Draft' : 'The PMS Admin decides'}>
              {isAdminReopen ? 'The employee can edit and resubmit. Employee and manager are notified (N9). The history keeps the reason.' : 'Your request and reason are sent to the PMS Admin, who can reopen the sheet.'}
            </Guide>
            <TextArea label="Reason" required value={reopen.reason} placeholder="e.g. Role change from 1 Jan; targets need revising" onChange={(v) => setReopen({ ...reopen, reason: v })} />
          </>
        )}
      </ErpModal>

      <ErpModal open={!!approver} onClose={() => setApprover(null)} title={`Change approver (${approver?.ids.length ?? 0} sheet(s))`}
        footer={<FormButtons secondary="Cancel" onSecondary={() => setApprover(null)} primary="Change approver" disabled={!approver?.to} reason="Choose the new approver."
          onPrimary={() => {
            const r = run((d) => { let last = { ok: true } as ReturnType<typeof changeApprover>; approver!.ids.forEach((id) => { last = changeApprover(d, id, approver!.to, me.id) }); if (last.ok) audit(d, me.id, 'Cycle Tracker', 'Changed approver', `${approver!.ids.length} sheet(s) → ${db.employees.find((e) => e.id === approver!.to)?.name}`); return last })
            toast.result(r); if (r.ok) { setApprover(null); setSel([]) }
          }} />}>
        {approver && (
          <>
            <Select label="New approver" required value={approver.to} filter
              options={db.employees.filter((e) => !approver.ids.some((id) => db.sheets.find((s) => s.id === id)?.employeeId === e.id)).map((e) => ({ value: e.id, label: `${e.name} · ${e.designation}` }))}
              onChange={(v) => setApprover({ ...approver, to: v })} />
            <small className="pms-erp-hint d-block mt-2">Sheets waiting for approval move to the new approver, who is notified (N5). The reporting line in Core HR does not change.</small>
          </>
        )}
      </ErpModal>
    </div>
  )
}
