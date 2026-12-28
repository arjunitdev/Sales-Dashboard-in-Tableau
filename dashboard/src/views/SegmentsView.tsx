import { useMemo } from 'react'
import { Card, Key } from '../components/Card'
import { Chart } from '../components/Chart'
import { barRadius, base, categoryAxis, tipHead, tipRow, valueAxis } from '../lib/chartBase'
import { count, esc, money, pct } from '../lib/format'
import type { ViewProps } from './ctx'

export function SegmentsView({ t, bundle }: ViewProps) {
  const seg = bundle.segments
  const rows = useMemo(() => [...seg.segments].reverse(), [seg]) // first segment on top
  const atRisk = seg.segments.find((s) => s.name === 'At risk')
  const champs = seg.segments.find((s) => s.name === 'Champions')

  const option = useMemo(
    () => ({
      ...base(t),
      grid: { left: 104, right: 44, top: 4, bottom: 24 },
      tooltip: {
        ...base(t).tooltip,
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: t.wash(t.mode === 'light' ? '#000000' : '#ffffff', 0.04) } },
        formatter: (ps: { dataIndex: number }[]) => {
          const s = rows[ps[0].dataIndex]
          return (
            tipHead(`${s.name} · ${count(s.customers)} customers`) +
            tipRow(t.s1, 'of customers', pct(s.share_customers), 'rect') +
            tipRow(t.s2, 'of sales', pct(s.share_sales), 'rect') +
            tipRow(null, 'avg days since last order', count(s.avg_recency_days)) +
            tipRow(null, 'avg orders / sales per customer', `${s.avg_orders.toFixed(1)} / ${money(s.avg_sales)}`) +
            `<div style="opacity:.6;font-size:11px;margin-top:4px;max-width:240px;white-space:normal">Rule: ${esc(s.rule)}</div>`
          )
        },
      },
      xAxis: valueAxis(t, (v: number) => pct(v, 0), { max: 0.35, splitNumber: 4 }),
      yAxis: categoryAxis(
        t,
        rows.map((s) => s.name),
        { axisLine: { show: false }, axisLabel: { color: t.ink2, fontSize: 11.5 } },
      ),
      series: [
        {
          name: 'Share of customers',
          type: 'bar',
          barWidth: 9,
          barGap: '25%',
          data: rows.map((s) => s.share_customers),
          itemStyle: { color: t.s1, borderRadius: barRadius(true, false) },
        },
        {
          name: 'Share of sales',
          type: 'bar',
          barWidth: 9,
          data: rows.map((s) => s.share_sales),
          itemStyle: { color: t.s2, borderRadius: barRadius(true, false) },
          label: { show: true, position: 'right', formatter: (p: { value: number }) => pct(p.value, 0), color: t.ink2, fontSize: 11 },
        },
      ],
    }),
    [rows, t],
  )

  return (
    <Card
      kind="model"
      title={
        atRisk && champs
          ? `${count(atRisk.customers)} at-risk customers hold ${pct(atRisk.share_sales)} of sales — almost as much as the ${count(champs.customers)} Champions (${pct(champs.share_sales)})`
          : 'Customer segments (RFM)'
      }
      subtitle={`RFM segments as of ${seg.as_of} · share of all ${count(bundle.kpis.totals.customers)} customers vs share of sales`}
      className="lg:col-span-5"
      table={{
        rows: seg.segments,
        columns: [
          { label: 'Segment', get: (s) => s.name },
          { label: 'Customers', align: 'right', get: (s) => count(s.customers) },
          { label: '% customers', align: 'right', get: (s) => pct(s.share_customers) },
          { label: '% sales', align: 'right', get: (s) => pct(s.share_sales) },
          { label: 'Avg recency (days)', align: 'right', get: (s) => count(s.avg_recency_days) },
        ],
      }}
    >
      <div className="flex gap-4 pb-1">
        <Key color={t.s1} label="Share of customers" />
        <Key color={t.s2} label="Share of sales" />
      </div>
      <Chart option={option} height={250} label="Grouped bar chart of share of customers and share of sales for each RFM segment" />

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
        <div>
          <div className="text-[12px] text-ink-2">Top 20% of customers</div>
          <div className="mt-0.5 text-xl font-semibold tracking-tight text-ink">{pct(seg.pareto.top20_share_sales)}</div>
          <div className="text-[11.5px] text-ink-3">of sales · top 10% = {pct(seg.pareto.top10_share_sales)}</div>
        </div>
        <div>
          <div className="text-[12px] text-ink-2">Repeat customers</div>
          <div className="mt-0.5 text-xl font-semibold tracking-tight text-ink">{pct(bundle.extras.repeat_customer_share)}</div>
          <div className="text-[11.5px] text-ink-3">ordered more than once</div>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-[12px] font-medium text-ink-2">Cohort retention — ordered again the next year</div>
        <ul className="space-y-2">
          {seg.cohorts.map((c) => (
            <li key={c.cohort} className="grid grid-cols-[3.2rem_1fr_7.5rem] items-center gap-3 text-[12px]">
              <span className="tabular font-medium text-ink">{c.cohort}</span>
              <span className="h-2 overflow-hidden rounded-full" style={{ background: t.wash(t.s1, 0.15) }} aria-hidden>
                {c.retained_next_year != null && (
                  <span className="block h-full rounded-full" style={{ width: `${c.retained_next_year * 100}%`, background: t.s1 }} />
                )}
              </span>
              <span className="tabular text-right text-ink-2">
                <b className="font-semibold text-ink">{c.retained_next_year != null ? pct(c.retained_next_year, 0) : 'n/a'}</b> of{' '}
                {count(c.customers)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11.5px] text-ink-3">
          New customers fell {seg.cohorts.map((c) => count(c.customers)).join(' → ')} (2020–2023): growth now depends on retention. 2023 has no next
          year yet; small cohorts are noisy.
        </p>
      </div>
    </Card>
  )
}
