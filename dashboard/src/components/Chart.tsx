import { useEffect, useRef } from 'react'
import { echarts, type EOption } from '../lib/echarts'

type ECharts = ReturnType<typeof echarts.init>

interface Props {
  option: EOption
  /** CSS height of the plot, including the axis band (e.g. 280 or '100%'). */
  height: number | string
  /** Accessible name: describe what the chart shows. */
  label: string
  /** Charts in the same group share their crosshair/tooltip. */
  group?: string
  className?: string
  /** Click on a data item (e.g. to toggle a crossfilter). */
  onClick?: (p: { name: string; dataIndex: number; seriesIndex?: number }) => void
}

/**
 * Minimal typed ECharts wrapper: SVG renderer, ResizeObserver, option diffing by
 * replacement (notMerge) so filters and theme switches never leave stale series.
 */
export function Chart({ option, height, label, group, className, onClick }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<ECharts | null>(null)
  const click = useRef(onClick)
  click.current = onClick

  useEffect(() => {
    const node = el.current
    if (!node) return
    const c = echarts.init(node, null, { renderer: 'svg' })
    chart.current = c
    if (group) {
      c.group = group
      echarts.connect(group)
    }
    c.on('click', (p) => {
      const e = p as { name: string; dataIndex: number; seriesIndex?: number }
      click.current?.(e)
    })
    let frame = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => c.resize())
    })
    ro.observe(node)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      c.dispose()
      chart.current = null
    }
  }, [group])

  useEffect(() => {
    chart.current?.setOption(option, { notMerge: true, lazyUpdate: true })
  }, [option])

  return <div ref={el} role="img" aria-label={label} className={className} style={{ height, width: '100%' }} />
}
