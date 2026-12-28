import { useMemo } from 'react'
import { Card, Key } from '../components/Card'
import { Chart } from '../components/Chart'
import { seasonality } from '../lib/aggregate'
import { barRadius, base, categoryAxis, refLine, tipHead, tipRow, valueAxis } from '../lib/chartBase'
import { MONTH_LONG, MONTH_SHORT, list, money, pct } from '../lib/format'
import type { ViewProps } from './ctx'

export function SeasonalityView({ ds, idx, years, t }: ViewProps) {
  const months = useMemo(() => seasonality(ds, idx, years.length), [ds, idx, years.length])
  const hasData = months.some((m) => m.sales > 0)

  const title = useMemo(() => {
    if (!hasData) return 'No sales in this selection'
    const top = [...months].sort((a, b) => b.index - a.index).slice(0, 3)
    const low = [...months].sort((a, b) => a.index - b.index)[0]
    const share = top.reduce((a, m) => a + m.share, 0)
    const names = [...top].sort((a, b) => a.month - b.month).map((m) => MONTH_SHORT[m.month])
    return `${list(names)} bring ${pct(share, 0)} of sales; ${MONTH_LONG[low.month]} is the quiet month (index ${Math.round(low.index)})`
  }, [months, hasData])

  const option = useMemo(
    () => ({
      ...base(t),
      grid: { left: 36, right: 10, top: 18, bottom: 24 },
      tooltip: {
        ...base(t).tooltip,
        trigger: 'item',
        formatter: (p: { dataIndex: number }) => {
          const m = months[p.dataIndex]
          return (
            tipHead(MONTH_LONG[m.month]) +
            tipRow(m.index >= 100 ? t.s1 : t.muted, 'index (avg month = 100)', String(Math.round(m.index)), 'rect') +
            tipRow(null, 'avg sales in this month', money(m.sales)) +
            tipRow(null, 'share of sales', pct(m.share))
          )
        },
      },
      xAxis: categoryAxis(
        t,
        MONTH_SHORT.map((m) => m[0]),
        { axisLabel: { color: t.ink2, fontSize: 11, interval: 0 } },
      ),
      yAxis: valueAxis(t, (v: number) => String(v), { splitNumber: 3 }),
      series: [
        {
          type: 'bar',
          barWidth: '58%',
          barMaxWidth: 18,
          data: months.map((m) => ({
            value: +m.index.toFixed(1),
            itemStyle: { color: m.index >= 100 ? t.s1 : t.muted, borderRadius: barRadius(false, false) },
          })),
          emphasis: { itemStyle: { opacity: 0.85 } },
          markLine: {
            silent: true,
            symbol: 'none',
            data: [
              { yAxis: 100, lineStyle: refLine(t), label: { formatter: 'Avg = 100', position: 'insideStartTop', color: t.ink2, fontSize: 10.5 } },
            ],
          },
        },
      ],
    }),
    [months, t],
  )

  return (
    <Card
      title={title}
      subtitle="Seasonality index by calendar month · average month = 100"
      className="lg:col-span-4"
      table={{
        rows: months,
        columns: [
          { label: 'Month', get: (m) => MONTH_LONG[m.month] },
          { label: 'Index', align: 'right', get: (m) => Math.round(m.index) },
          { label: 'Avg sales', align: 'right', get: (m) => money(m.sales) },
          { label: 'Share', align: 'right', get: (m) => pct(m.share) },
        ],
      }}
    >
      <div className="flex gap-4 pb-1">
        <Key color={t.s1} label="Above average" />
        <Key color={t.muted} label="Below average" />
      </div>
      <Chart option={option} height={354} label="Column chart of the monthly seasonality index" />
    </Card>
  )
}
