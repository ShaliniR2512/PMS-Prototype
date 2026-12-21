/* =====================================================================
   Re-creation of the app's CustomDatatable: search box, toolbar slot,
   column chooser, PrimeReact DataTable with the app's paginator chrome.
   ===================================================================== */
import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { DataTable, type DataTableValueArray } from 'primereact/datatable'
import { Column } from 'primereact/column'
import { InputSwitch } from 'primereact/inputswitch'

// DataTable's overloads (single / multiple / checkbox selection) cannot express a conditional selection mode.
const DT = DataTable as unknown as ComponentType<Record<string, unknown>>

export interface Col<T> {
  field: string
  header: string
  body?: (row: T) => ReactNode
  sortable?: boolean
  width?: string
  align?: 'left' | 'center' | 'right'
  locked?: boolean
  /** text used for search when body renders JSX */
  searchText?: (row: T) => string
}

interface Props<T> {
  rows: T[]
  columns: Col<T>[]
  dataKey?: string
  pageSize?: number
  searchPlaceholder?: string
  toolbar?: ReactNode
  countLabel?: string
  columnChooser?: boolean
  emptyMessage?: string
  selection?: T[]
  onSelectionChange?: (rows: T[]) => void
  isRowSelectable?: (row: T) => boolean
  onRowClick?: (row: T) => void
  rowClassName?: (row: T) => string
  search?: boolean
  paginate?: boolean
}

export function CustomDataTable<T extends object>(p: Props<T>) {
  const [q, setQ] = useState('')
  const [hidden, setHidden] = useState<Record<string, boolean>>({})
  // The app's .column-toggle-panel is a plain absolutely-positioned div under the toggle button
  // (not a floating OverlayPanel), so it is rendered inline and closed on outside click.
  const [colsOpen, setColsOpen] = useState(false)
  const colRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!colsOpen) return
    const close = (e: MouseEvent) => { if (!colRef.current?.contains(e.target as Node)) setColsOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setColsOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [colsOpen])

  const filtered = useMemo(() => {
    if (!q.trim()) return p.rows
    const s = q.toLowerCase()
    return p.rows.filter((r) =>
      p.columns.some((c) => {
        const v = c.searchText ? c.searchText(r) : (r as Record<string, unknown>)[c.field]
        return String(v ?? '').toLowerCase().includes(s)
      }),
    )
  }, [q, p.rows, p.columns])

  const size = p.pageSize ?? 10
  const showPaginator = p.paginate !== false && filtered.length > size
  const sel = p.onSelectionChange
    ? ({
        selectionMode: 'checkbox',
        selection: p.selection ?? [],
        onSelectionChange: (e: { value: T[] }) => p.onSelectionChange!(e.value),
        isDataSelectable: p.isRowSelectable ? (e: { data: T }) => p.isRowSelectable!(e.data) : undefined,
      } as Record<string, unknown>)
    : {}

  return (
    <div className="custom-table-wrapper">
      <div style={{ position: 'relative' }}>
        <div className="custom-table-header-container" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', paddingTop: 8, flexWrap: 'wrap' }}>
            <div className="wst-table-header d-flex align-items-center justify-content-between flex-grow-1 gap-3 pe-2 py-1">
              {p.search !== false && (
                <div className="col-12 col-sm-6 col-md-4" style={{ maxWidth: 320 }}>
                  <div className="_searchContainer_10iqu_1">
                    <svg className="_searchIcon_10iqu_17" stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
                    <input className="_searchInput_10iqu_23" placeholder={p.searchPlaceholder ?? 'Search...'} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
                  </div>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, marginLeft: 'auto' }}>
              {p.toolbar}
              {p.columnChooser && (
                <div className="column-toggle-wrapper" style={{ flexShrink: 0, position: 'relative' }} ref={colRef}>
                  <button className="column-toggle-btn is-icon-only" type="button" title="Show/Hide Columns" aria-expanded={colsOpen} onClick={() => setColsOpen((v) => !v)}>
                    <i className="pi pi-table" style={{ fontSize: 17 }} />
                  </button>
                  {colsOpen && <div className="column-toggle-panel pms-col-panel">
                    <div className="column-toggle-list">
                      {p.columns.map((c) => (
                        <div key={c.field} className={`column-toggle-item${c.locked ? ' is-required' : ''}`}>
                          <InputSwitch checked={!hidden[c.field]} disabled={c.locked} onChange={() => setHidden((h) => ({ ...h, [c.field]: !h[c.field] }))} />
                          <label className="column-toggle-label">{c.header}</label>
                        </div>
                      ))}
                    </div>
                  </div>}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="_custom-paginator_pgeop_1" style={{ marginTop: 0 }}>
          <DT
            value={filtered as DataTableValueArray}
            dataKey={p.dataKey ?? 'id'}
            className="custom-data-table"
            responsiveLayout="scroll"
            paginator={showPaginator}
            rows={size}
            removableSort
            emptyMessage={
              <div className="no-data-container">
                <i className="pi pi-inbox no-data-icon" style={{ fontSize: '2rem', color: '#98A2B3' }} />
                <div>{p.emptyMessage ?? 'No records found.'}</div>
              </div>
            }
            paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink"
            paginatorLeft={
              <div style={{ fontSize: 13, fontWeight: 600, color: '#6c757d', paddingLeft: '.5rem' }}>
                Total <span style={{ color: '#212529', fontWeight: 700 }}>{filtered.length}</span> {p.countLabel ?? 'Records'}
              </div>
            }
            onRowClick={p.onRowClick ? (e: { data: T }) => p.onRowClick!(e.data) : undefined}
            rowClassName={p.rowClassName ? (r: T) => p.rowClassName!(r) : undefined}
            {...sel}
          >
            {p.onSelectionChange && <Column selectionMode="multiple" headerStyle={{ width: '3rem' }} />}
            {p.columns.filter((c) => !hidden[c.field]).map((c) => (
              <Column
                key={c.field}
                field={c.field}
                header={c.header}
                sortable={c.sortable !== false && c.field !== 'action'}
                body={c.body ? (r: T) => c.body!(r) : undefined}
                style={{ width: c.width, textAlign: c.align }}
              />
            ))}
          </DT>
          {!showPaginator && filtered.length > 0 && (
            <div className="pms-table-count">Total <b>{filtered.length}</b> {p.countLabel ?? 'Records'}</div>
          )}
        </div>
      </div>
    </div>
  )
}
