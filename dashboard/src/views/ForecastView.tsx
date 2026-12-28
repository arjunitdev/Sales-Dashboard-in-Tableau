import { useMemo } from 'react'
import { Card, Key } from '../components/Card'
import { Chart } from '../components/Chart'
import { base, categoryAxis, tipHead, tipRow, valueAxis } from '../lib/chartBase'
import { MONTH_SHORT, money, moneyAxis, pct, signedPct } from '../lib/format'
import type { ViewProps } from './ctx'

const label = (m: string) => `${MONTH_SHORT[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`

export function ForecastView({ t, bundle }: ViewProps) {
  const { forecast, extras } = bundle
  const s = forecast.series
  const lastActual = s.reduce((k, p, i) => (p.actual != null ? i : k), -1)
  const total24 = extras.forecast_2024_total
  const growth = total24 / extras.actual_2023_total - 1
  const bt = forecast.backtest

  const option = useMemo(() => {
    const fc = s.map((p, i) => (i === lastActual ? p.actual : p.forecast))
    const lo = s.map((p) => p.lo)
    const span = s.map((p) => (p.lo != null && p.hi != null ? p.hi - p.lo : null))
    return {
      ...base(t),
      grid: { left: 52, right: 14, top: 26, bottom: 26 },
      tooltip: {
        ...base(t).tooltip,
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: t.axis, width: 1 } },
        formatter: (ps: { dataIndex: number }[]) => {
          const p = s[ps[0].dataIndex]
          let h = tipHead(label(p.month))
          if (p.actual != null) h += tipRow(t.s1, 'Actual sales', money(p.actual))
          if (p.forecast != null) {
            h += tipRow(t.s1, 'Forecast (median)', money(p.forecast), 'dash')
            if (p.lo != null && p.hi != null) h += tipRow(t.wash(t.s1, 0.35), '80% interval', `${money(p.lo)} – ${money(p.hi)}`, 'rect')
          }
          return h
        },
      },
      xAxis: categoryAxis(
        t,
        s.map((p) => p.month),
        {
          boundaryGap: false,
          axisLabel: { color: t.ink2, fontSize: 11, interval: 0, formatter: (v: string) => (v.endsWith('-01') ? v.slice(0, 4) : '') },
        },
      ),
      yAxis: valueAxis(t, moneyAxis, { splitNumber: 4 }),
      series: [
        // 80% band: invisible lower edge + stacked span filled with a light wash
        { type: 'line', data: lo, stack: 'band', symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
        {
          type: 'line',
          data: span,
          stack: 'band',
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: t.wash(t.s1, t.mode === 'light' ? 0.13 : 0.2) },
          silent: true,
        },
        {
          name: 'Actual',
          type: 'line',
          data: s.map((p) => p.actual),
          symbol: 'circle',
          symbolSize: 7,
          showSymbol: false,
          lineStyle: { width: 2, color: t.s1 },
          itemStyle: { color: t.s1, borderColor: t.surface, borderWidth: 2 },
        },
        {
          name: 'Forecast',
          type: 'line',
          data: fc,
          symbol: 'circle',
          symbolSize: 7,
          showSymbol: false,
          lineStyle: { width: 2, color: t.s1, type: [5, 4] },
          itemStyle: { color: t.s1, borderColor: t.surface, borderWidth: 2 },
          markLine: {
            silent: true,
            symbol: 'none',
            label: { show: true, formatter: '2024 forecast', position: 'end', color: t.ink2, fontSize: 11, distance: 6 },
            lineStyle: { color: t.axis, width: 1, type: 'solid' },
            data: [{ xAxis: s[lastActual + 1]?.month }],
          },
        },
      ],
    }
  }, [s, t, lastActual])

  return (
    <Card
      kind="model"
      title={`2024 forecast: ${money(total24)} in sales, ${signedPct(growth, 0)} on 2023`}
      subtitle={`Forecast — Holt-Winters ETS, backtest MAPE ${pct(bt.value / 100)} vs ${pct(bt.baseline_value / 100)} for ${bt.baseline}`}
      className="lg:col-span-7"
      table={{
        rows: s.filter((p) => p.forecast != null),
        columns: [
          { label: 'Month', get: (p) => label(p.month) },
          { label: 'Forecast', align: 'right', get: (p) => money(p.forecast ?? 0) },
          { label: '80% low', align: 'right', get: (p) => money(p.lo ?? 0) },
          { label: '80% high', align: 'right', get: (p) => money(p.hi ?? 0) },
        ],
      }}
      footer="Forecast is for the whole business; filters don't apply. Trained on 2020–2022, scored on 2023 (12 months), then refit on all 48 months. Roughly 1 month in 5 should land outside the band — plan on the trend, not on any single month."
    >
      <div className="flex flex-wrap gap-4 pb-1">
        <Key color={t.s1} label="Actual monthly sales" shape="line" />
        <Key color={t.s1} label="Forecast (median)" shape="dash" />
        <Key color={t.wash(t.s1, t.mode === 'light' ? 0.2 : 0.3)} label="80% prediction interval" shape="band" />
      </div>
      <Chart option={option} height={300} label="Line chart of monthly sales 2020–2023 with a dashed 2024 forecast and its 80% interval band" />
    </Card>
  )
}
