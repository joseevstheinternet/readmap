// 나의 색 → 앱 테마
// 라이트: 내 색이 배경, 글자는 먹색 / 다크: 배경은 어두운 회색, 글자·선이 내 색
// 진한 색을 골라도 배경·글자로 쓸 땐 밝게 보정해서 읽기 쉽게 함
import { useEffect, useState } from 'react'
import { useReading } from '../store/reading.jsx'
import { findPalette } from './palettes.js'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

const INK = '#1d1b19'
const DARK_BG = '#1f1f21'
const DEFAULT_COLOR = '#efe9df'
const MIN_LUMINANCE = 0.6 // 이보다 어두우면 흰색을 섞어 밝힘

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

// a와 b를 t 비율로 섞음 (t=0이면 a, 1이면 b)
export function mix(a, b, t) {
  const [x, y] = [hexToRgb(a), hexToRgb(b)]
  return rgbToHex(x.map((v, i) => v + (y[i] - v) * t))
}

// 상대 휘도 (0 검정 ~ 1 흰색)
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// 배경(라이트)·글자(다크)로 쓸 밝은 톤
export function lightTone(hex) {
  let tone = hex
  for (let t = 0.05; luminance(tone) < MIN_LUMINANCE && t <= 0.95; t += 0.05) tone = mix(hex, '#ffffff', t)
  return tone
}

const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

// 포인트 색: 세트에서 고른 색이면 그 색의 글자색, 직접 입력한 색이면 먹색
// 배경과 대비가 약하면 색감은 두고 먹색을 조금씩 섞어 진하게 (배경 대비 3.5 이상, 흰 글씨 대비 4.5 이상)
// 포인트 위 글씨는 대비가 더 큰 쪽 (먹색 / 흰색)
function pointFrom(color, paletteId, bg) {
  const c = (color || '').toLowerCase()
  const entry = findPalette(paletteId, color).colors.find((x) => x.bg.toLowerCase() === c)
  if (!entry) return { point: INK, onPoint: '#ffffff' }
  const point = boost(entry.text, bg, INK, 3.5)
  const onPoint = contrast(point, '#ffffff') >= contrast(point, INK) ? '#ffffff' : INK
  return { point, onPoint }
}

// 대비가 target보다 약하면 to 쪽으로 조금씩 섞음
function boost(color, against, to, target) {
  let out = color
  for (let t = 0.05; t <= 0.9 && contrast(out, against) < target; t += 0.05) out = mix(color, to, t)
  return out
}

export function themeFromColor(color, dark, paletteId) {
  const tone = lightTone(/^#[0-9a-f]{6}$/i.test(color || '') ? color : DEFAULT_COLOR)
  if (dark) {
    // 세트에서 고른 어두운 색이면 다크 모드 배경·글자를 그 세트 쌍 그대로 (글자는 읽힐 만큼만 밝힘)
    const c = (color || '').toLowerCase()
    const entry = findPalette(paletteId, color).colors.find((x) => x.bg.toLowerCase() === c)
    if (entry && luminance(entry.bg) < 0.12) {
      const bg = entry.bg
      const ink = boost(entry.text, bg, '#ffffff', 7)
      const point = boost(entry.text, bg, '#ffffff', 3.5)
      const paper = mix(bg, ink, 0.06)
      return { bg, paper, ink, muted: mix(ink, bg, 0.42), line: mix(ink, bg, 0.78), point, onPoint: contrast(point, bg) >= contrast(point, '#ffffff') ? bg : '#ffffff' }
    }
    const paper = mix(DARK_BG, tone, 0.06)
    return { bg: DARK_BG, paper, ink: tone, muted: mix(tone, DARK_BG, 0.42), line: mix(tone, DARK_BG, 0.78), point: tone, onPoint: paper }
  }
  return { bg: tone, paper: mix(tone, '#ffffff', 0.55), ink: INK, muted: mix(INK, tone, 0.45), line: mix(INK, tone, 0.8), ...pointFrom(color, paletteId, tone) }
}

function useSystemDark() {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const onChange = (e) => setDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return dark
}

// mode: 'light' | 'dark' | 'auto'
export function useTheme() {
  const { state } = useReading()
  const systemDark = useSystemDark()
  const dark = state.mode === 'dark' || (state.mode !== 'light' && systemDark)
  return { dark, ...themeFromColor(state.color, dark, state.palette) }
}

// 계산한 테마를 CSS 변수로 문서에 적용
export function useApplyTheme() {
  const theme = useTheme()
  useEffect(() => {
    const root = document.documentElement
    for (const key of ['bg', 'paper', 'ink', 'muted', 'line', 'point']) root.style.setProperty(`--${key}`, theme[key])
    root.style.setProperty('--on-point', theme.onPoint)
    root.dataset.mode = theme.dark ? 'dark' : 'light'
    root.style.colorScheme = theme.dark ? 'dark' : 'light'
  }, [theme.bg, theme.paper, theme.ink, theme.muted, theme.line, theme.point, theme.onPoint, theme.dark])
  // 아이폰 상태바 글자색: 앱 배경이 어두우면 흰 글자 (시스템 다크 모드가 아니라 앱 모드 기준)
  useEffect(() => {
    if (Capacitor.getPlatform() === 'ios') StatusBar.setStyle({ style: theme.dark ? Style.Dark : Style.Light }).catch(() => {})
  }, [theme.dark])
  return theme
}
