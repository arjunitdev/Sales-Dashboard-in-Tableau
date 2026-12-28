import { FIRST_YEAR, MONTHS, type Dataset } from './data'

export interface Totals {
  sales: number
  profit: number
  margin: number
  orders: number
  customers: number
  aov: number
  lines: number
}

/** Counts distinct values of a column over a row set using a stamp array. */
class Distinct {
  private stamp: Uint32Array
  private gen = 0
  constructor(size: number) {
    this.stamp = new Uint32Array(size)
  }
  reset() {
    this.gen++
  }
  /** true if the value is new in the current generation */
  add(v: number): boolean {
    if (this.stamp[v] === this.gen) return false
    this.stamp[v] = this.gen
    return true
  }
}

const ratio = (a: number, b: number) => (b ? a / b : 0)

export function totals(ds: Dataset, idx: Uint32Array): Totals {
  const o = new Distinct(ds.dims.OrderID.length)
  const c = new Distinct(ds.dims.CustomerName.length)
  o.reset()
  c.reset()
  let sales = 0,
    profit = 0,
    orders = 0,
    customers = 0
  for (const i of idx) {
    sales += ds.sales[i]
    profit += ds.profit[i]
    if (o.add(ds.order[i])) orders++
    if (c.add(ds.customer[i])) customers++
  }
  return { sales, profit, margin: ratio(profit, sales), orders, customers, aov: ratio(sales, orders), lines: idx.length }
}

/** Totals per group key, where `key(i)` maps a row to a group 0..size-1. */
function groupTotals(ds: Dataset, idx: Uint32Array, size: number, key: (i: number) => number): Totals[] {
  const buckets: number[][] = Array.from({ length: size }, () => [])
  for (const i of idx) buckets[key(i)].push(i)
  return buckets.map((b) => totals(ds, Uint32Array.from(b)))
}

export const byYear = (ds: Dataset, idx: Uint32Array) => groupTotals(ds, idx, 4, (i) => ds.year[i] - FIRST_YEAR)
export const byMonth = (ds: Dataset, idx: Uint32Array) => groupTotals(ds, idx, MONTHS, (i) => ds.mi[i])

export interface NamedAgg {
  key: number
  name: string
  sales: number
  profit: number
  margin: number
  lines: number
  discountW: number // sales-weighted average discount
}

function sumBy(ds: Dataset, idx: Uint32Array, size: number, key: (i: number) => number, names: (k: number) => string): NamedAgg[] {
  const s = new Float64Array(size)
  const p = new Float64Array(size)
  const d = new Float64Array(size)
  const l = new Uint32Array(size)
  for (const i of idx) {
    const k = key(i)
    s[k] += ds.sales[i]
    p[k] += ds.profit[i]
    d[k] += ds.sales[i] * ds.discount[i]
    l[k]++
  }
  const out: NamedAgg[] = []
  for (let k = 0; k < size; k++) {
    if (!l[k]) continue
    out.push({ key: k, name: names(k), sales: s[k], profit: p[k], margin: ratio(p[k], s[k]), lines: l[k], discountW: ratio(d[k], s[k]) })
  }
  return out
}

export const bySubcat = (ds: Dataset, idx: Uint32Array) =>
  sumBy(
    ds,
    idx,
    ds.dims.SubCategory.length,
    (i) => ds.subcategory[i],
    (k) => ds.dims.SubCategory[k],
  )
export const byCategory = (ds: Dataset, idx: Uint32Array) =>
  sumBy(
    ds,
    idx,
    ds.dims.Category.length,
    (i) => ds.category[i],
    (k) => ds.dims.Category[k],
  )
export const byState = (ds: Dataset, idx: Uint32Array) =>
  sumBy(
    ds,
    idx,
    ds.dims.State.length,
    (i) => ds.state[i],
    (k) => ds.dims.State[k],
  )
export const byProduct = (ds: Dataset, idx: Uint32Array) =>
  sumBy(
    ds,
    idx,
    ds.dims.ProductName.length,
    (i) => ds.product[i],
    (k) => ds.dims.ProductName[k],
  )

/** Region × year cells. */
export function regionYear(ds: Dataset, idx: Uint32Array) {
  const R = ds.dims.Region.length
  return sumBy(
    ds,
    idx,
    R * 4,
    (i) => (ds.year[i] - FIRST_YEAR) * R + ds.region[i],
    (k) => `${ds.dims.Region[k % R]} ${FIRST_YEAR + Math.floor(k / R)}`,
  ).map((a) => ({ ...a, region: a.key % R, year: FIRST_YEAR + Math.floor(a.key / R) }))
}

/** Discount levels present in the data, in percent points. */
export const DISCOUNT_LEVELS = [0, 10, 15, 20, 30, 32, 40, 45, 50, 60, 70, 80]

export interface DiscountAgg {
  level: number // percent
  sales: number
  profit: number
  margin: number
  lines: number
  lossLines: number
  share: number
}

export function byDiscount(ds: Dataset, idx: Uint32Array): DiscountAgg[] {
  const m = new Map<number, DiscountAgg>()
  let total = 0
  for (const i of idx) {
    const lv = Math.round(ds.discount[i] * 100)
    let a = m.get(lv)
    if (!a) m.set(lv, (a = { level: lv, sales: 0, profit: 0, margin: 0, lines: 0, lossLines: 0, share: 0 }))
    a.sales += ds.sales[i]
    a.profit += ds.profit[i]
    a.lines++
    if (ds.profit[i] < 0) a.lossLines++
    total += ds.sales[i]
  }
  return [...m.values()].sort((a, b) => a.level - b.level).map((a) => ({ ...a, margin: ratio(a.profit, a.sales), share: ratio(a.sales, total) }))
}

/** Seasonality index: average sales per calendar month / average month × 100. */
export function seasonality(ds: Dataset, idx: Uint32Array, years: number) {
  const s = new Float64Array(12)
  for (const i of idx) s[ds.moy[i]] += ds.sales[i]
  const perMonth = Array.from(s, (v) => v / Math.max(1, years))
  const mean = perMonth.reduce((a, b) => a + b, 0) / 12
  return perMonth
    .map((v, m) => ({ month: m, sales: v, index: mean ? (v / mean) * 100 : 0, share: 0 }))
    .map((x) => ({
      ...x,
      share: ratio(
        s[x.month],
        s.reduce((a, b) => a + b, 0),
      ),
    }))
}

/** Sum of sales/profit where predicate holds. */
export function sumWhere(ds: Dataset, idx: Uint32Array, pred: (i: number) => boolean) {
  let sales = 0,
    profit = 0,
    lines = 0
  for (const i of idx)
    if (pred(i)) {
      sales += ds.sales[i]
      profit += ds.profit[i]
      lines++
    }
  return { sales, profit, lines }
}

export function sumSales(ds: Dataset, idx: Uint32Array) {
  let s = 0
  for (const i of idx) s += ds.sales[i]
  return s
}
