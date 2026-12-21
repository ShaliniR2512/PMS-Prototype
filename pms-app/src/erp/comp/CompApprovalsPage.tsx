/* ERP › Compensation › Approvals & Budget (BRD S-CB3): budget by business unit, out-of-guideline
   share, merit by rating; C&B and Finance / CHRO approve, edit or send back (R1, R31, R32);
   C&B finalises the cycle (R2). */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { audit } from '../../domain/admin'
import { budgetSummary, compRow, decideRecords, finaliseCompCycle, inr, LEVEL_LABEL, pct, statusLabel, waitingFor, type CompRow } from '../../domain/comp'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM, COMP_BADGE } from '../useErp'
import { Badge, Card, Empty, ErpModal, FormButtons, Grid, Guide, IconBtn, NumberInput, OutlineBtn, PageHeader, PrimaryBtn, TextArea, downloadCsv, type Col } from '../ui/kit'
import { useCompCycle } from './CompSetupPage'

type Row = CompRow & { id: string; name: string; mine: boolean }
type Decide = { ids: string[]; decision: 'APPROVED' | 'SENT_BACK'; comment: string; edit?: { id: string; merit: number; bonus: number } }

export function CompApprovalsPage() {
  const { db, me, can, persona } = useErp()
  const { cc, picker } = useCompCycle()
  const [tab, setTab] = useState<'mine' | 'all'>('mine')
  const [sel, setSel] = useState<Row[]>([])
  const [dlg, setDlg] = useState<Decide | null>(null)
  const name = (id?: string | null) => db.employees.find((e) => e.id === id)?.name ?? '-'
  const all = useMemo<Row[]>(() => (cc ? db.compRecords.filter((r) => r.compCycleId === cc.id && r.eligible).map((r) => {
    const row = compRow(db, cc, r)
    return { ...row, id: r.id, name: row.e.name, mine: waitingFor(db, r, me.id) }
  }) : []), [db, cc, me.id])
  if (!cc) return <div className="pms-master"><PageHeader title="Approvals & Budget" crumbs={['Compensation', 'Approvals & Budget']} /><Empty icon="pi-wallet" title="No compensation cycle yet">C&B creates it in Compensation Set-up.</Empty></div>

  const mine = all.filter((r) => r.mine)
  const rows = tab === 'mine' ? mine : all
  const b = budgetSummary(db, cc)
  const canApprove = can('COMP_APPROVE', 'approve')
  const canFinalise = can('COMP_APPROVE', 'edit') && (db.cbTeam.includes(me.id) || db.pmsAdmins.includes(me.id))
  const notApproved = all.filter((r) => r.rec.status !== 'APPROVED' && !['FINALISED', 'LETTER_ISSUED', 'SENT_TO_PAYROLL'].includes(r.rec.status))
  const flag = (on: boolean, text: string) => (on ? <i className="pi pi-exclamation-circle text-danger ms-1" title={text} /> : null)

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Employee', body: (r) => <div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.e.grade} · {r.e.businessUnit}</small></div> },
    { header: 'Manager', body: (r) => name(r.rec.managerId) },
    { header: 'Rating', body: (r) => r.rec.finalRating, width: '80px' },
    { header: 'Current Fixed', body: (r) => inr(r.rec.currentFixed), align: 'right' },
    { header: 'CR', body: (r) => r.cr ?? '-', width: '70px' },
    { header: 'Guideline', body: (r) => <small>{r.guide.min} · <b>{r.guide.target}</b> · {r.guide.max}%</small> },
    { header: 'Merit', body: (r) => <span className={r.outOfRange ? 'text-danger fw-semibold' : 'fw-semibold'}>{pct(r.meritPct)}{flag(r.outOfRange, 'Outside the guideline range')}</span>, width: '100px' },
    { header: 'Increment', body: (r) => inr(r.increment), align: 'right' },
    { header: 'New Fixed', body: (r) => inr(r.newFixed), align: 'right' },
    { header: 'Bonus', body: (r) => <span>{inr(r.bonus)}{flag(r.bonusOut, `Guideline ${inr(r.bonusGuide)}`)}</span>, align: 'right' },
    { header: 'Promotion', body: (r) => (r.rec.promotion.flag ? <span className={r.promoException ? 'text-danger' : ''}>{r.rec.promotion.newGrade} · {pct(r.rec.promotion.increasePct)}{flag(r.promoException, r.promoElig.reason || 'Increase outside the range')}</span> : '-') },
    { header: 'Justification', body: (r) => (r.rec.justification ? <small title={r.rec.justification}>{r.rec.justification.slice(0, 60)}{r.rec.justification.length > 60 ? '…' : ''}</small> : '-') },
    { header: 'Status', body: (r) => <Badge text={statusLabel(r.rec)} kind={COMP_BADGE[r.rec.status]} /> },
    {
      header: 'Actions', width: '120px',
      body: (r) => (
        <div className="d-flex gap-2 justify-content-center">
          <IconBtn icon="pi-check" title="Approve" disabled={!r.mine || !canApprove} onClick={() => setDlg({ ids: [r.id], decision: 'APPROVED', comment: '' })} />
          <IconBtn icon="pi-pencil" title="Edit and approve" disabled={!r.mine || !canApprove} onClick={() => setDlg({ ids: [r.id], decision: 'APPROVED', comment: '', edit: { id: r.id, merit: r.meritPct, bonus: r.bonus } })} />
          <IconBtn icon="pi-replay" title="Send back to the manager" disabled={!r.mine || !canApprove} onClick={() => setDlg({ ids: [r.id], decision: 'SENT_BACK', comment: '' })} />
        </div>
      ),
    },
  ]
  const myLevel = persona === 'FINANCE' ? 'FINANCE' : 'CB'

  return (
    <div className="pms-master">
      <PageHeader title="Approvals & Budget" crumbs={['Compensation', 'Approvals & Budget']}
        actions={<>
          {picker}
          {cc.status === 'OPEN' && <PrimaryBtn icon="pi pi-lock" disabled={!canFinalise || notApproved.length > 0} title={!canFinalise ? 'Only the C&B team finalises' : notApproved.length ? `${notApproved.length} recommendation(s) not approved yet` : undefined}
            onClick={() => confirmDialog({ title: `Finalise ${cc.name}?`, tone: 'warning', confirmLabel: 'Finalise', message: <>All {all.length} approved recommendations become final. After this, changes need an audited C&B correction and letters can be issued (R36).</>,
              onAccept: () => toast.result(run((d) => { const x = finaliseCompCycle(d, cc.id, me.id); if (x.ok) audit(d, me.id, 'Compensation', 'Finalised', cc.name); return x })) })}>Finalise</PrimaryBtn>}
        </>} />
      <Guide title={`You approve as ${LEVEL_LABEL[myLevel]}`}>
        Chain: Manager › {cc.settings.approvalChain.hod && 'HOD › '}{cc.settings.approvalChain.cb && 'C&B › '}Approved. Finance / CHRO also approves recommendations outside the guideline range, promotion exceptions and business units over budget{cc.settings.budgetTolerancePct ? ` (+${cc.settings.budgetTolerancePct}% tolerance)` : ''}.
      </Guide>

      <div className="pms-erp-tiles pms-erp-tiles--6">
        {[
          ['Merit pool', inr(b.pool), '#008B8B'], ['Allocated', inr(b.allocated), '#3398FF'], ['Remaining', inr(b.remaining), b.remaining < 0 ? '#F04438' : '#12B76A'],
          ['Utilisation', `${b.utilisation}%`, b.utilisation > 100 ? '#F04438' : '#6941C6'], ['Out of guideline', `${b.outOfGuideline}`, '#F79009'], ['Waiting for you', `${mine.length}`, '#F04438'],
        ].map(([l, v, c]) => <div key={l} className="pms-erp-tile is-static" style={{ borderBottomColor: c }}><span>{l}</span><b style={{ color: c }}>{v}</b></div>)}
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-8">
          <Card title="Budget by business unit">
            <table className="table pms-erp-mini-table mb-0">
              <thead><tr><th>Business Unit</th><th>People</th><th>Budget</th><th>Pool</th><th>Allocated</th><th>Remaining</th><th style={{ width: '28%' }}>Utilisation</th></tr></thead>
              <tbody>
                {b.by.map((x) => (
                  <tr key={x.bu} className={x.over ? 'pms-erp-row-warn' : ''}>
                    <td className="fw-semibold">{x.bu}</td><td>{x.people}</td><td>{x.pct}%</td><td>{inr(x.pool)}</td><td>{inr(x.allocated)}</td>
                    <td className={x.remaining < 0 ? 'text-danger fw-semibold' : ''}>{inr(x.remaining)}</td>
                    <td><div className="pms-erp-bar"><span style={{ width: `${Math.min(100, x.utilisation)}%`, background: x.over ? '#F04438' : undefined }} /><b>{x.utilisation}%</b></div>{x.over && <small className="text-danger">Over budget: Finance approval</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        <div className="col-lg-4">
          <Card title="Average merit by rating">
            {b.meritByRating.filter((m) => m.n).map((m) => (
              <div key={m.rating} className="pms-erp-hbar"><span>Rating {m.rating}</span><div className="pms-erp-bar"><span style={{ width: `${Math.min(100, (m.avg ?? 0) * 5)}%` }} /><b>{m.avg}%</b></div><small>{m.n} people</small></div>
            ))}
            <small className="pms-erp-hint">Higher ratings should get a visibly higher increase (pay for performance).</small>
          </Card>
        </div>
      </div>

      <Grid<Row> rows={rows} cols={cols} pageSize={25} selection={sel} onSelection={setSel} isSelectable={(r) => r.mine}
        rowClass={(r) => (r.needsJustification ? 'pms-erp-row-warn' : '')}
        title={<div className="pms-erp-seg" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'is-on' : ''} onClick={() => { setTab('mine'); setSel([]) }}>Waiting for me ({mine.length})</button>
          <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'is-on' : ''} onClick={() => { setTab('all'); setSel([]) }}>All recommendations ({all.length})</button>
        </div>}
        empty={<Empty icon="pi-check-circle" title={tab === 'mine' ? 'Nothing waiting for you' : 'No recommendations yet'}>{tab === 'mine' ? 'Recommendations reach you after the manager (and HOD) submit.' : ''}</Empty>}
        header={<div className="d-flex gap-2 flex-wrap">
          <OutlineBtn icon="pi-check" disabled={!sel.length || !canApprove} title={canApprove ? undefined : NO_PERM} onClick={() => setDlg({ ids: sel.map((r) => r.id), decision: 'APPROVED', comment: '' })}>Approve ({sel.length})</OutlineBtn>
          <OutlineBtn icon="pi-replay" disabled={!sel.length || !canApprove} onClick={() => setDlg({ ids: sel.map((r) => r.id), decision: 'SENT_BACK', comment: '' })}>Send back</OutlineBtn>
          <OutlineBtn icon="pi-download" disabled={!can('EXPORT')} onClick={() => downloadCsv(`${cc.name}-recommendations.csv`, ['Employee', 'Grade', 'BU', 'Rating', 'Current fixed', 'Compa-ratio', 'Guideline', 'Merit %', 'Increment', 'New fixed', 'Bonus', 'Promotion', 'Status'],
            rows.map((r) => [r.name, r.e.grade, r.e.businessUnit, r.rec.finalRating, r.rec.currentFixed, r.cr ?? '', r.guide.target, r.meritPct, r.increment, r.newFixed, r.bonus, r.rec.promotion.flag ? r.rec.promotion.newGrade ?? 'Yes' : '', statusLabel(r.rec)]))}>Export</OutlineBtn>
        </div>} />

      <ErpModal open={!!dlg} onClose={() => setDlg(null)} title={dlg ? (dlg.edit ? 'Edit and approve' : dlg.decision === 'APPROVED' ? `Approve ${dlg.ids.length} recommendation(s)` : `Send back ${dlg.ids.length} recommendation(s)`) : ''}
        footer={<FormButtons secondary="Cancel" onSecondary={() => setDlg(null)} primary={dlg?.decision === 'SENT_BACK' ? 'Send back' : 'Approve'}
          disabled={dlg?.decision === 'SENT_BACK' && !dlg.comment.trim()} reason="A comment is required to send back."
          onPrimary={() => {
            const edits = dlg!.edit ? { [dlg!.edit.id]: { recMeritPct: dlg!.edit.merit, recBonus: dlg!.edit.bonus } } : undefined
            const r = run((d) => decideRecords(d, dlg!.ids, me.id, dlg!.decision, dlg!.comment, edits))
            toast.result(r); if (r.ok) { setDlg(null); setSel([]) }
          }} />}>
        {dlg && (
          <div className="row g-3">
            {dlg.edit && (() => {
              const r = all.find((x) => x.id === dlg.edit!.id)!
              return (
                <>
                  <div className="col-12"><small className="text-muted">{r.name} · rating {r.rec.finalRating} · guideline {r.guide.min}-{r.guide.max}% (target {r.guide.target}%) · bonus guideline {inr(r.bonusGuide)}</small></div>
                  <div className="col-md-6"><NumberInput label="Merit %" value={dlg.edit.merit} decimals={1} min={0} max={50} suffix="%" onChange={(v) => setDlg({ ...dlg, edit: { ...dlg.edit!, merit: v ?? 0 } })} /></div>
                  <div className="col-md-6"><NumberInput label="Bonus (₹)" value={dlg.edit.bonus} min={0} onChange={(v) => setDlg({ ...dlg, edit: { ...dlg.edit!, bonus: v ?? 0 } })} /></div>
                  <div className="col-12"><small className="pms-erp-hint">An edit outside the guideline adds Finance / CHRO approval.</small></div>
                </>
              )
            })()}
            <div className="col-12"><TextArea label="Comment" required={dlg.decision === 'SENT_BACK'} value={dlg.comment} rows={3} placeholder={dlg.decision === 'SENT_BACK' ? 'What should the manager change?' : 'Optional'} onChange={(v) => setDlg({ ...dlg, comment: v })} /></div>
          </div>
        )}
      </ErpModal>
    </div>
  )
}
