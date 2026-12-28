import { useMemo } from 'react'
import { Card } from '../components/Card'
import { byProduct, totals } from '../lib/aggregate'
import { money, pct } from '../lib/format'
import type { ViewProps } from './ctx'

interface Row {
  name: string
  sub: string
  sales: number
  profit: number
  margin: number
}

function ProductTable({ rows, scale, kind, caption }: { rows: Row[]; scale: number; kind: 'top' | 'bottom'; caption: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between">
        <h4 className="text-[13px] font-semibold text-ink">{kind === 'top' ? 'Top 10 by profit' : 'Bottom 10 by profit'}</h4>
      </div>
      <div className="thin-scroll overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[520px] border-collapse text-[12.5px]">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-2 text-ink-2">
            <tr>
              <th scope="col" className="w-7 border-b border-line py-2 pl-3 text-left font-medium">
                #
              </th>
              <th scope="col" className="border-b border-line px-2 py-2 text-left font-medium">
                Product
              </th>
              <th scope="col" className="border-b border-line px-2 py-2 text-right font-medium">
                Sales
              </th>
              <th scope="col" className="w-[30%] border-b border-line px-2 py-2 text-left font-medium">
                Profit
              </th>
              <th scope="col" className="border-b border-line py-2 pr-3 pl-2 text-right font-medium">
                Margin
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name} className="border-b border-line last:border-0 hover:bg-surface-2">
                <td className="tabular py-1.5 pl-3 text-ink-3">{i + 1}</td>
                <td className="max-w-0 px-2 py-1.5">
                  <div className="truncate text-ink" title={r.name}>
                    {r.name}
                  </div>
                  <div className="text-[11px] text-ink-3">{r.sub}</div>
                </td>
                <td className="tabular px-2 py-1.5 text-right text-ink-2">{money(r.sales)}</td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 min-w-0 flex-1" aria-hidden>
                      <span
                        className="block h-full"
                        style={{
                          width: `${Math.max(2, (Math.abs(r.profit) / scale) * 100)}%`,
                          background: r.profit < 0 ? 'var(--neg)' : 'var(--s1)',
                          borderRadius: '0 3px 3px 0',
                        }}
                      />
                    </span>
                    <span className="tabular w-16 shrink-0 text-right font-medium text-ink">{money(r.profit)}</span>
                  </div>
                </td>
                <td className="tabular py-1.5 pr-3 pl-2 text-right text-ink-2">{pct(r.margin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function ProductsView({ ds, idx }: ViewProps) {
  const { top, bottom, topShare, bottomSum, losers, loserSum } = useMemo(() => {
    const all = byProduct(ds, idx).map((p) => ({
      name: p.name,
      // most frequent sub-category is the product's own
      sub: '',
      key: p.key,
      sales: p.sales,
      profit: p.profit,
      margin: p.margin,
    }))
    const sub = new Int16Array(ds.dims.ProductName.length).fill(-1)
    for (const i of idx) if (sub[ds.product[i]] < 0) sub[ds.product[i]] = ds.subcategory[i]
    for (const p of all) p.sub = ds.dims.SubCategory[sub[p.key]] ?? ''
    const sorted = [...all].sort((a, b) => b.profit - a.profit)
    const tot = totals(ds, idx).profit
    const top = sorted.slice(0, 10)
    const bottom = sorted
      .filter((p) => p.profit < 0)
      .slice(-10)
      .reverse()
    const losers = sorted.filter((p) => p.profit < 0)
    return {
      top,
      bottom,
      topShare: tot > 0 ? top.reduce((a, p) => a + p.profit, 0) / tot : NaN,
      bottomSum: bottom.reduce((a, p) => a + p.profit, 0),
      losers: losers.length,
      loserSum: losers.reduce((a, p) => a + p.profit, 0),
    }
  }, [ds, idx])

  const scale = Math.max(1, ...top.map((p) => Math.abs(p.profit)), ...bottom.map((p) => Math.abs(p.profit)))
  const title = !top.length
    ? 'No sales in this selection'
    : Number.isFinite(topShare)
      ? `The top 10 products earn ${pct(topShare)} of profit; ${losers} product${losers === 1 ? '' : 's'} lose ${money(Math.abs(loserSum))} combined`
      : `${losers} products lose ${money(Math.abs(loserSum))} combined`

  return (
    <Card
      title={title}
      subtitle={`Products ranked by profit in the selection, USD · bottom 10 lose ${money(Math.abs(bottomSum))} between them`}
      className="lg:col-span-12"
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <ProductTable rows={top} scale={scale} kind="top" caption="Top 10 products by profit" />
        {bottom.length ? (
          <ProductTable rows={bottom} scale={scale} kind="bottom" caption="Bottom 10 products by profit" />
        ) : (
          <div className="grid place-items-center rounded-lg border border-dashed border-line p-6 text-sm text-ink-2">
            No product loses money in this selection.
          </div>
        )}
      </div>
    </Card>
  )
}
