import { useMemo } from 'react'
import { Card, Key } from '../components/Card'
import { Chart } from '../components/Chart'
import { byMonth } from '../lib/aggregate'
import { base, categoryAxis, tipHead, tipRow, valueAxis } from '../lib/chartBase'
import { MONTH_SHORT, money, moneyAxis, monthLabel, pct } from '../lib/format'
import { FIRST_YEAR } from '../lib/data'
import type { ViewProps } from './ctx'

export function TrendView({ ds, idx, years, t }: ViewProps) {
  const months = useMemo(() => {
    const all = byMonth(ds, idx)
    const keep = new Set(years)
    return all.map((m, mi) => ({ mi, ...m })).filter((m) => keep.has(FIRST_YEAR + Math.floor(m.mi / 12)))
  }, [ds, idx, years])

  const title = useMemo(() => {
    const peak = months.reduce((m, x) => (x.sales > m.sales ? x : m), months[0])
    if (!peak || peak.sales <= 0) return 'No sales in this selection'
    // in how many selected years does the best month fall in Sep–Dec?
    let lateYears = 0
    for (const y of years) {
      const ms = months.filter((m) => FIRST_YEAR + Math.floor(m.mi / 12) === y)
      const top = ms.reduce((a, x) => (x.sales > a.sales ? x : a), ms[0])
      if (top && top.sales > 0 && top.mi % 12 >= 8) lateYears++
    }
    const lead =
      years.length > 1 && lateYears === years.length
        ? 'Every year peaks in Sep–Dec'
        : years.length > 1
          ? `${lateYears} of ${years.length} years peak in Sep–Dec`
          : `${years[0]} peaked in ${MONTH_SHORT[peak.mi % 12]}`
    const tail = years.length > 1 ? `; the best month was ${monthLabel(peak.mi)} (${money(peak.sales)})` : ` (${money(peak.sales)})`
    return lead + tail
  }, [years, months])

  const cats = months.map((m) => monthLabel(m.mi))
  const short = months.length <= 12

  const q4Areas = useMemo(() => {
    const areas: [{ xAxis: string; itemStyle: object }, { xAxis: string }][] = []
    for (const m of months) {
      if (m.mi % 12 === 9) {
        const end = months.find((x) => x.mi === m.mi + 2)
        if (end)
          areas.push([
            { xAxis: monthLabel(m.mi), itemStyle: { color: t.wash(t.mode === 'light' ? '#000000' : '#ffffff', 0.035) } },
            { xAxis: monthLabel(end.mi) },
          ])
      }
    }
    return areas
  }, [months, t])

  const make = (key: 'sales' | 'profit', color: string, name: string) => ({
    ...base(t),
    grid: { left: 52, right: 14, top: 10, bottom: 26 },
    tooltip: {
      ...base(t).tooltip,
      trigger: 'axis',
      axisPointer: { type: 'line', lineStyle: { color: t.axis, width: 1 } },
      formatter: (ps: { dataIndex: number }[]) => {
        const m = months[ps[0].dataIndex]
        return (
          tipHead(monthLabel(m.mi)) +
          tipRow(t.s1, 'Sales', money(m.sales)) +
          tipRow(t.s3, 'Profit', money(m.profit)) +
          tipRow(null, 'Margin', pct(m.margin)) +
          tipRow(null, 'Orders', String(m.orders))
        )
      },
    },
    xAxis: categoryAxis(t, cats, {
      boundaryGap: false,
      axisLabel: {
        color: t.ink2,
        fontSize: 11,
        interval: 0,
        formatter: (_: string, i: number) => {
          const mi = months[i]?.mi ?? 0
          if (short) return i % 2 === 0 ? MONTH_SHORT[mi % 12] : ''
          return mi % 12 === 0 ? String(FIRST_YEAR + mi / 12) : ''
        },
      },
    }),
    yAxis: valueAxis(t, moneyAxis, { splitNumber: 3 }),
    series: [
      {
        name,
        type: 'line',
        data: months.map((m) => +m[key].toFixed(2)),
        symbol: 'circle',
        symbolSize: 7,
        showSymbol: false,
        smooth: 0.15,
        lineStyle: { width: 2, color, cap: 'round', join: 'round' },
        itemStyle: { color, borderColor: t.surface, borderWidth: 2 },
        areaStyle: { color: t.wash(color, 0.1) },
        emphasis: { focus: 'none', scale: true },
        markArea: { silent: true, data: q4Areas },
      },
    ],
  })

  const salesOpt = useMemo(() => make('sales', t.s1, 'Sales'), [months, t])
  const profitOpt = useMemo(() => make('profit', t.s3, 'Profit'), [months, t])

  return (
    <Card
      title={title}
      subtitle="Monthly sales and profit, USD · Q4 (Oct–Dec) shaded · hover either chart for both"
      className="lg:col-span-8"
      table={{
        rows: months,
        columns: [
          { label: 'Month', get: (m) => monthLabel(m.mi) },
          { label: 'Sales', align: 'right', get: (m) => money(m.sales) },
          { label: 'Profit', align: 'right', get: (m) => money(m.profit) },
          { label: 'Margin', align: 'right', get: (m) => pct(m.margin) },
          { label: 'Orders', align: 'right', get: (m) => m.orders },
        ],
      }}
    >
      <div className="flex items-center gap-4 pb-1">
        <Key color={t.s1} label="Sales" shape="line" />
      </div>
      <Chart option={salesOpt} height={190} group="trend" label="Line chart of monthly sales" />
      <div className="flex items-center gap-4 pt-2 pb-1">
        <Key color={t.s3} label="Profit" shape="line" />
      </div>
      <Chart option={profitOpt} height={150} group="trend" label="Line chart of monthly profit" />
    </Card>
  )
}
