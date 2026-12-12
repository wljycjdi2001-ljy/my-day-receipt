# Raw Working Notes (`MY DAY RECEIPT`)

> 작업 중 발생하는 에러 로그, 실험 결과, 아이디어, "왜 안 되지?"를 형식 없이 날것 그대로 기록하는 1차 트랙.
> 유의미한 항목만 선별해 `docs/engineering-log.md`의 4단 템플릿으로 승격한다.

## 2026-12-11 (Planning Phase — 4회 블라인드 감사 & 피벗 기록)
- **초기안 v0 (영수증 가계부 + 무료 실물 기념품):**
  - 문제 발견: ① Z세대는 종이 영수증을 안 받음(입력 마찰) ② 돈/절약 프레임이 AI 아티스트 팬덤 설렘과 충돌 ③ 무료 실물 경품·가상 굿즈 Vision 판별은 남의 사진 도용 어뷰징 및 오탐 위험.
  - 피벗: 가계부 프레임 제거 → 일상 사진 1장을 감열지 추억 카드로 발행하는 `MY DAY RECEIPT`로 전환.
- **1차 블라인드 감사 (`HOLD · 평균 6.2/10` — TA 7.0 / Creative 6.0 / Eng 5.5):**
  - 치명적 지적: ① 4일 만에 15개 기능(Weekly Recap, Lv.1~4, Streak, 스탬프, STT, `html-to-image`) 우겨넣기 → 완성도 붕괴 위험 ② `0.45*Recency + 0.30*Frequency + 0.25*Salience` 메모리 점수 대시보드 노출 = 팬 몰입 파괴 + 근거 없는 임의 가중치 ③ 팬만 올리는 '영수증 자판기' 구조 및 텅 빈 IP 매력.
  - 해결: 기능 70% 과감히 컷(화면 2개 `Today`/`Shoebox`), 보이지 않는 기억 엔진, 쌍방향 `HARU'S DROP` + 2~3턴 미니 티키타카, 금지어 룰 기반 15-Case Eval 도입.
- **2차 블라인드 감사 (`PASS · 평균 8.0/10` — TA 8.5 / Creative 8.0 / Eng 7.5):**
  - 잔여 경고: 3분 리뷰 세션에서 '관계 발전/기억' 체감 부족, 직렬 TTS 지연(6~10초), Satori 한글 폰트 지옥.
- **3차 블라인드 감사 (전자영수증·3장 기념품·인스타 카드 추가 후 스트레스 테스트 → `HOLD · 평균 6.8/10` — TA 7.0 / Creative 7.5 / Eng 6.0):**
  - 치명적 모순 3건 추가 포착:
    1. **전자영수증 보안 문제:** 전자영수증 캡처를 올리고 프롬프트로 개인정보를 빼달라고 해도, 이미 카드번호·실명 원본 이미지가 외부 Gemini 서버로 전송된 뒤임 → **전자영수증 전면 삭제(일상 사진 전용)**.
    2. **퍼널 단절:** 원클릭 샘플은 2개인데 기념품 해금은 `3/3` → 면접관이 `2/3`에서 멈추고 핵심 보상을 못 보고 이탈 → **`HARU'S DROP`을 `1/3` 자동 편입 + 인스타 9:16 공유 보너스(`+1`)**로 2클릭 완주 설계.
    3. **Canvas 2D 줄바꿈 시간 폭탄 & iOS 오디오:** 자유 장문 허용 시 한글 줄바꿈에 1.5일 소모 → Zod 항목 3개/글자 수 하드캡/이모지 금지 강제, 비동기 오디오 자동재생 금지(명시적 `▶` 버튼), Day 1 2시간 PoC 게이트 신설.
- **IP & 도메인 정합성 점검:**
  - 공고 원문 + 블루개러지 공식 발표 재확인(사내 업무 자동화 ❌, 글로벌 B2C AI 아티스트 신사업 ✅).
  - 실존 아이돌 무단 사용 시 초상권·사칭 반발·스케줄 충돌 리스크 → JYP 진정성/성장 DNA에 맞춘 **오리지널 22세 여성 싱어송라이터 `HARU` (`[FIRST TAKE]`) + 모듈형 `ArtistPersona`** 확정.
- **4차 최종 블라인드 감사 (`PASS · GO · 평균 8.6/10` — TA 8.8 / Creative 8.7 / Eng 8.3):**
  - 기획 수정 종료 및 즉시 개발 착수 승인.

