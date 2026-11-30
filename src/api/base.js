// API 주소 앞부분
// 웹에서는 같은 도메인이라 비워 둠. 앱(Capacitor)에서는 /api가 앱 안 파일을 가리켜서 배포된 서버 주소를 붙임
// 다른 서버로 테스트할 땐 .env에 VITE_API_ORIGIN 지정
import { Capacitor } from '@capacitor/core'

export const API_BASE = Capacitor.isNativePlatform() ? import.meta.env.VITE_API_ORIGIN || 'https://readmap.pages.dev' : ''
