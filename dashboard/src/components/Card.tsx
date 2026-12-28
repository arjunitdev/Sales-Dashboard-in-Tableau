import { useId, useState, type ReactNode } from 'react'
import clsx from 'clsx'

export interface Column<T> {
  label: string
  get: (row: T) => ReactNode
  align?: 'left' | 'right'
  className?: string
}

export function DataTable<T>({ columns, rows, caption, maxHeight }: { columns: Column<T>[]; rows: T[]; caption: string; maxHeight?: number }) {
  return (
    <div className="thin-scroll overflow-auto rounded-lg border border-line" style={{ maxHeight }}>
      <table className="w-full border-collapse text-[12.5px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-[1] bg-surface-2">
          <tr>
            {columns.map((c) => (
              <th
                key={c.label}
                scope="col"
                className={clsx(
                  'border-b border-line px-3 py-2 font-medium whitespace-nowrap text-ink-2',
                  c.align === 'right' ? 'text-right' : 'text-left',
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-0 hover:bg-surface-2">
              {columns.map((c) => (
                <td key={c.label} className={clsx('px-3 py-1.5', c.align === 'right' ? 'tabular text-right' : 'text-left', c.className)}>
                  {c.get(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface CardProps<T> {
  title: ReactNode
  subtitle: ReactNode
  /** "live" = recomputed from the filtered rows; "model" = static model output */
  kind?: 'live' | 'model'
  className?: string
  children: ReactNode
  table?: { columns: Column<T>[]; rows: T[] }
  footer?: ReactNode
  /** extra controls next to the view toggle */
  actions?: ReactNode
  id?: string
}

export function Card<T>({ title, subtitle, kind = 'live', className, children, table, footer, actions, id }: CardProps<T>) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const hid = useId()
  return (
    <section
      id={id}
      aria-labelledby={hid}
      className={clsx('fade-in flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5', className)}
    >
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={hid} className="text-[15px] leading-snug font-semibold tracking-[-0.01em] text-balance text-ink">
            {title}
          </h3>
          <p className="mt-1 text-[12.5px] leading-snug text-ink-2">
            {subtitle}
            {kind === 'model' && (
              <span className="ml-1.5 inline-flex rounded-full border border-line px-1.5 py-px text-[10.5px] font-medium align-[1px]">
                Model output · not filtered
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {table && (
            <div role="group" aria-label="View as" className="flex rounded-lg border border-line bg-surface-2 p-0.5 text-[11.5px] font-medium">
              {(['chart', 'table'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={clsx(
                    'rounded-md px-2 py-1 capitalize transition-colors',
                    view === v ? 'bg-surface text-ink shadow-card' : 'text-ink-2 hover:text-ink',
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>
      <div className="min-w-0 flex-1">
        {view === 'table' && table ? (
          <DataTable columns={table.columns} rows={table.rows} caption={typeof title === 'string' ? title : 'Data table'} maxHeight={360} />
        ) : (
          children
        )}
      </div>
      {footer && <div className="mt-3 text-[11.5px] leading-relaxed text-ink-3">{footer}</div>}
    </section>
  )
}

/** Small legend key: rect for bars/areas, line for lines. */
export function Key({ color, label, shape = 'rect' }: { color: string; label: string; shape?: 'rect' | 'line' | 'dash' | 'band' }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-2">
      {shape === 'rect' && <span className="size-2.5 rounded-[3px]" style={{ background: color }} />}
      {shape === 'band' && <span className="h-2.5 w-4 rounded-[3px]" style={{ background: color }} />}
      {(shape === 'line' || shape === 'dash') && (
        <span className="w-4" style={{ borderTop: `2px ${shape === 'dash' ? 'dashed' : 'solid'} ${color}` }} />
      )}
      {label}
    </span>
  )
}

export function SectionHeading({ eyebrow, title, id }: { eyebrow: string; title: string; id?: string }) {
  return (
    <div id={id} className="col-span-full mt-6 mb-0.5 scroll-mt-24 first:mt-0">
      <div className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">{eyebrow}</div>
      <h2 className="mt-0.5 text-lg font-semibold tracking-[-0.015em] text-ink">{title}</h2>
    </div>
  )
}
