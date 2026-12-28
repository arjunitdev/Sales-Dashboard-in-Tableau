import { useMemo, type ReactNode } from 'react'
import clsx from 'clsx'
import { byCategory, byState, byYear, seasonality, sumWhere, totals } from '../lib/aggregate'
import { FIRST_YEAR } from '../lib/data'
import { MONTH_LONG, change, count, money, pct, signedPct } from '../lib/format'
import type { ViewProps } from './ctx'

interface Finding {
  key: string
  label: string
  value: string
  tone: 'good' | 'bad' | 'neutral'
  body: ReactNode
  live: boolean
}

const B = ({ children }: { children: ReactNode }) => <b className="font-semibold text-ink">{children}</b>

export function computeFindings({ ds, idx, idxAllYears, years }: ViewProps): Finding[] {
  const out: Finding[] = []
  const all = totals(ds, idx)
  if (!all.lines) return out
  const yearly = byYear(ds, idxAllYears)
  const first = years[0]
  const last = years[years.length - 1]

  // 1 — growth vs margin
  {
    const a = yearly[first - FIRST_YEAR]
    const b = yearly[last - FIRST_YEAR]
    const prev = last > FIRST_YEAR ? yearly[last - 1 - FIRST_YEAR] : null
    if (years.length >= 2 && a.sales > 0) {
      const g = b.sales / a.sales - 1
      out.push({
        key: 'growth',
        label: `Sales ${first}→${last}`,
        value: signedPct(g, 0),
        tone: g >= 0 ? 'good' : 'bad',
        live: true,
        body: prev ? (
          <>
            {b.margin < prev.margin ? 'But the' : 'The'} {last} margin was <B>{pct(b.margin)}</B> vs <B>{pct(prev.margin)}</B> in {last - 1}: profit{' '}
            {change(b.profit, prev.profit)} on sales {change(b.sales, prev.sales)}.
          </>
        ) : null,
      })
    } else if (prev && prev.sales > 0) {
      const g = b.sales / prev.sales - 1
      out.push({
        key: 'growth',
        label: `Sales ${last} vs ${last - 1}`,
        value: signedPct(g, 0),
        tone: g >= 0 ? 'good' : 'bad',
        live: true,
        body: (
          <>
            Margin <B>{pct(b.margin)}</B> vs <B>{pct(prev.margin)}</B> in {last - 1}; profit {change(b.profit, prev.profit)}.
          </>
        ),
      })
    }
  }

  // 2 — deep discounts
  {
    // discounts are stored as float32, so compare whole percent points
    const deep = sumWhere(ds, idx, (i) => Math.round(ds.discount[i] * 100) > 20)
    const undiscountedLosses = sumWhere(ds, idx, (i) => ds.discount[i] === 0 && ds.profit[i] < 0).lines
    if (deep.lines) {
      out.push({
        key: 'discount',
        label: 'Discounts above 20%',
        value: money(deep.profit),
        tone: deep.profit < 0 ? 'bad' : 'neutral',
        live: true,
        body: (
          <>
            on <B>{pct(deep.sales / all.sales)}</B> of sales.{' '}
            {undiscountedLosses === 0
              ? 'No undiscounted line lost money — discount policy is the #1 profit lever.'
              : `${count(undiscountedLosses)} undiscounted lines lost money.`}
          </>
        ),
      })
    }
  }

  // 3 — loss-making states
  {
    const st = byState(ds, idx)
    const losers = st.filter((s) => s.profit < 0).sort((a, b) => a.profit - b.profit)
    if (st.length > 1) {
      const lossSum = losers.reduce((a, s) => a + s.profit, 0)
      const share = losers.reduce((a, s) => a + s.sales, 0) / all.sales
      out.push({
        key: 'states',
        label: 'States running at a loss',
        value: `${losers.length} of ${st.length}`,
        tone: losers.length ? 'bad' : 'good',
        live: true,
        body: losers.length ? (
          <>
            <B>{pct(share)}</B> of sales, <B>{money(lossSum)}</B> profit. {losers[0].name} loses most ({money(losers[0].profit)}).
          </>
        ) : (
          'Every state in the selection is profitable.'
        ),
      })
    }
  }

  // 4 — weakest category
  {
    const cats = byCategory(ds, idx).sort((a, b) => a.margin - b.margin)
    if (cats.length >= 2) {
      const low = cats[0]
      const rest = cats.slice(1)
      const restMargin = rest.reduce((a, c) => a + c.profit, 0) / rest.reduce((a, c) => a + c.sales, 0)
      out.push({
        key: 'category',
        label: `${low.name} margin`,
        value: pct(low.margin),
        tone: low.margin < all.margin ? 'bad' : 'neutral',
        live: true,
        body: (
          <>
            on <B>{pct(low.sales / all.sales, 0)}</B> of sales, vs <B>{pct(restMargin)}</B> for {rest.map((c) => c.name).join(' and ')}.
          </>
        ),
      })
    }
  }

  // 5 — Q4 concentration
  {
    const s = seasonality(ds, idx, years.length)
    const q4 = s[9].share + s[10].share + s[11].share
    const peak = [...s].sort((a, b) => b.index - a.index)[0]
    out.push({
      key: 'q4',
      label: 'Sales landing in Q4',
      value: pct(q4, 0),
      tone: 'neutral',
      live: true,
      body: (
        <>
          {MONTH_LONG[peak.month]} is the peak month at <B>{(peak.index / 100).toFixed(1)}×</B> an average month.
        </>
      ),
    })
  }

  // 6 — growth from order frequency, not basket size
  {
    const a = yearly[first - FIRST_YEAR]
    const b = yearly[last - FIRST_YEAR]
    if (years.length >= 2 && a.customers && b.customers && a.orders) {
      const fa = a.orders / a.customers
      const fb = b.orders / b.customers
      out.push({
        key: 'frequency',
        label: `Orders per customer, ${last}`,
        value: fb.toFixed(2),
        tone: fb >= fa ? 'good' : 'bad',
        live: true,
        body: (
          <>
            vs <B>{fa.toFixed(2)}</B> in {first}, while average order value went <B>{money(a.aov)}</B> → <B>{money(b.aov)}</B>
            {fb > fa && b.aov < a.aov ? ': growth comes from repeat buying, not bigger baskets.' : '.'}
          </>
        ),
      })
    }
  }
  return out
}

export function Findings(props: ViewProps) {
  const items = useMemo(() => computeFindings(props), [props])
  return (
    <section aria-labelledby="findings-h" className="fade-in rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="findings-h" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
          Key findings
        </h2>
        <span className="text-[11.5px] text-ink-3">Recomputed live for the current filters</span>
      </div>
      {items.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((f) => (
            <li key={f.key} className="rounded-xl border border-line bg-surface-2 p-4">
              <div className="flex items-center gap-2 text-[12px] font-medium text-ink-2">
                <span
                  aria-hidden
                  className={clsx('size-1.5 rounded-full', f.tone === 'bad' ? 'bg-neg' : f.tone === 'good' ? 'bg-good' : 'bg-ink-3')}
                />
                {f.label}
                {!f.live && <span className="rounded-full border border-line px-1.5 text-[10.5px]">model</span>}
              </div>
              <div className="mt-1.5 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-ink">{f.value}</div>
              {f.body && <p className="mt-1 text-[13px] leading-snug text-ink-2">{f.body}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-2">No sales in this selection.</p>
      )}
    </section>
  )
}
