/* =====================================================================
   ERP component kit: React versions of the admin-web patterns in
   erp-ui-reference (CLAUDE.md "Component catalogue"). Same class names and
   DOM as the app, so its compiled CSS applies. Every ERP screen builds on
   these; do not hand-roll markup in screens.
   ===================================================================== */
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DataTable } from 'primereact/datatable'
import { Column } from 'primereact/column'
import { Dropdown } from 'primereact/dropdown'
import { MultiSelect } from 'primereact/multiselect'
import { Calendar } from 'primereact/calendar'
import { InputNumber } from 'primereact/inputnumber'
import { RadioButton } from 'primereact/radiobutton'
import { Tooltip } from 'primereact/tooltip'
import { FilterMatchMode } from 'primereact/api'
import { parseISO, toISO } from '../../domain/utils'

/* ---------------- page header (components/common/BreadcrumbHeader.tsx) ---------------- */
export function PageHeader({ title, crumbs, actions, sub }: { title: string; crumbs: string[]; actions?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="d-flex justify-content-between align-items-center mb-3">
      <div>
        <nav aria-label="breadcrumb" className="custom-breadcrumb">
          <ol className="breadcrumb">
            {['Performance Management', ...crumbs].map((c, i, a) => (
              <li key={c + i} className={`breadcrumb-item${i === a.length - 1 ? ' active' : ''}`} aria-current={i === a.length - 1 ? 'page' : undefined}>{c}</li>
            ))}
          </ol>
        </nav>
        <h4 className="mb-0">{title}</h4>
        {sub && <div className="pms-erp-sub">{sub}</div>}
      </div>
      {actions && <div className="d-flex align-items-center gap-2">{actions}</div>}
    </div>
  )
}

