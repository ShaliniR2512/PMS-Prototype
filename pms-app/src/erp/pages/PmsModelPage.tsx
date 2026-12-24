/* ERP › PMS Model: Product Owner (super admin) only. Sets the company's goal-setting model. */
import { useMemo, useState } from 'react'
import { run } from '../../store/db'
import { MODEL_INFO, setPmsModel } from '../../domain/model'
import type { PmsModel } from '../../domain/types'
import { fmtDate, fmtDateTime } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp } from '../useErp'
import { Badge, Card, Grid, Guide, PageHeader, PrimaryBtn } from '../ui/kit'
import { CYCLE_BADGE } from '../cycles/CyclesPage'

const MODELS: PmsModel[] = ['OKR', 'MPCP', 'BSC']

export function PmsModelPage() {
  const { db, me } = useErp()
  const current = db.pmsModel.model
  const [pick, setPick] = useState<PmsModel>(current)
  const drafts = db.cycles.filter((c) => c.status === 'DRAFT')
  const rows = useMemo(() => [...db.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate)).map((c) => ({
    ...c, dates: `${fmtDate(c.startDate)} - ${fmtDate(c.endDate)}`, modelLabel: MODEL_INFO[c.model].label,
    follows: c.status === 'DRAFT' ? 'Follows the company model' : 'Kept (cycle launched)',
  })), [db.cycles])

  const apply = () => confirmDialog({
    title: 'Change PMS model?',
    message: (
      <>
        The company model changes from <b>{MODEL_INFO[current].label}</b> to <b>{MODEL_INFO[pick].label}</b>.
        {drafts.length > 0 ? <> {drafts.length} draft cycle(s) switch to the new model.</> : ' No draft cycles are affected.'}{' '}
        Launched and completed cycles keep their model.
      </>
    ),
    confirmLabel: 'Change model',
    onAccept: () => toast.result(run((d) => setPmsModel(d, pick, me.id))),
  })

  return (
    <div className="pms-master">
      <PageHeader title="PMS Model" crumbs={['Product Settings', 'PMS Model']} />
      <Guide title="One model for the whole company">
        The model decides how goals are set. Check-ins, year-end review and compensation work the same in every model.
        The client's PMS Admin configures everything else within the chosen model. A change applies to new and draft cycles only.
      </Guide>
      <Card title="Goal-setting model">
        <div className="pms-erp-models" role="radiogroup" aria-label="PMS model">
          {MODELS.map((m) => {
            const info = MODEL_INFO[m]
            return (
              <button key={m} type="button" role="radio" aria-checked={pick === m} className={`pms-erp-model ${pick === m ? 'is-picked' : ''}`} onClick={() => setPick(m)}>
                <span className="pms-erp-model__head">
                  <b>{info.label}</b>
                  {m === current && <Badge text="Current" kind="approved" />}
                </span>
                <span className="pms-erp-model__sum">{info.summary}</span>
                <ul>{info.structure.map((s) => <li key={s}>{s}</li>)}</ul>
              </button>
            )
          })}
        </div>
        <div className="d-flex align-items-center justify-content-between mt-3 flex-wrap gap-2">
          <small className="pms-erp-hint">
            {db.pmsModel.updatedOn ? `Last changed ${fmtDateTime(db.pmsModel.updatedOn)}.` : 'Not changed since set-up.'}
          </small>
          <PrimaryBtn icon={null} disabled={pick === current} onClick={apply}>Apply model</PrimaryBtn>
        </div>
      </Card>
      <Grid rows={rows} title="Cycles and their model" cols={[
        { field: 'name', header: 'Cycle' },
        { field: 'dates', header: 'Start - End' },
        { header: 'Status', body: (r) => <Badge text={CYCLE_BADGE[r.status][0]} kind={CYCLE_BADGE[r.status][1]} /> },
        { field: 'modelLabel', header: 'Model' },
        { field: 'follows', header: 'On model change' },
      ]} />
    </div>
  )
}
