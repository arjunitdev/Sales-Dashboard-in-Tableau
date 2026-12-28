import type { Kpi } from '../components/KpiRow'
import { byMonth, byYear, totals, type Totals } from './aggregate'
import { FIRST_YEAR, type Dataset } from './data'
import { count, money, moneyCents, pct, signedPct, signedPts } from './format'

/**
 * KPI tiles: value = total for the selection; delta = latest selected year vs
 * the year before it, with the same non-year filters; sparkline = monthly values.
 */
export function buildKpis(
  ds: Dataset,
  idx: Uint32Array,
  idxAllYears: Uint32Array,
  years: number[],
): { kpis: Kpi[]; tot: Totals; vsLabel: string | null } {
  const tot = totals(ds, idx)
  const yearly = byYear(ds, idxAllYears)
  const last = years[years.length - 1]
  const cur = yearly[last - FIRST_YEAR]
  const prev = last > FIRST_YEAR ? yearly[last - 1 - FIRST_YEAR] : null
  const yearSet = new Set(years)
  const months = byMonth(ds, idx)
    .map((m, mi) => ({ mi, ...m }))
    .filter((m) => yearSet.has(FIRST_YEAR + Math.floor(m.mi / 12)))
  const vs = `vs ${last - 1}`
  const rel = (a: number, b: number) => (b > 0 && Number.isFinite(a / b) ? a / b - 1 : NaN)
  const mk = (key: keyof Totals, label: string, value: string, exact: string, fmt: (v: number) => string, mode: 'rel' | 'pts' = 'rel'): Kpi => {
    let delta: Kpi['delta'] = null
    if (prev && prev.lines && cur.lines) {
      if (mode === 'pts') {
        const d = cur[key] - prev[key]
        delta = { text: signedPts(d), up: d >= 0, good: d >= 0, vs }
      } else {
        const d = rel(cur[key], prev[key])
        if (Number.isFinite(d)) delta = { text: signedPct(d), up: d >= 0, good: d >= 0, vs }
        else {
          // base is zero or negative (e.g. a loss-making slice): show the change in dollars
          const a = cur[key] - prev[key]
          delta = { text: (a >= 0 ? '+' : '−') + fmt(Math.abs(a)), up: a >= 0, good: a >= 0, vs }
        }
      }
    }
    return { key, label, value, exact, delta, fmt, spark: months.map((m) => ({ mi: m.mi, v: m[key] })), highlightFrom: (last - FIRST_YEAR) * 12 }
  }
  return {
    tot,
    vsLabel: prev ? `${last} with ${last - 1}` : null,
    kpis: [
      mk('sales', 'Sales', money(tot.sales), moneyCents(tot.sales), money),
      mk('profit', 'Profit', money(tot.profit), moneyCents(tot.profit), money),
      mk('margin', 'Profit margin', pct(tot.margin), pct(tot.margin, 2), (v) => pct(v), 'pts'),
      mk('orders', 'Orders', count(tot.orders), count(tot.orders), count),
      mk('aov', 'Avg order value', money(tot.aov), moneyCents(tot.aov), money),
      mk('customers', 'Customers', count(tot.customers), count(tot.customers), count),
    ],
  }
}
