// AI 검색: 브라우저 → /api/ai-search → 이 함수 → Claude API (+ 정보나루 MCP)
// 키는 서버 환경변수에만 둠
//   ANTHROPIC_API_KEY  Claude API 키
//   LIBRARY_MCP_URL    정보나루 MCP 서버 주소 (https://...)
//   LIBRARY_MCP_TOKEN  MCP 서버가 Bearer 토큰을 요구하면 설정 (선택)
// 개발 중에는 vite.config.js의 미들웨어가 이 함수를 그대로 불러서 씀

const MODEL = 'claude-sonnet-5-5'
const MAX_TURNS = 4 // pause_turn이면 이어서 요청하는 최대 횟수

const SYSTEM = `너는 한국 공공도서관 데이터로 책을 찾아 주는 사서야.
사용자가 원하는 책을 정보나루 도구로 실제로 검색해서, 실제로 존재하는 책만 추천해.
도구 결과에 없는 책이나 ISBN을 지어내지 마.

답은 반드시 아래 JSON 하나만 출력해. 앞뒤에 다른 글은 쓰지 마.
{
  "message": "추천을 한 문장으로 소개 (40자 이내)",
  "books": [
    { "isbn13": "13자리 ISBN", "title": "제목", "author": "저자", "reason": "이 책을 고른 이유 (40자 이내)" }
  ]
}
books는 최대 5권. 찾지 못했으면 books를 빈 배열로 두고 message에 이유를 써.`

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

// 응답 텍스트에서 JSON 부분만 꺼냄 (혹시 앞뒤에 글이 붙어도 동작하게)
function extractJson(text) {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST만 가능' }, 405)

  const { ANTHROPIC_API_KEY, LIBRARY_MCP_URL, LIBRARY_MCP_TOKEN } = process.env
  if (!ANTHROPIC_API_KEY || !LIBRARY_MCP_URL) {
    return json({ error: 'ANTHROPIC_API_KEY, LIBRARY_MCP_URL 환경변수가 필요해요' }, 500)
  }

  const { query } = await req.json().catch(() => ({}))
  if (!query || typeof query !== 'string' || query.length > 300) {
    return json({ error: '검색어를 300자 이내로 입력해 주세요' }, 400)
  }

  const messages = [{ role: 'user', content: query }]
  let data

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'mcp-client-2025-11-20',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2000,
        system: SYSTEM,
        messages,
        mcp_servers: [
          {
            type: 'url',
            url: LIBRARY_MCP_URL,
            name: 'data4library',
            ...(LIBRARY_MCP_TOKEN && { authorization_token: LIBRARY_MCP_TOKEN }),
          },
        ],
        tools: [{ type: 'mcp_toolset', mcp_server_name: 'data4library' }],
      }),
    })

    data = await res.json()
    if (!res.ok) return json({ error: data?.error?.message || `Claude API 오류 (${res.status})` }, 502)

    // 도구를 오래 쓰다 멈춘 경우: 받은 내용을 그대로 붙이고 이어서 요청
    if (data.stop_reason !== 'pause_turn') break
    messages.push({ role: 'assistant', content: data.content })
  }

  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')
  const result = extractJson(text)
  if (!result) return json({ error: 'AI 응답을 해석하지 못했어요. 다시 시도해 주세요.' }, 502)

  return json({
    message: String(result.message || ''),
    books: (Array.isArray(result.books) ? result.books : []).slice(0, 5),
  })
}

export const config = { path: '/api/ai-search' }
