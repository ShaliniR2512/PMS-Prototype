/* ERP › Year-End Review › Appeals (BRD P2): HRBP + HOD review an appeal, uphold or change
   the rating with a resolution note (N30). A changed rating flows to compensation (R30). */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { audit } from '../../domain/admin'
import { hodOf, ratingLabel, resolveAppeal, scaleOf } from '../../domain/review'
import type { ReviewForm } from '../../domain/types'
import { todayISO } from '../../domain/workflow'
import { daysBetween, fmtDate } from '../../domain/utils'
import { toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { Badge, Empty, ErpModal, FormButtons, Grid, Guide, IconBtn, PageHeader, Radios, Select, TextArea, type Col } from '../ui/kit'
import { ReviewSummary } from './ReviewSummary'

type Decision = { f: ReviewForm; decision: 'UPHELD' | 'CHANGED'; rating?: number; note: string }

export function AppealsPage() {
  const { db, me, can, inScope } = useErp()
  const [res, setRes] = useState<Decision | null>(null)
  const [tab, setTab] = useState<'open' | 'resolved'>('open')
  const today = todayISO(db)
  const name = (id?: string | null) => db.employees.find((e) => e.id === id)?.name ?? '-'
  const all = useMemo(() => db.reviews.filter((r) => r.appeal && inScope(db.employees.find((e) => e.id === r.employeeId))).map((f) => ({
    id: f.id, f, name: name(f.employeeId), dept: db.employees.find((e) => e.id === f.employeeId)?.department ?? '', manager: name(f.managerId), hod: name(hodOf(db, f.employeeId)),
    raised: fmtDate(f.appeal!.raisedOn), days: daysBetween(f.appeal!.raisedOn.slice(0, 10), today), status: f.appeal!.status,
  })), [db, inScope, today]) // eslint-disable-line react-hooks/exhaustive-deps
  type Row = (typeof all)[number]
  const rows = all.filter((r) => (tab === 'open' ? r.status === 'OPEN' : r.status === 'RESOLVED'))
  const cycleOf = (f: ReviewForm) => db.cycles.find((c) => c.id === f.cycleId)!

  const cols: Col<Row>[] = [
    { field: 'name', header: 'Employee', body: (r) => <div><div className="fw-semibold">{r.name}</div><small className="text-muted">{r.dept}</small></div> },
    { field: 'manager', header: 'Manager' },
    { field: 'hod', header: 'Head of Department' },
    { header: 'Final Rating', body: (r) => ratingLabel(db, cycleOf(r.f), r.f.finalRating) },
    { header: 'Reason', body: (r) => <small>{r.f.appeal!.reason}</small> },
    { field: 'raised', header: 'Raised On', width: '120px' },
    tab === 'open'
      ? { header: 'Days Open', body: (r) => <span className={r.days > 7 ? 'text-danger fw-semibold' : ''}>{r.days}</span>, width: '110px' }
      : { header: 'Decision', body: (r) => <Badge text={r.f.appeal!.decision === 'CHANGED' ? `Changed to ${r.f.appeal!.revisedRating}` : 'Upheld'} kind={r.f.appeal!.decision === 'CHANGED' ? 'inprogress' : 'approved'} /> },
    {
      header: 'Actions', width: '100px',
      body: (r) => <IconBtn icon={tab === 'open' ? 'pi-check-square' : 'pi-eye'} title={tab === 'open' ? (can('APPEALS', 'edit') ? 'Review and decide' : NO_PERM) : 'View'} disabled={tab === 'open' && !can('APPEALS', 'edit')} onClick={() => setRes({ f: r.f, decision: 'UPHELD', note: '' })} />,
    },
  ]
  const scale = res ? scaleOf(db, cycleOf(res.f)) : undefined
  const ro = res?.f.appeal?.status === 'RESOLVED'
  return (
    <div className="pms-master">
      <PageHeader title="Appeals" crumbs={['Year-End Review', 'Appeals']}
        actions={<div className="pms-erp-seg" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'is-on' : ''} onClick={() => setTab('open')}>Open ({all.filter((r) => r.status === 'OPEN').length})</button>
          <button type="button" role="tab" aria-selected={tab === 'resolved'} className={tab === 'resolved' ? 'is-on' : ''} onClick={() => setTab('resolved')}>Resolved ({all.filter((r) => r.status === 'RESOLVED').length})</button>
        </div>} />
      <Guide title="One appeal per employee per cycle (R28)">
        Employees can appeal within {db.config.calibration.release.appealWindowDays} days of release. Review the evidence with the head of department, then uphold the rating or change it.
        A changed rating updates the employee's compensation recommendation automatically; the employee and manager are told the outcome (N30).
      </Guide>
      <Grid<Row> rows={rows} cols={cols} title={tab === 'open' ? 'Open appeals' : 'Resolved appeals'}
        empty={<Empty icon="pi-inbox" title={tab === 'open' ? 'No open appeals' : 'Nothing resolved yet'}>{tab === 'open' ? 'Appeals raised by employees in ESS appear here.' : ''}</Empty>} />

      <ErpModal open={!!res} onClose={() => setRes(null)} size="xl" title={res ? `Appeal · ${name(res.f.employeeId)}` : ''}
        footer={ro ? undefined : <FormButtons secondary="Cancel" onSecondary={() => setRes(null)} primary="Resolve appeal"
          disabled={!res?.note.trim() || (res?.decision === 'CHANGED' && (!res.rating || res.rating === res.f.finalRating))}
          reason={!res?.note.trim() ? 'Add a resolution note.' : 'Choose a different rating.'}
          onPrimary={() => {
            const r = run((d) => { const x = resolveAppeal(d, res!.f.id, res!.decision, res!.rating, res!.note, me.id); if (x.ok) audit(d, me.id, 'Appeals', 'Resolved appeal', `${name(res!.f.employeeId)}: ${res!.decision}`); return x })
            toast.result(r); if (r.ok) setRes(null)
          }} />}>
        {res && (
          <>
            <ReviewSummary db={db} f={db.reviews.find((r) => r.id === res.f.id) ?? res.f} showHistory={false} />
            {!ro && (
              <div className="pms-erp-decision">
                <h6 className="pms-erp-section">Decision</h6>
                <div className="row g-3">
                  <div className="col-md-4"><Radios value={res.decision} options={[{ value: 'UPHELD', label: 'Uphold the rating' }, { value: 'CHANGED', label: 'Change the rating' }]} onChange={(v) => setRes({ ...res, decision: v })} /></div>
                  {res.decision === 'CHANGED' && (
                    <div className="col-md-4"><Select label="Revised Rating" required value={res.rating ? String(res.rating) : ''} options={(scale?.levels ?? []).slice().sort((a, b) => b.value - a.value).filter((l) => l.value !== res.f.finalRating).map((l) => ({ value: String(l.value), label: `${l.value} · ${l.label}` }))} onChange={(v) => setRes({ ...res, rating: Number(v) })} /></div>
                  )}
                  <div className="col-12"><TextArea label="Resolution Note" required value={res.note} rows={3} placeholder="Shared with the employee and manager." onChange={(v) => setRes({ ...res, note: v })} /></div>
                </div>
              </div>
            )}
          </>
        )}
      </ErpModal>
    </div>
  )
}
