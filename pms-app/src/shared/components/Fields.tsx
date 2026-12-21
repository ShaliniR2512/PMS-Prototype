/* =====================================================================
   Re-creations of the app's form field components (TextInputField,
   SelectInputField, MultiselectField, CalendarInputField, TextAreaField)
   with the same wrapper classes as the ESS reference, on real PrimeReact.
   ===================================================================== */
import type { ReactNode } from 'react'
import { InputText } from 'primereact/inputtext'
import { InputTextarea } from 'primereact/inputtextarea'
import { Dropdown } from 'primereact/dropdown'
import { MultiSelect } from 'primereact/multiselect'
import { Calendar } from 'primereact/calendar'
import { InputSwitch } from 'primereact/inputswitch'
import { Checkbox } from 'primereact/checkbox'
import { Tooltip } from 'primereact/tooltip'
import { parseISO, toISO } from '../../domain/utils'

export interface Opt { label: string; value: string }

const Req = () => <span style={{ color: 'red' }}> *</span>

/** ⓘ info tooltip next to a label */
export function Info({ text }: { text: string }) {
  const id = 'inf-' + Math.abs(hash(text))
  return (
    <>
      <Tooltip target={`.${id}`} position="top" style={{ maxWidth: 320, fontSize: 12 }} />
      <i className={`pi pi-info-circle pms-info ${id}`} data-pr-tooltip={text} aria-label={text} />
    </>
  )
}
function hash(s: string) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h }

interface Base {
  label: string
  required?: boolean
  error?: string
  hint?: ReactNode
  info?: string
  disabled?: boolean
  locked?: boolean
  badge?: ReactNode
}

const LabelExtras = ({ info, locked, badge }: Pick<Base, 'info' | 'locked' | 'badge'>) => (
  <>
    {info && <Info text={info} />}
    {locked && <i className="pi pi-lock pms-lock" title="Locked by your administrator" />}
    {badge}
  </>
)

const Foot = ({ error, hint }: Pick<Base, 'error' | 'hint'>) => (
  <>
    {error ? <small className="p-error">{error}</small> : hint ? <small className="pms-hint">{hint}</small> : null}
  </>
)

export function TextField(p: Base & { value: string | undefined; onChange: (v: string) => void; placeholder?: string; type?: string; suffix?: string; prefix?: string; maxLength?: number }) {
  const input = (
    <InputText
      type={p.type ?? 'text'}
      className={`custom-input ${p.prefix || p.suffix ? 'custom-input-group-input' : ''} ${p.error ? 'p-invalid' : ''}`}
      value={p.value ?? ''}
      placeholder={p.placeholder}
      maxLength={p.maxLength}
      disabled={p.disabled || p.locked}
      onChange={(e) => p.onChange(e.target.value)}
    />
  )
  return (
    <div className="custom-form-input">
      <label className="custom-label">{p.label}{p.required && <Req />}<LabelExtras {...p} /></label>
      {p.prefix || p.suffix ? (
        <div className="p-inputgroup flex-1">
          {p.prefix && <span className="p-inputgroup-addon">{p.prefix}</span>}
          {input}
          {p.suffix && <span className="p-inputgroup-addon">{p.suffix}</span>}
        </div>
      ) : input}
      <Foot {...p} />
    </div>
  )
}

export function TextAreaField(p: Base & { value: string | undefined; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <div className="textarea-input-wrapper">
      <p className="input-label-name">{p.label}{p.required && <Req />}<LabelExtras {...p} /></p>
      <InputTextarea
        rows={p.rows ?? 3}
        className={`custom-input w-100 ${p.error ? 'p-invalid' : ''}`}
        value={p.value ?? ''}
        placeholder={p.placeholder}
        disabled={p.disabled || p.locked}
        onChange={(e) => p.onChange(e.target.value)}
        autoResize
      />
      <Foot {...p} />
    </div>
  )
}

export function SelectField(p: Base & { value: string | undefined | null; options: Opt[]; onChange: (v: string) => void; placeholder?: string; filter?: boolean; showClear?: boolean }) {
  return (
    <div className="dropdown-input-wrapper">
      <p className="input-label-name">{p.label}{p.required && <Req />}<LabelExtras {...p} /></p>
      <Dropdown
        className={`custom-input w-100 ${p.error ? 'p-invalid' : ''}`}
        value={p.value ?? null}
        options={p.options}
        placeholder={p.placeholder ?? 'Select'}
        filter={p.filter ?? p.options.length > 8}
        showClear={p.showClear}
        disabled={p.disabled || p.locked}
        onChange={(e) => p.onChange(e.value ?? '')}
      />
      <Foot {...p} />
    </div>
  )
}

export function MultiSelectField(p: Base & { value: string[]; options: Opt[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const lab = (v: string) => p.options.find((o) => o.value === v)?.label ?? v
  return (
    <div className="dropdown-input-wrapper multiselect-input-wrapper">
      <p className="input-label-name">{p.label}{p.required && <Req />}<LabelExtras {...p} /></p>
      <MultiSelect
        className={`custom-input w-100 ${p.error ? 'p-invalid' : ''}`}
        value={p.value}
        options={p.options}
        placeholder={p.placeholder ?? 'All'}
        filter={p.options.length > 6}
        maxSelectedLabels={2}
        selectedItemsLabel="{0} items selected"
        disabled={p.disabled}
        onChange={(e) => p.onChange(e.value)}
      />
      {p.value.length > 0 && (
        <div className="multiselect-chips-container">
          {p.value.map((v) => (
            <div className="multiselect-chip" key={v}>
              <span>{lab(v)}</span>
              {!p.disabled && (
                <span className="multiselect-chip-remove" onClick={() => p.onChange(p.value.filter((x) => x !== v))}>
                  <i className="pi pi-times" />
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      <Foot {...p} />
    </div>
  )
}

export function DateField(p: Base & { value: string | undefined | null; onChange: (v: string) => void; min?: string; max?: string; placeholder?: string }) {
  return (
    <div className="calendar-input-wrapper">
      <p className="input-label-name">{p.label}{p.required && <Req />}<LabelExtras {...p} /></p>
      <Calendar
        className={`custom-input w-100 ${p.error ? 'p-invalid' : ''}`}
        value={parseISO(p.value) ?? null}
        dateFormat="dd/mm/yy"
        showIcon
        placeholder={p.placeholder ?? 'dd/mm/yyyy'}
        minDate={parseISO(p.min) ?? undefined}
        maxDate={parseISO(p.max) ?? undefined}
        disabled={p.disabled || p.locked}
        onChange={(e) => p.onChange(e.value instanceof Date ? toISO(e.value) : '')}
      />
      <Foot {...p} />
    </div>
  )
}

export function SwitchField({ label, checked, onChange, description, disabled, isDefault }: { label: string; checked: boolean; onChange: (v: boolean) => void; description?: string; disabled?: boolean; isDefault?: boolean }) {
  return (
    <div className="pms-setting">
      <div className="pms-setting__text">
        <div className="pms-setting__label">{label}{isDefault !== undefined && isDefault && <span className="pms-default-tag">Default</span>}</div>
        {description && <div className="pms-setting__desc">{description}</div>}
      </div>
      <InputSwitch checked={checked} onChange={(e) => onChange(!!e.value)} disabled={disabled} />
    </div>
  )
}

export function CheckField({ label, checked, onChange, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="pms-check">
      <Checkbox className="custom-checkbox" checked={checked} onChange={(e) => onChange(!!e.checked)} disabled={disabled} />
      <span>{label}</span>
    </label>
  )
}
