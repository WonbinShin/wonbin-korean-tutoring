# 맛보기 수업 예약 시스템 설정 (wonbinssem.com)

설정 전에는 사이트에 "이메일로 예약" 버튼이 보이고, 아래 환경변수를 넣고 재배포하면 예약 캘린더가 자동으로 켜져요.

## 동작 방식
1. 학생이 Classes 탭 "Try a lesson first"에서 자기 시간대로 표시된 빈 시간을 고름
2. 이름, 이메일, 레벨, 목표 입력
3. PayPal로 $15 결제 (결제 직전에 그 시간이 아직 비어 있는지 다시 확인하고, 이미 찼으면 결제하지 않음)
4. 원빈쌤 구글 캘린더에 "Taster lesson · 학생이름" 일정이 Google Meet 링크와 함께 생기고, 학생에게 구글 캘린더 초대 메일이 감
5. 일정 설명에 학생 정보, PayPal 주문번호, "정규 수업 등록 시 $15 환불" 메모가 적힘

빈 시간 = `api/_lib/booking-config.js`의 요일별 수업 가능 시간(기본 매일 09:00–23:00 KST) − 구글 캘린더 일정 − 네이버 캘린더 일정. 일정 앞뒤 5분 여유, 12시간 이내 예약 불가, 3주 앞까지 예약 가능. 바꾸려면 그 파일만 고치면 돼요.

종일 일정은 기본적으로 "바쁨"으로 보지 않아요(구글 기본값과 같음). 하루 통째로 막으려면 시간 지정 일정으로 넣거나 구글에서 "바쁨"으로 표시하세요.

## 1. 구글 캘린더 연결 (필수)
1. https://console.cloud.google.com 에서 새 프로젝트 만들기
2. "API 및 서비스 → 라이브러리"에서 **Google Calendar API** 사용 설정
3. "OAuth 동의 화면": 외부(External), 앱 이름 아무거나, 본인 이메일 입력. 만든 뒤 **"앱 게시(Publish app)" 눌러 프로덕션으로 전환** (테스트 상태면 7일마다 연결이 끊김. 확인되지 않은 앱 경고는 본인만 쓰니 무시하고 진행하면 됨)
4. "사용자 인증 정보 → OAuth 클라이언트 ID 만들기 → 데스크톱 앱" → 클라이언트 ID와 보안 비밀 복사
5. 맥 터미널에서:
   ```
   cd ~/Documents/GitHub/wonbin-korean-tutoring
   node scripts/google-auth.mjs <클라이언트ID> <보안비밀>
   ```
   나오는 링크를 열고 수업 일정을 받을 구글 계정으로 허용 → 터미널에 `GOOGLE_REFRESH_TOKEN=...` 출력
6. Vercel → 프로젝트 → Settings → Environment Variables에 추가:
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`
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
정규 수업을 등록한 학생은 PayPal → 거래 내역에서 그 $15 결제를 찾아 "환불". 주문번호는 구글 캘린더 일정 설명에 있어요.
