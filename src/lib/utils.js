// 문자열 → 고정 숫자 (책별 색/모양 고정용)
export function hash(str) {
  let h = 2166136261
  for (const c of String(str)) {
    h ^= c.codePointAt(0)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export const PALETTE = ['#c8553d', '#2f6690', '#3a7d44', '#8e5572', '#d4a017', '#5b5f97', '#e07a5f', '#264653']

// 나의 색 고르기용 파스텔 팔레트 (앱 테마가 됨)
export const USER_PALETTE = [
  '#f4f1ec', '#efe3d6', '#fde2e4', '#f8c8dc', '#ffb3a7', '#ffd3a5', '#fff4c2',
  '#dff5b8', '#cfe3cc', '#d4f3e6', '#d3e6fa', '#a9d2f7', '#e6dcfa', '#c6b8e0', '#c9aca4',
]

export function colorFromId(id) {
  return PALETTE[hash(id) % PALETTE.length]
}

// 정보나루 기간 조건용: 오늘 기준 days일 전 ~ 어제 ({ startDt: '2026-11-17', endDt: '2026-11-24' })
// 오늘 대출은 아직 집계 전일 수 있어서 어제까지로 끊음
export function recentRange(days) {
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const day = 24 * 60 * 60 * 1000
  return { startDt: ymd(new Date(Date.now() - days * day)), endDt: ymd(new Date(Date.now() - day)) }
}

// Date/ISO → 'YYYY-MM-DD' (기기 시간대 기준, 날짜 입력칸·캘린더용)
export function toDay(value = new Date()) {
  const d = new Date(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 'YYYY-MM-DD' → 그날 정오 ISO (시간대 바뀌어도 날짜가 안 밀리게)
export function dayToIso(day) {
  return new Date(`${day}T12:00:00`).toISOString()
}

// 'YYYY-MM-DD' + n일 → 'YYYY-MM-DD'
export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

// 오늘부터 그날까지 며칠 남았나 (지났으면 음수)
export function daysUntil(day) {
  return Math.round((new Date(`${day}T12:00:00`) - new Date(`${toDay()}T12:00:00`)) / 86400000)
}

// 반납 예정일 → 'D-3' / 'D-day' / '연체 2일'
export function dueLabel(day) {
  const n = daysUntil(day)
  return n > 0 ? `D-${n}` : n === 0 ? 'D-day' : `연체 ${-n}일`
}

export function formatDate(iso) {
  const d = new Date(iso)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}.${mm}.${dd}`
}

// SVG → PNG 다운로드
export async function exportSvgAsPng(svg, filename) {
  const { width, height } = svg.viewBox.baseVal
  const clone = svg.cloneNode(true)
  clone.setAttribute('width', width)
  clone.setAttribute('height', height)

  const xml = new XMLSerializer().serializeToString(clone)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
  const img = new Image()
  await new Promise((resolve, reject) => {
    img.onload = resolve
    img.onerror = reject
    img.src = url
  })

  const scale = 3
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = height * scale
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  URL.revokeObjectURL(url)

  const a = document.createElement('a')
  a.download = filename
  a.href = canvas.toDataURL('image/png')
  a.click()
}

// 표지 주소 http → https (아이폰 앱은 http 이미지를 막아서 엑박, 표지 서버들은 https도 됨)
export const secureUrl = (url) => (url ? url.replace(/^http:\/\//, 'https://') : url)
