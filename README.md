# MY DAY RECEIPT — with HARU

> **오늘 찍은 일상 사진 한 장을 AI 아티스트 `HARU`와 감열지 추억 영수증으로 주고받는 글로벌(`KR / EN`) 모바일 퍼스트 웹앱**  
> JYP Blue Garage `[AI Artist / AI Product Engineer]` 포지션의 핵심 질문(*"대화를 나누는 것 이상으로 일상에 함께하고, 추억을 쌓으며, 관계가 발전하는 경험"*)에 답하기 위해 제작했습니다.

- **라이브 데모 (로그인 없이 60초 체험):** https://my-day-receipt.vercel.app
- **신규 유저 상태로 처음부터 체험:** https://my-day-receipt.vercel.app/?reset=1
- **상세 트러블슈팅 & 의사결정 기록 (Entry #01~#09):** [docs/engineering-log.md](docs/engineering-log.md)
- **작업 중 원시 메모:** [docs/raw-notes.md](docs/raw-notes.md)

---

## 실제 아이폰 구동 화면

| `Today` — HARU 일상 드롭 & 사진 영수증 인쇄 | `Shoebox` — 3/3 기념품 해금 & 시크릿 보이스 |
| :---: | :---: |
| <img src="docs/assets/mobile-today.jpg" width="260" alt="Today screen on iPhone" /> | <img src="docs/assets/mobile-shoebox.jpg" width="260" alt="Shoebox screen on iPhone" /> |

---

## 1. 핵심 경험 (로그인 없이 60초 체험)

채팅창을 중심으로 두는 기존 AI 챗봇 구조 대신, **감열지 영수증이라는 물리적 오브제 교환**을 30초 코어 루프로 설계했습니다.

1. **즉시 진입 (`HARU'S DROP` · `1/3` 자동 적립):** 로그인 없이 접속하면 현재 현지 시간대(오전·오후·심야)에 맞는 HARU의 연습실/작업실 영수증과 `0ms` 사전 캐싱 보이스가 바로 열립니다.
2. **2클릭 완주 체험 (`1/3 → 3/3` 기념품 해금):**
   - **`샘플 1 (야근 아아)` 클릭 (`2/3`):** 60fps 감열지 출력 애니메이션과 Web Audio 프린터 효과음으로 영수증이 인쇄되고, 보이지 않는 기억이 저장되며 상단 `HARU'S DROP`에 개인화 추신(`P.S.`)이 추가됩니다.
   - **`샘플 2 (쇼케이스 티켓)` 클릭 (`3/3`):** 직전 샘플 1의 기억을 자연스럽게 이어 언급하는 홀로그램 스페셜 영수증이 출력되고, `Shoebox`에서 **HARU 리허설 패스 · 시크릿 감사 보이스 · 홀로그램 스킨 · POD/FANS SHOP 팬 혜택 프리뷰(`HARU-FIRST3`)**가 즉시 해금됩니다.
3. **영수증 하단 미니 답장 (`2~3턴`):** 영수증 출력 후 바로 아래에서 HARU와 짧은 대화를 이어갈 수 있습니다.
4. **`9:16` 인스타 스토리 공유 카드 (`1080×1920`):** HTML5 2D Canvas로 직접 그린 PNG 이미지를 모바일 `Web Share API`로 바로 공유할 수 있으며, 공유 시 기념품 슬롯 보너스 `+1`이 적립됩니다.
5. **개인정보 보호 설계:** 결제내역·전자영수증 스크린샷은 받지 않고 일상 사진만 허용하며, 업로드된 사진은 서버 메모리에서 분석 직후 즉시 파기합니다(미저장).

---

## 2. 핵심 트러블슈팅 & 개선 요약 (Entry #01 ~ #09)

| 구분 | 겪은 문제 | 해결 방법 | 결과 (Before → After) |
| :---: | :--- | :--- | :--- |
| `#Decision` | 초기 15개 기능 과부하, 전자영수증 외부 LLM 전송 보안 위험, 샘플 2개 vs 3/3 해금 단절 | 화면 2개(`Today`/`Shoebox`) 축소, 전자영수증 제외, `HARU'S DROP` 1/3 자동 편입 ([Entry #01](docs/engineering-log.md)) | 체험 클릭 `4회 → 2회`, 금융 개인정보 전송 `0건` |
| `#System` | `eval:haru` 1차 실행에서 모델 `404`가 Fallback에 가려져 `0/15` 실패, 영문 글자 수 초과로 Zod가 정상 응답 폐기, 라이브 `503` 트래픽 실패 | `gemini-3.5-flash-lite` 전환, Zod 기본 검사와 정제 함수 분리, `503` 재시도·백업 모델 전환·JSON 파싱 재시도 래퍼 통합 ([Entry #06·#07](docs/engineering-log.md)) | 15-Case Eval **`0% → 87% → 100%`**, 실배포 응답 **`1.12초`** |
| `#Decision` | ElevenLabs 무료 API 한국어 커뮤니티 보이스 `402` 차단 + Gemini TTS 실시간 생성 `8.3~14초` 지연 및 RPM 대기 | 3종 직접 청음 후 `Aoede`(`8.3초`) 선정, 44바이트 WAV 헤더 래퍼 구현, 전 시간대·샘플·기념품 6종 정적 캐싱 + 기본 보이스 폴백 ([Entry #05](docs/engineering-log.md)) | 핵심 보이스 6종 지연 **`8.3초 → 0ms`**, RPM 차단 회피 |
| `#Sensory` | 실제 저장한 `9:16` PNG에서 영수증 종이가 대각선 삼각형 절반만 채워짐 | `drawSerratedEdge()` 하단 톱니의 중복 `ctx.moveTo()`를 `ctx.lineTo()`로 수정 (`5cc7fbb`, [Entry #04](docs/engineering-log.md)) | 한글 폰트·바코드 유지한 채 감열지 외곽선 100% 복원 |
| `#System` | 로컬에서는 없던 `Minified React error #418`이 Vercel 실배포 직후 발생 (서버 UTC 17시 vs 한국 브라우저 KST 02시 불일치) | 초기 SSR은 고정 기본 슬롯으로 일치시키고 마운트 직후 `useEffect`에서 현지 시간대 반영 (`3e3cccd`, [Entry #08](docs/engineering-log.md)) | 글로벌 타임존 하이드레이션 에러 `0건` |
| `#Sensory` | 실제 아이폰 테스트에서 금지어 `.replaceAll()`이 문장 앞단어를 잘라냄(`"같은 뻔한 소리 말고..."`), `history` 중복 전송, 영수증 UTC 9시간 오차 발생 | 단어 강제 삭제 제거, `history` 중복 제거, 없는 인물·자세 환각 및 `SEONGSU STUDIO` 혼입 금지, 클라이언트 현지 시각(`clientTimeLabel`) 전달 (`976da85`, [Entry #09](docs/engineering-log.md)) | 문장 절단·답장 중복·9시간 오차 일괄 해결 |

### 시각 증거: `9:16` Canvas 공유 카드 서브패스 버그 (Before → After)

| Before (`moveTo()` 중복 호출로 대각선 삼각형 절단) | After (`lineTo()` 연결 수정 후 홀로그램 에디션) |
| :---: | :---: |
| <img src="docs/assets/canvas-before.jpg" width="240" alt="Canvas subpath bug before fix" /> | <img src="docs/assets/canvas-after.jpg" width="240" alt="Fixed 9:16 hologram receipt card" /> |

👉 9건의 전체 원인·시도·해결 기록은 **[docs/engineering-log.md](docs/engineering-log.md)**에서 확인할 수 있습니다.

---

## 3. 오리지널 AI 아티스트 `HARU` 설계

- **설정:** 첫 미니앨범 `[FIRST TAKE]` 데뷔를 준비하는 22세 여성 인디팝/밴드 싱어송라이터 (`KR / EN` 소통).
- **오리지널 IP를 택한 이유:** 실존 아이돌을 허락 없이 사용하면 초상권·사칭 반발·실제 스케줄 충돌이 발생합니다. 처음부터 투명한 오리지널 AI 아티스트로 설계하되, 아티스트 설정([src/lib/artists/haru.ts](src/lib/artists/haru.ts))을 모듈화해 추후 다른 AI IP나 공식 라이선스 아티스트 확장에도 대응할 수 있게 구성했습니다.

---

## 4. 기술 스택

- **Frontend / Backend:** Next.js 15 (App Router, TypeScript), Tailwind CSS, Framer Motion
- **AI / Voice:** Google Gemini `gemini-3.5-flash-lite` (Vision + JSON, `gemini-2.5-flash-lite` 백업 폴백), `gemini-2.5-flash-preview-tts` (`Aoede`) + ElevenLabs 기본 보이스 폴백, Zod 스키마 검증
- **Audio / Share:** Web Audio API 프린터 효과음 합성, HTML5 2D Canvas `1080×1920` PNG 렌더러
- **Security / Telemetry:** HMAC-SHA256 서명 HTTP-only 게스트 쿠키, Rate Limit, 클라이언트 이미지 압축(최대 1024px JPEG), `/api/events` 퍼널 계측 + 선택형 Supabase 스키마([supabase/schema.sql](supabase/schema.sql))

---

## 5. 로컬 실행 및 자동 테스트

```bash
cp .env.example .env.local
# .env.local에 GEMINI_API_KEY 입력 (선택: ELEVENLABS_API_KEY)
npm install
npm run dev
```

```bash
# HARU 15개 페르소나·스키마·기억 콜백 자동 검증 실행
npm run eval:haru

# 타입 체크 및 프로덕션 빌드
npm run typecheck && npm run build
```
