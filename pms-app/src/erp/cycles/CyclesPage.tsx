/* ERP › Cycle Setup › Performance Cycles (§5.4.1) */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { run } from '../../store/db'
import { archiveCycle, copyCycle, deleteCycle, newCycleDraft, PHASE_LABEL, saveCycle } from '../../domain/admin'
import type { Cycle, PhaseKey, PhaseStatus } from '../../domain/types'
import { eligibleEmployees } from '../../domain/workflow'
import { fmtDate } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { Badge, Empty, ErpModal, FormButtons, Grid, Guide, IconBtn, NumberInput, PageHeader, PrimaryBtn, Radios, RowActions, Select, TextInput, Toggle, type BadgeKind, type Col } from '../ui/kit'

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
  const [create, setCreate] = useState<{ name: string; periodType: 'FY' | 'CY'; startYear: number; copy: boolean; copyFromId: string } | null>(null)
  const rows = useMemo(() => [...db.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate)).map((c) => {
    const sheets = db.sheets.filter((s) => s.cycleId === c.id)
    const done = sheets.filter((s) => ['APPROVED', 'APPROVED_EDITED'].includes(s.status)).length
    return {
      ...c, statusLabel: CYCLE_BADGE[c.status][0], dates: `${fmtDate(c.startDate)} - ${fmtDate(c.endDate)}`,
      eligible: sheets.length || eligibleEmployees(db, c).length, completion: sheets.length ? Math.round((done / sheets.length) * 100) : null,
    }
  }), [db])
  type Row = (typeof rows)[number]
  const latest = rows[0]

  const openCreate = () => {
    const y = latest ? Number(latest.startDate.slice(0, 4)) + 1 : new Date().getFullYear()
    setCreate({ name: '', periodType: latest?.periodType ?? 'FY', startYear: y, copy: !!latest, copyFromId: latest?.id ?? '' })
  }
  const doCreate = () => {
    const draft = newCycleDraft(db, { name: create!.name, periodType: create!.periodType, startYear: create!.startYear, copyFromId: create!.copy ? create!.copyFromId : null })
    const r = run((d) => saveCycle(d, draft, me.id))
    toast.result(r)
    if (r.ok) { setCreate(null); nav(`/erp/cycles/${r.id}`) }
  }

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Cycle Name', body: (r) => <button type="button" className="pms-erp-link fw-semibold" onClick={() => nav(`/erp/cycles/${r.id}`)}>{r.name}</button> },
    { field: 'reviewPeriod', header: 'Review Period' },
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
        footer={<FormButtons secondary="Cancel" onSecondary={() => setCreate(null)} primary="Create & continue" onPrimary={doCreate} />}>
        {create && (
          <div className="row g-3">
            <div className="col-12"><Radios label="Review period" value={create.periodType} onChange={(v) => setCreate({ ...create, periodType: v })} options={[{ value: 'FY', label: 'Financial year (Apr-Mar)' }, { value: 'CY', label: 'Calendar year (Jan-Dec)' }]} /></div>
            <div className="col-md-5"><NumberInput label="Start year" required value={create.startYear} min={2020} max={2040} onChange={(v) => setCreate({ ...create, startYear: v ?? create.startYear })}
              hint={create.periodType === 'FY' ? `01/04/${create.startYear} - 31/03/${create.startYear + 1}` : `01/01/${create.startYear} - 31/12/${create.startYear}`} /></div>
            <div className="col-md-7"><TextInput label="Cycle name" value={create.name} placeholder={`Performance Cycle ${create.periodType === 'FY' ? `FY ${create.startYear}-${String(create.startYear + 1).slice(2)}` : `CY ${create.startYear}`}`} hint="Leave blank to use the suggested name." onChange={(v) => setCreate({ ...create, name: v })} /></div>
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
