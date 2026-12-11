# 맛보기 수업 예약 시스템 설정 (wonbinssem.com)

설정 전에는 사이트에 "이메일로 예약" 버튼이 보이고, 아래 환경변수를 넣고 재배포하면 예약 캘린더가 자동으로 켜져요.

## 동작 방식
Classes 탭 "Book a lesson" 섹션, 위쪽 스위치로 두 상품을 고름 (1:1 카드의 "Pick your 4 lesson times" 버튼은 패키지 쪽으로 바로 열림, 주소 `#book-package`)

| | 맛보기 (taster) | 1:1 패키지 (package) |
|---|---|---|
| 가격 | $15 | $119.99 |
| 수업 | 25분 × 1번 | 50분 × 4번, 학생이 4번을 각각 고름 |
| 예약 범위 | 3주 안 | 첫 수업 3주 안, 나머지 6주 안 |

1. 학생이 자기 시간대로 표시된 빈 시간을 고름 (패키지는 4개, 서로 겹치는 시간은 비활성)
2. 이름, 이메일, 레벨, 목표 입력
3. PayPal 결제 (결제 직전에 고른 시간이 모두 아직 비어 있는지 다시 확인, 하나라도 찼으면 결제하지 않음)
4. 원빈쌤 구글 캘린더에 수업마다 일정이 Google Meet 링크와 함께 생기고 학생에게 초대 메일이 감 ("Taster lesson · 이름", "1:1 lesson 2/4 · 이름")
5. **맛보기 자동 환불**: 패키지를 결제한 이메일로 최근 60일 안에 맛보기를 결제한 기록이 있으면 그 $15를 PayPal이 자동 환불. 맛보기 없이 바로 패키지를 산 학생은 환불 없음. 한 번 환불된 맛보기는 다시 환불되지 않음. 결과는 패키지 일정 설명에 ✅ 또는 ⚠️(수동 환불 필요)로 적힘
   - 학생이 맛보기와 다른 이메일로 패키지를 사면 자동 환불이 안 되니, 그때는 PayPal에서 직접 환불

빈 시간 = `api/_lib/booking-config.js`의 요일별 수업 가능 시간(기본 매일 09:00–23:00 KST) − 구글 캘린더 일정 − 네이버 캘린더 일정. 일정 앞뒤 5분 여유, 12시간 이내 예약 불가. 가격, 수업 길이, 횟수, 예약 범위도 같은 파일의 `PRODUCTS`에서 바꿈.

**제목에 쓴 시간도 막아요 (네이버 등 캘린더의 종일 일정)**: 시간을 지정하지 않은 일정이라도 제목에 시간이 있으면 그 시간을 막아요. 예: `group lesson 22` → 22:00–23:00, `J학생 21:30` → 21:30–22:30, `수업 9시반`, `zoom 20-21`, `회의 14시~16시`, `lesson 9pm`. 범위를 안 쓰면 1시간(`booking-config.js`의 `TITLE_TIME_MINUTES`). 숫자는 24시간제로 읽어서 `9`는 오전 9시예요(밤이면 `21` 또는 `9pm`). `TOPIK 109회`, `3주차`, `D-3`, `1:1`처럼 시간이 아닌 숫자는 무시해요. 구글 캘린더의 종일 일정은 제목을 읽지 않아요(구글은 바쁜 시간만 알려줌).

제목에 시간이 없는 종일 일정은 "바쁨"으로 보지 않아요(구글 기본값과 같음). 하루 통째로 막으려면 시간 지정 일정으로 넣으세요.

연결 상태 확인: 브라우저에서 `wonbinssem.com/api/booking/availability` 열기 → `enabled: true`면 정상, `detail`에 오류 이유, `calendarWarnings`에 네이버 등 추가 캘린더 오류, `calendars.naver`에 연결 여부와 읽은 일정 수(`events`)·제목에서 시간을 찾은 일정 수(`fromTitles`)가 보임 (제목 자체는 노출 안 됨).