## 2026-12-11 (Day 1)
- 환경 점검: macOS arm64. `git`, `gh`, `python3`, `micromamba`, `uv`는 `/Users/maseeun/.local/bin`에 존재하나 `node`/`npm`/`brew` 미설치 확인.
- 원격 레포 확정: `https://github.com/wljycjdi2001-ljy/my-day-receipt.git`
- IP 확정: `HARU` (22세 여성 싱어송라이터, `[FIRST TAKE]` 데뷔 준비, JYP형 진정성/성장/건강한 유대감, KR/EN).
- Day 1 2시간 PoC 목표:
  1. HARU 보이스 자연스러움 귀 검증 (동적 TTS vs 사전 큐레이션 보이스 풀 Go/Kill 결정)
  2. iOS Safari / 모바일 기준 60fps 감열지 프린팅 애니메이션 + HTML5 2D Canvas `1080×1920` 한글/영문 공유 카드 렌더링 검증
- 환경 트러블슈팅 (Day 1):
  - 증상: 초기 환경 점검 시 `node`/`npm`/`brew` 미설치 + 샌드박스 환경에서 `~/.local/bin/npm` 실행 권한 제한(`operation not permitted`) 발생.
  - 원인: macOS arm64에 `gh`/`git`/`python3`/`uv`만 `~/.local/bin`에 구성되어 있었고 Node 런타임이 부재.
  - 해결: `sudo` 없이 공식 Node.js v22.14.0 (`darwin-arm64`) 바이너리를 `~/.local`에 설치하고 `node`/`npm`/`npx`를 `~/.local/bin`에 심볼릭 링크로 연결해 Next.js 15 빌드 환경 확보.
