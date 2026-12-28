import { useEffect, useId, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { YEARS, type Dataset } from '../lib/data'
import { EMPTY_FILTERS, activeCount, type Filters } from '../lib/filters'

interface Option {
  value: string
  group?: string
}

function MultiSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'All',
}: {
  label: string
  options: Option[]
  value: string[]
  onChange: (v: string[]) => void
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [alignRight, setAlignRight] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const shown = useMemo(() => options.filter((o) => o.value.toLowerCase().includes(q.trim().toLowerCase())), [options, q])
  const groups = useMemo(() => {
    const m = new Map<string, Option[]>()
    for (const o of shown) {
      const g = o.group ?? ''
      if (!m.has(g)) m.set(g, [])
      m.get(g)!.push(o)
    }
    return [...m.entries()]
  }, [shown])

  const summary = value.length === 0 ? placeholder : value.length <= 2 ? value.join(', ') : `${value.length} selected`
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])

  return (
    <div ref={root} className="relative">
      <button
        ref={btn}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          const r = btn.current?.getBoundingClientRect()
          setAlignRight(!!r && r.left + 264 > window.innerWidth)
          setOpen((o) => !o)
        }}
        className={clsx(
          'flex h-9 max-w-[16rem] items-center gap-2 rounded-lg border px-3 text-[13px] transition-colors',
          value.length ? 'border-accent/40 bg-accent-wash text-ink' : 'border-line bg-surface text-ink hover:border-line-strong',
        )}
      >
        <span className="text-ink-2">{label}</span>
        <span className="truncate font-medium">{summary}</span>
        <svg
          aria-hidden
          width="12"
          height="12"
          viewBox="0 0 12 12"
          className={clsx('shrink-0 text-ink-3 transition-transform', open && 'rotate-180')}
        >
          <path d="M3 4.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={`${label} filter`}
          className={clsx(
            'absolute top-full z-40 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-1.5 shadow-pop',
            alignRight ? 'right-0' : 'left-0',
          )}
        >
          {options.length > 8 && (
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}…`}
              aria-label={`Search ${label}`}
              className="mb-1 h-8 w-full rounded-md border border-line bg-surface-2 px-2.5 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent"
            />
          )}
          <div className="thin-scroll max-h-72 overflow-auto">
            {groups.map(([g, opts]) => (
              <fieldset key={g || 'all'} className="py-0.5">
                {g && <legend className="px-2 pt-1.5 pb-0.5 text-[10.5px] font-semibold tracking-wider text-ink-3 uppercase">{g}</legend>}
                {opts.map((o) => (
                  <label
                    key={o.value}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] text-ink hover:bg-surface-2"
                  >
                    <input
                      type="checkbox"
                      checked={value.includes(o.value)}
                      onChange={() => toggle(o.value)}
                      className="size-3.5 accent-[var(--accent)]"
                    />
                    {o.value}
                  </label>
                ))}
              </fieldset>
            ))}
            {!shown.length && <div className="px-2 py-3 text-[13px] text-ink-3">No matches</div>}
          </div>
          <div className="mt-1 flex justify-between border-t border-line px-1 pt-1.5">
            <button type="button" className="rounded px-1.5 py-1 text-[12px] text-ink-2 hover:text-ink" onClick={() => onChange([])}>
              Clear
            </button>
            <button type="button" className="rounded px-1.5 py-1 text-[12px] font-medium text-accent-ink" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full border border-line bg-surface pr-1 pl-2.5 text-[12px] text-ink">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${label}`}
        className="grid size-4 place-items-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink"
      >
        <svg aria-hidden width="8" height="8" viewBox="0 0 8 8">
          <path d="M1 1l6 6M7 1L1 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
    </span>
  )
}

