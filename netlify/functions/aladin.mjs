// prod: 브라우저 → /api/aladin?isbn=... → 이 함수 → 알라딘 ItemLookUp
// 알라딘 응답을 그대로 넘김 (dev의 Vite 프록시와 같은 모양). TTB 키는 ALADIN_TTB_KEY 환경변수에만 둠
export default async (req) => {
  const isbn = new URL(req.url).searchParams.get('isbn') || ''
  if (!/^\d{10}(\d{3})?$/.test(isbn)) {
    return new Response(JSON.stringify({ error: 'isbn 형식 오류' }), { status: 400 })
  }

  const params = new URLSearchParams({
    ttbkey: process.env.ALADIN_TTB_KEY || '',
    itemIdType: isbn.length === 13 ? 'ISBN13' : 'ISBN',
    ItemId: isbn,
    output: 'js',
    Version: '20131101',
  })
  const res = await fetch(`http://www.aladin.co.kr/ttb/api/ItemLookUp.aspx?${params}`)

  const headers = { 'content-type': 'application/json; charset=utf-8' }
  // 쪽수는 잘 안 바뀌니 CDN에 30일 캐시
  if (res.ok) headers['netlify-cdn-cache-control'] = 'public, durable, s-maxage=2592000'
  return new Response(await res.text(), { status: res.status, headers })
}

export const config = { path: '/api/aladin' }
