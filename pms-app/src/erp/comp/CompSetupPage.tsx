/* ERP › Compensation › Compensation Set-up (BRD S-CB1): create the compensation cycle for a
   performance cycle, adjust bands / matrix / budget pools, load the final released ratings
   (R30, R34) and open the worksheets to managers (N31). */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { run } from '../../store/db'
import { audit } from '../../domain/admin'
import { bandOf, budgetSummary, compaRatio, inr, loadRatings, newCompCycle, openCompCycle, saveCompCycle, statusLabel } from '../../domain/comp'
import type { CompCycle, CompRecord } from '../../domain/types'
import { fmtDate } from '../../domain/utils'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM, COMP_BADGE } from '../useErp'
import { Badge, Card, DateInput, Empty, ErpModal, FormButtons, Grid, Guide, NumberInput, OutlineBtn, PageHeader, PrimaryBtn, Select, TextInput, downloadCsv, type Col } from '../ui/kit'
import { CompensationForm } from '../config/reviewForms'

export const CC_BADGE = { DRAFT: ['Draft', 'draft'], OPEN: ['Open to managers', 'inprogress'], FINALISED: ['Finalised', 'completed'], CLOSED: ['Closed', 'approved'] } as const

/** Compensation cycle picker shared by the three compensation screens. */
export function useCompCycle() {
  const { db } = useErp()
  const [params, setParams] = useSearchParams()
  const list = useMemo(() => [...db.compCycles].sort((a, b) => b.createdOn.localeCompare(a.createdOn)), [db.compCycles])
  const id = params.get('cc') ?? list.find((c) => c.status === 'OPEN' || c.status === 'DRAFT')?.id ?? list[0]?.id ?? ''
  const cc = db.compCycles.find((c) => c.id === id)
  const picker = list.length > 0 && (
    <div style={{ width: 300 }}><Select value={id} options={list.map((c) => ({ value: c.id, label: `${c.name} · ${CC_BADGE[c.status][0]}` }))} onChange={(v) => setParams({ cc: v })} /></div>
  )
  return { cc, picker, setId: (v: string) => setParams({ cc: v }) }
}

const TABS = [{ key: 'details', label: 'Details' }, { key: 'rules', label: 'Bands, matrix & rules' }, { key: 'budget', label: 'Budget pools' }, { key: 'population', label: 'Population' }] as const

