import { useMemo } from 'react'
import { Card } from '../components/Card'
import { Chart } from '../components/Chart'
import { regionYear, totals } from '../lib/aggregate'
import { base, categoryAxis, tipHead, tipRow } from '../lib/chartBase'
import { money, pct } from '../lib/format'
import { rampAt, textOn } from '../lib/theme'
import type { ViewProps } from './ctx'

const LIMIT = 0.25 // colour clamps at ±25% margin

export function HeatmapView({ ds, idx, years, t }: ViewProps) {
  const cells = useMemo(() => regionYear(ds, idx), [ds, idx])
  const regions = useMemo(() => {
    // regions present, ordered by overall margin (best on top)
    const present = [...new Set(cells.map((c) => c.region))]
    const m = present.map((r) => {
      const rows = cells.filter((c) => c.region === r)
      const s = rows.reduce((a, c) => a + c.sales, 0)
      const p = rows.reduce((a, c) => a + c.profit, 0)
      return { r, name: ds.dims.Region[r], margin: s ? p / s : 0, sales: s, profit: p }
    })
    return m.sort((a, b) => a.margin - b.margin)
  }, [cells, ds])

  const title = useMemo(() => {
    if (!regions.length) return 'No sales in this selection'
    const total = totals(ds, idx)
    const low = regions[0]
    let s =
      regions.length > 1
        ? `${low.name} trails at a ${pct(low.margin)} margin vs ${pct(total.margin)} overall`
        : `${low.name}: ${pct(low.margin)} margin`
    const last = years[years.length - 1]
    if (years.length >= 2) {
      const prev = years[years.length - 2]
      let worst: { name: string; drop: number; from: number; to: number } | null = null
      for (const r of regions) {
        const a = cells.find((c) => c.region === r.r && c.year === prev)
        const b = cells.find((c) => c.region === r.r && c.year === last)
        if (!a || !b) continue
        const drop = b.margin - a.margin
        if (!worst || drop < worst.drop) worst = { name: r.name, drop, from: a.margin, to: b.margin }
      }
      if (worst && worst.drop < -0.03)
        s += `; ${worst.name === low.name ? 'it' : worst.name} fell to ${pct(worst.to)} in ${last} from ${pct(worst.from)}`
    }
    return s
  }, [regions, cells, years, ds, idx])

  const yearsShown = useMemo(() => years.filter((y) => cells.some((c) => c.year === y)), [years, cells])

  const option = useMemo(
    () => ({
      ...base(t),
      grid: { left: 64, right: 8, top: 4, bottom: 26 },
      tooltip: {
        ...base(t).tooltip,
        trigger: 'item',
        formatter: (p: { data: { cell: (typeof cells)[number] } }) => {
          const c = p.data.cell
          return (
            tipHead(`${ds.dims.Region[c.region]} · ${c.year}`) +
            tipRow(null, 'Margin', pct(c.margin)) +
            tipRow(null, 'Profit', money(c.profit)) +
            tipRow(null, 'Sales', money(c.sales))
          )
        },
      },
      visualMap: { show: false, type: 'continuous', min: -LIMIT, max: LIMIT, dimension: 2, inRange: { color: t.diverging } },
      xAxis: categoryAxis(t, yearsShown.map(String), { axisLine: { show: false }, position: 'bottom' }),
      yAxis: categoryAxis(
        t,
        regions.map((r) => r.name),
        { axisLine: { show: false } },
      ),
      series: [
        {
          type: 'heatmap',
          data: cells
            .filter((c) => yearsShown.includes(c.year))
            .map((c) => {
              const fill = rampAt(t.diverging, (Math.max(-LIMIT, Math.min(LIMIT, c.margin)) + LIMIT) / (2 * LIMIT))
              return {
                value: [yearsShown.indexOf(c.year), regions.findIndex((r) => r.r === c.region), Math.max(-LIMIT, Math.min(LIMIT, c.margin))],
                cell: c,
                itemStyle: { borderColor: t.surface, borderWidth: 2, borderRadius: 6 },
                label: { show: true, formatter: pct(c.margin), color: textOn(fill), fontSize: 12, fontWeight: 600 },
              }
            }),
          emphasis: { itemStyle: { borderColor: t.ink, borderWidth: 1.5 } },
        },
      ],
    }),
    [cells, regions, yearsShown, t, ds],
  )

  return (
    <Card
      title={title}
      subtitle="Profit margin by region and year · red = below 0, blue = above; colour clamps at ±25%"
      className="lg:col-span-4"
      table={{
        rows: cells,
        columns: [
          { label: 'Region', get: (c) => ds.dims.Region[c.region] },
          { label: 'Year', get: (c) => c.year },
          { label: 'Sales', align: 'right', get: (c) => money(c.sales) },
          { label: 'Profit', align: 'right', get: (c) => money(c.profit) },
          { label: 'Margin', align: 'right', get: (c) => pct(c.margin) },
        ],
      }}
    >
      <Chart option={option} height={Math.max(150, regions.length * 62 + 30)} label="Heatmap of profit margin by region and year" />
    </Card>
  )
}
