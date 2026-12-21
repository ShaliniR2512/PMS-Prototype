/* PMS-specific UI pieces built from the app's tokens (prefixed pms-* in public/pms.css). */
import { useState, type ReactNode } from 'react'
import type { HistoryEntry, Phase } from '../../domain/types'
import { fmtDate, fmtDateTime } from '../../domain/utils'
import { useDb } from '../../store/db'
import { SHEET_STATUS_LABEL } from '../components/StatusBadge'

/* ---------- Weight meter: "x% of 100%" ---------- */
export function WeightMeter({ total, target = 100, count, min, max, compact }: { total: number; target?: number; count?: number; min?: number; max?: number; compact?: boolean }) {
  const state = total === target ? 'ok' : total > target ? 'over' : 'under'
  const pct = Math.min(100, (total / target) * 100)
  const countOk = count === undefined || min === undefined || (count >= min && count <= (max ?? 99))
  return (
    <div className={`pms-meter pms-meter--${state} ${compact ? 'pms-meter--compact' : ''}`}>
      <div className="pms-meter__row">
        <span className="pms-meter__label">
          <i className={`pi ${state === 'ok' ? 'pi-check-circle' : 'pi-exclamation-circle'}`} /> Total weight
        </span>
        <span className="pms-meter__value"><b>{total}%</b> of {target}%</span>
      </div>
      <div className="pms-meter__track"><div className="pms-meter__bar" style={{ width: pct + '%' }} /></div>
      {!compact && (
        <div className="pms-meter__foot">
          <span>{state === 'ok' ? 'Weights add up.' : state === 'over' ? `Reduce by ${total - target}%.` : `${target - total}% left to assign.`}</span>
          {count !== undefined && min !== undefined && (
            <span className={countOk ? '' : 'pms-text-warn'}>Goals: <b>{count}</b> (allowed {min}-{max})</span>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- Collapsible instruction panel ---------- */
export function InstructionPanel({ id, title = 'Instructions', html, links, children }: { id: string; title?: string; html?: string; links?: { label: string; url: string }[]; children?: ReactNode }) {
  const key = 'pms-instr-' + id
  const [open, setOpen] = useState(() => localStorage.getItem(key) !== '0')
  const toggle = () => { localStorage.setItem(key, open ? '0' : '1'); setOpen(!open) }
  return (
    <div className={`pms-instr ${open ? 'is-open' : ''}`}>
      <button type="button" className="pms-instr__head" onClick={toggle} aria-expanded={open}>
        <span><i className="pi pi-info-circle" /> {title}</span>
        <i className={`pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} />
      </button>
      {open && (
        <div className="pms-instr__body">
          {html && <div dangerouslySetInnerHTML={{ __html: html }} />}
          {children}
          {links && links.length > 0 && (
            <div className="pms-instr__links">
              {links.map((l) => <a key={l.label} href={l.url} onClick={(e) => e.preventDefault()}><i className="pi pi-external-link" /> {l.label}</a>)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- KPI tiles (analytics-kpi markup from TA dashboard) ---------- */
export interface Kpi { label: string; value: ReactNode; icon: string; bg: string; fg: string; key?: string }
export function KpiTiles({ items, active, onPick }: { items: Kpi[]; active?: string | null; onPick?: (key: string | null) => void }) {
  return (
    <div className="analytics-kpi pms-kpi">
      {items.map((k) => (
        <div
          key={k.label}
          className={`analytics-kpi__card ${onPick ? 'pms-clickable' : ''} ${active && active === k.key ? 'pms-kpi--active' : ''}`}
          onClick={onPick ? () => onPick(active === k.key ? null : k.key ?? null) : undefined}
        >
          <span className="analytics-kpi__icon" style={{ background: k.bg, color: k.fg }}><i className={`pi pi-${k.icon}`} /></span>
          <div className="analytics-kpi__text">
            <p className="analytics-kpi__title" title={k.label}>{k.label}</p>
            <h4 className="analytics-kpi__value">{k.value}</h4>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- History timeline ---------- */
export function HistoryTimeline({ items }: { items: HistoryEntry[] }) {
  const emps = useDb((d) => d.employees)
  const name = (id: string) => (id === 'SYSTEM' ? 'System' : emps.find((e) => e.id === id)?.name ?? id)
  return (
    <ul className="pms-timeline">
      {[...items].reverse().map((h, i) => (
        <li key={i}>
          <div className="pms-timeline__title">{h.action}{h.to && <span className="pms-timeline__to"> → {SHEET_STATUS_LABEL[h.to]}</span>}</div>
          <small>{name(h.by)} · {fmtDateTime(h.at)}</small>
          {h.comment && <div className="pms-timeline__comment">“{h.comment}”</div>}
        </li>
      ))}
    </ul>
  )
}

/* ---------- Phase stepper: Goal Setting → Check-in → Year-End ---------- */
const PHASE_LABEL = { GOAL_SETTING: 'Goal Setting', MID_YEAR: 'Mid-Year Check-in', YEAR_END: 'Year-End Review' } as const
export function PhaseStepper({ phases, current, onPick }: { phases: Phase[]; current: Phase['key']; onPick?: (k: Phase['key']) => void }) {
  return (
    <div className="pms-phases">
      {phases.map((p, i) => {
        const can = p.status !== 'NOT_STARTED'
        return (
          <div key={p.key} className="pms-phases__wrap">
            <button
              type="button"
              disabled={!can || !onPick}
              className={`pms-phase pms-phase--${p.status.toLowerCase()} ${current === p.key ? 'is-current' : ''}`}
              onClick={() => onPick?.(p.key)}
              title={can ? '' : 'Not started yet'}
            >
              <span className="pms-phase__dot">{p.status === 'CLOSED' ? <i className="pi pi-check" /> : i + 1}</span>
              <span className="pms-phase__text">
                <span className="pms-phase__name">{PHASE_LABEL[p.key]}</span>
                <span className="pms-phase__meta">
                  {p.status === 'NOT_STARTED' ? 'Not started' : p.status === 'ACTIVE' ? `Open · ${fmtDate(p.start)} - ${fmtDate(p.end)}` : 'Closed'}
                </span>
              </span>
            </button>
            {i < phases.length - 1 && <span className="pms-phases__line" />}
          </div>
        )
      })}
    </div>
  )
}
export { PHASE_LABEL }

/* ---------- Empty state ---------- */
export function EmptyState({ icon = 'inbox', title, text, children }: { icon?: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="pms-empty">
      <div className="pms-empty__icon"><i className={`pi pi-${icon}`} /></div>
      <h5>{title}</h5>
      {text && <p>{text}</p>}
      {children && <div className="pms-empty__actions">{children}</div>}
    </div>
  )
}

/* ---------- Avatar ---------- */
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const ini = name.split(' ').slice(0, 2).map((p) => p[0]).join('')
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
  return (
    <span className="pms-avatar" style={{ width: size, height: size, fontSize: size * 0.4, background: `hsl(${hue} 45% 92%)`, color: `hsl(${hue} 45% 30%)` }}>
      {ini}
    </span>
  )
}
