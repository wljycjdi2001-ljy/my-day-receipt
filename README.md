# MY DAY RECEIPT — with HARU

> **Turn one everyday photo into a tangible memory receipt with pre-debut AI Artist HARU (`[FIRST TAKE]`).**  
> Global (`KR / EN`) mobile-first PWA prototype built for JYP Blue Garage `[AI Artist / AI Product Engineer]`.

## Core Experience (30-Second Loop)
1. **Zero-Friction Guest Entry:** No login wall. `HARU'S DROP` (time-of-day studio receipt + pre-cached voice) arrives immediately and auto-fills slot `1/3`.
2. **2-Click Reviewer Funnel (`1/3 -> 3/3` in 60s):**
   - `Sample 1 (Late Iced Coffee)` → Prints a 60fps thermal receipt + Web Audio tactile SFX, saves invisible episodic memory, and updates `HARU'S DROP` with a personalized 1-line `P.S.` (`2/3`).
   - `Sample 2 (Showcase Ticket Easter Egg)` → Prints a Hologram Special Edition receipt recalling Sample 1's memory + immediately unlocks HARU's 1st Keepsake (`3/3`) & POD/FANS SHOP fan perk preview.
3. **Mini Back-and-Forth (`Receipt Reply`):** 2–3 turn thread directly below each printed receipt.
4. **9:16 Instagram Story Share Card (`1080×1920`):** Deterministic HTML5 2D Canvas PNG renderer (hard Zod line/char caps + `document.fonts.load()`) + mobile `Web Share API` 2-tap share (+1 keepsake bonus).
5. **Privacy-by-Design:** Everyday photos only (no e-receipts/payment screenshots); uploaded images are analyzed in memory and immediately discarded (**Zero-Retention**).

## Tech Stack
- **Framework:** Next.js 15 (App Router, TypeScript), Tailwind CSS, Framer Motion
- **AI & Validation:** Gemini 2.5 Flash Multimodal (`@google/genai`), Zod strict schema & banned-phrase scrubber
- **Audio & Share:** Web Audio API tactile printer SFX, ElevenLabs Multilingual v2 (graceful text fallback), HTML5 2D Canvas `1080×1920` PNG
- **Security:** HMAC-SHA256 Signed HTTP-only Guest Session Cookie, IP/Session Rate Limiting, Client-side JPEG compression (max 1024px)

## Quick Start
```bash
cp .env.example .env.local
# Add GEMINI_API_KEY (and optionally ELEVENLABS_API_KEY)
npm install
npm run dev
```

## Engineering & Decision Records
- [docs/engineering-log.md](docs/engineering-log.md) — Curated `#System` / `#Sensory` / `#Decision` breakthroughs (4-stage template)
- [docs/raw-notes.md](docs/raw-notes.md) — Raw working notes & experiment logs
