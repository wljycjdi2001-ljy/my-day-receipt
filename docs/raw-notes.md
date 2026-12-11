# Raw Working Notes (`MY DAY RECEIPT`)

> 작업 중 발생하는 에러 로그, 실험 결과, 아이디어, "왜 안 되지?"를 형식 없이 날것 그대로 기록하는 1차 트랙.
> 유의미한 항목만 선별해 `docs/engineering-log.md`의 4단 템플릿으로 승격한다.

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
  - 해결: `/api/receipt` 응답에 `haruDropPsByLocale` 추가 및 상태 타입 확장(`string | { ko: string; en: string }`), 혜택 코드 버튼에 `shrink-0 whitespace-nowrap` 적용, 390px 기준 카피 길이 보정 후 `tsc --noEmit` 재통과 (`f100e89`).
  - 판단: 단순 문법 오류가 아니라 에러 0건 상태에서 글로벌 몰입을 깨는 UX 결함(기준 #3)이므로 `engineering-log.md` Entry #03 (`#Sensory`)으로 승격 기록.
- 미해결 / 다음 검증 과제:
  - `.env.local`에 `GEMINI_API_KEY` 미연결 상태 → 실제 사진 Vision 지연시간 실측 및 15-Case Eval 미실행.
  - TTS(`ELEVENLABS_API_KEY`) 귀 검증 미완료 → 동적 TTS vs 사전 큐레이션 보이스 풀 최종 Go/Kill 결정 필요.
  - 실제 iPhone Safari / Android 실기기에서 `9:16` Canvas 한글 폰트 렌더링 및 `Web Share API` 테스트 필요.
  - Git 커밋 작성자 이메일이 `.local` 자동값으로 설정되어 있어 GitHub 푸시 전 `user.name`/`user.email` 정리 필요.
