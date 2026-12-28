import type { Bundle, RawSales } from './types'

export const FIRST_YEAR = 2020
export const YEARS = [2020, 2021, 2022, 2023] as const
export const MONTHS = YEARS.length * 12

/** Row-level table decoded once into typed columns for fast crossfiltering. */
export interface Dataset {
  n: number
  dims: RawSales['dims']
  /** sub-category index -> category index */
  subcatCategory: Int8Array
  /** state index -> region index (most frequent region of the state) */
  stateRegion: Int8Array
  year: Uint16Array
  /** months since Jan 2020 (0..47) */
  mi: Uint8Array
  /** month of year 0..11 */
  moy: Uint8Array
  order: Uint16Array
  customer: Uint16Array
  segment: Uint8Array
  region: Uint8Array
  state: Uint8Array
  category: Uint8Array
  subcategory: Uint8Array
  product: Uint16Array
  sales: Float64Array
  profit: Float64Array
  quantity: Uint16Array
  discount: Float32Array
}

export function decode(raw: RawSales): Dataset {
  const r = raw.rows
  const n = raw.n
  const year = new Uint16Array(n)
  const mi = new Uint8Array(n)
  const moy = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const d = r.date[i]
    const y = +d.slice(0, 4)
    const m = +d.slice(5, 7) - 1
    year[i] = y
    moy[i] = m
    mi[i] = (y - FIRST_YEAR) * 12 + m
  }
  const subcatCategory = new Int8Array(raw.dims.SubCategory.length).fill(-1)
  raw.dims.SubCategory.forEach((s, i) => {
    subcatCategory[i] = raw.dims.Category.indexOf(raw.subcategoryCategory[s])
  })
  const stateRegion = new Int8Array(raw.dims.State.length).fill(-1)
  for (let i = 0; i < n; i++) if (stateRegion[r.state[i]] < 0) stateRegion[r.state[i]] = r.region[i]

  return {
    n,
    dims: raw.dims,
    subcatCategory,
    stateRegion,
    year,
    mi,
    moy,
    order: Uint16Array.from(r.order),
    customer: Uint16Array.from(r.customer),
    segment: Uint8Array.from(r.segment),
    region: Uint8Array.from(r.region),
    state: Uint8Array.from(r.state),
    category: Uint8Array.from(r.category),
    subcategory: Uint8Array.from(r.subcategory),
    product: Uint16Array.from(r.product),
    sales: Float64Array.from(r.sales),
    profit: Float64Array.from(r.profit),
    quantity: Uint16Array.from(r.quantity),
    discount: Float32Array.from(r.discount),
  }
}

async function getJson<T>(name: string): Promise<T> {
  const res = await fetch(`./data/${name}.json`)
  if (!res.ok) throw new Error(`Could not load data/${name}.json (${res.status})`)
  return (await res.json()) as T
}

export async function loadBundle(): Promise<Bundle> {
  const [sales, kpis, forecast, segments, discount, extras] = await Promise.all([
    getJson<Bundle['sales']>('sales'),
    getJson<Bundle['kpis']>('analyst-kpis'),
    getJson<Bundle['forecast']>('scientist-forecast'),
    getJson<Bundle['segments']>('scientist-segments'),
    getJson<Bundle['discount']>('scientist-discount'),
    getJson<Bundle['extras']>('scientist-extras'),
  ])
  return { sales, kpis, forecast, segments, discount, extras }
}
