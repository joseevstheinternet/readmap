// 앱 아이콘을 나의 색 세트 칩으로 바꾸기
// 안드로이드는 칩마다 activity-alias가 하나씩 있음 (AndroidManifest.xml)
//   기본 = AppIconDefault(보르도 첫 칸), 나머지 = Icon_세트id_칸번호
// 바꾸는 순간 시스템이 앱을 닫아서 relaunch로 새 아이콘으로 다시 켬
// iOS는 Assets.xcassets에 같은 이름(Icon_세트id_칸번호) 아이콘 세트가 있음. 재시작 없이 시스템 알림만 뜸
import { Capacitor } from '@capacitor/core'
import { AppIcon } from '@capawesome/capacitor-app-icon'
import { PALETTES } from './palettes.js'

const DEFAULT_KEY = `${PALETTES[0].id}_0`

export const canChangeIcon = () => ['android', 'ios'].includes(Capacitor.getPlatform())

// 세트 + 대표 색 → 아이콘 키 (세트에 없는 색이면 null)
export function iconKey(paletteId, color) {
  const p = PALETTES.find((x) => x.id === paletteId)
  const i = p ? p.colors.findIndex((c) => c.bg.toLowerCase() === (color || '').toLowerCase()) : -1
  return i >= 0 ? `${p.id}_${i}` : null
}

export async function currentIconKey() {
  const { icon } = await AppIcon.getCurrentIcon()
  return icon ? icon.replace(/^Icon_/, '') : DEFAULT_KEY
}

export function applyIcon(key) {
  if (key === DEFAULT_KEY) return AppIcon.resetIcon({ relaunch: true })
  return AppIcon.setIcon({ icon: `Icon_${key}`, relaunch: true })
}
