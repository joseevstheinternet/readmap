// prod: 브라우저 → /api/seoji?isbn=... → 이 함수 → 국립중앙도서관 ISBN 서지정보 API
// 응답을 그대로 넘김 (dev의 Vite 프록시와 같은 모양). 인증키는 NL_CERT_KEY 환경변수에만 둠
export default async (req) => {
  const isbn = new URL(req.url).searchParams.get('isbn') || ''
  if (!/^\d{10}(\d{3})?$/.test(isbn)) {
    return new Response(JSON.stringify({ error: 'isbn 형식 오류' }), { status: 400 })
  }

  const params = new URLSearchParams({
    cert_key: process.env.NL_CERT_KEY || '',
    result_style: 'json',
    page_no: '1',
    page_size: '1',
    isbn,
  })
  const res = await fetch(`https://www.nl.go.kr/seoji/SearchApi.do?${params}`)

  const headers = { 'content-type': 'application/json; charset=utf-8' }
  // 쪽수는 잘 안 바뀌니 CDN에 30일 캐시
  if (res.ok) headers['netlify-cdn-cache-control'] = 'public, durable, s-maxage=2592000'
  return new Response(await res.text(), { status: res.status, headers })
}

export const config = { path: '/api/seoji' }
