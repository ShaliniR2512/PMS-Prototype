/* Achievement % and rating logic (BRD sheet "KPI, UoM & Targets"). Pure functions. */
import type { Goal, RatingScale, TargetDirection, Uom } from './types'
import { daysBetween, parseISO, round } from './utils'

const num = (v?: string) => {
  if (v === undefined || v === null || String(v).trim() === '') return NaN
  return Number(String(v).replace(/[^0-9.-]/g, ''))
}

/**
 * Achievement % for one goal given an actual value.
 * Returns null when it cannot be computed (missing actual / target).
 */
export function achievementPct(
  target: string,
  actual: string | undefined,
  uom: Uom | undefined,
  dir: TargetDirection | undefined,
  cap = 120,
): number | null {
  if (!uom || !dir || actual === undefined || String(actual).trim() === '') return null
  const capOf = (p: number) => round(Math.max(0, Math.min(p, dir.capPct || cap, cap)), 1)

  if (uom.dataType === 'BOOLEAN') {
    return /^(y|yes|true|1)$/i.test(String(actual).trim()) ? 100 : 0
  }

  switch (dir.formula) {
    case 'HIGHER': {
      const t = num(target), a = num(actual)
      if (isNaN(t) || isNaN(a) || t === 0) return null
      return capOf((a / t) * 100)
    }
    case 'LOWER': {
      const t = num(target), a = num(actual)
      if (isNaN(t) || isNaN(a)) return null
      if (a === 0) return capOf(dir.capPct || cap)
      return capOf((t / a) * 100)
    }
    case 'EXACT': {
      const t = num(target), a = num(actual)
      if (isNaN(t) || isNaN(a) || t === 0) return null
      const tol = dir.tolerancePct ?? 5
      const dev = Math.abs((a - t) / t) * 100
      if (dev <= tol) return 100
      return capOf(Math.max(0, 100 - (dev - tol) * 2))
    }
    case 'DATE': {
      const t = parseISO(target), a = parseISO(actual)
      if (!t || !a) return null
      const late = daysBetween(target, actual)
      if (late <= 0) return 100
      const slabs = [...(dir.delaySlabs ?? [])].sort((x, y) => x.upToDays - y.upToDays)
      const s = slabs.find((sl) => late <= sl.upToDays)
      return s ? s.pct : 0
    }
    case 'MILESTONE': {
      const t = num(target), a = num(actual)
      if (isNaN(t) || isNaN(a) || t === 0) return null
      const ratio = Math.min(1, a / t)
      if (dir.milestoneScoring === 'STEPS') return ratio >= 1 ? 100 : ratio > 0 ? 50 : 0
      return round(ratio * 100, 1)
    }
    case 'BOOLEAN':
      return /^(y|yes|true|1)$/i.test(String(actual).trim()) ? 100 : 0
  }
  return null
}

/** Rating level suggested for an achievement % from the scale bands. */
export function suggestRating(pct: number | null, scale: RatingScale | undefined) {
  if (pct === null || !scale) return undefined
  const lv = [...scale.levels].sort((a, b) => b.minPct - a.minPct).find((l) => pct >= l.minPct)
  return lv ?? scale.levels.reduce((a, b) => (a.value < b.value ? a : b))
}

/** Weighted overall achievement across goals (weights as % of total). */
export function weightedAchievement(items: { weight: number; pct: number | null }[]) {
  const valid = items.filter((i) => i.pct !== null)
  const tw = valid.reduce((a, b) => a + b.weight, 0)
  if (!tw) return null
  return round(valid.reduce((a, b) => a + b.weight * (b.pct as number), 0) / tw, 1)
}

export function weightedRating(items: { weight: number; rating?: number }[]) {
  const valid = items.filter((i) => typeof i.rating === 'number')
  const tw = valid.reduce((a, b) => a + b.weight, 0)
  if (!tw) return null
  return round(valid.reduce((a, b) => a + b.weight * (b.rating as number), 0) / tw, 2)
}

/** Progress % for check-in (same formula as achievement, uncapped at 100 for display). */
export function progressPct(goal: Goal, actual: string | undefined, uom?: Uom, dir?: TargetDirection) {
  const p = achievementPct(goal.target, actual, uom, dir, 100)
  return p === null ? null : Math.min(100, p)
}
