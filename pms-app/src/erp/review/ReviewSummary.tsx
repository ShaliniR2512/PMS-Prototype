/* Read-only summary of one review form for ERP screens (tracker, calibration drawer, appeals):
   goals with achievement and ratings, competencies with the 360 average, the manager's overall
   assessment, calibration changes and history. */
import type { Db, ReviewForm } from '../../domain/types'
import { aggregate360, ratingLabel, REVIEW_LABEL, reviewScores } from '../../domain/review'
import { formatValue } from '../../shared/pms/goal-ui'
import { fmtDate, fmtDateTime } from '../../domain/utils'
import { Badge } from '../ui/kit'
import { REVIEW_BADGE } from '../useErp'

const LVL = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' } as const

export function ReviewSummary({ db, f, showHistory = true }: { db: Db; f: ReviewForm; showHistory?: boolean }) {
  const c = db.cycles.find((x) => x.id === f.cycleId)!
  const e = db.employees.find((x) => x.id === f.employeeId)!
  const name = (id?: string | null) => db.employees.find((x) => x.id === id)?.name ?? '-'
  const sc = reviewScores(db, f, 'manager')
  const ag = aggregate360(db, f)
  const m = f.manager
  return (
    <div className="row g-3">
      <div className="col-lg-8">
        <div className="pms-erp-summary mb-3">
          <div><span>Employee</span><b>{e.name}</b><small>{e.designation} · {e.grade}</small></div>
          <div><span>Manager</span><b>{name(f.managerId)}</b>{f.l2ReviewerId && <small>Second level: {name(f.l2ReviewerId)}</small>}</div>
          <div><span>Status</span><b><Badge text={REVIEW_LABEL[f.status]} kind={REVIEW_BADGE[f.status]} /></b></div>
          <div><span>Proposed</span><b>{ratingLabel(db, c, m.proposedRating)}</b><small>Calculated {sc.calcRating ?? '-'} (score {sc.overall ?? '-'})</small></div>
          <div><span>Final</span><b>{ratingLabel(db, c, f.finalRating ?? f.calibration.rating)}</b>{f.finalRating === undefined && f.calibration.rating !== undefined && <small>in calibration</small>}</div>
        </div>
        {!f.rated && <div className="alert alert-secondary py-2">Not rated this cycle: {f.notRatedReason}</div>}

        <h6 className="pms-erp-section">Goals · score {sc.goalScore ?? '-'}</h6>
        <table className="table pms-erp-mini-table">
          <thead><tr><th>Goal</th><th>Weight</th><th>Target</th><th>Actual</th><th>Achieved</th><th>Calc.</th><th>Self</th><th>Manager</th></tr></thead>
          <tbody>
            {f.goals.map((rg) => {
              const g = db.goals.find((x) => x.id === rg.goalId)
              const uom = db.uoms.find((u) => u.id === g?.uomId)
              const s = sc.goals.find((x) => x.goalId === rg.goalId)
              return (
                <tr key={rg.goalId}>
                  <td><div className="fw-semibold">{g?.title}</div>{rg.managerComment && <small className="text-muted">“{rg.managerComment}”</small>}{rg.overrideReason && <small className="d-block text-warning">Override: {rg.overrideReason}</small>}</td>
                  <td>{g?.weight}%</td>
                  <td>{formatValue(g?.target, uom)}</td>
                  <td>{formatValue(rg.actual, uom)}</td>
                  <td>{s?.pct === null || s?.pct === undefined ? '-' : `${s.pct}%`}</td>
                  <td>{s?.calc ?? '-'}</td>
                  <td>{rg.selfRating ?? '-'}</td>
                  <td className="fw-semibold">{rg.managerRating ?? '-'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {f.competencies.length > 0 && (
          <>
            <h6 className="pms-erp-section">Competencies · score {sc.compScore ?? '-'}</h6>
            <table className="table pms-erp-mini-table">
              <thead><tr><th>Competency</th><th>Self</th><th>360 avg</th><th>Manager</th><th>Comment</th></tr></thead>
              <tbody>
                {f.competencies.map((k) => (
                  <tr key={k.competencyId}>
                    <td className="fw-semibold">{db.competencies.find((x) => x.id === k.competencyId)?.name}</td>
                    <td>{k.selfRating ?? '-'}</td>
                    <td>{ag.shown ? ag.avg[k.competencyId] ?? '-' : '-'}</td>
                    <td className="fw-semibold">{k.managerRating ?? '-'}</td>
                    <td><small className="text-muted">{k.managerComment}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ag.requested > 0 && <small className="pms-erp-hint d-block mb-2">360: {ag.submitted} of {ag.requested} responses{!ag.shown && ` · hidden until ${ag.min} responses (anonymity)`}</small>}
          </>
        )}

        {(m.strengths || m.justification) && (
          <>
            <h6 className="pms-erp-section">Manager's assessment</h6>
            <div className="pms-erp-summary pms-erp-summary--text">
              {m.justification && <div><span>Justification</span><p>{m.justification}</p></div>}
              {m.strengths && <div><span>Strengths</span><p>{m.strengths}</p></div>}
              {m.devAreas && <div><span>Development areas</span><p>{m.devAreas}</p></div>}
              <div><span>Potential · flight risk</span><p>{m.potential ? LVL[m.potential] : '-'} · {m.flightRisk ? LVL[m.flightRisk] : '-'}</p></div>
              {m.promotion?.recommended && <div><span>Promotion</span><p>To {m.promotion.grade}{m.promotion.designation && ` (${m.promotion.designation})`}: {m.promotion.reason}</p></div>}
            </div>
          </>
        )}
        {f.appeal && (
          <>
            <h6 className="pms-erp-section">Appeal</h6>
            <div className="pms-erp-summary pms-erp-summary--text">
              <div><span>Raised {fmtDate(f.appeal.raisedOn)}</span><p>{f.appeal.reason}</p></div>
              {f.appeal.evidence && <div><span>Evidence</span><p>{f.appeal.evidence}</p></div>}
              {f.appeal.status === 'RESOLVED' && <div><span>Decision</span><p>{f.appeal.decision === 'CHANGED' ? `Rating changed to ${f.appeal.revisedRating}` : 'Rating upheld'}: {f.appeal.note}</p></div>}
            </div>
          </>
        )}
      </div>
      <div className="col-lg-4">
        {f.calibration.changes.length > 0 && (
          <>
            <h6 className="pms-erp-section">Calibration changes</h6>
            <ul className="pms-erp-timeline">
              {f.calibration.changes.map((x, i) => (
                <li key={i}>
                  <b>{x.to !== undefined ? `Rating ${x.from} → ${x.to}` : ''}{x.toPotential ? ` Potential ${x.fromPotential ? LVL[x.fromPotential] : '-'} → ${LVL[x.toPotential]}` : ''}</b> · “{x.reason}”
                  <small>{name(x.by)} · {fmtDateTime(x.at)}</small>
                </li>
              ))}
            </ul>
          </>
        )}
        {showHistory && (
          <>
            <h6 className="pms-erp-section">History</h6>
            <ul className="pms-erp-timeline">
              {[...f.history].reverse().map((h, i) => (
                <li key={i}><b>{h.action}</b>{h.comment && <> · “{h.comment}”</>}<small>{name(h.by)} · {fmtDateTime(h.at)}</small></li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
