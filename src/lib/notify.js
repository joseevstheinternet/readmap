// 반납일 알림 (앱에서만, 웹은 아무것도 안 함)
// 대출이 바뀔 때마다 예약된 알림을 전부 지우고 다시 잡음 → 연장·반납·삭제가 자동으로 반영됨
// 반납 전날 아침 9시, 반납일 아침 9시 두 번
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const HOUR = 9

// 알림 테스트 버튼 (나의 독서 맨 아래). 다시 확인할 땐 true
export const SHOW_ALERT_TEST = false

// 알림 id는 정수여야 해서 대출 id를 숫자로 바꿈. 끝자리 0 = 전날, 1 = 당일
function numId(text, slot) {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0
  return (Math.abs(h) % 100000000) * 10 + slot
}

const at = (ymd, dayOffset) => {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d + dayOffset, HOUR, 0, 0)
}

let running = Promise.resolve() // 연달아 바뀌어도 순서대로 처리

export function syncLoanAlerts(loans) {
  if (!Capacitor.isNativePlatform()) return
  running = running.then(() => reschedule(loans || [])).catch(() => {})
  return running
}

async function askPermission() {
  let perm = await LocalNotifications.checkPermissions()
  if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') perm = await LocalNotifications.requestPermissions()
  return perm.display === 'granted'
}

// 테스트용: 10초 뒤 알림 하나. 반납 알림과 id가 안 겹치게 1 고정
// 결과 문구를 돌려줌 (화면에 띄우기용)
export async function testAlert() {
  if (!Capacitor.isNativePlatform()) return '앱에서만 동작합니다.'
  if (!(await askPermission())) return '알림 권한이 꺼져 있습니다. 설정에서 켜 주세요.'
  await LocalNotifications.schedule({
    notifications: [{ id: 1, title: 'READMAP 반납 알림', body: '‘테스트 책’ 오늘 반납일입니다. 테스트 도서관', schedule: { at: new Date(Date.now() + 10_000), allowWhileIdle: true } }],
  })
  return '10초 뒤 알림이 옵니다. 홈 화면으로 나가서 기다려 보세요.'
}

async function reschedule(loans) {
  const pending = (await LocalNotifications.getPending()).notifications.filter((n) => n.id !== 1) // 테스트 알림은 남김
  if (pending.length) await LocalNotifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) })

  const now = Date.now()
  const list = []
  for (const l of loans) {
    if (l.returnedDate || !l.dueDate) continue
    const title = `‘${l.title}’`
    const plans = [
      [at(l.dueDate, -1), 0, `${title} 반납일이 내일입니다.`],
      [at(l.dueDate, 0), 1, `${title} 오늘 반납일입니다.`],
    ]
    for (const [when, slot, body] of plans) {
      if (when.getTime() <= now) continue
      list.push({ id: numId(l.id, slot), title: 'READMAP 반납 알림', body: `${body} ${l.libName || ''}`.trim(), schedule: { at: when, allowWhileIdle: true } })
    }
  }
  if (!list.length) return

  // 권한은 처음 알림 잡을 때 한 번 물어봄 (안드로이드 13 이상)
  if (!(await askPermission())) return
  await LocalNotifications.schedule({ notifications: list })
}