- Day 1 코어 구현 완료 (`tsc --noEmit` + `next build` 통과, First Load JS 158 kB).
- 390×844 모바일 브라우저 QA 트러블슈팅 (34개 요청 중 HTTP 오류 0건, 콘솔 에러 0건 — 그러나 감각·몰입 결함 3건 발견):
  - 결함 1: `KR → EN` 전환 시 `HARU'S DROP` 본문은 영어로 바뀌는데, 동적 기억 추신(`P.S.`)은 출력 시점의 단일 문자열(`string`)만 저장해 한국어로 남는 언어 혼재 발생 (`final_step_17.png` 캡처 확인).
  - 결함 2: `390px` 너비 `SHOEBOX`에서 팬 혜택 코드 버튼(`HARU-FIRST3`)이 하이픈 기준으로 2줄 줄바꿈됨.
  - 결함 3: `EN` 모드 메모 입력창 placeholder가 우측 끝에서 단어 중간(`"...(photo alon"`)으로 잘림.
  - 해결: `/api/receipt` 응답에 `haruDropPsByLocale` 추가 및 상태 타입 확장(`string | { ko: string; en: string }`), 혜택 코드 버튼에 `shrink-0 whitespace-nowrap` 적용, 390px 기준 카피 길이 보정 후 `tsc --noEmit` 재통과 (`ea5b53e`).
  - 판단: 단순 문법 오류가 아니라 에러 0건 상태에서 글로벌 몰입을 깨는 UX 결함(기준 #3)이므로 `engineering-log.md` Entry #03 (`#Sensory`)으로 승격 기록.
- 실기기 9:16 Canvas 공유 카드 첫 PoC 테스트 결과 (사용자 직접 발견!):
  - 긍정: 한글 폰트(`Noto Sans KR` / `Gowun Dodum`), 바코드, `1080×1920` 인스타 스토리 비율은 깨짐 없이 선명하게 렌더링됨.
  - 버그 발견: 영수증 종이 배경이 우상단 대각선 삼각형으로 반쪽만 채워지고, 하단 톱니만 분리되어 출력됨.
  - 원인 분석: `src/lib/canvas-share.ts`의 `drawSerratedEdge()`가 호출될 때마다 무조건 `ctx.moveTo(x, y)`를 실행. 하단 톱니를 그릴 때 `moveTo()`가 다시 호출되면서 Canvas 2D가 이전 서브패스를 우하단→좌상단 대각선으로 자동 닫아버려 삼각형으로 채워짐.
  - 해결: `moveToStart: boolean` 파라미터 추가 — 상단 톱니만 `ctx.moveTo`, 하단 톱니는 `ctx.lineTo`로 이어 단일 폐곡선(polygon) 유지. (`engineering-log.md` Entry #04 `#Sensory` 승격)
- 미해결 / 다음 검증 과제:
  - `.env.local`에 `GEMINI_API_KEY` 미연결 상태 → 실제 사진 Vision 지연시간 실측 및 15-Case Eval 미실행.
  - TTS(`ELEVENLABS_API_KEY`) 귀 검증 미완료 → 동적 TTS vs 사전 큐레이션 보이스 풀 최종 Go/Kill 결정 필요.
  - 실제 iPhone Safari / Android 실기기에서 `9:16` Canvas 한글 폰트 렌더링 및 `Web Share API` 테스트 필요.
  - Git 커밋 작성자 이메일이 `.local` 자동값으로 설정되어 있어 GitHub 푸시 전 `user.name`/`user.email` 정리 필요.

## 2026-12-11 (Day 2 — Voice PoC & Live Gemini 15-Case Eval)
- **Voice PoC 실측 (`scripts/poc-voice.ts`):**
  - ElevenLabs 무료 티어 조사 결과, 한국어 커뮤니티 보이스 API 호출 시 `HTTP 402 Payment Required` 차단 확인.
  - `gemini-2.5-flash-preview-tts` 전환 및 44바이트 RIFF/WAV 헤더(`src/lib/audio-wav.ts`) 구현 후 3개 후보 청음·속도 실측:
    - `Leda`: `13,988ms`, `컵에 → 코베` 발음 미세 뭉개짐, 다소 나레이션 톤.
    - `Aoede`: `8,348ms`, 정확한 한국어 발음 + 따뜻한 새벽 인디 호흡 → **최종 선정**.
    - `Zephyr`: 3연속 호출 시 무료 티어 RPM 제한으로 `>54s` 대기 → 사전 캐싱 필수 실측 근거 확보.
  - 정적 `0ms` 보이스 3종 생성 완료: `sample-coffee-ko.wav` (`497KB`), `drop-afternoon-ko.wav` (`346KB`, `6,669ms`), `keepsake-ko.wav` (`532KB`, `7,371ms`).
  - `/api/voice`를 `메모리 캐시 → Gemini Aoede(15s timeout) → ElevenLabs 자동 폴백 → 무중단 텍스트` 4단 구조로 업그레이드.
- **15-Case HARU Eval 실측 (`npm run eval:haru`):**
  - **Run 1 (`models/gemini-2.5-flash`):** `0/15 (0%)`. 신규 키에서 `HTTP 404` deprecated 에러가 `try/catch` Fallback에 가려져 무음 실패 + Fallback이 `sanitizeReceiptOutput()`을 거치지 않아 `C02`/`C04`/`C12` 금지어·이모지 유출 적발.
  - **Run 2 (`gemini-3.5-flash-lite`):** `13/15 (87%)`, `avg=1,217ms`, `p95=1,746ms`.
    - 실패 2건(`C11`, `C14` 영문): `items[].label`이 27~30자일 때 엄격한 `Zod .max(26)`가 정상 LLM 응답을 통째로 버리고 Fallback으로 떨어뜨림.
    - 감각 결함 발견: 프롬프트 예시 `"2절 브릿지"`에 과적합(앵커링)되어 반복 출력 + 사진 미첨부 케이스(`C12`)에서 없는 얼음컵 환각.
  - **Run 3 (Zod 기본 구조 검사 + 정제 함수 분리 + 프롬프트 예시 반복 제거):** **`15/15 (100%)`, `avg=1,209ms`, `p95=1,939ms`, `min=985ms`**.

- **실전 8단계 라이브 종단 테스트 (`http://localhost:3000/?reset=1`, `390×844`):**
  - 1차 실행 중 `POST /api/reply`는 `1,345ms` 라이브 Gemini 성공, 그러나 `POST /api/receipt`에서 `HTTP 503 UNAVAILABLE ("high demand")`가 발생해 단발 호출 구조가 즉시 Fallback으로 떨어짐.
  - 추가 발견 소소 이슈: `voiceDurationSec === 10`일 때 `0:010` 표기, 한국어 커스텀 영수증 출력 후 `EN` 전환 시 한국어 `P.S.` 잔류, 신규 세션 재체험용 `?reset=1` 부재.
  - 해결: `src/lib/gemini.ts`에 `generateWithRetryAndFailover()` (`503/429` 시 `450ms` 대기 후 1회 재시도 → 백업 모델 `gemini-2.5-flash-lite` 전환) 추가, `padStart(2, "0")` 및 `{ ko?, en? }` 언어별 `P.S.` 분리, `?reset=1` 지원 추가.
  - 재검증 결과: **8/8 전체 PASS** (`source: "gemini"`, 기억 콜백 정상 출력, `0:10` 정상, `KR→EN` 전환 깨끗, 콘솔/HTTP 에러 0건).

## 2026-12-12 (Day 2 — 전 시간대 정적 보이스 완성 & 퍼널 계측 준비)
- 전 시간대 `0ms` 정적 보이스 6종 완성 (`public/voices/`):
  - `drop-morning-ko.wav` (`17.1s`, `252KB`)
  - `drop-afternoon-ko.wav` (`6.7s`, `346KB`)
  - `drop-late-night-ko.wav` (`14.8s`, `260KB`)
  - `sample-coffee-ko.wav` (`8.3s`, `497KB`)
  - `sample-ticket-ko.wav` (`59.0s` — 무료 RPM 대기 발생, 사전 정적 캐싱 필요성 재입증, `446KB`)
  - `keepsake-ko.wav` (`7.4s`, `532KB`)
- 실유저 테스트용 퍼널 계측 API(`src/app/api/events/route.ts`) + 클라이언트 fire-and-forget 트래커(`src/lib/analytics.ts`) + 선택형 Supabase 스키마(`supabase/schema.sql`) 추가.
- `tsc --noEmit` + `next build` 통과 (`2.8s`).

## 2026-12-13 (Day 3 — Vercel 실배포 검증 & SSR 타임존 하이드레이션 버그 해결)
- Vercel 실배포 완료: `https://my-day-receipt.vercel.app`
- 프로덕션 모바일(`390×844`) 7단계 종단 테스트 결과:
  - 라이브 `/api/reply`: `1,213ms` (`source: "gemini"`), 라이브 `/api/receipt`: `1,120ms` (`source: "gemini"`), `drop-late-night-ko.wav` & `keepsake-ko.wav` HTTP 206 정상, `9:16` PNG(`1.5MB`) 정상, `KR→EN` 정상.
  - **프로덕션 전용 버그 발견:** 첫 로드 시 콘솔에 `Uncaught Error: Minified React error #418` (Hydration Mismatch) 발생.
  - **원인:** `MyDayReceiptApp.tsx`에서 `useMemo(() => getTimeOfDayDrop(), [])`로 초기 시간대 드롭을 결정 → Vercel SSR 서버는 `UTC(17시, afternoon)`, 한국 브라우저는 `KST(02시, late_night)`로 렌더링해 서버·클라이언트 HTML이 불일치.
  - **해결:** 초기 상태는 고정 기본 슬롯(`drops[1]`)으로 SSR/클라이언트를 일치시키고, 마운트 직후 `useEffect` 안에서 `setDrop(getTimeOfDayDrop())`으로 사용자 현지 시간대 반영.

- **실제 아이폰 프로덕션 실사용 테스트(스크린샷 6장 검수)에서 발견한 실전 버그 4건 수정:**
  1. 문장 절단 버그: 사용자가 `"같이 화이팅하자"`라고 보내자 HARU가 `"화이팅 같은 뻔한 소리 말고..."`라고 답했는데, `sanitizeHaruText()`의 `.replaceAll("화이팅", "")`가 앞단어만 도려내 `"같은 뻔한 소리 말고..."`로 문장이 깨짐 → 맹목적 단어 삭제 제거, 이모지·고객센터 종결어만 안전 정제.
  2. 미니 답장 중복 전송 & 클리셰/환각: `MyDayReceiptApp.tsx`가 `history`에 방금 보낸 `userMsg`를 포함해 보내고 서버가 다시 `userMessage`를 붙여 **같은 말이 두 번 전송**됨 + 책 사진만 올렸는데 `"책상 앞에 바르게 앉아 있던"` 환각 + 유저 영수증 `locationTag`에 `SEONGSU STUDIO` 누출 → `history` 중복 제거, 없는 인물·자세 환각 및 `SEONGSU STUDIO` 혼입 금지, 미니 답장 클리셰 제한.
  3. 영수증 시각 9시간 오차: 아이폰 새벽 `02:39 AM (12/13)`인데 Vercel UTC 서버가 `2026.12.12 05:38 PM`으로 인쇄 → 클라이언트 현지 시각(`clientTimeLabel`) 전달로 해결.
  4. `JSON.parse` 예외를 `generateWithRetryAndFailover` 안으로 이동해 드문 JSON 문법 오류도 자동 재시도로 복구.
