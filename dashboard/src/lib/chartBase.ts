import type { VizTokens } from './theme'
import { esc } from './format'

export const FONT = "'Inter Variable', system-ui, -apple-system, 'Segoe UI', sans-serif"

export function base(t: VizTokens) {
  return {
    animation: !t.reducedMotion,
    animationDuration: 450,
    animationDurationUpdate: 350,
    animationEasing: 'cubicOut' as const,
    textStyle: { fontFamily: FONT, color: t.ink2, fontSize: 11 },
    tooltip: tooltip(t),
    aria: { enabled: false },
  }
}

export function tooltip(t: VizTokens) {
  return {
    confine: true,
    appendTo: 'body',
    backgroundColor: t.surface,
    borderColor: t.border,
    borderWidth: 1,
    padding: [8, 10],
    textStyle: { color: t.ink, fontFamily: FONT, fontSize: 12 },
    extraCssText: `border-radius:10px;box-shadow:${t.mode === 'light' ? '0 10px 30px -10px rgba(0,0,0,.25)' : '0 10px 30px -6px rgba(0,0,0,.8)'};`,
  }
}

export function valueAxis(t: VizTokens, fmt: (v: number) => string, extra: Record<string, unknown> = {}) {
  return {
    type: 'value',
    axisLabel: { color: t.ink2, fontSize: 11, formatter: fmt, fontFamily: FONT },
    splitLine: { lineStyle: { color: t.grid, width: 1 } },
    axisLine: { show: false },
    axisTick: { show: false },
    ...extra,
  }
}

export function categoryAxis(t: VizTokens, data: string[], extra: Record<string, unknown> = {}) {
  return {
    type: 'category',
    data,
    axisLabel: { color: t.ink2, fontSize: 11, fontFamily: FONT },
    axisLine: { lineStyle: { color: t.axis, width: 1 } },
    axisTick: { show: false },
    splitLine: { show: false },
    ...extra,
  }
}

/** A tooltip header line (category / date). */
export const tipHead = (s: string) => `<div style="font-size:11px;opacity:.7;margin-bottom:4px;font-weight:500">${esc(s)}</div>`

/** One tooltip row: value first (strong), series name after; a short line key. */
export function tipRow(color: string | null, label: string, value: string, key: 'line' | 'dash' | 'rect' = 'line') {
  const k =
    color == null
      ? '<span style="display:inline-block;width:12px"></span>'
      : key === 'rect'
        ? `<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${color}"></span>`
        : `<span style="display:inline-block;width:12px;height:0;border-top:2px ${key === 'dash' ? 'dashed' : 'solid'} ${color}"></span>`
  return `<div style="display:flex;align-items:center;gap:8px;line-height:1.55">${k}<b style="font-weight:600;font-variant-numeric:tabular-nums">${esc(value)}</b><span style="opacity:.7">${esc(label)}</span></div>`
}

/** Rounded data-end for bars: 4px on the far end, square at the baseline. */
export const barRadius = (horizontal: boolean, negative: boolean): [number, number, number, number] =>
  horizontal ? (negative ? [4, 0, 0, 4] : [0, 4, 4, 0]) : negative ? [0, 0, 4, 4] : [4, 4, 0, 0]

/** Dashed reference line style (1.5px, secondary ink). */
export const refLine = (t: VizTokens) => ({ color: t.ref, width: 1.5, type: [6, 4] as number[] })

/** A rounded axis minimum that leaves `frac` of the range free below the data. */
export function padMin(min: number, max: number, frac: number): number {
  const r = max - min || Math.abs(min) || 1
  const step = Math.pow(10, Math.floor(Math.log10(r))) / 2
  return Math.floor((min - r * frac) / step) * step
}
