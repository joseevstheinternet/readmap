# READMAP

도서관 대출 데이터로 책을 찾고, 읽은 책을 내 색으로 쌓는 독서 기록 앱.

- 웹: https://readmap.pages.dev
- Android 앱 (Capacitor), iOS 준비 중
- 기획·디자인·개발 1인

## 무엇을 하는 앱인가

- **찾기**: 정보나루(도서관 정보나루) 실제 대출 데이터로 요즈음 많이 빌린 책, 지역별 강세 장르, 이 책을 빌린 사람들(연령·성별·월별 추이·키워드)
- **빌리기**: 내 지역 소장 도서관과 대출 가능 여부, 운영 중 표시, 대출 기록과 반납일 알림
- **기록하기**: 쪽수 + 쪽마다 생각·필사, '다 읽었어요'로 완독 → 영수증 이미지, 책장(바코드 책등)과 캘린더
- **나의 색**: 이름 대신 색 하나로 기록. 고른 세트가 화면 테마, 책장 색, 앱 아이콘까지 바꿈

## 설계 포인트

- **익명 계정**: 가입 없이 앱이 익명 id + 토큰 발급, 서버엔 토큰 해시만. 기기 연결은 6자리 코드(10분, 1회용, IP별 시도 제한)
- **오프라인 우선 동기화**: 기기에 먼저 저장 → 바뀐 것만 0.8초 모아 서버로, 실패하면 재시도. 켤 때·돌아올 때 서버 기록 받아옴
- **API 키 숨김**: 정보나루·국립중앙도서관 키는 Cloudflare Pages Functions에서만 붙임. 응답은 엣지 캐시
- **웹 코드 하나로 앱까지**: React 화면 그대로 Capacitor로 감싸고, 알림·공유·사진 저장·뒤로가기·아이콘만 네이티브
- **색 시스템**: 세트(배경·글자 한 쌍) → 포인트 색 대비 보정, 다크 모드에서 어두운 세트는 자기 색 그대로

## 기술

- React 18, Vite, React Router
- Cloudflare Pages + Functions + D1 (SQLite)
- Capacitor 8 (Android, 알림·공유·파일·사진·앱 아이콘 플러그인)
- html-to-image (영수증·책장 이미지)

## 실행

```bash
npm install
npm run dev
```

- 기본은 목업 데이터 (상단 검은 띠 표시)
- 실제 API: `.env.example` → `.env` 복사, `VITE_USE_MOCK=false`, `LIBRARY_AUTH_KEY`, `NL_CERT_KEY` 입력 후 재시작
- 서버 저장까지 로컬 확인: `npm run dev:api` → http://localhost:8788
  - 처음 한 번 `npm i -D wrangler`, 인증키는 `.dev.vars`에 (`.env`의 두 키 복사)
  - 로컬 D1은 `.wrangler/` (실제 DB와 별개), 코드 고치면 다시 실행

## 앱 빌드 (Android)

- 준비: Node 22+, Android Studio (SDK Android 16 / API 36, Gradle JDK 21)
- 웹 바꾼 뒤 매번: `npm run app` (= `vite build && cap sync`) → Android Studio에서 ▶
- 처음 한 번: `npx cap open android`
- 앱에서는 API를 `https://readmap.pages.dev`로 보냄 (`src/api/base.js`, 다른 서버는 `VITE_API_ORIGIN`). 서버는 `functions/_middleware.js`에서 앱 출처만 CORS 허용
- 서버(functions) 바꾼 기능은 **푸시해서 배포된 뒤** 앱에서 확인
- appId `com.josee.readmap` (바꾸면 다른 앱이 됨)

## 배포 (Cloudflare Pages)

- Build `npm run build`, output `dist`
- 환경변수: `VITE_USE_MOCK=false`, `LIBRARY_AUTH_KEY`, `NL_CERT_KEY`
- 바인딩: D1 데이터베이스를 변수 이름 `DB`로
- 테이블은 `functions/_schema.js`, 첫 요청 때 없으면 만들고 새 칸은 `MIGRATIONS`로 추가

## 기능별 메모

