// 브라우저 → /api/seoji?isbn=... → 이 함수 → 국립중앙도서관 ISBN 서지정보 (쪽수)
// 인증키는 Cloudflare 환경변수(NL_CERT_KEY)에만 둠
import { cached, json } from '../_shared.js'

export async function onRequestGet(ctx) {
  const { request, env } = ctx
  const isbn = new URL(request.url).searchParams.get('isbn') || ''
  if (!/^\d{10}(\d{3})?$/.test(isbn)) return json({ error: 'isbn 형식 오류' }, 400)

  const query = new URLSearchParams({
    cert_key: env.NL_CERT_KEY || '',
    result_style: 'json',
    page_no: '1',
    page_size: '1',
    isbn,
  })
  // 쪽수는 잘 안 바뀌니 30일
  return cached(request, ctx, 30 * 24 * 60 * 60, () => fetch(`https://www.nl.go.kr/seoji/SearchApi.do?${query}`))
}
