# Mazdoori Hisaab: Build checklist

Build order from `CLAUDE.md`. After each milestone: `npm test` and `npm run build`, fix everything, then tick.
Deadline: **30 Nov 2026, 11:59 pm IST**.

## M1 · Pure core (no browser/Node APIs)
- [x] `lib/types.ts`: data model (TRD §4) + ParseResult (TRD §5.1)
- [x] `lib/parser/normalize.ts`: NFC, Devanagari digits, nukta/chandrabindu folding, keyword lexicon (both scripts), phrases
- [x] `lib/parser/numbers.ts`: Hindi/Marathi/English number words, saadhe/dedh/dhai/sava/paune, "six fifty"
- [x] `lib/parser/intents.ts`: rules in TRD §5.3 order
- [x] `lib/parser/entities.ts`: amounts, contractor, site, date, name, corrections
- [x] `lib/parser/fuzzy.ts`: name key + Jaro-Winkler × edit similarity (auto ≥0.8 / ask 0.5–0.8 / new)
- [x] `lib/parser/translit.ts`: Devanagari ⇄ Roman for names and TTS
- [x] `lib/dialog/replies.ts`: every line as `{deva, roman}`
- [x] `lib/dialog/machine.ts`: pure reducer, all TRD §7 states
- [x] `lib/money.ts`: ₹ en-IN formatting, balances, day counts
- [x] `lib/seed.ts`: Raju, Ramesh ₹900/2 days, Suresh ₹300
- [x] Tests: every TRD §6 case + state machine (demo flow, NO→CORRECTION→YES, slot mode, §6 rows): 70 passing

## M2 · Speech layer
- [x] `lib/speech/stt.ts`: webkitSpeechRecognition, interim, 3 alternatives, confidence 0 → 0.7, no-match → noise
- [x] `lib/speech/tts.ts`: Hindi voice selection after `voiceschanged`, queue, rate 0.95, Roman fallback voice
- [x] `lib/speech/mic.ts`: waveform levels + MediaRecorder per utterance
- [x] Silence timers 6 s / 15 s, stop listening while speaking, auto-restart on Chrome's silent end

## M3 · Store + API
- [x] `lib/store/db.ts`: JSON file, write lock, atomic write, seed on first run, in-memory on Vercel / unwritable dir
- [x] `/api/health`, `/api/session` (GET/POST/PATCH), `/api/parse`, `/api/entries` (+`[id]`), `/api/drafts`, `/api/balance`, `/api/audio` (+`[file]`), `/api/demo/reset`
- [x] Server rejects unconfirmed entries (`confirmed !== true` → 400)
- [x] Optional LLM path (`lib/llm.ts`): Anthropic SDK, structured output + Zod, 2 s timeout, silent fallback

## M4 · UI
- [x] Call screen: PhoneBar, banners, CaptionList, DraftCard (✓/✗), MicButton (tap/hold/Space), Waveform, End call, DemoInput
- [x] Diary: total, BalanceCards with ▶ सुनिए, entry list with ▶ original audio, Make record
- [x] Record: printable dated table, worker's own words, voice-confirmed footer, `@media print`
- [x] Design tokens via Tailwind theme (no raw hex in components), dark mode, reduced motion, focus ring
- [x] Verified in Chromium (Playwright, demo input): full PRD §4 flow, no console errors

## M5 · Docker + docs
- [x] `Dockerfile` (multi-stage, standalone), `docker-compose.yml` (3000:3000, optional .env, ./data volume), `.dockerignore`
- [ ] **Verify `docker compose up --build` from a fresh clone** (Docker Desktop was not running during the build session)
- [x] `.env.example`, `README.md` (run steps, Chrome note, voice tips, demo script, Mermaid diagram, keyless design)

## M6 · Extra features (added 27 Nov)
- [x] Repeat: "phir se boliye" / "dobara" / "kya bola" repeats the last real reply (not retry prompts)
- [x] Undo by voice: "pichhli entry hatao" → read back → "haan" → append-only `void` entry; "hatao" mid-confirm drops the draft
- [x] Tamper-evident record: SHA-256 chain sealed server-side, verification code + per-row seal on /record, edits/deletes refused by the API, legacy data sealed on load
- [x] Spoken summary: "is hafte / is mahine / aaj ka hisaab sunao", optionally per contractor
- [x] Marathi (US-12): replies, number words (साडे सहाशे), fused suffixes (रमेशकडे, रमेशने), हो/नाही, mid-call language switch, Marathi voice if installed
- [x] Several days at once: "teen din … roz 650 tay", "kul 1950", "roz 200 mile", "do din pehle"; one entry per day, oldest days paid first; undo removes the whole save
- [x] Share the record: share sheet / WhatsApp text with the verification code, worker-initiated only
- [x] Compact confirm card (date + contractor + site on one line) for small screens
- [x] 100 tests passing; full flows verified in Chromium; tamper detection verified by editing db.json
- [ ] **Native Marathi speaker review of `lib/dialog/replies.ts` (MR block)**

