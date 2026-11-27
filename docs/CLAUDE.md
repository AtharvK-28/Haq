# CLAUDE.md — Mazdoori Hisaab

You are building **Mazdoori Hisaab**, a voice-only wage diary for India's daily-wage workers, for the *India Runs on Voice* hackathon (Round 2). **Hard deadline: 30 Nov 2026, 11:59 pm IST. Single submission.**

## Read first (in this order)
1. `IDEATION.md`: why the product exists
2. `PRD.md`: what to build; §4 demo flow and §6 error handling are the scoring core
3. `TRD.md`: how to build it (stack, parser spec, state machine, APIs, Docker)
4. `DESIGN_SYSTEM.md`: tokens, components, copy tone
5. `TASKS.md`: build order and checklist; tick items off as you go

When docs conflict: **hackathon rules (TRD §1) > PRD > TRD > design system**.

## Non-negotiables
- **The app must start and run the full demo flow with NO API keys and NO `.env`.** The rule-based parser is the primary path; the LLM is an optional upgrade with silent fallback.
- `docker compose up` from a fresh clone → `http://localhost:3000` shows the call screen.
- Never save a work or payment entry without a spoken confirmation ("haan").
- The contractor is never contacted. There is no feature that sends anything to a contractor.
- No native npm dependencies (no better-sqlite3, canvas, sharp-dependent features). Storage is a JSON file.
- No secrets in the repo. `data/` is gitignored (keep `data/.gitkeep`).
- Original code ≥300 lines. Don't scaffold from a large starter template.

## How to work
- Build the **pure core first** (`lib/parser`, `lib/dialog`) with Vitest tests from TRD §6 before any UI. Run `npm test` after each change to these modules.
- Keep `lib/parser` and `lib/dialog` free of browser and Node APIs so they run identically client- and server-side and in tests.
- Then the speech layer, then API routes and store, then UI, then Docker, then README.
- After each milestone in `TASKS.md`: run `npm run build` and `npm test`, fix all errors, then tick the box.
- Prefer small, readable modules. TypeScript strict. No `any` in `lib/`.
- Reply copy comes only from `lib/dialog/replies.ts` (`{deva, roman}`); TTS speaks `deva`, captions show both.
- Use design tokens from `DESIGN_SYSTEM.md` via Tailwind theme extension; no raw hex values in components.

## Commands (create these scripts)
```
npm run dev       # next dev on :3000
npm run build     # next build (standalone)
npm start         # node .next/standalone/server.js
npm test          # vitest run
npm run lint
docker compose up --build
```

## Gotchas
- Chrome `hi-IN` speech recognition returns **Devanagari** text. The parser must handle Devanagari and Roman (TRD §5.2).
- `SpeechRecognition` needs a secure context: works on `localhost` and HTTPS only. Show a banner and the demo text input otherwise.
- Chrome sometimes reports `confidence = 0`; treat 0/undefined as 0.7 (TRD §8).
- Stop recognition while TTS speaks, or the app hears itself.
- `speechSynthesis.getVoices()` loads asynchronously; wait for `voiceschanged`.
- jsPDF can't render Devanagari. Use the printable `/record` page + `window.print()`.
- On Vercel (live link) the filesystem is ephemeral: use the in-memory store when `process.env.VERCEL` is set.
- Next.js `output: 'standalone'` is required for the small Docker image; copy `public/` and `.next/static` into the runner stage.

## Definition of done
Every box in `PRD.md §10` and `TASKS.md` is ticked, and a fresh `git clone` + `docker compose up --build` runs the demo flow in Chrome.