export function CompSetupPage() {
  const { db, me, can } = useErp()
  const { cc, picker, setId } = useCompCycle()
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('details')
  const [draft, setDraft] = useState<CompCycle | null>(null)
  const [create, setCreate] = useState<{ perf: string } | null>(null)
  const [openDlg, setOpenDlg] = useState<{ end: string | null } | null>(null)
  useEffect(() => { setDraft(cc ? structuredClone(cc) : null) }, [cc?.id, cc?.status]) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = !!cc && !!draft && JSON.stringify(cc) !== JSON.stringify(draft)
  const editable = !!draft && ['DRAFT', 'OPEN'].includes(draft.status) && can('COMP_SETUP', 'edit')
  const perfOptions = db.cycles.filter((c) => db.reviews.some((r) => r.cycleId === c.id) && !db.compCycles.some((x) => x.perfCycleId === c.id))
  const recs = useMemo(() => (cc ? db.compRecords.filter((r) => r.compCycleId === cc.id) : []), [db.compRecords, cc])
  const released = cc?.perfCycleId ? db.reviews.filter((r) => r.cycleId === cc.perfCycleId && r.rated && r.releasedOn).length : 0
  const rated = cc?.perfCycleId ? db.reviews.filter((r) => r.cycleId === cc.perfCycleId && r.rated).length : 0
  const name = (id?: string | null) => db.employees.find((e) => e.id === id)?.name ?? '-'

  const header = (
    <PageHeader title="Compensation Set-up" crumbs={['Compensation', 'Compensation Set-up']}
      actions={<>
        {picker}
        <PrimaryBtn disabled={!can('COMP_SETUP', 'create') || !perfOptions.length} title={!can('COMP_SETUP', 'create') ? NO_PERM : !perfOptions.length ? 'Every performance cycle with reviews already has a compensation cycle' : undefined}
          onClick={() => setCreate({ perf: perfOptions[0]?.id ?? '' })}>New Compensation Cycle</PrimaryBtn>
      </>} />
  )
  const createDlg = (
    <ErpModal open={!!create} onClose={() => setCreate(null)} title="New compensation cycle"
      footer={<FormButtons secondary="Cancel" onSecondary={() => setCreate(null)} primary="Create" disabled={!create?.perf} reason="Choose the performance cycle."
        onPrimary={() => { const r = run((d) => { const x = newCompCycle(d, create!.perf, me.id); if (x.ok) audit(d, me.id, 'Compensation', 'Created compensation cycle', d.cycles.find((c) => c.id === create!.perf)?.name); return x }); toast.result(r); if (r.ok) { setCreate(null); setId(r.id!) } }} />}>
      {create && (
        <>
          <p className="text-muted">The cycle copies bands, merit matrix, bonus and promotion rules from Admin Configuration › Compensation Link. Only final ratings released to employees are loaded (R30).</p>
          <Select label="Performance Cycle" required value={create.perf} options={perfOptions.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => setCreate({ perf: v })} />
        </>
      )}
    </ErpModal>
  )
  if (!cc || !draft) return <div className="pms-master">{header}<Empty icon="pi-wallet" title="No compensation cycle yet">Create one for a performance cycle whose ratings have been released.</Empty>{createDlg}</div>

  const budget = budgetSummary(db, draft)
  type Row = CompRecord & { name: string; bu: string; grade: string; cr: number | null; band: string }
  const rows: Row[] = recs.map((r) => {
    const e = db.employees.find((x) => x.id === r.employeeId)!
    const b = bandOf(draft.settings, e.grade)
    return { ...r, name: e.name, bu: e.businessUnit, grade: e.grade, cr: compaRatio(r.currentFixed, b), band: b ? `${inr(b.min)} - ${inr(b.max)}` : '-' }
  })
  const cols: Col<Row>[] = [
    { field: 'name', header: 'Employee', body: (r) => <div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.grade} · {r.bu}</small></div> },
    { header: 'Manager', body: (r) => name(r.managerId) },
    { field: 'finalRating', header: 'Final Rating', width: '110px' },
    { header: 'Current Fixed', body: (r) => inr(r.currentFixed), align: 'right' },
    { header: 'Band (min - max)', body: (r) => <small>{r.band}</small> },
    { header: 'Compa-ratio', body: (r) => r.cr ?? '-', width: '110px' },
    { header: 'Months', body: (r) => r.prorationMonths, width: '90px' },
    { header: 'Eligible', body: (r) => (r.eligible ? <span className="text-success">Yes</span> : <span className="text-danger" title={r.ineligibleReason}>No · {r.ineligibleReason}</span>) },
    { header: 'Status', body: (r) => <Badge text={statusLabel(r)} kind={COMP_BADGE[r.status]} /> },
  ]

  return (
    <div className="pms-master">
      {header}
      <Guide title="Steps">
        1) Check bands, matrix and budget. 2) <b>Load final ratings</b> ({released} of {rated} rated employees released so far; reload after more pools are released or an appeal changes a rating). 3) <b>Open to managers</b> with a submission date. Managers recommend in ESS › My Team › Compensation; approvals follow in Approvals & Budget.
      </Guide>
      <div className="pms-erp-summary mb-3">
        <div><span>Cycle</span><b>{cc.name}</b><small>{db.cycles.find((c) => c.id === cc.perfCycleId)?.name ?? 'Manual'}</small></div>
        <div><span>Status</span><b><Badge text={CC_BADGE[cc.status][0]} kind={CC_BADGE[cc.status][1]} /></b>{cc.windowEnd && <small>Managers submit by {fmtDate(cc.windowEnd)}</small>}</div>
        <div><span>Effective date</span><b>{fmtDate(cc.effectiveDate)}</b></div>
        <div><span>Population</span><b>{recs.length}</b><small>{recs.filter((r) => r.eligible).length} eligible</small></div>
        <div><span>Merit pool</span><b>{inr(budget.pool)}</b><small>{inr(budget.fixed)} eligible fixed pay</small></div>
      </div>

      <Card>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div className="pms-erp-seg" role="tablist">
            {TABS.map((t) => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'is-on' : ''} onClick={() => setTab(t.key)}>{t.label}</button>)}
          </div>
          <div className="d-flex gap-2">
            <OutlineBtn icon="pi-download" disabled={!editable} title={editable ? 'Load final released ratings and apply eligibility' : NO_PERM}
              onClick={() => toast.result(run((d) => { const x = loadRatings(d, cc.id, me.id); if (x.ok) audit(d, me.id, 'Compensation', 'Loaded final ratings', cc.name); return x }))}>Load final ratings</OutlineBtn>
            {cc.status === 'DRAFT' && <PrimaryBtn icon="pi pi-send" disabled={!editable || !recs.length || dirty} title={dirty ? 'Save your changes first' : !recs.length ? 'Load the ratings first' : undefined} onClick={() => setOpenDlg({ end: null })}>Open to managers</PrimaryBtn>}
          </div>
        </div>

        {tab === 'details' && (
          <div className="row g-3">
            <div className="col-md-6"><TextInput label="Cycle Name" value={draft.name} disabled={!editable} onChange={(v) => setDraft({ ...draft, name: v })} /></div>
            <div className="col-md-3"><DateInput label="Effective Date" value={draft.effectiveDate} disabled={!editable} hint="New pay applies from this date; late payroll runs pay arrears." onChange={(v) => setDraft({ ...draft, effectiveDate: v ?? draft.effectiveDate })} /></div>
            <div className="col-md-3"><DateInput label="Managers Submit By" value={draft.windowEnd} disabled={!editable} onChange={(v) => setDraft({ ...draft, windowEnd: v })} /></div>
          </div>
        )}
        {tab === 'rules' && <CompensationForm value={draft.settings} onChange={(settings) => setDraft({ ...draft, settings })} disabled={!editable} />}
        {tab === 'budget' && (
          <>
            <p className="text-muted">Pool = eligible fixed pay × budget %. Set a different % per business unit if needed. Promotions are funded separately.</p>
            <table className="table pms-erp-matrix pms-erp-celltable" style={{ maxWidth: 820 }}>
              <thead><tr><th>Business Unit</th><th>Budget %</th><th>Eligible people</th><th>Eligible fixed pay</th><th>Merit pool</th></tr></thead>
              <tbody>
                {draft.budgetPools.map((bp, i) => {
                  const b = budget.by.find((x) => x.bu === bp.businessUnit)
                  return (
                    <tr key={bp.businessUnit}>
                      <td>{bp.businessUnit}</td>
                      <td style={{ width: 120 }}><NumberInput value={bp.pct} suffix="%" decimals={1} min={0} max={50} disabled={!editable} onChange={(v) => setDraft({ ...draft, budgetPools: draft.budgetPools.map((x, j) => (j === i ? { ...x, pct: v ?? 0 } : x)) })} /></td>
                      <td>{b?.people ?? 0}</td><td>{inr(b?.fixed ?? 0)}</td><td className="fw-semibold">{inr(b?.pool ?? 0)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        )}
        {tab === 'population' && (
          <Grid<Row> rows={rows} cols={cols} title="Loaded employees" pageSize={25}
            empty={<Empty icon="pi-users" title="No one loaded yet">Click <b>Load final ratings</b>. Only ratings released to employees are loaded.</Empty>}
            header={<OutlineBtn icon="pi-download" disabled={!can('EXPORT')} onClick={() => downloadCsv(`${cc.name}-population.csv`, ['Employee', 'Grade', 'BU', 'Rating', 'Fixed', 'Compa-ratio', 'Months', 'Eligible', 'Reason'], rows.map((r) => [r.name, r.grade, r.bu, r.finalRating, r.currentFixed, r.cr ?? '', r.prorationMonths, r.eligible ? 'Yes' : 'No', r.ineligibleReason ?? '']))}>Export</OutlineBtn>} />
        )}

        {editable && tab !== 'population' && (
          <div className="pms-erp-sticky-foot">
            <FormButtons secondary={dirty ? 'Discard changes' : null} onSecondary={() => setDraft(structuredClone(cc))} primary="Save" disabled={!dirty} reason="No changes to save."
              onPrimary={() => toast.result(run((d) => { const x = saveCompCycle(d, draft); if (x.ok) audit(d, me.id, 'Compensation', 'Saved set-up', draft.name); return x }))} />
          </div>
        )}
      </Card>

      {createDlg}
      <ErpModal open={!!openDlg} onClose={() => setOpenDlg(null)} title="Open worksheets to managers"
        footer={<FormButtons secondary="Cancel" onSecondary={() => setOpenDlg(null)} primary="Open & notify" disabled={!openDlg?.end} reason="Set the submission date."
          onPrimary={() => { const r = run((d) => { const x = openCompCycle(d, cc.id, openDlg!.end!, me.id); if (x.ok) audit(d, me.id, 'Compensation', 'Opened worksheets', cc.name); return x }); toast.result(r); if (r.ok) setOpenDlg(null) }} />}>
        {openDlg && (
          <>
            <p>{new Set(recs.filter((r) => r.eligible).map((r) => r.managerId)).size} manager(s) get N31 and can recommend merit, bonus and promotions for {recs.filter((r) => r.eligible).length} employee(s).</p>
            <DateInput label="Managers Submit By" required value={openDlg.end} onChange={(v) => setOpenDlg({ end: v })} />
          </>
        )}
      </ErpModal>
    </div>
  )
}
