/* ERP › Cycle Setup › Performance Cycles (§5.4.1) */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { run } from '../../store/db'
import { archiveCycle, copyCycle, deleteCycle, newCycleDraft, PERIOD_OPTIONS, periodLabel, PHASE_LABEL, saveCycle, yearPeriodDates } from '../../domain/admin'
import type { Cycle, ISODate, PeriodType, PhaseKey, PhaseStatus } from '../../domain/types'
import { eligibleEmployees } from '../../domain/workflow'
import { MODEL_INFO } from '../../domain/model'
import { fmtDate } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { Badge, DateInput, Empty, ErpModal, FormButtons, Grid, Guide, IconBtn, PageHeader, PrimaryBtn, Radios, RowActions, Select, TextInput, Toggle, type BadgeKind, type Col } from '../ui/kit'

export const CYCLE_BADGE: Record<Cycle['status'], [string, BadgeKind]> = {
  DRAFT: ['Draft', 'draft'], ACTIVE: ['Active', 'approved'], CLOSED: ['Closed', 'completed'], ARCHIVED: ['Archived', 'resigned'],
}
const PHASE_SHORT: Record<PhaseKey, string> = { GOAL_SETTING: 'GS', MID_YEAR: 'MY', YEAR_END: 'YE' }
const PH_KIND: Record<PhaseStatus, BadgeKind> = { NOT_STARTED: 'draft', ACTIVE: 'inprogress', CLOSED: 'completed' }
const PH_TEXT: Record<PhaseStatus, string> = { NOT_STARTED: 'Not started', ACTIVE: 'Active', CLOSED: 'Closed' }

export function PhaseBadges({ c }: { c: Cycle }) {
  return (
    <div className="d-flex gap-1 flex-wrap">
      {(Object.keys(PHASE_SHORT) as PhaseKey[]).filter((k) => c.phases[k].enabled || c.phases[k].status !== 'NOT_STARTED').map((k) => (
        <span key={k} title={`${PHASE_LABEL[k]}: ${PH_TEXT[c.phases[k].status]}`}><Badge text={PHASE_SHORT[k]} kind={PH_KIND[c.phases[k].status]} /></span>
      ))}
    </div>
  )
}

