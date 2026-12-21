/* ERP › Admin Configuration › Audit Log: every ERP change (who, what, when). */
import { useMemo } from 'react'
import { fmtDateTime } from '../../domain/utils'
import { useErp } from '../useErp'
import { Grid, Guide, OutlineBtn, PageHeader, downloadCsv } from '../ui/kit'

export function AuditPage() {
  const { db, can } = useErp()
  const rows = useMemo(() => db.audit.map((a) => ({ ...a, who: db.employees.find((e) => e.id === a.by)?.name ?? a.by, when: fmtDateTime(a.at) })), [db.audit, db.employees])
  return (
    <div className="pms-master">
      <PageHeader title="Audit Log" crumbs={['Admin Configuration', 'Audit Log']}
        actions={<OutlineBtn icon="pi-download" disabled={!can('EXPORT')} onClick={() => downloadCsv('pms-audit-log.csv', ['When', 'Who', 'Area', 'Action', 'Detail'], rows.map((r) => [r.when, r.who, r.area, r.action, r.detail]))}>Export</OutlineBtn>} />
      <Guide title="Kept for every ERP change">Masters, library, cycles, phases, configuration, access and tracker actions. Goal-sheet history is on each sheet (Cycle Tracker › View).</Guide>
      <Grid rows={rows} title="Changes" pageSize={25} cols={[
        { field: 'when', header: 'When', width: '190px' },
        { field: 'who', header: 'Who' },
        { field: 'area', header: 'Area' },
        { field: 'action', header: 'Action' },
        { field: 'detail', header: 'Detail' },
      ]} />
    </div>
  )
}
