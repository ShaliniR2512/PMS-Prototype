/* ERP › Compensation › Letters & Payroll (BRD S-CB4): generate and publish letters after
   finalisation (R36, N33), send changes to payroll and Core HR (N34), close the cycle. */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { audit } from '../../domain/admin'
import { closeCompCycle, compRow, generateLetters, inr, letterVars, sendToPayroll, statusLabel } from '../../domain/comp'
import type { Letter } from '../../domain/types'
import { fill, fmtDate, fmtDateTime } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM, COMP_BADGE } from '../useErp'
import { Badge, Card, Empty, ErpModal, Grid, Guide, IconBtn, OutlineBtn, PageHeader, PrimaryBtn, type Col } from '../ui/kit'
import { CC_BADGE, useCompCycle } from './CompSetupPage'

const TYPE_LABEL = { INCREMENT: 'Increment', BONUS: 'Bonus', PROMOTION: 'Promotion' } as const

export function CompLettersPage() {
  const { db, me, can } = useErp()
  const { cc, picker } = useCompCycle()
  const [preview, setPreview] = useState<{ title: string; html: string; who: string } | null>(null)
  const [tab, setTab] = useState<'letters' | 'payroll'>('letters')
  const name = (id?: string | null) => db.employees.find((e) => e.id === id)?.name ?? '-'
  const recs = useMemo(() => (cc ? db.compRecords.filter((r) => r.compCycleId === cc.id && r.eligible) : []), [db.compRecords, cc])
  const letters = useMemo(() => (cc ? db.letters.filter((l) => l.compCycleId === cc.id) : []), [db.letters, cc])
  if (!cc) return <div className="pms-master"><PageHeader title="Letters & Payroll" crumbs={['Compensation', 'Letters & Payroll']} /><Empty icon="pi-file" title="No compensation cycle yet" /></div>

  const finalised = recs.filter((r) => r.status === 'FINALISED')
  const issued = recs.filter((r) => ['LETTER_ISSUED', 'SENT_TO_PAYROLL'].includes(r.status))
  const sent = recs.filter((r) => r.status === 'SENT_TO_PAYROLL')
  const errors = recs.filter((r) => r.payroll?.status === 'ERROR')
  const canIssue = can('COMP_LETTERS', 'create')

  const sample = () => {
    const r = finalised[0] ?? recs[0]
    if (!r) return
    const row = compRow(db, cc, r)
    const v = letterVars(db, cc, row)
    setPreview({ title: 'Increment letter (sample)', html: fill(cc.settings.letters.increment, v), who: row.e.name })
  }
  const steps = [
    { label: 'Finalised', n: cc.status === 'DRAFT' || cc.status === 'OPEN' ? 0 : recs.length, done: cc.status === 'FINALISED' || cc.status === 'CLOSED' },
    { label: 'Letters published', n: issued.length, done: recs.length > 0 && issued.length === recs.length },
    { label: 'Sent to payroll', n: sent.length, done: recs.length > 0 && sent.length === recs.length },
    { label: 'Cycle closed', n: cc.status === 'CLOSED' ? 1 : 0, done: cc.status === 'CLOSED' },
  ]

  type LRow = Letter & { name: string }
  const lrows: LRow[] = letters.map((l) => ({ ...l, name: name(l.employeeId) }))
  const lcols: Col<LRow>[] = [
    { field: 'name', header: 'Employee' },
    { header: 'Letter', body: (l) => <Badge text={TYPE_LABEL[l.type]} kind={l.type === 'PROMOTION' ? 'exceptional' : l.type === 'BONUS' ? 'inprogress' : 'completed'} /> },
    { header: 'Issued', body: (l) => fmtDateTime(l.issuedOn) },
    { header: 'Effective', body: (l) => fmtDate(l.effectiveDate), width: '120px' },
    { header: 'Viewed by employee', body: (l) => (l.viewedOn ? fmtDate(l.viewedOn) : <span className="text-muted">Not yet</span>) },
    { header: 'Actions', body: (l) => <IconBtn icon="pi-eye" title="Preview" onClick={() => setPreview({ title: l.title, html: l.html, who: name(l.employeeId) })} />, width: '90px' },
  ]
  type PRow = (typeof recs)[number] & { name: string }
  const prows: PRow[] = recs.map((r) => ({ ...r, name: name(r.employeeId) }))
  const pcols: Col<PRow>[] = [
    { field: 'name', header: 'Employee' },
    { header: 'Old Fixed', body: (r) => inr(r.currentFixed), align: 'right' },
    { header: 'New Fixed', body: (r) => inr(compRow(db, cc, r).newFixed), align: 'right' },
    { header: 'Bonus', body: (r) => inr(compRow(db, cc, r).bonus), align: 'right' },
    { header: 'Promotion', body: (r) => (r.promotion.flag ? `${r.promotion.newGrade} · ${r.promotion.newDesignation ?? ''}` : '-') },
    { header: 'Status', body: (r) => <Badge text={statusLabel(r)} kind={COMP_BADGE[r.status]} /> },
    { header: 'Payroll', body: (r) => (r.payroll ? <span className={r.payroll.status === 'ERROR' ? 'text-danger' : 'text-success'}>{r.payroll.status === 'ACCEPTED' ? 'Accepted' : r.payroll.status === 'ERROR' ? 'Error' : 'Sent'}{r.payroll.message && <small className="d-block text-muted">{r.payroll.message}</small>}</span> : '-') },
  ]

  return (
    <div className="pms-master">
      <PageHeader title="Letters & Payroll" crumbs={['Compensation', 'Letters & Payroll']}
        sub={<>{cc.name} · <Badge text={CC_BADGE[cc.status][0]} kind={CC_BADGE[cc.status][1]} /> · effective {fmtDate(cc.effectiveDate)}</>}
        actions={picker} />
      {cc.status === 'OPEN' || cc.status === 'DRAFT'
        ? <Guide tone="warn" title="Not finalised yet">Letters and payroll updates are available only after C&B finalises the cycle in Approvals & Budget (R36).</Guide>
        : <Guide title="Last steps">Preview a sample, publish the letters to My Letters in ESS (N33), then send the new pay, grades and arrears to payroll and Core HR (N34). Close the cycle when every record is accepted.</Guide>}

      <div className="pms-erp-steps mb-3">
        {steps.map((s, i) => <div key={s.label} className={`pms-erp-steps__item ${s.done ? 'is-done' : ''}`}><span>{s.done ? <i className="pi pi-check" /> : i + 1}</span><b>{s.label}</b>{i < 3 && <small>{s.n} of {recs.length}</small>}</div>)}
      </div>

      <Card>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div className="pms-erp-seg" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'letters'} className={tab === 'letters' ? 'is-on' : ''} onClick={() => setTab('letters')}>Letters ({letters.length})</button>
            <button type="button" role="tab" aria-selected={tab === 'payroll'} className={tab === 'payroll' ? 'is-on' : ''} onClick={() => setTab('payroll')}>Payroll{errors.length ? ` · ${errors.length} error(s)` : ''}</button>
          </div>
          <div className="d-flex gap-2">
            <OutlineBtn icon="pi-eye" disabled={!recs.length} onClick={sample}>Preview sample</OutlineBtn>
            <PrimaryBtn icon="pi pi-file" disabled={!canIssue || cc.status !== 'FINALISED' || !finalised.length} title={!canIssue ? NO_PERM : cc.status !== 'FINALISED' ? 'Finalise the cycle first' : !finalised.length ? 'All letters are issued' : undefined}
              onClick={() => confirmDialog({ title: 'Generate and publish letters?', tone: 'primary', confirmLabel: 'Publish', message: <>Letters for {finalised.length} employee(s) are generated from the templates and published to My Letters. Employees are notified (N33).</>,
                onAccept: () => toast.result(run((d) => { const x = generateLetters(d, cc.id, me.id); if (x.ok) audit(d, me.id, 'Compensation', 'Published letters', cc.name); return x })) })}>Generate & publish ({finalised.length})</PrimaryBtn>
            <PrimaryBtn icon="pi pi-send" disabled={!canIssue || !recs.some((r) => r.status === 'LETTER_ISSUED')} title={!canIssue ? NO_PERM : undefined}
              onClick={() => confirmDialog({ title: 'Send to payroll and Core HR?', tone: 'primary', confirmLabel: 'Send', message: <>New fixed pay, promotions (grade, designation) and arrears from {fmtDate(cc.effectiveDate)} are sent for {recs.filter((r) => r.status === 'LETTER_ISSUED').length} employee(s).</>,
                onAccept: () => toast.result(run((d) => { const x = sendToPayroll(d, cc.id, me.id); audit(d, me.id, 'Compensation', 'Sent to payroll', cc.name); return x })) })}>Send to payroll</PrimaryBtn>
            {cc.status === 'FINALISED' && <OutlineBtn icon="pi-lock" disabled={!canIssue || sent.length < recs.length} title={sent.length < recs.length ? 'Send every record to payroll first' : undefined}
              onClick={() => toast.result(run((d) => { const x = closeCompCycle(d, cc.id); if (x.ok) audit(d, me.id, 'Compensation', 'Closed cycle', cc.name); return x }))}>Close cycle</OutlineBtn>}
          </div>
        </div>
        {tab === 'letters'
          ? <Grid<LRow> rows={lrows} cols={lcols} title="Published letters" pageSize={25} empty={<Empty icon="pi-file" title="No letters yet" />} />
          : <Grid<PRow> rows={prows} cols={pcols} title="Payroll interface" pageSize={25} />}
      </Card>

      <ErpModal open={!!preview} onClose={() => setPreview(null)} size="lg" staticBackdrop={false} title={preview ? `${preview.title} · ${preview.who}` : ''}>
        {preview && <div className="pms-letter" dangerouslySetInnerHTML={{ __html: preview.html }} />}
      </ErpModal>
    </div>
  )
}