/** White content card (same look as .department-form). */
export function Card({ title, actions, children, className = '', flush }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={`pms-erp-card ${flush ? 'pms-erp-card--flush' : ''} ${className}`}>
      {(title || actions) && (
        <div className="pms-erp-card__head">
          {title && <h5 className="fw-semiBold mb-0">{title}</h5>}
          {actions && <div className="d-flex align-items-center gap-2 ms-auto">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/* ---------------- guidance ---------------- */
export function Guide({ title = 'How this works', children, tone = 'info', onClose }: { title?: string; children: ReactNode; tone?: 'info' | 'warn' | 'error' | 'success'; onClose?: () => void }) {
  const icon = { info: 'pi-info-circle', warn: 'pi-exclamation-triangle', error: 'pi-times-circle', success: 'pi-check-circle' }[tone]
  return (
    <div className={`pms-erp-guide pms-erp-guide--${tone}`} role={tone === 'error' ? 'alert' : 'note'}>
      <i className={`pi ${icon}`} />
      <div className="pms-erp-guide__body">
        {title && <b>{title}</b>}
        <div>{children}</div>
      </div>
      {onClose && <button type="button" className="pms-erp-guide__x" aria-label="Dismiss" onClick={onClose}><i className="pi pi-times" /></button>}
    </div>
  )
}

let tipSeq = 0
/** ⓘ tooltip beside a label */
export function Tip({ text }: { text: string }) {
  const [id] = useState(() => `pms-tip-${++tipSeq}`)
  return (
    <>
      <Tooltip target={`.${id}`} position="top" style={{ maxWidth: 320 }} />
      <i className={`pi pi-info-circle pms-erp-tip ${id}`} data-pr-tooltip={text} aria-label={text} />
    </>
  )
}

export function Empty({ icon = 'pi-inbox', title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="pms-erp-empty">
      <i className={`pi ${icon}`} />
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

/* ---------------- badges ---------------- */
export type BadgeKind = 'approved' | 'pending' | 'completed' | 'draft' | 'inprogress' | 'revert' | 'resigned' | 'exceptional'
export const Badge = ({ text, kind }: { text: string; kind: BadgeKind }) => <span className={`assigned-status-badge assigned-status-${kind}`}>{text}</span>
export const StatusPill = ({ text, color, icon }: { text: string; color: 'success' | 'warning' | 'danger' | 'info' | 'default'; icon?: string }) => (
  <span className={`badge-status status-${color}`}>{icon && <i className={`pi pi-${icon}`} />}{text}</span>
)
export const ActiveBadge = ({ active }: { active: boolean }) => <StatusPill text={active ? 'Active' : 'Inactive'} color={active ? 'success' : 'danger'} />

/* ---------------- buttons ---------------- */
export const PrimaryBtn = ({ children, icon = 'bi bi-plus', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string | null }) => (
  <button type="button" className="btn button-primary" {...p}>{icon && <i className={icon} />} {children}</button>
)
export const OutlineBtn = ({ children, icon, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string }) => (
  <button type="button" className="btn pms-erp-outline" {...p}>{icon && <i className={`pi ${icon} me-1`} />}{children}</button>
)

/** Right-aligned form actions: secondary (Clear / Cancel) then primary (Save) last. */
export function FormButtons({ secondary = 'Clear', primary = 'Save', onSecondary, onPrimary, disabled, reason, extra }: {
  secondary?: string | null; primary?: string; onSecondary?: () => void; onPrimary: () => void; disabled?: boolean; reason?: string; extra?: ReactNode
}) {
  return (
    <div className="pms-erp-actions">
      {extra && <div className="me-auto">{extra}</div>}
      {disabled && reason && <small className="pms-erp-reason">{reason}</small>}
      {secondary && <button type="button" className="btn btn-outline-secondary" onClick={onSecondary}>{secondary}</button>}
      <button type="button" className="btn btn-primary submit-button" disabled={disabled} title={disabled ? reason : undefined} onClick={onPrimary}>{primary}</button>
    </div>
  )
}

/** Row action icons (UI.actions in the reference: edit.svg / delete.svg images). */
export function RowActions({ onView, onEdit, onDelete, extra, editTitle = 'Edit', deleteTitle = 'Delete', canEdit = true, canDelete = true }: {
  onView?: () => void; onEdit?: () => void; onDelete?: () => void; extra?: ReactNode; editTitle?: string; deleteTitle?: string; canEdit?: boolean; canDelete?: boolean
}) {
  return (
    <div className="actions-column d-flex justify-content-center align-items-center gap-2">
      {extra}
      {onView && (
        <button type="button" className="pms-erp-icon-btn" title="View" onClick={onView}>
          <img src="/erp/app/img/eye.svg" alt="View" style={{ width: 18, height: 18, filter: 'invert(19%) sepia(86%) saturate(4199%) hue-rotate(164deg) brightness(95%) contrast(101%)' }} />
        </button>
      )}
      {onEdit && (
        <button type="button" className="pms-erp-img-btn" title={canEdit ? editTitle : 'You do not have edit permission'} disabled={!canEdit} onClick={onEdit}>
          <img src="/erp/app/img/edit.svg" alt={editTitle} />
        </button>
      )}
      {onDelete && (
        <button type="button" className="pms-erp-img-btn" title={canDelete ? deleteTitle : 'You do not have delete permission'} disabled={!canDelete} onClick={onDelete}>
          <img src="/erp/app/img/delete.svg" alt={deleteTitle} />
        </button>
      )}
    </div>
  )
}

/** Small icon button using PrimeIcons, for extra row actions. */
export const IconBtn = ({ icon, title, onClick, disabled, tone }: { icon: string; title: string; onClick: () => void; disabled?: boolean; tone?: 'danger' }) => (
  <button type="button" className={`pms-erp-icon-btn ${tone === 'danger' ? 'is-danger' : ''}`} title={title} aria-label={title} disabled={disabled} onClick={onClick}>
    <i className={`pi ${icon}`} />
  </button>
)

/* ---------------- modal (react-bootstrap Modal markup) ---------------- */
export function ErpModal({ open, onClose, title, size, children, footer, staticBackdrop = true }: {
  open: boolean; onClose: () => void; title: ReactNode; size?: 'sm' | 'lg' | 'xl'; children: ReactNode; footer?: ReactNode; staticBackdrop?: boolean
}) {
  useEffect(() => {
    if (!open) return
    document.body.classList.add('modal-open')
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.p-dropdown-panel,.p-multiselect-panel,.p-datepicker:not(.p-datepicker-inline)')) onClose() }
    window.addEventListener('keydown', esc)
    return () => { document.body.classList.remove('modal-open'); window.removeEventListener('keydown', esc) }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <>
      <div className="fade modal-backdrop show" />
      <div
        className="modal fade show pms-erp-modal"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        style={{ display: 'block' }}
        onMouseDown={(e) => { if (!staticBackdrop && e.target === e.currentTarget) onClose() }}
      >
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable${size ? ' modal-' + size : ''}`}>
          <div className="modal-content">
            <div className="modal-header">
              <h6 className="modal-title">{title}</h6>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer pms-erp-modal__foot">{footer}</div>}
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}

/* ---------------- form fields (components/form-fields/*) ---------------- */
interface FieldProps { label?: ReactNode; required?: boolean; error?: string; hint?: ReactNode; tip?: string; className?: string; children: ReactNode }
export function Field({ label, required, error, hint, tip, className = '', children }: FieldProps) {
  return (
    <div className={`pms-erp-field ${className}`}>
      {label && (
        <label className="form-label">
          {label}{required && <span style={{ color: 'red' }}> *</span>}{tip && <Tip text={tip} />}
        </label>
      )}
      {children}
      {error ? <div className="invalid-feedback d-block">{error}</div> : hint ? <small className="pms-erp-hint">{hint}</small> : null}
    </div>
  )
}

type Base = Omit<FieldProps, 'children'> & { disabled?: boolean; placeholder?: string }

export function TextInput({ value, onChange, type = 'text', maxLength, ...f }: Base & { value: string; onChange: (v: string) => void; type?: string; maxLength?: number }) {
  return (
    <Field {...f}>
      <input className={`form-control${f.error ? ' is-invalid' : ''}`} type={type} value={value ?? ''} maxLength={maxLength} disabled={f.disabled} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

export function TextArea({ value, onChange, rows = 3, ...f }: Base & { value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <Field {...f}>
      <textarea className={`form-control p-inputtextarea p-inputtext p-component${f.error ? ' is-invalid' : ''}`} rows={rows} value={value ?? ''} disabled={f.disabled} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

export interface Opt { value: string; label: string; disabled?: boolean }

export function Select({ value, onChange, options, filter, clear, ...f }: Base & { value: string | null | undefined; onChange: (v: string) => void; options: Opt[]; filter?: boolean; clear?: boolean }) {
  return (
    <Field {...f}>
      <Dropdown
        className={`w-100 ps-field${f.error ? ' p-invalid' : ''}`}
        value={value ?? null}
        options={options}
        optionLabel="label"
        optionValue="value"
        optionDisabled="disabled"
        filter={filter ?? options.length > 8}
        showClear={clear}
        disabled={f.disabled}
        placeholder={f.placeholder ?? 'Select'}
        onChange={(e) => onChange(e.value ?? '')}
      />
    </Field>
  )
}

export function MultiSelectField({ value, onChange, options, allLabel, ...f }: Base & { value: string[]; onChange: (v: string[]) => void; options: Opt[]; allLabel?: string }) {
  return (
    <Field {...f} hint={f.hint ?? (allLabel && value.length === 0 ? allLabel : undefined)}>
      <MultiSelect
        className={`w-100${f.error ? ' p-invalid' : ''}`}
        value={value}
        options={options}
        optionLabel="label"
        optionValue="value"
        filter={options.length > 8}
        maxSelectedLabels={2}
        selectedItemsLabel="{0} items selected"
        disabled={f.disabled}
        placeholder={f.placeholder ?? 'Select'}
        onChange={(e) => onChange(e.value ?? [])}
      />
    </Field>
  )
}

export function DateInput({ value, onChange, min, max, ...f }: Base & { value: string | null | undefined; onChange: (v: string | null) => void; min?: string | null; max?: string | null }) {
  return (
    <Field {...f}>
      <Calendar
        className={`w-100${f.error ? ' p-invalid' : ''}`}
        inputClassName="form-control"
        value={parseISO(value)}
        dateFormat="dd/mm/yy"
        placeholder={f.placeholder ?? 'dd/mm/yyyy'}
        minDate={parseISO(min) ?? undefined}
        maxDate={parseISO(max) ?? undefined}
        disabled={f.disabled}
        showIcon
        onChange={(e) => onChange(e.value instanceof Date ? toISO(e.value) : null)}
      />
    </Field>
  )
}

export function NumberInput({ value, onChange, min, max, suffix, prefix, decimals = 0, ...f }: Base & {
  value: number | null | undefined; onChange: (v: number | null) => void; min?: number; max?: number; suffix?: string; prefix?: string; decimals?: number
}) {
  return (
    <Field {...f}>
      <InputNumber
        className={`w-100${f.error ? ' p-invalid' : ''}`}
        inputClassName="form-control"
        value={value ?? null}
        min={min}
        max={max}
        suffix={suffix}
        prefix={prefix}
        minFractionDigits={0}
        maxFractionDigits={decimals}
        disabled={f.disabled}
        placeholder={f.placeholder}
        useGrouping={false}
        onValueChange={(e) => onChange(e.value ?? null)}
        // InputNumber reports its value on blur only after onBlur runs (I13): commit typed text too
        onBlur={(e) => { const n = Number((e.target as HTMLInputElement).value.replace(/[^0-9.-]/g, '')); if ((e.target as HTMLInputElement).value !== '' && !isNaN(n)) onChange(n) }}
      />
    </Field>
  )
}

/** Yes/No switch (custom-toggle-lg form-switch, as in the app). */
export function Toggle({ label, value, onChange, yes = 'Yes', no = 'No', disabled, tip }: { label: ReactNode; value: boolean; onChange: (v: boolean) => void; yes?: string; no?: string; disabled?: boolean; tip?: string }) {
  return (
    <div className="pt-2 d-flex justify-content-between align-items-center pms-erp-toggle">
      <label className="fs-15 mb-0 form-label">{label}{tip && <Tip text={tip} />}</label>
      <div className="d-flex fs-15 align-items-center gap-2">
        <span className="me-2">{no}</span>
        <div className="custom-toggle-lg radio-switch-cs-size form-check form-switch">
          <input type="checkbox" role="switch" className="form-check-input" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        </div>
        <span className={`ms-2 fw-semibold ${value ? 'text-success' : ''}`}>{yes}</span>
      </div>
    </div>
  )
}

/** Plain switch without labels, for grids and setting rows. */
export const Switch = ({ value, onChange, disabled, label }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) => (
  <div className="form-check form-switch m-0 pms-erp-switch">
    <input type="checkbox" role="switch" className="form-check-input" aria-label={label} checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
  </div>
)

let chkSeq = 0
export function Check({ label, value, onChange, disabled }: { label: ReactNode; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const [id] = useState(() => `pms-chk-${++chkSeq}`)
  return (
    <div className="checkbox-wrapper pms-erp-check">
      <div className="form-check">
        <input type="checkbox" id={id} className="form-check-input" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <label htmlFor={id} className="form-check-label"><div className={value ? 'checkbox-checked' : 'checkbox-unchecked'}>{label}</div></label>
      </div>
    </div>
  )
}

let radSeq = 0
export function Radios<T extends string>({ label, value, onChange, options, disabled, tip }: { label?: ReactNode; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; disabled?: boolean; tip?: string }) {
  const [name] = useState(() => `pms-rad-${++radSeq}`)
  return (
    <div className="formik-radio-group pms-erp-radios">
      {label && <label className="form-label">{label}{tip && <Tip text={tip} />}</label>}
      <div className="d-flex flex-wrap gap-3" role="radiogroup">
        {options.map((o) => (
          <div key={o.value} className="radio-option d-flex align-items-center gap-2">
            <RadioButton inputId={`${name}-${o.value}`} name={name} value={o.value} checked={value === o.value} disabled={disabled} onChange={() => onChange(o.value)} />
            <label htmlFor={`${name}-${o.value}`} className={`cursor-pointer mb-0 ${value === o.value ? 'text-primary' : ''}`}>{o.label}</label>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- data grid (UI.table: PrimeReact DataTable, row filters, GridPaginator) ---------------- */
export interface Col<T> {
  field?: keyof T & string
  header: string
  body?: (row: T) => ReactNode
  filter?: boolean
  sortable?: boolean
  width?: string
  align?: 'center' | 'right'
}

const DT = DataTable as unknown as ComponentType<Record<string, unknown>>

export function Grid<T extends { id?: string }>({ rows, cols, header, title = 'List', dataKey = 'id', selection, onSelection, isSelectable, empty, pageSize = 10, rowClass, striped }: {
  rows: T[]; cols: Col<T>[]; header?: ReactNode; title?: ReactNode; dataKey?: string
  selection?: T[]; onSelection?: (r: T[]) => void; isSelectable?: (r: T) => boolean
  empty?: ReactNode; pageSize?: number; rowClass?: (r: T) => string; striped?: boolean
}) {
  const [first, setFirst] = useState(0)
  const [size, setSize] = useState(pageSize)
  const [count, setCount] = useState(rows.length)
  const initFilters = useMemo(
    () => Object.fromEntries(cols.filter((c) => c.field && c.filter !== false).map((c) => [c.field!, { value: null, matchMode: FilterMatchMode.CONTAINS }])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const [filters, setFilters] = useState(initFilters)
  useEffect(() => { setCount(rows.length) }, [rows])
  const hasRowFilter = Object.keys(initFilters).length > 0

  const to = Math.min(count, first + size)
  return (
    <div className="grid-container pms-erp-grid">
      <DT
        value={rows}
        dataKey={dataKey}
        className={`no-hover-effect table-none-style${striped ? ' p-datatable-striped' : ''}`}
        header={<div className="d-flex justify-content-between align-items-center gap-2 flex-wrap"><h5 style={{ margin: 'auto 0px' }}>{title}</h5>{header}</div>}
        filters={filters}
        onFilter={(e: { filters: typeof filters }) => setFilters(e.filters)}
        filterDisplay={hasRowFilter ? 'row' : undefined}
        onValueChange={(v: T[]) => setCount(v.length)}
        paginator
        rows={size}
        first={first}
        onPage={(e: { first: number }) => setFirst(e.first)}
        paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink"
        paginatorLeft={
          <div className="d-flex align-items-center gap-3">
            <span>Showing {count ? first + 1 : 0} to {to} of {count} Records</span>
            <Dropdown className="p-paginator-rpp-options" value={size} options={[10, 25, 50]} onChange={(e) => { setSize(e.value); setFirst(0) }} />
          </div>
        }
        emptyMessage={empty ?? 'No results found.'}
        responsiveLayout="scroll"
        selection={selection}
        onSelectionChange={onSelection ? (e: { value: T[] }) => onSelection(e.value) : undefined}
        selectionMode={onSelection ? 'checkbox' : undefined}
        isDataSelectable={isSelectable ? (e: { data: T }) => isSelectable(e.data) : undefined}
        rowClassName={rowClass}
      >
        {onSelection && <Column selectionMode="multiple" headerStyle={{ width: '3rem' }} />}
        {cols.map((c, i) => (
          <Column
            key={(c.field ?? '') + i}
            field={c.field}
            header={c.header}
            body={c.body}
            sortable={c.sortable ?? !!c.field}
            filter={!!c.field && c.filter !== false}
            filterPlaceholder="Search"
            showFilterMenu={false}
            style={{ width: c.width, textAlign: c.align }}
            headerStyle={c.align ? { textAlign: c.align } : undefined}
          />
        ))}
      </DT>
    </div>
  )
}

/* ---------------- misc ---------------- */
/** Simple CSV export (Excel opens it). */
export function downloadCsv(name: string, head: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [head, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

/** Parse CSV text (quoted fields, commas, CRLF). */
export function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') q = false
      else cur += ch
    } else if (ch === '"') q = true
    else if (ch === ',') { row.push(cur); cur = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cur); cur = ''
      if (row.some((x) => x.trim())) out.push(row)
      row = []
    } else cur += ch
  }
  row.push(cur)
  if (row.some((x) => x.trim())) out.push(row)
  return out.map((r) => r.map((x) => x.replace(/^\ufeff/, '')))
}