export function CyclesPage() {
  const { db, me, can } = useErp()
  const nav = useNavigate()
  const [create, setCreate] = useState<{ name: string; periodType: PeriodType; year: number; startDate: ISODate; endDate: ISODate; copy: boolean; copyFromId: string } | null>(null)
  const rows = useMemo(() => [...db.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate)).map((c) => {
    const sheets = db.sheets.filter((s) => s.cycleId === c.id)
    const done = sheets.filter((s) => ['APPROVED', 'APPROVED_EDITED'].includes(s.status)).length
    return {
      ...c, modelLabel: MODEL_INFO[c.model].label, statusLabel: CYCLE_BADGE[c.status][0], dates: `${fmtDate(c.startDate)} - ${fmtDate(c.endDate)}`,
      eligible: sheets.length || eligibleEmployees(db, c).length, completion: sheets.length ? Math.round((done / sheets.length) * 100) : null,
    }
  }), [db])
  type Row = (typeof rows)[number]
  const latest = rows[0]

  const openCreate = () => {
    const y = latest ? Number(latest.startDate.slice(0, 4)) + 1 : new Date().getFullYear()
    const periodType: PeriodType = latest?.periodType ?? 'FY'
    const dates = yearPeriodDates(periodType === 'CUSTOM' ? 'FY' : periodType, y)
    setCreate({ name: '', periodType, year: y, ...dates, copy: !!latest, copyFromId: latest?.id ?? '' })
  }
  /** FY and CY fill fixed dates; Custom keeps the current dates for the admin to edit. */
  const changePeriod = (periodType: PeriodType) => {
    if (!create) return
    setCreate({ ...create, periodType, ...(periodType === 'CUSTOM' ? {} : yearPeriodDates(periodType, create.year)) })
  }
  const custom = create?.periodType === 'CUSTOM'
  const dateErr = !create ? {} : {
    start: !create.startDate ? 'Start date is required.' : undefined,
    end: !create.endDate ? 'End date is required.' : create.startDate && create.endDate <= create.startDate ? 'End date must be after the start date.' : undefined,
  }
  const createBlocked = !!(dateErr.start || dateErr.end)
  const doCreate = () => {
    if (createBlocked) return
    const draft = newCycleDraft(db, { name: create!.name, periodType: create!.periodType, startDate: create!.startDate, endDate: create!.endDate, copyFromId: create!.copy ? create!.copyFromId : null })
    const r = run((d) => saveCycle(d, draft, me.id))
    toast.result(r)
    if (r.ok) { setCreate(null); nav(`/erp/cycles/${r.id}`) }
  }

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Cycle Name', body: (r) => <button type="button" className="pms-erp-link fw-semibold" onClick={() => nav(`/erp/cycles/${r.id}`)}>{r.name}</button> },
    { field: 'reviewPeriod', header: 'Review Period' },
    { field: 'modelLabel', header: 'Model', body: (r) => <span className="pms-erp-model-tag" title={MODEL_INFO[r.model].label}>{MODEL_INFO[r.model].short}</span> },
    { field: 'dates', header: 'Start - End' },
    { header: 'Phases', body: (r) => <PhaseBadges c={r} /> },
    { field: 'eligible', header: 'Eligible', filter: false, width: '100px' },
    { header: 'Approved', body: (r) => (r.completion === null ? '-' : <div className="pms-erp-bar" title={`${r.completion}% approved`}><span style={{ width: `${r.completion}%` }} /><b>{r.completion}%</b></div>), width: '140px' },
    { field: 'statusLabel', header: 'Status', body: (r) => <Badge text={CYCLE_BADGE[r.status][0]} kind={CYCLE_BADGE[r.status][1]} /> },
    {
      header: 'Actions', width: '170px',
      body: (r) => (
        <RowActions
          extra={<>
            <IconBtn icon="pi-copy" title="Copy: new cycle with the same rules, eligibility and library links" disabled={!can('CYCLE', 'create')}
              onClick={() => { const x = run((d) => copyCycle(d, r.id, me.id)); toast.result(x, 'Cycle copied'); if (x.ok) nav(`/erp/cycles/${x.id}`) }} />
            {r.status !== 'ARCHIVED' && r.status !== 'DRAFT' && (
              <IconBtn icon="pi-inbox" title="Archive" disabled={!can('CYCLE', 'edit') || r.status === 'ACTIVE'}
                onClick={() => confirmDialog({ title: 'Archive cycle?', message: `"${r.name}" is hidden from lists and ESS period selectors. Data is kept.`, confirmLabel: 'Archive', onAccept: () => toast.result(run((d) => archiveCycle(d, r.id, me.id))) })} />
            )}
          </>}
          onEdit={() => nav(`/erp/cycles/${r.id}`)} editTitle="Open set-up"
          onDelete={r.status === 'DRAFT' ? () => confirmDialog({ title: 'Confirm Deletion', message: <>Are you sure you want to delete <span className="delete-message-name-code">"{r.name}"</span>?</>, onAccept: () => toast.result(run((d) => deleteCycle(d, r.id, me.id))) }) : undefined}
          canDelete={can('CYCLE', 'delete')}
        />
      ),
    },
  ]

  return (
    <div className="pms-master">
      <PageHeader title="Performance Cycles" crumbs={['Cycle Setup', 'Performance Cycles']} />
      <Guide title="Set-up order for a new cycle">
        Masters ✓ → Goal Library ✓ → <b>Create cycle</b> → Eligibility → Rules → Phases → <b>Launch</b>. Copying the previous cycle carries over its rules, eligibility, instructions and library links.
      </Guide>
      {rows.length === 0 ? (
        <Empty icon="pi-calendar-plus" title="No cycles yet" action={<PrimaryBtn onClick={openCreate}>Create Cycle</PrimaryBtn>}>
          Create your first performance cycle. Tip: set up Masters and the Goal Library first.
        </Empty>
      ) : (
        <Grid rows={rows} cols={cols} header={<PrimaryBtn onClick={openCreate} disabled={!can('CYCLE', 'create')} title={can('CYCLE', 'create') ? undefined : NO_PERM}>Create Cycle</PrimaryBtn>} />
      )}

      <ErpModal open={!!create} onClose={() => setCreate(null)} title="Create Performance Cycle"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setCreate(null)} primary="Create & continue" onPrimary={doCreate} disabled={createBlocked} />}>
        {create && (
          <div className="row g-3">
            <div className="col-12"><small className="pms-erp-hint"><i className="pi pi-info-circle" /> This cycle uses the company's PMS model: <b>{MODEL_INFO[db.pmsModel.model].label}</b>. Only the Product Owner can change it.</small></div>
            <div className="col-12"><Radios label="Review period" value={create.periodType} onChange={changePeriod} options={PERIOD_OPTIONS} /></div>
            <div className="col-md-6"><DateInput label="Start date" required value={create.startDate} disabled={!custom} error={custom ? dateErr.start : undefined}
              onChange={(v) => setCreate({ ...create, startDate: v ?? '' })} hint={custom ? undefined : 'Set by the review period.'} /></div>
            <div className="col-md-6"><DateInput label="End date" required value={create.endDate} disabled={!custom} min={create.startDate || null} error={custom ? dateErr.end : undefined}
              onChange={(v) => setCreate({ ...create, endDate: v ?? '' })} hint={custom ? undefined : 'Set by the review period.'} /></div>
            <div className="col-md-12"><TextInput label="Cycle name" value={create.name} placeholder={`Performance Cycle ${createBlocked ? '' : periodLabel(create.periodType, create.startDate, create.endDate)}`.trim()} hint="Leave blank to use the suggested name." onChange={(v) => setCreate({ ...create, name: v })} /></div>
            <div className="col-md-12"><Toggle label="Copy settings from a previous cycle" value={create.copy} onChange={(v) => setCreate({ ...create, copy: v })} /></div>
            {create.copy && (
              <div className="col-md-12"><Select label="Copy from" value={create.copyFromId} options={db.cycles.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => setCreate({ ...create, copyFromId: v })}
                hint="Rules, approval, review settings, eligibility, instructions, library links and organisation goals are copied. Dates and phases start fresh." /></div>
            )}
            {!create.copy && <div className="col-12"><small className="pms-erp-hint">Settings start from the Admin Configuration defaults.</small></div>}
          </div>
        )}
      </ErpModal>
    </div>
  )
}
