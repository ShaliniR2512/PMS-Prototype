/* Small ESS building blocks shared by the Part 2 screens: status badges, rating picker,
   progress bar, period chips. ESS classes only (pms-*). */
import type { ProgressStatus, RatingScale, ReviewStatus } from '../../domain/types'
import { REVIEW_LABEL, STATUS_LABEL } from '../../domain/review'
import { StatusBadge } from '../../shared/components/StatusBadge'

type Color = 'success' | 'danger' | 'warning' | 'info' | 'default' | 'purple' | 'teal' | 'orange'
const REVIEW_COLOR: Record<ReviewStatus, Color> = {
  NOT_STARTED: 'default', SELF_IN_PROGRESS: 'info', SELF_SUBMITTED: 'warning', MANAGER_IN_PROGRESS: 'info', MANAGER_SUBMITTED: 'warning',
  PENDING_L2: 'warning', IN_CALIBRATION: 'purple', CALIBRATED: 'purple', RELEASED: 'teal', DISCUSSED: 'teal', ACKNOWLEDGED: 'success',
  APPEALED: 'danger', APPEAL_RESOLVED: 'success', CLOSED: 'default',
}
export const ReviewBadge = ({ status, label }: { status: ReviewStatus; label?: string }) => <StatusBadge status={label ?? REVIEW_LABEL[status]} color={REVIEW_COLOR[status]} />

const PROG_COLOR: Record<ProgressStatus, Color> = { ON_TRACK: 'success', AT_RISK: 'warning', BEHIND: 'danger', COMPLETED: 'teal' }
export const ProgressBadge = ({ status }: { status?: ProgressStatus }) => (status ? <StatusBadge status={STATUS_LABEL[status]} color={PROG_COLOR[status]} /> : <span className="pms-hint">-</span>)

/** 1-5 segmented rating picker; shows the label of the chosen level and marks the suggested one. */
export function RatingPicker({ value, onChange, scale, suggested, disabled, label, compact }: {
  value?: number; onChange?: (v: number) => void; scale?: RatingScale; suggested?: number; disabled?: boolean; label?: string; compact?: boolean
}) {
  const levels = [...(scale?.levels ?? [])].sort((a, b) => a.value - b.value)
  const cur = levels.find((l) => l.value === value)
  return (
    <div className={`pms-rate ${compact ? 'pms-rate--compact' : ''}`}>
      {label && <span className="pms-rate__label">{label}</span>}
      <div className="pms-rate__btns" role="radiogroup" aria-label={label ?? 'Rating'}>
        {levels.map((l) => (
          <button key={l.value} type="button" role="radio" aria-checked={value === l.value} disabled={disabled}
            className={`${value === l.value ? 'is-on' : ''} ${suggested === l.value ? 'is-suggested' : ''}`}
            style={value === l.value ? { background: l.color, borderColor: l.color } : undefined}
            title={`${l.value} · ${l.label}${suggested === l.value ? ' (suggested)' : ''}`} onClick={() => onChange?.(l.value)}>
            {l.value}
          </button>
        ))}
      </div>
      {!compact && <span className="pms-rate__text" style={{ color: cur?.color }}>{cur ? cur.label : suggested ? `Suggested ${suggested}` : 'Not rated'}</span>}
    </div>
  )
}

/** Progress bar with an optional time-elapsed marker. */
export function ProgressBar({ pct, marker, tone }: { pct: number | null; marker?: number; tone?: ProgressStatus }) {
  const w = Math.max(0, Math.min(100, pct ?? 0))
  return (
    <div className={`pms-prog ${tone ? `pms-prog--${tone.toLowerCase()}` : ''}`} title={marker !== undefined ? `${pct ?? 0}% achieved · ${marker}% of the year elapsed` : undefined}>
      <span style={{ width: `${w}%` }} />
      {marker !== undefined && <i style={{ left: `${Math.min(100, marker)}%` }} />}
      <b>{pct === null ? '-' : `${pct}%`}</b>
    </div>
  )
}

/** Labelled read-only value block. */
export const Kv = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="pms-kv"><span>{k}</span><b>{v}</b></div>
