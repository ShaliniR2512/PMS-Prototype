import type { ISODate } from './types'

export const uid = (prefix = '') =>
  prefix + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7)

const pad = (n: number) => (n < 10 ? '0' : '') + n

export const toISO = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const parseISO = (s?: string | null): Date | null => {
  if (!s) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null
}

/** dd/mm/yyyy, the app's display format */
export const fmtDate = (s?: string | null) => {
  const d = parseISO(s)
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '-'
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const fmtDateTime = (s?: string | null) => {
  if (!s) return '-'
  const d = new Date(s)
  if (isNaN(d.getTime())) return '-'
  const h = d.getHours(), ap = h >= 12 ? 'PM' : 'AM'
  return `${pad(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}, ${pad(h % 12 || 12)}:${pad(d.getMinutes())} ${ap}`
}

export const daysBetween = (a: ISODate, b: ISODate) => {
  const x = parseISO(a), y = parseISO(b)
  if (!x || !y) return 0
  return Math.round((y.getTime() - x.getTime()) / 86400000)
}

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')

export const sum = (arr: number[]) => arr.reduce((a, b) => a + (Number(b) || 0), 0)

export const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d

export const fill = (tpl: string, vars: Record<string, string | number>) =>
  tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`))
