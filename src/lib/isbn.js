// 바코드 숫자 → ISBN-13 (책이 아니거나 검증 숫자가 틀리면 null)
// 책 바코드(EAN-13)는 978/979로 시작. 10자리 ISBN은 13자리로 바꿈
const sum13 = (s) => [...s].reduce((t, d, i) => t + Number(d) * (i % 2 ? 3 : 1), 0)
const check13 = (first12) => String((10 - (sum13(first12) % 10)) % 10)

export function toIsbn13(raw) {
  const s = String(raw || '').replace(/[^0-9Xx]/g, '').toUpperCase()
  if (/^97[89]\d{10}$/.test(s)) return check13(s.slice(0, 12)) === s[12] ? s : null
  if (/^\d{9}[\dX]$/.test(s)) {
    const total = [...s].reduce((t, d, i) => t + (d === 'X' ? 10 : Number(d)) * (10 - i), 0)
    if (total % 11) return null
    const base = `978${s.slice(0, 9)}`
    return base + check13(base)
  }
  return null
}
