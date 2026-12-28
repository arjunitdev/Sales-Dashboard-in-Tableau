import { useMemo } from 'react'
import { Card, Key } from '../components/Card'
import { Chart } from '../components/Chart'
import { byDiscount } from '../lib/aggregate'
import { base, refLine, tipHead, tipRow, valueAxis } from '../lib/chartBase'
import { count, money, pct } from '../lib/format'
import type { ViewProps } from './ctx'

export function DiscountView({ ds, idx, t, bundle }: ViewProps) {
  const levels = useMemo(() => byDiscount(ds, idx), [ds, idx])
  const be = bundle.discount.breakeven_discount // 0.254 (interpolated, data-science track)

  const over = useMemo(() => {
    const o = levels.filter((l) => l.level > 20)
    return { share: o.reduce((a, l) => a + l.share, 0), profit: o.reduce((a, l) => a + l.profit, 0) }
  }, [levels])

  const full = levels.find((l) => l.level === 0)
  const deep = useMemo(() => {
    const d = levels.filter((l) => l.level > 40)
    const s = d.reduce((a, l) => a + l.sales, 0)
    return s ? d.reduce((a, l) => a + l.profit, 0) / s : NaN
  }, [levels])
  const title = !levels.length
    ? 'No sales in this selection'
    : full && Number.isFinite(deep)
      ? `Margin falls from ${pct(full.margin)} at full price to ${pct(deep)} above 40% off`
      : over.share > 0
        ? `Discounts above 20% are ${pct(over.share)} of sales and ${over.profit < 0 ? 'lose' : 'earn'} ${money(Math.abs(over.profit))}`
        : 'No line in this selection is discounted above 20%'

  const option = useMemo(
    () => ({
      ...base(t),
      grid: { left: 48, right: 18, top: 28, bottom: 30 },
      tooltip: {
        ...base(t).tooltip,
        trigger: 'item',
        formatter: (p: { dataIndex: number }) => {
          const l = levels[p.dataIndex]
          return (
            tipHead(`${l.level}% discount`) +
            tipRow(l.margin < 0 ? t.neg : t.s1, 'Margin', pct(l.margin), 'rect') +
            tipRow(null, 'Profit', money(l.profit)) +
            tipRow(null, 'Sales', `${money(l.sales)} (${pct(l.share)} of selection)`) +
            tipRow(null, 'Lines losing money', `${count(l.lossLines)} of ${count(l.lines)}`)
          )
        },
      },
      xAxis: valueAxis(t, (v: number) => `${v}%`, {
        min: -4,
        max: 84,
        interval: 4,
        splitLine: { show: false },
        axisLine: { show: false },
        // ticks every 4 points so that 0, 20, 40… land on a tick; label only the multiples of 20
        axisLabel: { color: t.ink2, fontSize: 11, formatter: (v: number) => (v >= 0 && v <= 80 && v % 20 === 0 ? `${v}% off` : '') },
      }),
      yAxis: valueAxis(t, (v: number) => pct(v / 100, 0), { splitNumber: 4 }),
      series: [
        {
          type: 'bar',
          barWidth: 9,
          data: levels.map((l) => ({
            value: [l.level, +(l.margin * 100).toFixed(2)],
            itemStyle: { color: l.margin < 0 ? t.neg : t.s1, borderRadius: l.margin < 0 ? [0, 0, 4, 4] : [4, 4, 0, 0] },
          })),
          emphasis: { itemStyle: { opacity: 0.85 } },
          markLine: {
            silent: true,
            symbol: 'none',
            animation: false,
            data: [
              {
                xAxis: be * 100,
                lineStyle: refLine(t),
                label: {
                  formatter: `Break-even ≈ ${pct(be)}`,
                  position: 'end',
                  color: t.ink2,
                  fontSize: 11,
                  fontWeight: 500,
                },
              },
              { yAxis: 0, lineStyle: { color: t.axis, width: 1, type: 'solid' }, label: { show: false } },
            ],
          },
        },
      ],
    }),
    [levels, t, be],
  )

  return (
    <Card
      title={title}
      subtitle={`Profit margin at each discount level · break-even ≈ ${pct(be)} discount (data-science model, interpolated)`}
      className="lg:col-span-6"
      table={{
        rows: levels,
        columns: [
          { label: 'Discount', get: (l) => `${l.level}%` },
          { label: 'Lines', align: 'right', get: (l) => count(l.lines) },
          { label: 'Sales', align: 'right', get: (l) => money(l.sales) },
          { label: 'Share of sales', align: 'right', get: (l) => pct(l.share) },
          { label: 'Profit', align: 'right', get: (l) => money(l.profit) },
          { label: 'Margin', align: 'right', get: (l) => pct(l.margin) },
        ],
      }}
      footer="Descriptive, not causal: discounts are not randomly assigned. No lines sit between 20% and 30%, so the exact break-even point is not observed."
    >
      <div className="flex gap-4 pb-1">
        <Key color={t.s1} label="Positive margin" />
        <Key color={t.neg} label="Negative margin" />
        <Key color={t.ref} label="Break-even" shape="dash" />
      </div>
      <Chart option={option} height={300} label="Column chart of profit margin by discount level with the break-even discount marked" />
    </Card>
  )
}
