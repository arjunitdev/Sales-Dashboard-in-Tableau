import type { Dataset } from '../lib/data'
import type { Filters } from '../lib/filters'
import type { VizTokens } from '../lib/theme'
import type { Bundle } from '../lib/types'

/** Everything a view needs: the decoded rows, the filtered row set, theme tokens. */
export interface ViewProps {
  ds: Dataset
  /** rows passing every filter */
  idx: Uint32Array
  /** rows passing every filter except Year (for prior-year comparisons) */
  idxAllYears: Uint32Array
  years: number[]
  filters: Filters
  setFilters: (f: Filters) => void
  t: VizTokens
  bundle: Bundle
}

export function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
}