## 1. 구글 캘린더 연결 (필수, 무료)
비용: Google Calendar API는 무료이고 결제 계정/카드 등록이 필요 없음. 콘솔의 "무료 체험($300, 90일)" 배너는 다른 유료 서비스용이라 누르지 않아도 됨.

1. console.cloud.google.com → 맨 위 프로젝트 선택 드롭다운 → **새 프로젝트** → 이름 `wonbinssem-booking` → 만들기
2. ☰ → **API 및 서비스 → 라이브러리** → "Google Calendar API" 검색 → **사용**
3. 상단 검색창에 **Google Auth Platform** → **시작하기**: 앱 이름 `Wonbin Ssem Booking`, 지원 이메일, 대상 **외부**, 연락처 이메일 → 만들기 (예전 메뉴명 "OAuth 동의 화면")
4. Google Auth Platform → **대상(Audience)** → **앱 게시(Publish app)** (테스트 상태면 7일마다 연결이 끊김)
5. Google Auth Platform → **클라이언트(Clients)** → **클라이언트 만들기** → 유형 **데스크톱 앱** → 만들기 → 클라이언트 ID와 보안 비밀 복사
6. 맥 터미널:
   ```
   cd ~/Documents/GitHub/wonbin-korean-tutoring
   node scripts/google-auth.mjs <클라이언트ID> <보안비밀>
   ```
   링크를 열고 수업 일정을 받을 구글 계정 선택 → "Google에서 확인하지 않은 앱" 경고가 뜨면 **고급 → (앱 이름)(으)로 이동** → 허용 → 터미널에 `GOOGLE_REFRESH_TOKEN=...` 출력
7. Vercel → 프로젝트 → Settings → Environment Variables에 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` 추가
   - (선택) `GOOGLE_CALENDAR_ID`: 수업 일정을 넣을 캘린더. 기본은 메인 캘린더(primary)
   - (선택) `GOOGLE_BUSY_CALENDAR_IDS`: 같은 계정의 다른 구글 캘린더도 막고 싶으면 캘린더 ID를 쉼표로

## 2. 네이버 캘린더 연결 (선택)
네이버 캘린더는 아이폰 연동과 같은 CalDAV 방식으로 읽어요.
1. 네이버 → 내정보 → 보안설정 → 2단계 인증 켜기 → **애플리케이션 비밀번호** 생성 (종류: 기타, 이름: wonbinssem)
2. Vercel 환경변수:
   - `NAVER_CALDAV_USER` = 네이버 아이디
   - `NAVER_CALDAV_PASSWORD` = 위에서 만든 애플리케이션 비밀번호
네이버 연결이 실패해도 예약은 구글 기준으로 계속 작동하고, Vercel 로그에 `[booking] calendar warnings`가 남아요. 그러면 알려주세요.

## 3. 다른 캘린더 (선택)
다른 구글 계정 캘린더 등은 "iCal 형식의 비밀 주소"를 `EXTRA_ICS_URLS`에 쉼표로 넣으면 그 일정도 막혀요.

## 4. PayPal 연결 (필수)
기존 "결제 링크(ncp)"는 결제 확인을 사이트가 할 수 없어서, 예약에는 PayPal REST 앱을 써요.
1. https://developer.paypal.com → 로그인(사업자 계정) → Apps & Credentials → **Live** 탭 → Create App
2. Client ID와 Secret 복사 → Vercel 환경변수 `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`
3. (테스트하고 싶으면) Sandbox 탭의 키를 넣고 `PAYPAL_ENV=sandbox`. 실제 운영 땐 이 변수를 지우거나 `live`

## 5. 재배포
환경변수 저장 후 Vercel → Deployments → 최신 배포 → Redeploy. Classes 탭에서 캘린더가 보이면 성공.

## 환불
맛보기 → 패키지 환불은 자동. 그 밖의 환불은 PayPal → 거래 내역에서 해당 결제를 찾아 "환불". 주문번호는 구글 캘린더 일정 설명에 있어요.
