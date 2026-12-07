# 실행·빌드·배포

## 로컬 실행

```bash
npm install
npm run dev
```

- 기본은 목업 데이터 (상단 검은 띠 표시)
- 실제 API: `.env.example` → `.env` 복사, `VITE_USE_MOCK=false`, `LIBRARY_AUTH_KEY`, `NL_CERT_KEY` 입력 후 재시작
- 서버 저장까지 로컬 확인: `npm run dev:api` → http://localhost:8788
  - 처음 한 번 `npm i -D wrangler`, 인증키는 `.dev.vars`에 (`.env`의 두 키 복사)
  - 로컬 D1은 `.wrangler/` (실제 DB와 별개), 코드 고치면 다시 실행

## Android

- 준비: Node 22+, Android Studio (SDK Android 16 / API 36, Gradle JDK 21)
- 웹 바꾼 뒤 매번: `npm run app` (= `vite build && cap sync`) → Android Studio에서 ▶
  - 윈도우에서는 iOS 동기화 경고가 나와도 무시 (iOS는 Codemagic에서 빌드)
  - Android Studio 실행 설정은 Launch: Specified Activity `com.josee.readmap.MainActivity` (아이콘 바꾸면 기본 alias가 꺼져서)
- 처음 한 번: `npx cap open android`
- 앱에서는 API를 `https://readmap.pages.dev`로 보냄 (`src/api/base.js`, 다른 서버는 `VITE_API_ORIGIN`). 서버는 `functions/_middleware.js`에서 앱 출처만 CORS 허용
- 서버(functions) 바꾼 기능은 **푸시해서 배포된 뒤** 앱에서 확인
- appId `com.josee.readmap` (바꾸면 다른 앱이 됨)

## iOS (Codemagic → TestFlight)

- 맥 없이 Codemagic 클라우드 맥에서 빌드. `.env`가 없어서 `codemagic.yaml`의 `VITE_USE_MOCK: "false"`로 실제 데이터 사용. 개인 계정 무료 macOS 빌드 시간 매달 500분
- 설정 파일 `codemagic.yaml`: `npm ci` → 웹 빌드 → `cap sync ios` → 서명 → IPA → TestFlight 업로드. 수동 실행만
- 빌드 번호는 Codemagic 빌드 번호로 자동 (TestFlight는 같은 번호 재업로드 불가), 버전은 `ios/App/App.xcodeproj`의 `MARKETING_VERSION`
- 처음 한 번
  - App Store Connect에서 앱 등록 (번들 ID `com.josee.readmap`)
  - App Store Connect > 사용자 및 액세스 > 통합 > API 키 생성 (App Manager), .p8 파일은 한 번만 받을 수 있음
  - Codemagic 개인 계정 > Integrations > App Store Connect에 키 등록, 이름 `READMAP` (yaml의 `integrations`와 같게)
  - Codemagic에 GitHub 저장소 추가 → 워크플로 `iOS TestFlight` 실행
- 아이폰에선 TestFlight 앱으로 설치
- iOS 설정 위치
  - 권한 문구·세로 고정·수출 규정: `ios/App/App/Info.plist`
  - 왼쪽 끝 밀어 뒤로 가기: 웹 코드 `src/App.jsx`의 `useEdgeSwipeBack` (웹뷰 자체 스와이프는 앱 안 이동에서 안 돼서)
  - 실행 화면: `ios/App/App/Base.lproj/LaunchScreen.storyboard` + `Assets.xcassets/Splash.imageset`
  - 아이폰 전용(`TARGETED_DEVICE_FAMILY = 1`), 대체 아이콘 포함(`ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS`): `project.pbxproj`
- 맥이 없어 웹뷰 실시간 디버깅(Safari 검사기)은 안 됨 → 화면은 웹에서 먼저 확인

## 웹 배포 (Cloudflare Pages)

- Build `npm run build`, output `dist`
- 환경변수: `VITE_USE_MOCK=false`, `LIBRARY_AUTH_KEY`, `NL_CERT_KEY`
- 바인딩: D1 데이터베이스를 변수 이름 `DB`로
- 테이블은 `functions/_schema.js`, 첫 요청 때 없으면 만들고 새 칸은 `MIGRATIONS`로 추가

## 지역별 강세 장르 예약 작업 (Cloudflare Worker)

- 홈 지역별 강세 장르를 매일 새벽 미리 계산해 D1 `region_genres`에 저장 → 앱은 `/api/region-genres?code=`로 바로 읽음
- 홈 '요즈음 많이 빌린 책'(전국 최근 7일)도 같이 D1 `snapshots`에 저장 → `/api/snapshot?key=popular` (정보나루가 가끔 실패해도 홈이 안 빔)
- 코드: `workers/region-cron/` (계산 로직은 `functions/_regionGenres.js`, 앱과 같이 씀)
- 한국 시간 새벽 3:00~7:55, 5분마다 하나씩 (무료 요금제 CPU 시간 때문에)
- 강원·전북은 시도 코드(32·35)로 물으면 정보나루가 0권을 줘서 시군을 따로 받아 합침 (`SPLIT_REGIONS`, `region_parts` 표)
  - 다른 지역이 `empty`로 나오면 `SPLIT_REGIONS`에 추가
- 저장된 게 없으면 앱이 예전처럼 정보나루에서 직접 계산 (처음 배포한 날 등)
- 처음 한 번 배포
  1. `npx wrangler@latest login` (브라우저에서 Cloudflare 로그인)
  2. Cloudflare 대시보드 > Storage & databases > D1 > Pages에 연결한 DB의 ID와 이름을 `workers/region-cron/wrangler.toml`의 `database_id`, `database_name`에
  3. `npx wrangler@latest deploy -c workers/region-cron/wrangler.toml`
  4. `npx wrangler@latest secret put LIBRARY_AUTH_KEY -c workers/region-cron/wrangler.toml` (정보나루 키 붙여넣기)
- 결과 확인: D1 콘솔에서 `SELECT code, status, count, updated_at FROM region_genres`
  - status `ok` 정상, `empty` 정보나루가 0권 줌, `error: ...` 실패 이유
- 계산 방식을 바꾸면 Worker도 다시 배포 (3번)
