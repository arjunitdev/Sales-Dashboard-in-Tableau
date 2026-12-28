import { useCallback, useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { FilterBar } from './components/FilterBar'
import { KpiRow } from './components/KpiRow'
import { SectionHeading } from './components/Card'
import { buildKpis } from './lib/kpis'
import { decode, loadBundle, type Dataset } from './lib/data'
import { EMPTY_FILTERS, activeCount, filterRows, filtersFromHash, filtersToHash, selectedYears, type Filters } from './lib/filters'
import { count, money, pct } from './lib/format'
import { ThemeContext, tokens, useTheme, type Mode, type ThemePref } from './lib/theme'
import type { Bundle } from './lib/types'
import type { ViewProps } from './views/ctx'
import { Findings } from './views/Findings'
import { TrendView } from './views/TrendView'
import { SeasonalityView } from './views/SeasonalityView'
import { SubcatView } from './views/SubcatView'
import { DiscountView } from './views/DiscountView'
import { MapView } from './views/MapView'
import { HeatmapView } from './views/HeatmapView'
import { ProductsView } from './views/ProductsView'
import { ForecastView } from './views/ForecastView'
import { SegmentsView } from './views/SegmentsView'

const REPO = 'https://github.com/arjunitdev/Sales-Dashboard-in-Tableau'
const DATA_SOURCE = "Superstore-style US retail orders (2020–2023), from the original Tableau project's source files."

function useMedia(q: string) {
  const [m, setM] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const mq = matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(() => (localStorage.getItem('theme') as ThemePref) || 'system')
  const sysDark = useMedia('(prefers-color-scheme: dark)')
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const mode: Mode = pref === 'system' ? (sysDark ? 'dark' : 'light') : pref
  useEffect(() => {
    document.documentElement.dataset.theme = mode
  }, [mode])
  const setPref = useCallback((p: ThemePref) => {
    localStorage.setItem('theme', p)
    setPrefState(p)
  }, [])
  const value = useMemo(() => ({ pref, mode, setPref, viz: tokens(mode, reduced) }), [pref, mode, setPref, reduced])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

function ThemeToggle() {
  const { pref, setPref } = useTheme()
  const opts: { v: ThemePref; label: string; icon: React.ReactNode }[] = [
    {
      v: 'light',
      label: 'Light theme',
      icon: (
        <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none">
          <circle cx="8" cy="8" r="3" />
          <path d="M8 1.5v1.2M8 13.3v1.2M1.5 8h1.2M13.3 8h1.2M3.4 3.4l.85.85M11.75 11.75l.85.85M3.4 12.6l.85-.85M11.75 4.25l.85-.85" />
        </g>
      ),
    },
    {
      v: 'system',
      label: 'Match system theme',
      icon: (
        <g stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round">
          <rect x="2" y="3" width="12" height="8.5" rx="1.5" />
          <path d="M6 14h4" strokeLinecap="round" />
        </g>
      ),
    },
    {
      v: 'dark',
      label: 'Dark theme',
      icon: (
        <path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1z" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round" />
      ),
    },
  ]
  return (
    <div role="radiogroup" aria-label="Colour theme" className="flex rounded-lg border border-line bg-surface p-0.5">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={pref === o.v}
          aria-label={o.label}
          title={o.label}
          onClick={() => setPref(o.v)}
          className={clsx(
            'grid size-7 place-items-center rounded-md transition-colors',
            pref === o.v ? 'bg-surface-2 text-ink shadow-card' : 'text-ink-3 hover:text-ink',
          )}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            {o.icon}
          </svg>
        </button>
      ))}
    </div>
  )
}

