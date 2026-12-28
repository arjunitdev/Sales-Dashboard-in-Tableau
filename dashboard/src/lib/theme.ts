import { createContext, useContext } from 'react'

export type Mode = 'light' | 'dark'
export type ThemePref = Mode | 'system'

/** Chart tokens per mode — values from the dataviz reference palette. */
export interface VizTokens {
  mode: Mode
  surface: string
  ink: string
  ink2: string
  ink3: string
  grid: string
  axis: string
  border: string
  s1: string
  s2: string
  s3: string
  /** warm pole of the diverging pair, used for losses */
  neg: string
  /** de-emphasis grey for context marks */
  muted: string
  /** reference-line ink (secondary text colour) */
  ref: string
  /** diverging ramp, red (negative) -> grey midpoint -> blue (positive), 7 steps */
  diverging: string[]
  /** sequential blue ramp, light -> dark */
  sequential: string[]
  wash: (hex: string, alpha: number) => string
  reducedMotion: boolean
}

const wash = (hex: string, a: number) => {
  const h = hex.replace('#', '')
  const n = parseInt(h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

export function tokens(mode: Mode, reducedMotion: boolean): VizTokens {
  return mode === 'light'
    ? {
        mode,
        surface: '#ffffff',
        ink: '#191919',
        ink2: '#666666',
        ink3: '#8a8a8a',
        grid: '#ececec',
        axis: '#c2c2c2',
        border: 'rgba(11,11,11,0.10)',
        s1: '#257de0',
        s2: '#f47230',
        s3: '#00b894',
        neg: '#ec4647',
        muted: '#cfcfcf',
        ref: '#666666',
        diverging: ['#b42a2b', '#ec4647', '#f6a7a7', '#efefef', '#9dc8f7', '#338ced', '#1757ac'],
        sequential: ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'],
        wash,
        reducedMotion,
      }
    : {
        mode,
        surface: '#141414',
        ink: '#efefef',
        ink2: '#9c9c9c',
        ink3: '#7a7a7a',
        grid: '#262626',
        axis: '#474747',
        border: 'rgba(255,255,255,0.10)',
        s1: '#338ced',
        s2: '#e76624',
        s3: '#00a888',
        neg: '#eb6263',
        muted: '#4a4a4a',
        ref: '#9c9c9c',
        diverging: ['#f28b8c', '#d24f50', '#7a3535', '#383838', '#1f4f8a', '#2f7fd6', '#84b9f3'],
        sequential: ['#1c2a3d', '#173f6e', '#1b5aa3', '#2370cd', '#338ced', '#6aabf1', '#b6d5f8'],
        wash,
        reducedMotion,
      }
}

export interface ThemeCtx {
  pref: ThemePref
  mode: Mode
  setPref: (p: ThemePref) => void
  viz: VizTokens
}

export const ThemeContext = createContext<ThemeCtx | null>(null)

export function useTheme(): ThemeCtx {
  const t = useContext(ThemeContext)
  if (!t) throw new Error('ThemeContext missing')
  return t
}

/** Relative luminance, to pick white or near-black text inside a coloured cell. */
export function textOn(fill: string): string {
  const m = fill.match(/^#([0-9a-f]{6})$/i)
  if (!m) return '#ffffff'
  const n = parseInt(m[1], 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
  // pick whichever ink has the higher WCAG contrast (white vs #0b0b0b, L≈0.0037)
  const white = 1.05 / (L + 0.05)
  const black = (L + 0.05) / 0.0537
  return black >= white ? '#0b0b0b' : '#ffffff'
}

/** Linear interpolation across a colour ramp; t in [0,1]. */
export function rampAt(ramp: string[], t: number): string {
  const x = Math.max(0, Math.min(1, t)) * (ramp.length - 1)
  const i = Math.min(ramp.length - 2, Math.floor(x))
  const f = x - i
  const a = parseInt(ramp[i].slice(1), 16)
  const b = parseInt(ramp[i + 1].slice(1), 16)
  const mix = (s: number) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f)
  return '#' + [16, 8, 0].map((s) => mix(s).toString(16).padStart(2, '0')).join('')
}
