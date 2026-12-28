const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})
const compactUsd1 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 })
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const compactInt = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** $2.3M, $286.4K, -$25.7K — the KPI style. Values >= $1M keep two decimals ($2.30M). */
export function money(v: number): string {
  if (!Number.isFinite(v)) return '—'
  const a = Math.abs(v)
  if (a >= 1e6) {
    const s = (a / 1e6).toFixed(2)
    return `${v < 0 ? '−' : ''}$${s}M`
  }
  if (a < 1000) return (v < 0 ? '−' : '') + usd0.format(a)
  return (v < 0 ? '−' : '') + compactUsd1.format(a)
}
/** Shorter compact money for axes: $40K, $1.2M */
export const moneyAxis = (v: number) => (v < 0 ? '−' : '') + compactUsd.format(Math.abs(v))
/** +$1.2K / −$950 — a change in dollars */
export const signedMoney = (v: number) => (v >= 0 ? '+' : '−') + money(Math.abs(v))
/** Relative change when the base is positive, otherwise the change in dollars. */
export const change = (cur: number, prev: number) => (prev > 0 ? signedPct(cur / prev - 1, 0) : signedMoney(cur - prev))
export const moneyFull = (v: number) => (v < 0 ? '−' : '') + usd0.format(Math.abs(v))
export const moneyCents = (v: number) => (v < 0 ? '−' : '') + usd2.format(Math.abs(v))
export const count = (v: number) => int.format(v)
export const countCompact = (v: number) => compactInt.format(v)

/** Percent points with half-up rounding (0.4815 -> "48.2", not the binary-float "48.1"). */
function points(v: number, digits: number): string {
  const f = 10 ** digits
  return (Math.round(Math.abs(v) * 100 * f + 1e-6) / f).toFixed(digits)
}
/** 12.5% (one decimal) */
export function pct(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '—'
  const s = points(v, digits)
  return `${v < 0 && +s !== 0 ? '−' : ''}${s}%`
}
/** +3.1% / −2.8% */
export function signedPct(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '—'
  return `${v >= 0 ? '+' : '−'}${points(v, digits)}%`
}
/** +0.7 pts */
export function signedPts(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '—'
  return `${v >= 0 ? '+' : '−'}${points(v, digits)} pts`
}

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "Jan 2022" from a months-since-2020 index */
export const monthLabel = (mi: number) => `${MONTH_SHORT[mi % 12]} ${2020 + Math.floor(mi / 12)}`

/** Oxford-comma list: "A, B and C" */
export function list(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
/** Escape untrusted text (product, state names) before it goes into tooltip HTML. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c])
