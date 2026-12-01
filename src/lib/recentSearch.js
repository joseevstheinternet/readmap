// 최근 검색어: 이 기기에만 저장 (서버로 안 보냄). 최근 것이 앞, 같은 검색어는 하나만, 10개까지
// 항목: { q, by } — by는 'title' | 'keyword'
export const RECENT_KEY = 'readmap:recent-searches'
const MAX = 10

export function loadRecent() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY)) || []
  } catch {
    return []
  }
}

function save(list) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } catch {
    // 저장 공간이 막혀 있으면 그냥 안 남김
  }
  return list
}

export const addRecent = (q, by) => save([{ q, by }, ...loadRecent().filter((r) => !(r.q === q && r.by === by))].slice(0, MAX))
export const removeRecent = (q, by) => save(loadRecent().filter((r) => !(r.q === q && r.by === by)))
export const clearRecent = () => save([])
