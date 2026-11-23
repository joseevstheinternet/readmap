// 도서관 운영 상태 판단
// 정보나루 운영시간·휴관일은 자유 텍스트라 흔한 형식만 어림으로 해석함
// 예) hours: "평일 09:00~22:00, 주말 09:00~17:00" / closed: "매주 월요일, 법정공휴일", "둘째·넷째 월요일"
// 반환: { status: 'open' | 'soon' | 'closed' | 'dayoff' | 'unknown', label }

const DAYS = ['일', '월', '화', '수', '목', '금', '토']
const ORDINALS = { 첫: 1, 둘: 2, 셋: 3, 넷: 4, 다섯: 5 }
const SOON_MIN = 60 // 마감 1시간 전부터 '곧 마감'

const toMin = (h, m = 0) => Number(h) * 60 + Number(m)

// "09:00~18:00", "9시~18시", "09:00 - 18:00" → [[540, 1080], ...]
function parseRanges(text) {
  const re = /(\d{1,2})(?:[:시]\s*(\d{2})?\s*분?)?\s*[~\-–]\s*(\d{1,2})(?:[:시]\s*(\d{2})?)?/g
  const ranges = []
  for (const m of text.matchAll(re)) {
    const start = toMin(m[1], m[2] || 0)
    const end = toMin(m[3], m[4] || 0)
    if (start < end && end <= 24 * 60) ranges.push([start, end])
  }
  return ranges
}

// 오늘 요일에 해당하는 구간만 골라냄 (평일/주말/토/일 구분이 있을 때)
function rangesForToday(hours, day) {
  const parts = hours.split(/[,/;\n]|(?=\s(?:평일|주말|토요일|일요일|토|일)[\s:(])/).map((s) => s.trim()).filter(Boolean)
  const isWeekend = day === 0 || day === 6
  const matchesToday = (p) =>
    (p.includes('평일') && !isWeekend) ||
    (p.includes('주말') && isWeekend) ||
    new RegExp(`(^|[^가-힣])${DAYS[day]}(요일)?([^가-힣]|$)`).test(p)
  const mentionsDay = (p) => /평일|주말|[월화수목금토일]요일|(^|[^가-힣])[토일]([^가-힣]|$)/.test(p)

  const todays = parts.filter(matchesToday).flatMap(parseRanges)
  if (todays.length) return todays
  // 요일 언급 없는 구간(예: "자료실 09:00~18:00")은 매일 적용
  const general = parts.filter((p) => !mentionsDay(p)).flatMap(parseRanges)
  if (general.length) return general
  return parseRanges(hours).slice(0, 1)
}

// 오늘이 휴관일인지 ("매주 월요일", "둘째·넷째 월요일", "2, 4주 월요일")
function isDayOff(closed, now) {
  if (!closed) return false
  const day = DAYS[now.getDay()]
  const nth = Math.ceil(now.getDate() / 7)
  const isLast = now.getDate() + 7 > new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()

  // "2, 4주 월요일"처럼 쉼표가 항목 안에 있을 수 있어서, 요일·공휴일이 나올 때까지 이어 붙여 한 항목으로
  const parts = []
  let buf = ''
  for (const p of closed.split(/[,/;\n]/)) {
    buf += (buf ? ',' : '') + p
    if (/[월화수목금토일]요일|매주|공휴|[월화수목금토일]\s*$/.test(p)) {
      parts.push(buf)
      buf = ''
    }
  }
  if (buf) parts.push(buf)

  // "금요일"의 '일'을 일요일로 착각하지 않게 앞 글자가 한글이 아닐 때만 요일로 봄
  const dayRe = new RegExp(`(^|[^가-힣])${day}(요일)?`)
  for (const part of parts) {
    if (!dayRe.test(part)) continue
    const ords = [...part.matchAll(/(첫|둘|셋|넷|다섯)\s*째|(\d)\s*(?:번째|째|주)?/g)].map((m) => (m[1] ? ORDINALS[m[1]] : Number(m[2])))
    const last = /마지막/.test(part)
    if (ords.length === 0 && !last) return true // "매주 월요일", "월요일"
    if (ords.includes(nth) || (last && isLast)) return true
  }
  return false
}

export function getOpenStatus(hours = '', closed = '', now = new Date()) {
  if (isDayOff(closed, now)) return { status: 'dayoff', label: '오늘 휴관' }
  if (!hours) return { status: 'unknown', label: '시간 확인 필요' }

  const ranges = rangesForToday(hours, now.getDay())
  if (!ranges.length) return { status: 'unknown', label: '시간 확인 필요' }

  const cur = now.getHours() * 60 + now.getMinutes()
  const open = ranges.filter(([s, e]) => cur >= s && cur < e)
  if (!open.length) return { status: 'closed', label: '운영 종료' }
  const lastEnd = Math.max(...open.map(([, e]) => e))
  if (lastEnd - cur <= SOON_MIN) return { status: 'soon', label: '곧 마감' }
  return { status: 'open', label: '운영 중' }
}
