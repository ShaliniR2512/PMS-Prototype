/* ESS › Performance › My Team Goals › Team List (S-M1) */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDb, run } from '../../store/db'
import { useCurrentUser, activeCycleOf } from '../../store/hooks'
import type { Employee, GoalSheet } from '../../domain/types'
import { allReportees, reportees, approveSheet, remind, todayISO } from '../../domain/workflow'
import { validateSheet, lookups } from '../../domain/rules'
import { daysBetween, fmtDate, sum } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { CustomDataTable, type Col } from '../../shared/components/CustomDataTable'
import { SheetStatusBadge } from '../../shared/components/StatusBadge'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { InstructionPanel, KpiTiles, Avatar, EmptyState } from '../../shared/pms/widgets'
import { AssignWizard } from './AssignWizard'

interface Row {
  id: string
  emp: Employee
  sheet?: GoalSheet
  name: string
  designation: string
  department: string
  status: string
  goals: number
  weight: number
  submittedOn: string
  daysPending: number | null
  mine: boolean
  valid: boolean
  level: 1 | 2
}

export function TeamPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const nav = useNavigate()
  const cycle = activeCycleOf(db)
  const [scope, setScope] = useState<'DIRECT' | 'ALL' | 'L2'>('DIRECT')
  const [statusFilter, setStatusFilter] = useState<string | null>(null)
  const [selection, setSelection] = useState<Row[]>([])
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'ASSIGN' | 'SUGGEST' }>({ open: false, mode: 'ASSIGN' })
  const today = todayISO(db)

  const l2Sheets = useMemo(() => (cycle ? db.sheets.filter((s) => s.cycleId === cycle.id && s.l2ApproverId === me.id) : []), [db.sheets, cycle, me.id])

  const rows: Row[] = useMemo(() => {
    if (!cycle) return []
    const people = scope === 'DIRECT' ? reportees(db, me.id) : scope === 'ALL' ? allReportees(db, me.id) : l2Sheets.map((s) => db.employees.find((e) => e.id === s.employeeId)!).filter(Boolean)
    return people.map((e) => {
      const s = db.sheets.find((x) => x.cycleId === cycle.id && x.employeeId === e.id)
      const goals = s ? db.goals.filter((g) => g.sheetId === s.id) : []
      const mine = !!s && ((s.status === 'PENDING_APPROVAL' && s.approverId === me.id) || (s.status === 'PENDING_L2' && s.l2ApproverId === me.id))
      return {
        id: e.id, emp: e, sheet: s, name: e.name, designation: e.designation, department: e.department,
        status: s?.status ?? 'NOT_ELIGIBLE', goals: goals.length, weight: sum(goals.map((g) => g.weight)),
        submittedOn: s?.submittedOn ?? '', daysPending: mine && s?.submittedOn ? daysBetween(s.submittedOn.slice(0, 10), today) : null,
        mine, valid: !!s && validateSheet(goals, cycle, lookups(db)).length === 0 && !goals.some((g) => g.changes?.length),
        level: (s?.status === 'PENDING_L2' ? 2 : 1) as 1 | 2,
      }
    }).sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name))
  }, [db, cycle, scope, me.id, l2Sheets, today])

  if (!cycle) return <EmptyState icon="calendar" title="No active cycle" />
  const direct = reportees(db, me.id)
  if (direct.length === 0 && l2Sheets.length === 0) return <EmptyState icon="users" title="No team members" text="My Team Goals is for managers with reportees." />

  const count = (st: string[]) => rows.filter((r) => st.includes(r.status)).length
  const pendingMine = rows.filter((r) => r.mine).length
  const kpis = [
    { key: 'NOT_STARTED', label: 'Not Started', value: count(['NOT_STARTED']), icon: 'circle', bg: '#F2F4F7', fg: '#667085' },
    { key: 'DRAFT', label: 'Draft', value: count(['DRAFT', 'CHANGE_REQUESTED']), icon: 'pencil', bg: '#EEF4FF', fg: '#3538CD' },
    { key: 'MINE', label: 'Pending my approval', value: pendingMine, icon: 'clock', bg: '#FFFAEB', fg: '#B54708' },
    { key: 'SENT_BACK', label: 'Sent Back', value: count(['SENT_BACK']), icon: 'replay', bg: '#FEF3F2', fg: '#B42318' },
    { key: 'APPROVED', label: 'Approved', value: count(['APPROVED', 'APPROVED_EDITED']), icon: 'check-circle', bg: '#ECFDF3', fg: '#027A48' },
  ]
  const filtered = rows.filter((r) => {
    if (!statusFilter) return true
    if (statusFilter === 'MINE') return r.mine
    if (statusFilter === 'DRAFT') return ['DRAFT', 'CHANGE_REQUESTED'].includes(r.status)
    if (statusFilter === 'APPROVED') return ['APPROVED', 'APPROVED_EDITED'].includes(r.status)
    return r.status === statusFilter
  })

  const cols: Col<Row>[] = [
    {
      field: 'name', header: 'Employee', locked: true,
      body: (r) => (
        <div className="d-flex align-items-center gap-2">
          <Avatar name={r.name} size={32} />
          <div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.designation}</small></div>
        </div>
      ),
    },
    { field: 'department', header: 'Department' },
    { field: 'status', header: 'Sheet Status', body: (r) => r.sheet ? <span className="d-inline-flex gap-1 align-items-center"><SheetStatusBadge status={r.sheet.status} />{r.mine && <span className="pms-dot" title="Waiting for you" />}</span> : <span className="pms-hint">Not eligible</span>, searchText: (r) => r.status },
    { field: 'goals', header: 'Goals', align: 'center' },
    { field: 'weight', header: 'Total Weight', body: (r) => <span className={r.weight === cycle.rules.totalWeight ? 'pms-text-ok fw-semibold' : 'pms-text-warn fw-semibold'}>{r.weight}%</span> },
    { field: 'submittedOn', header: 'Submitted On', body: (r) => fmtDate(r.submittedOn) },
    { field: 'daysPending', header: 'Days Pending', body: (r) => r.daysPending === null ? '-' : <span className={r.daysPending >= db.config.notifications.escalationDays ? 'pms-text-danger fw-semibold' : ''}>{r.daysPending}</span> },
    {
      field: 'action', header: 'Action', sortable: false,
      body: (r) => r.sheet && (
        <div className="d-flex gap-2">
          <button type="button" className={`ws-action-btn ${r.mine ? 'ws-action-btn-approve' : ''}`} title={r.mine ? 'Review' : 'View'} onClick={() => nav(`/ess/team/review/${r.sheet!.id}`)}>
            <i className={`pi ${r.mine ? 'pi-check-square' : 'pi-eye'}`} />
          </button>
          {!['APPROVED', 'APPROVED_EDITED'].includes(r.sheet.status) && !r.mine && (
            <button type="button" className="ws-action-btn" title="Send reminder" onClick={() => toast.result(run((d) => remind(d, [r.sheet!.id])), 'Reminder sent')}><i className="pi pi-bell" /></button>
          )}
        </div>
      ),
    },
  ]

  const bulk = selection.filter((r) => r.mine && r.valid)
  return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Team Goals' }]} right={
        <div className="d-flex gap-2">
          <button className="btn-outline-secondary px-3" onClick={() => setWizard({ open: true, mode: 'SUGGEST' })}><i className="pi pi-lightbulb me-1" /> Suggest Goal</button>
          <button className="apply-btn" onClick={() => setWizard({ open: true, mode: 'ASSIGN' })}><i className="pi pi-user-plus" /> Assign Goal</button>
        </div>
      } />
      <InstructionPanel id="team" title="Reviewing your team's goals" html={cycle.instructions.team} />
      <KpiTiles items={kpis} active={statusFilter} onPick={setStatusFilter} />

      <div className="pms-card">
        <div className="ws-status-tabs mb-1">
          <button type="button" className={`ws-status-tab ${scope === 'DIRECT' ? 'active' : ''}`} onClick={() => setScope('DIRECT')}>Direct reports<span className="ws-status-count">({direct.length})</span></button>
          <button type="button" className={`ws-status-tab ${scope === 'ALL' ? 'active' : ''}`} onClick={() => setScope('ALL')}>All reports<span className="ws-status-count">({allReportees(db, me.id).length})</span></button>
          {l2Sheets.length > 0 && <button type="button" className={`ws-status-tab ${scope === 'L2' ? 'active' : ''}`} onClick={() => setScope('L2')}>Level 2 queue<span className="ws-status-count">({l2Sheets.filter((s) => s.status === 'PENDING_L2').length})</span></button>}
        </div>
        <CustomDataTable
          rows={filtered}
          columns={cols}
          countLabel="Team members"
          searchPlaceholder="Search team..."
          columnChooser
          selection={cycle.approval.bulkApprove ? selection : undefined}
          onSelectionChange={cycle.approval.bulkApprove ? setSelection : undefined}
          isRowSelectable={(r) => r.mine && r.valid}
          rowClassName={(r) => (r.mine ? 'pms-row-mine' : '')}
          emptyMessage={statusFilter ? 'No team members in this status.' : 'No team members.'}
          toolbar={cycle.approval.bulkApprove && (
            <button className="apply-btn" disabled={!bulk.length} title="Only sheets waiting for you that pass all checks can be bulk-approved" onClick={() => confirmDialog({
              title: `Approve ${bulk.length} goal sheet(s)?`, tone: 'primary', confirmLabel: 'Approve all',
              message: bulk.map((b) => b.name).join(', '),
              onAccept: () => {
                let n = 0
                bulk.forEach((b) => { if (run((d) => approveSheet(d, b.sheet!.id, me.id)).ok) n++ })
                toast.success(`${n} sheet(s) approved`)
                setSelection([])
              },
            })}>
              <i className="pi pi-check" /> Bulk approve ({bulk.length})
            </button>
          )}
        />
        {pendingMine > 0 && <p className="pms-hint mt-2"><i className="pi pi-info-circle" /> Sheets waiting for you are pinned on top. Tick them to bulk-approve, or open one to review goal by goal.</p>}
      </div>

      <AssignWizard open={wizard.open} mode={wizard.mode} onClose={() => setWizard((w) => ({ ...w, open: false }))} cycle={cycle} />
    </div>
  )
}