## M7 · Round 3 (27 Nov)
- [x] Language bug: English now has real English replies (spoken in English); Marathi says when no Marathi voice is installed
- [x] English input: "worked for X", "got 500 from X", "X paid 500", "how much does X owe", "not 650, 600", "per day"
- [x] Complaint letter by voice: "shikayat banao" → `/complaint` letter in hi/mr/en from the sealed record, editable recipient, print/share
- [x] Verify page for unions: `/verify` + `/api/verify` (code or pasted message, state as shared, later entries noted, masked phone, rate-limited)
- [x] Voice PIN: set by voice (said twice), unlock by voice, hashed server-side, 30-min HttpOnly unlock, 5-try lockout, all data routes and pages gated, digits masked and kept from the LLM
- [x] Overdue nudges at call start (≥7 days, oldest-first payment matching) and on diary cards
- [x] UI redesign: app shell (bottom tabs on mobile, sidebar on desktop), docked mic, welcome card, diary timeline, Papers, Verify, Settings, About, 404, locked/empty states, tinted shadows, paper tokens for print
- [x] Speaker cancel resolves the current line immediately (interrupts and PIN checks no longer wait for a cancelled utterance)
- [x] 118 tests passing; all flows verified in Chromium at 390px and 1366px

## M8 · From one diary to collective power (27 Nov)
- [x] Work-day statement: WORKDAYS intent (hi/mr/en), 12-month distinct-day count, `/statement` with months, sites, corroboration, union attestation box, disclaimer
- [x] Co-worker corroboration: same contractor + site + day among consenting workers; badges in diary, column in record, count on Verify, live spoken "do aur saathiyon ne bhi…" after save
- [x] Union console `/union`: access code (demo `SANGH-2026`), KPIs, contractor patterns, members with welfare readiness, member statements, collective complaint (hi/mr/en) addressed to a labour office
- [x] Consent: `shareWithUnion` per worker, by voice ("union ke saath share karo") or Settings; non-sharing members excluded everywhere
- [x] Naka demo seed (`seedNaka`) for the app; minimal `seedDB` kept for PRD tests
- [x] Fixed: Roman "did" was read as दीड (1.5); "praman patra" no longer triggers a complaint
- [x] 137 tests passing; full story verified in Chromium
- [ ] Check the 90-day rule and who may certify it in Maharashtra before the pitch (we present it as a supporting statement)

## M9 · Free natural voices (27 Nov)
- [x] `tts/` Piper service (Python stdlib HTTP + piper-tts 1.8.0): Hindi `hi_IN-rohan-medium`, Marathi `mr_IN-google-medium`; voices download on first start into `data/voices`; failure is non-fatal
- [x] `/api/speech/tts` proxy with LRU cache; `/api/health` reports server voices; "₹" amounts rewritten to "N रुपये" (Piper drops ₹)
- [x] Browser speaker prefetches server audio while the previous line plays; falls back to the device voice on any failure; cancel stops playback
- [x] Marathi copy made gender-neutral (the free Marathi voice is female)
- [x] Verified locally: Hindi/Marathi 0.2–0.5 s per line, cached repeats 7 ms, English stays on device voice, service down → device voice with no errors
- [ ] Verify the `tts` image in `docker compose up --build` (Docker Desktop not running in the build session)
- [ ] Listen to the sample WAVs and pick the Marathi speaker (0–8) and pace
- [x] Hindi voice switched to `hi_IN-priyamvada-medium` (chosen by ear); Hindi first-person lines and mic labels now feminine ("sun rahi hoon"). Note: PRD §6 wrote "Main sun raha hoon"; changed to match the voice
- [ ] Priyamvada is CC BY-NC-SA 4.0: fine for the hackathon; a commercial launch needs another Hindi voice

## M10 · More things to say during a call (27 Nov)
- [x] Promises to pay (due day from weekday / "kal" / "agle somvar" / "N tareekh"), asked about on the due day; "nahi" saves a `broken` entry linked by `promiseId`
- [x] Advances (payment `advance`, negative balance read as advance outstanding) and disputed cuts (`deduction`, not taken off what is owed)
- [x] Half day (half the usual wage by default) and overtime (`overtime` + `hours`, included in `agreed`)
- [x] Injury (`incident`), day without work (`nowork`, no contractor, saved at once, undoable)
- [x] Questions: where did I work, when was I last paid, days with one contractor, read last N entries
- [x] Fix a saved entry by voice: void + corrected copy, after "haan"
- [x] Language switch by voice (setLang effect → settings, voice, recognition) and full spoken help
- [x] New kinds shown in diary, record ("Also recorded"), complaint letter (broken promises, cuts, injuries), statement (injuries), union console (broken promises, cuts, no-work days)
- [x] LLM parser defers to the rules for intents its schema doesn't know
- [x] 195 tests; browser-checked on the production build (desktop + mobile)
- [ ] Native Marathi review of the new lines

