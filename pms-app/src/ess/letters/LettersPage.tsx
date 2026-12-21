/* ESS › My Letters (BRD S-CB4 / R43): increment, bonus and promotion letters issued by C&B. */
import { useMemo, useState } from 'react'
import { useDb, mutate } from '../../store/db'
import { useCurrentUser } from '../../store/hooks'
import type { Letter } from '../../domain/types'
import { nowISO } from '../../domain/workflow'
import { fmtDate } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { AppDialog } from '../../shared/components/AppDialog'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { EmptyState } from '../../shared/pms/widgets'

const TYPE = { INCREMENT: { l: 'Increment', i: 'pi-chart-line', c: 'teal' }, BONUS: { l: 'Bonus', i: 'pi-wallet', c: 'purple' }, PROMOTION: { l: 'Promotion', i: 'pi-star', c: 'orange' } } as const

export function LettersPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const [view, setView] = useState<Letter | null>(null)
  const groups = useMemo(() => {
    const mine = db.letters.filter((l) => l.employeeId === me.id).sort((a, b) => b.issuedOn.localeCompare(a.issuedOn))
    const by = new Map<string, Letter[]>()
    mine.forEach((l) => by.set(l.compCycleId, [...(by.get(l.compCycleId) ?? []), l]))
    return [...by.entries()].map(([id, ls]) => ({ cc: db.compCycles.find((c) => c.id === id), letters: ls }))
  }, [db.letters, db.compCycles, me.id])

  const open = (l: Letter) => {
    if (!l.viewedOn) mutate((d) => { const x = d.letters.find((y) => y.id === l.id); if (x) x.viewedOn = nowISO(d) })
    setView(l)
  }
  const print = () => {
    if (!view) return
    const w = window.open('', '_blank', 'width=820,height=900')
    if (!w) return
    w.document.write(`<html><head><title>${view.title}</title><style>body{font-family:Segoe UI,Arial,sans-serif;padding:40px;color:#101828;line-height:1.55}</style></head><body>${view.html}</body></html>`)
    w.document.close(); w.focus(); w.print()
  }

  return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'My Letters' }]} />
      {groups.length === 0 && <EmptyState icon="file" title="No letters yet" text="Increment, bonus and promotion letters appear here once C&B issues them after the compensation cycle." />}
      {groups.map((g) => (
        <div key={g.cc?.id ?? 'x'} className="pms-card">
          <div className="pms-sec-head"><h6>{g.cc?.name ?? 'Compensation cycle'}</h6><span className="pms-hint">Effective {fmtDate(g.letters[0]?.effectiveDate)}</span></div>
          <div className="pms-letters">
            {g.letters.map((l) => {
              const t = TYPE[l.type]
              return (
                <button key={l.id} type="button" className="pms-letter-card" onClick={() => open(l)}>
                  <i className={`pi ${t.i}`} />
                  <span><b>{l.title}</b><small>Issued {fmtDate(l.issuedOn)}</small></span>
                  {l.viewedOn ? <StatusBadge status={t.l} color={t.c} /> : <StatusBadge status="New" color="info" />}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <AppDialog open={!!view} onClose={() => setView(null)} header={view?.title ?? ''} size="lg" footer={
        <><button className="btn-outline-secondary px-3" onClick={() => setView(null)}>Close</button><button className="apply-btn" onClick={print}><i className="pi pi-print" /> Print / save as PDF</button></>
      }>
        {view && <div className="pms-letter" dangerouslySetInnerHTML={{ __html: view.html }} />}
      </AppDialog>
    </div>
  )
}
