// 표지 이미지에서 대표 색 뽑기
// 표지를 /api/cover로 받아(CORS 허용) 작게 그린 다음, 픽셀 색을 묶어서 가장 많은 색을 고름
// 흰 여백·검은 글씨처럼 너무 밝거나 어두운 픽셀은 덜 치고, 채도 있는 색에 가중치
// 한 번 뽑은 색은 localStorage에 계속 저장
import { useEffect, useState } from 'react'
import { API_BASE } from '../api/base.js'

const CACHE = 'readmap:cover-color:'
const SIZE = 32

function readCache(id) {
  try {
    return localStorage.getItem(CACHE + id)
  } catch {
    return null
  }
}

function writeCache(id, color) {
  try {
    localStorage.setItem(CACHE + id, color)
  } catch {
    /* 저장 못 해도 이번엔 씀 */
  }
}

const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

export function dominantColor(data) {
  const buckets = new Map()
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]]
    if (a < 128) continue
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const light = (max + min) / 2 / 255
    const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255))
    // 너무 밝거나(여백) 너무 어두운(글씨) 픽셀은 거의 무시, 채도 높을수록 가중
    const weight = (light > 0.92 || light < 0.08 ? 0.05 : 1) * (0.3 + sat)
    const key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4) // 채널당 16단계로 묶음
    const bucket = buckets.get(key) || { w: 0, r: 0, g: 0, b: 0 }
    bucket.w += weight
    bucket.r += r * weight
    bucket.g += g * weight
    bucket.b += b * weight
    buckets.set(key, bucket)
  }
  let best = null
  for (const bucket of buckets.values()) if (!best || bucket.w > best.w) best = bucket
  if (!best || best.w === 0) return null
  return hex(best.r / best.w, best.g / best.w, best.b / best.w)
}

export function getCoverColor(id, cover) {
  const cached = readCache(id)
  if (cached) return Promise.resolve(cached)
  if (!cover) return Promise.resolve(null)

  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = SIZE
        canvas.height = SIZE
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(img, 0, 0, SIZE, SIZE)
        const color = dominantColor(ctx.getImageData(0, 0, SIZE, SIZE).data)
        if (color) writeCache(id, color)
        resolve(color)
      } catch {
        resolve(null) // CORS 등으로 픽셀을 못 읽으면 기본 색
      }
    }
    img.onerror = () => resolve(null)
    img.src = `${API_BASE}/api/cover?url=${encodeURIComponent(cover)}` // 서버가 대신 받으니 http 주소 그대로 써도 됨 (앱에선 서버 주소를 붙여야 함)
  })
}

// 책 목록 → { [id]: 대표 색 }. 표지가 없거나 실패하면 빠짐 (책의 기본 색을 씀)
export function useCoverColors(books) {
  const [colors, setColors] = useState(() => {
    const init = {}
    for (const b of books) {
      const c = readCache(b.id)
      if (c) init[b.id] = c
    }
    return init
  })
  const key = books.map((b) => b.id + (b.cover ? '+' : '')).join(',')

  useEffect(() => {
    let alive = true
    for (const b of books) {
      if (!b.cover) continue
      getCoverColor(b.id, b.cover).then((c) => {
        if (alive && c) setColors((prev) => (prev[b.id] === c ? prev : { ...prev, [b.id]: c }))
      })
    }
    return () => {
      alive = false
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return colors
}
