import { useState } from 'react'
import clsx from 'clsx'
import { monthLabel } from '../lib/format'

export interface Kpi {
  key: string
  label: string
  value: string
  /** exact value for the title tooltip / screen readers */
  exact: string
  delta: { text: string; up: boolean; good: boolean; vs: string } | null
  spark: { mi: number; v: number }[]
  /** months that belong to the comparison year, highlighted in the accent */
  highlightFrom: number
  fmt: (v: number) => string
}

function Sparkline({ data, highlightFrom, fmt, label }: { data: Kpi['spark']; highlightFrom: number; fmt: (v: number) => string; label: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 160
  const H = 36
  if (data.length < 2) return <div className="h-9" />
  const vals = data.map((d) => d.v)
  const min = Math.min(...vals, 0)
  const max = Math.max(...vals)
  const x = (i: number) => (i / (data.length - 1)) * (W - 4) + 2
  const y = (v: number) => H - 3 - ((v - min) / (max - min || 1)) * (H - 6)
  const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.v).toFixed(1)}`)
  const hi = Math.max(
    0,
    data.findIndex((d) => d.mi >= highlightFrom),
  )
  const zeroY = y(0)
  const h = hover == null ? null : data[hover]
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-9 w-full overflow-visible"
        role="img"
        aria-label={`${label}, monthly trend`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1))
          setHover(Math.max(0, Math.min(data.length - 1, i)))
        }}
        onPointerLeave={() => setHover(null)}
      >
        {min < 0 && <line x1={0} x2={W} y1={zeroY} y2={zeroY} stroke="var(--axis)" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
        <polyline
          points={pts.join(' ')}
          fill="none"
          stroke="var(--muted-mark)"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {hi > 0 || data[0].mi >= highlightFrom ? (
          <polyline
            points={pts.slice(hi).join(' ')}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {h && hover != null && (
          <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="var(--axis)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {h && hover != null && (
        <span
          className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent"
          style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.v) / H) * 100}%` }}
        />
      )}
      <div className="tabular mt-1 h-4 text-[11px] text-ink-3" aria-hidden>
        {h ? (
          <>
            <span className="font-semibold text-ink">{fmt(h.v)}</span> · {monthLabel(h.mi)}
          </>
        ) : (
          <>
            {monthLabel(data[0].mi)} – {monthLabel(data[data.length - 1].mi)}
          </>
        )}
      </div>
    </div>
  )
}

export function KpiRow({ kpis }: { kpis: Kpi[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {kpis.map((k, i) => (
        <div key={k.key} className={clsx('fade-in rounded-2xl border border-line bg-surface p-4 shadow-card', i === 0 && 'xl:col-span-1')}>
          <div className="text-[12.5px] font-medium text-ink-2">{k.label}</div>
          <div className="mt-1.5 text-[26px] leading-none font-semibold tracking-[-0.025em] text-ink" title={k.exact}>
            {k.value}
          </div>
          <div className="mt-2 min-h-5 text-[12px] leading-5">
            {k.delta ? (
              <span className={clsx('inline-flex flex-wrap items-center gap-x-1 font-medium', k.delta.good ? 'text-good' : 'text-bad')}>
                <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" className={clsx(!k.delta.up && 'rotate-180')}>
                  <path d="M5 1.5L9 7.5H1z" fill="currentColor" />
                </svg>
                <span className="sr-only">{k.delta.up ? 'Up' : 'Down'}</span>
                {k.delta.text}
                <span className="font-normal text-ink-3">{k.delta.vs}</span>
              </span>
            ) : (
              <span className="text-ink-3">No prior year in data</span>
            )}
          </div>
          <div className="mt-2">
            <Sparkline data={k.spark} highlightFrom={k.highlightFrom} fmt={k.fmt} label={k.label} />
          </div>
        </div>
      ))}
    </div>
  )
}
