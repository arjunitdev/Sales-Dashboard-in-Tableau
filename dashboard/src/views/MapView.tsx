import { useEffect, useMemo, useState } from 'react'
import { Card } from '../components/Card'
import { Chart } from '../components/Chart'
import { echarts } from '../lib/echarts'
import { byState, sumSales } from '../lib/aggregate'
import { base, tipHead, tipRow } from '../lib/chartBase'
import { list, money, pct } from '../lib/format'
import { rampAt } from '../lib/theme'
import { toggle, type ViewProps } from './ctx'

const MAP = 'us-states-albers'
let mapReady: Promise<void> | null = null
let mapLoaded = false

/** us-atlas ships states pre-projected to Albers USA (975×610 px, y down). */
export function loadMap(): Promise<void> {
  mapReady ??= Promise.all([import('us-atlas/states-albers-10m.json'), import('topojson-client')]).then(([topo, tc]) => {
    const t = (topo.default ?? topo) as unknown as Parameters<typeof tc.feature>[0]
    const fc = tc.feature(t, (t as unknown as { objects: { states: Parameters<typeof tc.feature>[1] } }).objects.states)
    echarts.registerMap(MAP, fc as unknown as Parameters<typeof echarts.registerMap>[1])
    mapLoaded = true
  })
  return mapReady
}

const LIMIT = 0.4 // colour scale clamps at ±40% margin

export function MapView({ ds, idx, t, filters, setFilters }: ViewProps) {
  const [ready, setReady] = useState(mapLoaded)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (mapLoaded) return
    loadMap().then(
      () => setReady(true),
      () => setFailed(true),
    )
  }, [])

  const states = useMemo(() => {
    const total = sumSales(ds, idx)
    return byState(ds, idx)
      .map((s) => ({ ...s, share: total ? s.sales / total : 0 }))
      .sort((a, b) => a.margin - b.margin)
  }, [ds, idx])

  const byProfit = [...states].sort((a, b) => a.profit - b.profit)
  const losers = byProfit.filter((s) => s.profit < 0)
  const best = byProfit[byProfit.length - 1]
  const title = !states.length
    ? 'No sales in this selection'
    : losers.length
      ? `${list(losers.slice(0, 3).map((s) => s.name))} lose the most (${money(losers.slice(0, 3).reduce((a, s) => a + s.profit, 0))}); ${best.name} earns the most (${money(best.profit)})`
      : `All ${states.length} states in this selection are profitable; ${best.name} earns the most (${money(best.profit)})`

  const option = useMemo(
    () => ({
      ...base(t),
      tooltip: {
        ...base(t).tooltip,
        trigger: 'item',
        formatter: (p: { name: string }) => {
          const s = states.find((x) => x.name === p.name)
          if (!s) return tipHead(p.name) + '<div style="opacity:.7">No sales in this selection</div>'
          return (
            tipHead(s.name) +
            tipRow(null, 'Margin', pct(s.margin)) +
            tipRow(null, 'Profit', money(s.profit)) +
            tipRow(null, 'Sales', `${money(s.sales)} (${pct(s.share)})`) +
            tipRow(null, 'Avg discount (sales-weighted)', pct(s.discountW))
          )
        },
      },
      visualMap: {
        type: 'continuous',
        min: -LIMIT,
        max: LIMIT,
        dimension: 0,
        seriesIndex: 0,
        calculable: false,
        realtime: false,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        itemWidth: 10,
        itemHeight: 220,
        text: ['+40% margin', '−40%'],
        textGap: 8,
        textStyle: { color: t.ink2, fontSize: 11 },
        inRange: { color: t.diverging },
      },
      series: [
        {
          type: 'map',
          map: MAP,
          // identity projection: coordinates are already Albers USA pixels
          projection: { project: (p: number[]) => p, unproject: (p: number[]) => p },
          roam: false,
          top: 6,
          bottom: 44,
          left: 0,
          right: 0,
          selectedMode: false,
          label: { show: false },
          itemStyle: { areaColor: t.mode === 'light' ? '#f3f3f3' : '#1f1f1f', borderColor: t.surface, borderWidth: 1 },
          emphasis: {
            label: { show: false },
            itemStyle: { areaColor: t.mode === 'light' ? '#e6e6e6' : '#2a2a2a', borderColor: t.ink, borderWidth: 1.5 },
          },
          data: states.map((s) => {
            const v = Math.max(-LIMIT, Math.min(LIMIT, s.margin))
            return {
              name: s.name,
              value: v,
              itemStyle: filters.states.length && !filters.states.includes(s.name) ? { opacity: 0.35 } : undefined,
              // keep the state's own colour on hover; the outline shows the focus
              emphasis: { itemStyle: { areaColor: rampAt(t.diverging, (v + LIMIT) / (2 * LIMIT)) } },
            }
          }),
        },
      ],
    }),
    [states, t, filters.states],
  )

  return (
    <Card
      title={title}
      subtitle="Profit margin by state · red = loss, blue = profit, grey = no sales · click a state to filter"
      className="lg:col-span-8"
      table={{
        rows: states,
        columns: [
          { label: 'State', get: (s) => s.name },
          { label: 'Sales', align: 'right', get: (s) => money(s.sales) },
          { label: 'Profit', align: 'right', get: (s) => money(s.profit) },
          { label: 'Margin', align: 'right', get: (s) => pct(s.margin) },
          { label: 'Avg discount', align: 'right', get: (s) => pct(s.discountW) },
        ],
      }}
      footer="Colour clamps at ±40% margin; exact values in the tooltip and table."
    >
      {failed ? (
        <p className="py-16 text-center text-sm text-ink-2">The map could not load. Use the table view for state figures.</p>
      ) : ready ? (
        <div className="aspect-[1.55] max-h-[420px] w-full">
          <Chart
            option={option}
            height="100%"
            label="Choropleth map of the United States coloured by profit margin"
            onClick={(p) => ds.dims.State.includes(p.name) && setFilters({ ...filters, states: toggle(filters.states, p.name) })}
          />
        </div>
      ) : (
        <div className="aspect-[1.55] max-h-[420px] w-full animate-pulse rounded-xl bg-surface-2" aria-hidden />
      )}
    </Card>
  )
}