## M11 · The naka, together (27 Nov)
- [x] Contractor check before taking work (`lib/insights.ts`, `/api/insights/contractor`): co-workers' counts only, threshold 2, asker excluded
- [x] Going rate at a naka over 7 days (`/api/insights/rate`), threshold 3, compared with the worker's last wage
- [x] Legal-minimum gap (`lib/minwage.ts`, `MIN_WAGE_DAILY`): by voice, once per call after a save below it, and in the claim file
- [x] Voice note for home (`/home-note`): server voice WAV shared as a file from the phone, or text
- [x] Nightly public anchors (`lib/anchor.ts`, `/ledger`, `/api/anchors`): Merkle root of chain heads, printable, OpenTimestamps stamping (verified live: calendar answered, `.ots` downloads); `/verify` shows the anchor
- [x] Escalation ladder (`lib/escalation.ts`): 15 days → complaint letter, 30 days → `/claim` file; offered once (`worker.escalated`)
- [x] Keypad-phone simulator (`/phone`): IVR keys over the same dialog
- [x] Co-worker witness (`lib/witness.ts`, `/api/witness`): asked on the co-worker's own call; diary badge, claim, verify
- [x] Welfare schemes by voice; statement lists them (amounts only where confirmed)
- [x] "Sab milke" pledges (`/api/pledge`): asked privately; union collective complaint opens at 3 and names only those who agreed
- [x] Call-start question queue (escalation → witness → collective), one at a time; anything else drops it until next call
- [x] Address changed from "bhai"/"भाऊ" to the gender-neutral "ji"/"जी" (Sunita, Lakshmi). PRD/DESIGN_SYSTEM examples still say "bhai"
- [x] 228 tests; production build browser-checked
- [ ] Check the minimum wage figure against the current Maharashtra notification before any real use
- [ ] Native Marathi review of the new lines

## M12 · On the site, for real (27 Nov)
- [x] Offline: web manifest + service worker (pages and built assets; never API data), session copy on the phone (not for PIN-protected workers), outbox that sends in order and is retried every 4 s; server saves are idempotent. Bug found in the browser and fixed: an empty flush left a settled "in progress" promise, so later flushes never ran (unit test added)
- [x] Gang entry: crew names parsed from "…bhi the, sabko 650 tay"; head counts ("paanch log") are not money; crew members asked on their own call, saved after their own read-back, duplicates skipped (`/api/crew`, `lib/crew.ts`)
- [x] Photo proof: re-encoded on the phone (no EXIF), stored privately, SHA-256 sealed as a `photo` entry (`/api/photo`)
- [x] "Kaise baat karun?": script with the worker's own numbers
- [x] Paydays learned across consenting co-workers (`lib/payday.ts`); reminder the day before / on the day; "kab paise dete hain?"
- [x] Union map: schematic Western-line naka map + naka × week heat table (`lib/hotspots.ts`)
- [x] 247 tests; production build browser-checked (offline → online sync, offline app start, photo upload, gang both sides, map)

## M13 · A little joy (27 Nov)
- [x] Brick wall in the diary (`components/BrickWall.tsx`): one brick per work day, unpaid bricks glow red, dashed 90 line; reduced-motion respected
- [x] "Chai break": daily rights couplets (`lib/chai.ts`), hi/mr/en
- [x] Festival wishes at call start (`lib/festivals.ts`), wishes only; 2026 dates from published calendars, lunar ones with a two-day window; 2027 Gudi Padwa and Diwali not yet listed
- [x] 257 tests

## M14 · Guided tour (27 Nov)
- [x] `/demo`: personas, one-click scenes (`/?say=…`), demo date override (demo phones only, `lib/demo.ts`, yellow chip), simulated no-signal through the real outbox path, reset; linked from sidebar, Settings
- [x] Browser-checked: scenes 3, 4 + Mohan, Diwali, no signal → sealed

## M15 · UPI SMS, monthly report, phone line (28 Nov)
- [x] Bank SMS (`lib/sms.ts`): paste (🏦), voice ("bank ka SMS aaya"), share target (`/sms`, manifest); bank-backed payments sealed with `bank`/`bankRef`; duplicates, debits, OTPs handled; over-payment read-back fixed for all payments
- [x] Monthly naka report (`lib/report.ts`, `/union/report`): counts and money, no names, trend vs last month
- [x] Phone line (`lib/store/ivr.ts`, `/api/ivr/voice|gather`): TwiML, speech + DTMF, server-side effects via shared `lib/store/actions.ts` (also used by the API routes now), Twilio signature check, closed by default
- [x] 274 tests; SMS and report browser-checked
- [ ] Try the phone line on a real Twilio number (voices for mr-IN to be checked)

## Before submitting
- [ ] Real-mic run-through in Chrome (Hindi voice, noise retry, slot mode, silence timeout)
- [ ] Push to a public GitHub repo; fresh clone → `docker compose up --build` → http://localhost:3000
- [ ] Optional: Vercel live link
- [ ] Demo video ≤3 min (PRD §11)
- [ ] Pitch deck (PRD §12)
- [ ] PRD §10 acceptance boxes ticked
