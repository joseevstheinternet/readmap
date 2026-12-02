// 지역별 강세 장르 계산 (서버 예약 작업 workers/region-cron, 앱 둘 다 씀)
// 그 지역 최근 30일 인기 대출 상위 100권의 KDC 대분류 비율 상위 3개
// 1위 장르가 DOMINANT_PCT% 이상이면 그 장르를 한 단계 세분한 상위 3개(sub)도 같이
// docs: 정보나루 doc 그대로 앞 6개 (앱에서 책 모양으로 바꿔 1~3위 표시)
export const REGION_CODES = ['11', '21', '22', '23', '24', '25', '26', '29', '31', '32', '33', '34', '35', '36', '37', '38', '39']
export const REGION_DAYS = 30
const DOMINANT_PCT = 50

function topN(counts, total, n = 3) {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, c]) => [name, Math.round((c / total) * 100)])
}

export function summarizeRegion(docs) {
  // class_nm 예: "문학 > 한국문학 > 소설"
  const paths = docs.map((doc) => (doc.class_nm || '').split('>').map((s) => s.trim()))
  const counts = {}
  for (const [genre] of paths) if (genre) counts[genre] = (counts[genre] || 0) + 1
  const top = topN(counts, paths.length || 1)

  let sub = null
  const [first] = top
  if (first && first[1] >= DOMINANT_PCT) {
    const subCounts = {}
    for (const [genre, detail] of paths) if (genre === first[0] && detail) subCounts[detail] = (subCounts[detail] || 0) + 1
    const items = topN(subCounts, counts[first[0]])
    if (items.length > 0) sub = { genre: first[0], items }
  }
  return { top, sub, docs: docs.slice(0, 6) }
}
