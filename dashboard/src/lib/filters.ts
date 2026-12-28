import { YEARS, type Dataset } from './data'

/** Filter state, by display name so it serialises cleanly to the URL hash. */
export interface Filters {
  years: number[]
  regions: string[]
  states: string[]
  categories: string[]
  subcats: string[]
  segments: string[]
}

export const EMPTY_FILTERS: Filters = {
  years: [],
  regions: [],
  states: [],
  categories: [],
  subcats: [],
  segments: [],
}

const KEYS: Record<keyof Filters, string> = {
  years: 'y',
  regions: 'r',
  states: 'st',
  categories: 'c',
  subcats: 'sc',
  segments: 'seg',
}

export function filtersToHash(f: Filters): string {
  const p = new URLSearchParams()
  for (const k of Object.keys(KEYS) as (keyof Filters)[]) {
    const v = f[k]
    if (v.length) p.set(KEYS[k], v.join('|'))
  }
  const s = p.toString()
  return s ? `#${s}` : ''
}

export function filtersFromHash(hash: string, ds: Dataset): Filters {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  const pick = (key: string, allowed: readonly string[]) => (p.get(key) ?? '').split('|').filter((x) => x && allowed.includes(x))
  return {
    years: pick(KEYS.years, YEARS.map(String)).map(Number),
    regions: pick(KEYS.regions, ds.dims.Region),
    states: pick(KEYS.states, ds.dims.State),
    categories: pick(KEYS.categories, ds.dims.Category),
    subcats: pick(KEYS.subcats, ds.dims.SubCategory),
    segments: pick(KEYS.segments, ds.dims.Segment),
  }
}

export function activeCount(f: Filters): number {
  return Object.values(f).reduce((a, v) => a + (v.length ? 1 : 0), 0)
}

function mask(names: string[], dim: string[]): Uint8Array | null {
  if (!names.length) return null
  const m = new Uint8Array(dim.length)
  for (const n of names) {
    const i = dim.indexOf(n)
    if (i >= 0) m[i] = 1
  }
  return m
}

/**
 * Row indices that pass the filters. `ignoreYears` keeps every year, which the
 * KPI deltas and year-over-year views need for the prior-period comparison.
 */
export function filterRows(ds: Dataset, f: Filters, ignoreYears = false): Uint32Array {
  const years = !ignoreYears && f.years.length ? new Set(f.years) : null
  const mR = mask(f.regions, ds.dims.Region)
  const mS = mask(f.states, ds.dims.State)
  const mC = mask(f.categories, ds.dims.Category)
  const mSc = mask(f.subcats, ds.dims.SubCategory)
  const mSeg = mask(f.segments, ds.dims.Segment)
  const out = new Uint32Array(ds.n)
  let k = 0
  for (let i = 0; i < ds.n; i++) {
    if (years && !years.has(ds.year[i])) continue
    if (mR && !mR[ds.region[i]]) continue
    if (mS && !mS[ds.state[i]]) continue
    if (mC && !mC[ds.category[i]]) continue
    if (mSc && !mSc[ds.subcategory[i]]) continue
    if (mSeg && !mSeg[ds.segment[i]]) continue
    out[k++] = i
  }
  return out.slice(0, k)
}

/** Years in the selection, ascending (all years when none are picked). */
export function selectedYears(f: Filters): number[] {
  return f.years.length ? [...f.years].sort((a, b) => a - b) : [...YEARS]
}