- **기록 저장 (D1)**: users, devices, link_codes, link_attempts, finished, reading, reading_logs(쪽·생각·필사), libraries, loans. 예시 기록(샘플)은 안 올림
- **기록 흐름**: 책 상세 [대출] [기록]. 기록 = 쪽수 + 생각/필사(선택), 마지막 쪽이면 '다 읽었어요' 자동 체크 → 완독(기간·한줄평, 내 생각·필사에서 골라 넣기) → 영수증. 완독 후에도 독서 노트 유지
- **대출**: 정보나루엔 개인 대출 내역이 없어 직접 입력. 기본 +14일, 연장 +7일. 반납하면 완독 기록으로 이어짐
- **반납 알림**: 반납 전날·당일 9시 (`src/lib/notify.js`, 앱에서만). 대출 바뀔 때마다 다시 예약. 테스트 버튼은 `SHOW_ALERT_TEST`
- **영수증**: 앱은 저장(사진첩 READMAP 앨범)·공유(기기 공유 창), 웹은 다운로드·웹 공유
- **앱 아이콘**: 세트 칩 31개(배경색 + 글자색 원 60%). 나의 색 > '앱 아이콘에도 적용' (안드로이드, 바꾸면 앱 재시작). 리소스는 `android/app/src/main/res`, alias는 `AndroidManifest.xml`
- **실행 화면**: 보르도 + 크림색 원 스플래시 → 원이 커지며 세트 배경색으로 덮고 앱 등장 (`index.html`, `src/main.jsx`, 앱에서만)
- **검색**: 제목·저자 / 키워드 전환, 책 상세 키워드 누르면 키워드 검색. 최근 검색어 10개(기기에만)
- **바코드 검색**: 검색칸 바코드 아이콘 → 뒤 카메라로 ISBN(EAN-13) 읽고 책 상세로. BarcodeDetector 있으면 그걸, 없으면 zxing. 직접 입력(10·13자리) 가능. 안드로이드는 CAMERA 권한
- **기록 삭제**: 책 상세 '이 책 기록 삭제', 나의 독서 > 기록 관리 '모든 기록 삭제'(서버 계정까지)
- **개인정보처리방침**: `/privacy` (스토어 등록 주소), 문의 `buny.zip+readmap@gmail.com`
- **안드로이드 뒤로가기**: 이전 화면, 홈에서는 두 번 누르면 백그라운드로

## 구조

```
src/
  App.jsx              라우터, 하단 탭, 첫 방문 색 선택, 뒤로가기, 반납 알림 예약
  main.jsx             시작, 실행 화면 애니메이션
  api/
    base.js            API 주소 (웹/앱)
    library.js         데이터 접근 (목업 / 실제 API)
    me.js              기록 서버 저장 (계정, 바뀐 것 찾기)
  store/reading.jsx    나의 독서 상태 (localStorage + 서버 동기화)
  lib/                 테마, 팔레트, 알림, 앱 아이콘, 최근 검색어, 날짜
  components/
    Book.jsx           표지, 선반, 목록 행
    BookShelf.jsx      책장, 이미지 저장용 바코드
    BookStats.jsx      빌린 사람들 통계, 키워드
    ReadingLog.jsx     기록 입력, 독서 노트
    Review.jsx         완독 기록, 사람들의 기록
    Receipt.jsx        완독 영수증 (저장·공유)
    ReadingCalendar.jsx 독서 캘린더
    Loan.jsx           대출 입력, 대출 한 줄
    DeviceLink.jsx     기기 연결 코드
    Skeleton.jsx       불러오는 중 뼈대
  pages/
    Home.jsx           인기 대출, 지역별 강세 장르
    Search.jsx         책 검색(제목·저자/키워드), 도서관 검색
    BookDetail.jsx     책 상세, 대출·기록, 소장 도서관
    MyReading.jsx      책장/캘린더, 나의 색, 기록 관리
    Privacy.jsx        개인정보처리방침
functions/
  _middleware.js       앱 출처 CORS
  _schema.js           D1 테이블
  api/me/[[path]].js   기록 API
  api/library/         정보나루 프록시
android/               Capacitor 안드로이드 프로젝트
```

## TODO

- [ ] iOS (빌드 환경, 사진 권한 문구, 세트별 아이콘 이미지)
- [ ] Google Play 비공개 테스트 (12명 14일) → 출시
- [ ] 타 사용자 기록은 아직 목업
- [ ] 정보나루 응답 필드 매핑(`toBook`) 실제 응답으로 검증
