// 한글 자동완성 맞추기
// - 초성만: 'ㅌㅌㅌ' → 탭탭탭, 텐트틴트
// - 치는 중인 마지막 글자: '토' → 톡파원(받침 아직 안 침), '톡' → 토고(받침이 다음 글자 첫소리)
// - 띄어쓰기는 무시하고, 제목 맨 앞이나 띄어 쓴 단어 앞에서부터 맞춤
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const BASE = 0xac00

const isSyllable = (ch) => ch >= '가' && ch <= '힣'
const isCho = (ch) => CHO.includes(ch)
const parts = (ch) => {
  const n = ch.charCodeAt(0) - BASE
  return { cho: Math.floor(n / 588), jung: Math.floor((n % 588) / 28), jong: n % 28 }
}
const choOf = (ch) => (isSyllable(ch) ? CHO[parts(ch).cho] : ch)

// 글자 하나 비교. last면 아직 치는 중일 수 있어서 느슨하게
function same(q, t, next, last) {
  if (q === t) return true
  if (isCho(q)) return choOf(t) === q
  if (!last || !isSyllable(q) || !isSyllable(t)) return false
  const a = parts(q)
  const b = parts(t)
  if (a.cho !== b.cho || a.jung !== b.jung) return false
  if (a.jong === 0) return true // '토' → 톡, 토, 통...
  // '톡' → '토'+'ㄱ..' : 받침이 다음 글자의 첫소리
  return b.jong === 0 && !!next && choOf(next) === JONG[a.jong]
}

function startsWith(t, q) {
  if (q.length > t.length) return false
  for (let i = 0; i < q.length; i++) if (!same(q[i], t[i], t[i + 1], i === q.length - 1)) return false
  return true
}

const squash = (s) => s.replace(/\s+/g, '').toLowerCase()

// 얼마나 잘 맞나: 0 = 제목 맨 앞부터, 1 = 중간 단어 앞부터, -1 = 안 맞음 (정렬용)
export function matchRank(text, query) {
  const q = squash(query)
  if (!q || !text) return -1
  const words = text.split(/\s+/)
  if (startsWith(squash(text), q)) return 0
  return words.slice(1).some((_, i) => startsWith(squash(words.slice(i + 1).join('')), q)) ? 1 : -1
}

export const matchesHangul = (text, query) => matchRank(text, query) >= 0

// 초성만 쳤는지 (이땐 서버 검색이 안 돼서 가진 목록에서만 찾음)
export const hasBareJamo = (s) => /[ㄱ-ㅎㅏ-ㅣ]/.test(s)
