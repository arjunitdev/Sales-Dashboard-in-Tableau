import { useMemo } from 'react'
import { Card, Key } from '../components/Card'
import { Chart } from '../components/Chart'
import { bySubcat, sumSales } from '../lib/aggregate'
import { barRadius, base, padMin, categoryAxis, tipHead, tipRow, valueAxis } from '../lib/chartBase'
import { list, money, moneyAxis, pct } from '../lib/format'
import { toggle, type ViewProps } from './ctx'

export function SubcatView({ ds, idx, t, filters, setFilters }: ViewProps) {
  const rows = useMemo(() => {
    const total = sumSales(ds, idx)
    return bySubcat(ds, idx)
      .map((r) => ({ ...r, share: total ? r.sales / total : 0, category: ds.dims.Category[ds.subcatCategory[r.key]] }))
      .sort((a, b) => a.profit - b.profit)
  }, [ds, idx])

  const title = useMemo(() => {
    if (!rows.length) return 'No sales in this selection'
    const losers = rows.filter((r) => r.profit < 0)
    const best = rows[rows.length - 1]
    if (!losers.length) return `Every sub-category is profitable; ${best.name} earns the most (${money(best.profit)})`
    const names = losers.slice(0, 3).map((r) => r.name)
    const more = losers.length > 3 ? ` and ${losers.length - 3} more` : ''
    const lossSum = losers.reduce((a, r) => a + r.profit, 0)
    return `${more ? names.join(', ') + more : list(names)} lose ${money(Math.abs(lossSum))}; ${best.name} earn${best.name.endsWith('s') ? '' : 's'} the most (${money(best.profit)})`
  }, [rows])

  const option = useMemo(
    () => ({
      ...base(t),
      grid: { left: 92, right: 56, top: 4, bottom: 24 },
      tooltip: {
        ...base(t).tooltip,
        trigger: 'item',
        formatter: (p: { dataIndex: number }) => {
          const r = rows[p.dataIndex]
          return (
            tipHead(`${r.name} · ${r.category}`) +
            tipRow(r.profit < 0 ? t.neg : t.s1, 'Profit', money(r.profit), 'rect') +
            tipRow(null, 'Margin', pct(r.margin)) +
            tipRow(null, 'Sales', `${money(r.sales)} (${pct(r.share)} of total)`) +
            tipRow(null, 'Avg discount (sales-weighted)', pct(r.discountW))
          )
        },
      },
      xAxis: valueAxis(t, moneyAxis, {
        splitNumber: 4,
        axisLabel: { color: t.ink2, fontSize: 11, formatter: moneyAxis, showMinLabel: false },
        // leave room for the value label at the end of the longest loss bar
        min: (v: { min: number; max: number }) => (v.min < 0 ? padMin(v.min, v.max, 0.14) : 0),
      }),
      yAxis: categoryAxis(
        t,
        rows.map((r) => r.name),
        {
          axisLine: { show: false },
          axisLabel: { color: t.ink2, fontSize: 11.5 },
        },
      ),
      series: [
        {
          type: 'bar',
          barWidth: 14,
          barMinHeight: 2,
          data: rows.map((r) => ({
            value: +r.profit.toFixed(2),
            itemStyle: {
              color: r.profit < 0 ? t.neg : t.s1,
              borderRadius: barRadius(true, r.profit < 0),
              opacity: filters.subcats.length && !filters.subcats.includes(r.name) ? 0.35 : 1,
            },
            label: {
              show: true,
              position: r.profit < 0 ? 'left' : 'right',
              formatter: () => money(r.profit),
              color: t.ink2,
              fontSize: 11,
            },
          })),
          emphasis: { itemStyle: { opacity: 0.85 } },
          markLine: {
            silent: true,
            symbol: 'none',
            label: { show: false },
            lineStyle: { color: t.axis, width: 1, type: 'solid' },
            data: [{ xAxis: 0 }],
          },
        },
      ],
    }),
    [rows, t, filters.subcats],
  )

  return (
    <Card
      title={title}
      subtitle="Profit by sub-category, USD · margin and sales share in tooltip · click a bar to filter"
      className="lg:col-span-6"
      table={{
        rows: [...rows].reverse(),
        columns: [
          { label: 'Sub-category', get: (r) => r.name },
          { label: 'Category', get: (r) => r.category },
          { label: 'Sales', align: 'right', get: (r) => money(r.sales) },
          { label: 'Profit', align: 'right', get: (r) => money(r.profit) },
          { label: 'Margin', align: 'right', get: (r) => pct(r.margin) },
        ],
      }}
    >
      <div className="flex gap-4 pb-1">
        <Key color={t.s1} label="Profit" />
        <Key color={t.neg} label="Loss" />
      </div>
      <Chart
        option={option}
        height={Math.max(160, rows.length * 22 + 36)}
        label="Horizontal bar chart of profit by sub-category, sorted"
        onClick={(p) => setFilters({ ...filters, subcats: toggle(filters.subcats, p.name) })}
      />
    </Card>
  )
}