function Header({ filtersActive, onReset }: { filtersActive: number; onReset: () => void }) {
  const nav = [
    ['#performance', 'Performance'],
    ['#profit', 'Profit leaks'],
    ['#products', 'Products'],
    ['#outlook', 'Outlook'],
  ]
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--page)_82%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-4 px-4 sm:px-6">
        <a href="#top" className="flex min-w-0 items-center gap-2.5" aria-label="Retail Sales Performance, back to top">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent text-white">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path d="M2.5 11.5l3.5-4 2.5 2 5-6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">Retail Sales Performance</span>
            <span className="hidden truncate text-[11.5px] text-ink-3 sm:block">US retail orders · Jan 2020 – Dec 2023</span>
          </span>
        </a>
        <nav aria-label="Sections" className="ml-4 hidden items-center gap-1 lg:flex">
          {nav.map(([href, label]) => (
            <a key={href} href={href} className="rounded-md px-2.5 py-1.5 text-[13px] text-ink-2 transition-colors hover:bg-surface hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {filtersActive > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-wash px-2.5 text-[12px] font-medium text-accent-ink md:inline-flex"
            >
              {filtersActive} filter{filtersActive > 1 ? 's' : ''} · Reset
            </button>
          )}
          <a
            href={`${REPO}/tree/main/original`}
            className="hidden h-8 items-center rounded-lg px-2.5 text-[12.5px] text-ink-2 transition-colors hover:bg-surface hover:text-ink sm:inline-flex"
          >
            Original Tableau/Excel version
          </a>
          <a
            href={REPO}
            aria-label="Source code on GitHub"
            className="grid size-8 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-surface hover:text-ink"
          >
            <svg width="17" height="17" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
          </a>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

export function Dashboard({ bundle, ds }: { bundle: Bundle; ds: Dataset }) {
  const { viz } = useTheme()
  const [filters, setFiltersState] = useState<Filters>(() => filtersFromHash(location.hash, ds))

  const setFilters = useCallback((f: Filters) => {
    setFiltersState(f)
    const h = filtersToHash(f)
    history.replaceState(null, '', h || location.pathname + location.search)
  }, [])

  useEffect(() => {
    const on = () => {
      if (/^#(performance|profit|products|outlook|top)?$/.test(location.hash)) return
      setFiltersState(filtersFromHash(location.hash, ds))
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [ds])

  const idx = useMemo(() => filterRows(ds, filters), [ds, filters])
  const idxAllYears = useMemo(() => filterRows(ds, filters, true), [ds, filters])
  const years = useMemo(() => selectedYears(filters), [filters])
  const { kpis, tot, vsLabel } = useMemo(() => buildKpis(ds, idx, idxAllYears, years), [ds, idx, idxAllYears, years])

  const p: ViewProps = useMemo(
    () => ({ ds, idx, idxAllYears, years, filters, setFilters, t: viz, bundle }),
    [ds, idx, idxAllYears, years, filters, setFilters, viz, bundle],
  )
  const active = activeCount(filters)
  const empty = tot.lines === 0

  return (
    <>
      <Header filtersActive={active} onReset={() => setFilters(EMPTY_FILTERS)} />
      <main id="top" className="hero-glow">
        <div className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
          <div className="mb-5 flex flex-col gap-1">
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.025em] text-balance text-ink sm:text-[30px]">
              {money(tot.sales)} in sales at a {pct(tot.margin)} margin
            </h1>
            <p className="text-[13.5px] text-ink-2">
              {years.length === 4 ? 'Jan 2020 – Dec 2023' : years.join(', ')} · {count(tot.lines)} order lines · {count(tot.orders)} orders from{' '}
              {count(tot.customers)} customers
              {active ? ' · filtered' : ''}
            </p>
          </div>

          <div className="mb-5">
            <FilterBar ds={ds} filters={filters} onChange={setFilters} />
          </div>

          {empty ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-12 text-center">
              <p className="text-[15px] font-medium text-ink">No orders match these filters.</p>
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="mt-3 rounded-lg bg-ink px-3 py-1.5 text-[13px] font-medium text-surface"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <>
              <KpiRow kpis={kpis} />
              <p className="mt-2 mb-5 text-[11.5px] text-ink-3">
                Values are totals for the selection{vsLabel ? `; change compares ${vsLabel}, same filters` : ''}. Sparklines show monthly values, the
                latest year highlighted.
              </p>

              <Findings {...p} />

              <div className="mt-2 grid grid-cols-1 gap-4 lg:grid-cols-12">
                <SectionHeading id="performance" eyebrow="Performance" title="Growth and seasonality" />
                <TrendView {...p} />
                <SeasonalityView {...p} />

                <SectionHeading id="profit" eyebrow="Profit leaks" title="Where margin is lost" />
                <SubcatView {...p} />
                <DiscountView {...p} />
                <MapView {...p} />
                <HeatmapView {...p} />

                <SectionHeading id="products" eyebrow="Products" title="Winners and losers" />
                <ProductsView {...p} />

                <SectionHeading id="outlook" eyebrow="Outlook" title="2024 forecast and customer base" />
                <ForecastView {...p} />
                <SegmentsView {...p} />
              </div>
            </>
          )}
        </div>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5 px-4 py-6 text-[12px] leading-relaxed text-ink-3 sm:px-6">
          <p>
            Data: {DATA_SOURCE} Analysis pipeline:{' '}
            <a className="underline decoration-line-strong underline-offset-2 hover:text-ink" href={`${REPO}/tree/main/analysis`}>
              /analysis
            </a>{' '}
            (Python). Built with Vite, React, ECharts.
          </p>
          <p>
            Data covers Jan 2020 – Dec 2023 ({count(ds.n)} order lines); forecast and customer segments as of {bundle.segments.as_of}.{' '}
            <a className="underline decoration-line-strong underline-offset-2 hover:text-ink" href={REPO}>
              Source on GitHub
            </a>{' '}
            ·{' '}
            <a className="underline decoration-line-strong underline-offset-2 hover:text-ink" href={`${REPO}/tree/main/original`}>
              Original Tableau/Excel version
            </a>
          </p>
        </div>
      </footer>
    </>
  )
}

export default function App() {
  const [state, setState] = useState<{ bundle: Bundle; ds: Dataset } | { error: string } | null>(null)
  useEffect(() => {
    loadBundle().then(
      (bundle) => setState({ bundle, ds: decode(bundle.sales) }),
      (e: unknown) => setState({ error: e instanceof Error ? e.message : String(e) }),
    )
  }, [])

  return (
    <ThemeProvider>
      {state == null ? (
        <div className="grid min-h-screen place-items-center" aria-busy="true">
          <div className="flex items-center gap-3 text-sm text-ink-2">
            <span className="size-4 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
            Loading 9,994 order lines…
          </div>
        </div>
      ) : 'error' in state ? (
        <div className="grid min-h-screen place-items-center p-6 text-center">
          <div>
            <p className="font-medium text-ink">The data could not be loaded.</p>
            <p className="mt-1 text-sm text-ink-2">{state.error}</p>
          </div>
        </div>
      ) : (
        <Dashboard bundle={state.bundle} ds={state.ds} />
      )}
    </ThemeProvider>
  )
}
