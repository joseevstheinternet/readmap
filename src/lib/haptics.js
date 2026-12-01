// 진동 피드백. 앱에서만, 웹에선 아무것도 안 함
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

const native = Capacitor.isNativePlatform()
const safe = (fn) => (native ? fn().catch(() => {}) : undefined)

export const haptic = {
  tap: () => safe(() => Haptics.impact({ style: ImpactStyle.Light })), // 별, 탭 칸 넘어갈 때
  tick: () => safe(() => Haptics.selectionChanged()),
  success: () => safe(() => Haptics.notification({ type: NotificationType.Success })), // 완독, 바코드 인식
}
