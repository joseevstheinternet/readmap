// 서버(Cloudflare D1)에 나의 독서 기록 저장
// 계정은 익명: 처음 켤 때 서버가 준 id + 토큰을 이 기기 localStorage에 보관
const ACCOUNT_KEY = 'readmap:account'
import { API_BASE } from './base.js'

export class SyncOff extends Error {} // 서버가 없는 환경 (vite dev, 예시 데이터 모드) → 동기화 안 함

export function getAccount() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_KEY))
  } catch {
    return null
  }
}

export function forgetAccount() {
  localStorage.removeItem(ACCOUNT_KEY)
}

async function request(path, { account, method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE}/api/me${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(account ? { authorization: `Bearer ${account.id}.${account.token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  // 함수 서버가 없으면 index.html이 오거나 503(no_database)이 옴
  if (res.status === 503 || !(res.headers.get('content-type') || '').includes('json')) throw new SyncOff()
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data.error || res.status), { status: res.status })
  return data
}

// 개발 모드(StrictMode)에선 effect가 두 번 돌아서 계정이 두 개 생길 수 있음 → 진행 중인 요청을 같이 씀
let registering = null
export function register() {
  registering ||= request('/register', { method: 'POST' })
    .then((account) => {
      saveAccount(account)
      return account
    })
    .finally(() => {
      registering = null
    })
  return registering
}

export function saveAccount(account) {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
}

export const fetchMe = (account) => request('', { account })
export const deleteMe = (account) => request('', { account, method: 'DELETE' })

// 기기 연결: 지금 기기에서 코드 만들기 / 다른 기기에서 코드 입력
export const createLinkCode = (account) => request('/link', { account, method: 'POST' })
export const claimLinkCode = (code) => request('/link/claim', { method: 'POST', body: { code } })
export const pushChanges = (account, changes) => request('/sync', { account, method: 'POST', body: changes })

// ── 바뀐 것 찾기 ──
// 서버에 올리는 모양: 설정 + 책/도서관을 id로 찾기 쉽게 (예시 기록은 이 기기에만 두고 안 올림)
export function toSyncable(state) {
  return {
    settings: { color: state.color, palette: state.palette, mode: state.mode, region: state.region },
    finished: Object.fromEntries(state.finished.map((f) => [f.id, f])),
    reading: state.reading,
    libraries: Object.fromEntries(state.libraries.map((l, position) => [l.code, { ...l, position }])),
    loans: Object.fromEntries((state.loans || []).map((l) => [l.id, l])),
    wishlist: Object.fromEntries((state.wishlist || []).map((w) => [w.id, w])),
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function diffMap(prev, next) {
  const upsert = Object.values(next).filter((v) => !same(v, prev[v.id ?? v.code]))
  const remove = Object.keys(prev).filter((k) => !(k in next))
  return upsert.length || remove.length ? { upsert, remove } : null
}

// prev → next 사이에 바뀐 것만. 없으면 null
export function diff(prev, next) {
  const changes = {}
  if (!same(prev.settings, next.settings)) changes.settings = next.settings
  for (const key of ['finished', 'reading', 'libraries', 'loans', 'wishlist']) {
    const d = diffMap(prev[key], next[key])
    if (d) changes[key] = d
  }
  return Object.keys(changes).length ? changes : null
}

export const EMPTY = { settings: {}, finished: {}, reading: {}, libraries: {}, loans: {}, wishlist: {} }