export function FilterBar({ ds, filters, onChange }: { ds: Dataset; filters: Filters; onChange: (f: Filters) => void }) {
  const f = filters
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => {
    const next = { ...f, [k]: v }
    // Keep children consistent with their parents.
    if (k === 'regions' && next.regions.length) {
      next.states = next.states.filter((s) => next.regions.includes(ds.dims.Region[ds.stateRegion[ds.dims.State.indexOf(s)]]))
    }
    if (k === 'categories' && next.categories.length) {
      next.subcats = next.subcats.filter((s) => next.categories.includes(ds.dims.Category[ds.subcatCategory[ds.dims.SubCategory.indexOf(s)]]))
    }
    onChange(next)
  }

  const regionOpts = ds.dims.Region.map((value) => ({ value }))
  const stateOpts = useMemo(
    () =>
      ds.dims.State.map((value, i) => ({ value, group: ds.dims.Region[ds.stateRegion[i]] }))
        .filter((o) => !f.regions.length || f.regions.includes(o.group))
        .sort((a, b) => a.group.localeCompare(b.group) || a.value.localeCompare(b.value)),
    [ds, f.regions],
  )
  const catOpts = ds.dims.Category.map((value) => ({ value }))
  const subOpts = useMemo(
    () =>
      ds.dims.SubCategory.map((value, i) => ({ value, group: ds.dims.Category[ds.subcatCategory[i]] }))
        .filter((o) => !f.categories.length || f.categories.includes(o.group))
        .sort((a, b) => a.group.localeCompare(b.group) || a.value.localeCompare(b.value)),
    [ds, f.categories],
  )

  const chips: { key: string; label: string; remove: () => void }[] = []
  f.years.forEach((y) =>
    chips.push({
      key: `y${y}`,
      label: String(y),
      remove: () =>
        set(
          'years',
          f.years.filter((x) => x !== y),
        ),
    }),
  )
  f.regions.forEach((v) =>
    chips.push({
      key: `r${v}`,
      label: v,
      remove: () =>
        set(
          'regions',
          f.regions.filter((x) => x !== v),
        ),
    }),
  )
  f.states.forEach((v) =>
    chips.push({
      key: `s${v}`,
      label: v,
      remove: () =>
        set(
          'states',
          f.states.filter((x) => x !== v),
        ),
    }),
  )
  f.categories.forEach((v) =>
    chips.push({
      key: `c${v}`,
      label: v,
      remove: () =>
        set(
          'categories',
          f.categories.filter((x) => x !== v),
        ),
    }),
  )
  f.subcats.forEach((v) =>
    chips.push({
      key: `sc${v}`,
      label: v,
      remove: () =>
        set(
          'subcats',
          f.subcats.filter((x) => x !== v),
        ),
    }),
  )
  f.segments.forEach((v) =>
    chips.push({
      key: `g${v}`,
      label: v,
      remove: () =>
        set(
          'segments',
          f.segments.filter((x) => x !== v),
        ),
    }),
  )

  return (
    <div className="flex flex-col gap-2.5">
      <div role="toolbar" aria-label="Filters" className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Year" className="flex h-9 items-center rounded-lg border border-line bg-surface p-0.5">
          <button
            type="button"
            aria-pressed={!f.years.length}
            onClick={() => set('years', [])}
            className={clsx(
              'h-full rounded-md px-2.5 text-[13px] font-medium transition-colors',
              !f.years.length ? 'bg-ink text-surface' : 'text-ink-2 hover:text-ink',
            )}
          >
            All years
          </button>
          {YEARS.map((y) => {
            const on = f.years.includes(y)
            return (
              <button
                key={y}
                type="button"
                aria-pressed={on}
                onClick={() => set('years', on ? f.years.filter((x) => x !== y) : [...f.years, y].sort())}
                className={clsx(
                  'tabular h-full rounded-md px-2.5 text-[13px] font-medium transition-colors',
                  on ? 'bg-ink text-surface' : 'text-ink-2 hover:text-ink',
                )}
              >
                {y}
              </button>
            )
          })}
        </div>
        <MultiSelect label="Region" options={regionOpts} value={f.regions} onChange={(v) => set('regions', v)} />
        <MultiSelect label="State" options={stateOpts} value={f.states} onChange={(v) => set('states', v)} />
        <MultiSelect label="Category" options={catOpts} value={f.categories} onChange={(v) => set('categories', v)} />
        <MultiSelect label="Sub-category" options={subOpts} value={f.subcats} onChange={(v) => set('subcats', v)} />
        <MultiSelect label="Segment" options={ds.dims.Segment.map((value) => ({ value }))} value={f.segments} onChange={(v) => set('segments', v)} />
        <button
          type="button"
          onClick={() => onChange(EMPTY_FILTERS)}
          disabled={!activeCount(f)}
          className="h-9 rounded-lg px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-surface hover:text-ink disabled:pointer-events-none disabled:opacity-40"
        >
          Reset
        </button>
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-live="polite">
          <span className="mr-0.5 text-[12px] text-ink-3">Filtered by</span>
          {chips.map((c) => (
            <Chip key={c.key} label={c.label} onRemove={c.remove} />
          ))}
        </div>
      )}
    </div>
  )
}
