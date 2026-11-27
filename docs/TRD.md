# Mazdoori Hisaab — Technical Requirements Document (TRD)

Version 1.0 · Related: `PRD.md`, `DESIGN_SYSTEM.md`, `CLAUDE.md`

---

## 1. Hard constraints (from hackathon rules)

1. Public GitHub repo with `docker-compose.yml`; `docker compose up` must start the app.
2. App served on a port mapped in compose (`3000:3000`), showing **our** app, not a default page.
3. **Must start and show the main screen with no secret keys and no `.env` file.** Optional features show "key not set".
4. `.env.example` with placeholders.
5. ≥300 lines of original code written during the hackathon.

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 14 (App Router) + TypeScript** | One container, API routes, easy Vercel live link |
| Styling | Tailwind CSS with CSS variables from `DESIGN_SYSTEM.md` | Fast, token-driven |
| Speech-to-text | **Browser Web Speech API** (`webkitSpeechRecognition`), `lang` = `hi-IN` / `mr-IN` / `en-IN` | Free, keyless, Hindi support in Chrome |
| Text-to-speech | **`window.speechSynthesis`**, preferring a `hi-IN` voice | Free, keyless |
| Understanding | **Rule-based parser** (`lib/parser`), pure TypeScript, shared client/server | Keyless, deterministic, unit-testable |
| Optional understanding | `/api/parse` uses an LLM **only if** `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` is set; falls back to the rule parser on any error | Upgrade path |
| Storage | JSON file at `/app/data/db.json` via a small repository module (no native deps) | Docker-safe, zero setup |
| Audio capture for replay | `MediaRecorder` → webm blob → `POST /api/audio` → `/app/data/audio/{id}.webm` | Proof-of-speech |
| Record/PDF | Server-rendered printable HTML page + `window.print()` | Devanagari renders correctly (jsPDF doesn't) |
| Tests | **Vitest** for parser, normalizer and state machine | Fast |

Do **not** add native dependencies (no `better-sqlite3`, no `canvas`). Keep the Docker image simple.

## 3. Project structure

```
mazdoori-hisaab/
├─ app/
│  ├─ page.tsx                 # Call screen
│  ├─ diary/page.tsx           # Diary screen
│  ├─ record/page.tsx          # Printable record (?contractor=id)
│  ├─ api/
│  │  ├─ health/route.ts
│  │  ├─ session/route.ts      # GET ?phone= → worker, contractors, drafts
│  │  ├─ entries/route.ts      # GET list, POST create (confirmed only)
│  │  ├─ entries/[id]/route.ts # PATCH, DELETE
│  │  ├─ drafts/route.ts       # POST/DELETE unconfirmed draft
│  │  ├─ balance/route.ts      # GET ?phone=&contractor=
│  │  ├─ parse/route.ts        # POST {text, context} → ParseResult (LLM if key, else rules)
│  │  ├─ audio/route.ts        # POST blob → {audioUrl}
│  │  └─ demo/reset/route.ts   # POST → restore seed
├─ components/                 # MicButton, Waveform, CaptionList, DraftCard, BalanceCard, EntryRow, StatusPill, Banner
├─ lib/
│  ├─ parser/
│  │  ├─ normalize.ts          # script, digits, number words
│  │  ├─ numbers.ts            # Hindi/Marathi/English number words → int
│  │  ├─ intents.ts            # keyword lexicon → Intent
│  │  ├─ entities.ts           # contractor, site, date, amounts
│  │  ├─ fuzzy.ts              # name similarity
│  │  └─ index.ts              # parse(text, ctx): ParseResult
│  ├─ dialog/
│  │  ├─ machine.ts            # conversation state machine (pure)
│  │  └─ replies.ts            # reply templates {deva, roman}
│  ├─ speech/
│  │  ├─ stt.ts                # Web Speech wrapper + confidence + silence timers
│  │  └─ tts.ts                # speechSynthesis wrapper, voice selection, queue
│  ├─ store/db.ts              # JSON repository with a write lock
│  ├─ money.ts                 # ₹ formatting (en-IN), sums
│  └─ seed.ts                  # demo data
├─ tests/                      # parser.test.ts, numbers.test.ts, machine.test.ts
├─ data/                       # gitignored except .gitkeep
├─ Dockerfile
├─ docker-compose.yml
├─ .env.example
└─ README.md
```

## 4. Data model

```ts
type Lang = 'hi' | 'mr' | 'en';

interface Worker {
  id: string; phone: string; name: string; lang: Lang; createdAt: string;
}
interface Contractor {
  id: string; workerId: string; name: string;  // "Ramesh"
  aliases: string[];                          // ["rameshji","रमेश"]
  defaultSite?: string;
}
type EntryKind = 'work' | 'payment';
interface Entry {
  id: string; workerId: string; contractorId: string;
  kind: EntryKind;
  date: string;            // ISO date (YYYY-MM-DD)
  site?: string;
  agreed: number;          // work: agreed wage; payment: 0
  paid: number;            // money received in this entry
  transcript: string;      // raw ASR text
  audioUrl?: string;
  confirmed: boolean;      // only confirmed entries count in balances
  createdAt: string;
}
interface DB { workers: Worker[]; contractors: Contractor[]; entries: Entry[]; drafts: Entry[] }
```

**Balance** for a contractor = Σ(agreed) − Σ(paid) over confirmed entries.
"Din" count = number of confirmed `work` entries with balance contribution > 0 since the last zero balance (simple version: count of work entries with `agreed > paid`).

## 5. Parser specification (`lib/parser`)

### 5.1 Output

```ts
type Intent = 'LOG_WORK'|'LOG_PAYMENT'|'ASK_BALANCE'|'MAKE_RECORD'
            |'CONFIRM_YES'|'CONFIRM_NO'|'CORRECTION'|'GIVE_NAME'|'UNKNOWN';
interface ParseResult {
  intent: Intent;
  confidence: number;                 // 0..1 parser confidence
  fields: {
    date?: string; contractor?: string; site?: string;
    agreed?: number; paid?: number;
    correction?: { field: 'agreed'|'paid'|'contractor'|'site'|'date'; from?: string|number; to: string|number };
    name?: string;
  };
  missing: Array<'contractor'|'agreed'|'paid'>;
}
```

### 5.2 Normalization pipeline
1. Unicode NFC, lowercase, strip punctuation except digits.
2. Devanagari digits `०-९` → `0-9`.
3. **Transliteration lexicon** for keywords (Chrome `hi-IN` returns Devanagari): map both scripts to canonical tokens, e.g.
   `काम|kaam → KAAM`, `किया|kiya → KIYA`, `तय|tay|tai → TAY`, `मिले|मिला|mile|mila → MILE`, `दिए|दिये|दिया|diye|diya|de diye → DIYE`, `बाकी|बाक़ी|baaki|baki → BAAKI`, `कितना|kitna → KITNA`, `ठेकेदार|thekedaar|thekedar|contractor → THEKEDAAR`, `साइट|site → SITE`, `रिकॉर्ड|रिकार्ड|record → RECORD`, `बनाओ|banao|bana do → BANAO`, `हाँ|हां|हा|haan|han|ha|haa|सही|sahi|ठीक|theek|thik|yes → YES`, `नहीं|नही|nahi|nahin|galat|गलत|no → NO`, `आज|aaj → TODAY`, `कल|kal → YESTERDAY` (in this domain, past tense), `परसों|parson → DAY_BEFORE`.
4. **Number words → integers** (`numbers.ts`), applied before entity extraction:
   - Hindi units: एक/ek 1 … दस/das 10, plus common 11–99 forms (ग्यारह/gyarah … निन्यानवे/ninyanve). Include at least 1–20, the tens, and frequent wage numbers (पचास, साठ, सत्तर, अस्सी, नब्बे).
   - Multipliers: सौ/sau ×100, हज़ार/हजार/hazaar/hazar ×1000.
   - Fractions: साढ़े/saadhe/sade (x + 0.5) ×multiplier → "saade chhe sau" = 650; डेढ़/dedh = 1.5; ढाई/dhai = 2.5; सवा/sava = +0.25; पौने/paune = −0.25.
   - English: "six fifty" = 650, "seven hundred", "one thousand two hundred", "1.2k" optional.
   - Marathi basics: शंभर/shambhar 100, हजार 1000, साडे = साढ़े, plus 1–10.
   - "rupaye/रुपये/rs/₹" tokens are stripped but mark the adjacent number as money.
5. Output: canonical token stream with numbers as `NUM(650)`.

### 5.3 Intent rules (first match wins, in order)
1. `YES` alone (≤3 tokens) → `CONFIRM_YES`
2. `NUM NO NUM` or `X NO Y` → `CORRECTION` ("650 nahi 600" → agreed/paid by context: the field whose current value equals the first number)
3. `NO` alone → `CONFIRM_NO`
4. `RECORD` (+`BANAO`) → `MAKE_RECORD`
5. `KITNA` + `BAAKI` or `BAAKI` + `?` → `ASK_BALANCE`
6. `KAAM` or `TAY` or `SITE` → `LOG_WORK`
7. `DIYE` or (`MILE` without `TAY`/`KAAM`) → `LOG_PAYMENT`
8. In the onboarding state, any utterance → `GIVE_NAME` ("mera naam X hai" → X, else the first proper-noun-like token)
9. Else `UNKNOWN`

### 5.4 Entity rules
- **Amounts:** `NUM` immediately before/after `TAY` → `agreed`; before/after `MILE`/`DIYE` → `paid`. For `LOG_WORK` with exactly two NUMs and no markers: the larger = agreed, the smaller = paid. `LOG_WORK` with `agreed` but no `paid` → `paid = 0` **and ask** "Kuch paise mile?" (counts as missing until answered).
- **Contractor:** the token before `THEKEDAAR`; else the token before `KI|KE|KA|की|के|का` when followed by `SITE`/`YAHAN`; else the token before `NE|ने` (payments); then fuzzy-match against the worker's contractors.
- **Site:** the token before `SITE`; also "X mein/में" when X is a known site.
- **Date:** `TODAY` → today; `YESTERDAY` → today−1; `DAY_BEFORE` → today−2; default today.

### 5.5 Fuzzy matching
Normalize both names (transliterate Devanagari → Roman with a small map, drop suffixes `ji|जी|bhai|भाई|seth|सेठ|thekedaar`), then Jaro-Winkler.
≥0.8 auto-match · 0.5–0.8 ask to confirm · <0.5 new contractor (confirm).

### 5.6 Sanity checks
- `paid > agreed` on a work entry → confirmation question (PRD §6)
- `agreed > 3 × median(worker's past agreed)` or `agreed > 5000` → confirmation question
- `agreed < 50` → "Sirf ₹X? Sahi hai?"

## 6. Required parser tests (Vitest)

| Input | Expected |
|---|---|
| `Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile` | LOG_WORK, Ramesh, Borivali, agreed 650, paid 200, today |
| `आज रमेश ठेकेदार की बोरीवली साइट पे काम किया 650 तय हुआ 200 मिले` | same as above |
| `kal suresh ke yahan kaam kiya saade chhe sau tay` | LOG_WORK, Suresh, agreed 650, missing [paid] |
| `Ramesh ne 500 diye` | LOG_PAYMENT, Ramesh, paid 500 |
| `सुरेश ने दो सौ दिए` | LOG_PAYMENT, Suresh, paid 200 |
| `Ramesh ka kitna baaki hai` | ASK_BALANCE, Ramesh |
| `kul kitna baaki hai` | ASK_BALANCE, no contractor (all) |
| `record banao` | MAKE_RECORD |
| `haan` / `हाँ` / `sahi hai` | CONFIRM_YES |
| `nahi` / `नहीं` | CONFIRM_NO |
| `650 nahi 600` | CORRECTION to 600 |
| `six fifty tay two hundred mile ramesh ki site` | LOG_WORK, agreed 650, paid 200 |
| `dedh hazaar` | 1500 |
| `ढाई सौ` | 250 |
| `rameshji ne 300 diye` | contractor matched to Ramesh |
| `asdf qwer` | UNKNOWN |

Also test the state machine: draft → NO → CORRECTION → YES saves the corrected value; two failures switch to slot mode.

## 7. Dialog state machine (`lib/dialog/machine.ts`)

Pure reducer: `(state, event) → {state, effects[]}`. Effects: `speak(replyKey, vars)`, `listen()`, `saveEntry(draft)`, `saveDraft`, `openRecord(contractorId?)`, `endSession`.

States:
```
IDLE → GREETING → AWAIT_COMMAND
AWAIT_COMMAND --LOG_WORK/LOG_PAYMENT (complete)--> CONFIRMING
AWAIT_COMMAND --LOG_* (missing fields)--> ASK_FIELD(field) → … → CONFIRMING
CONFIRMING --YES--> SAVED → AWAIT_COMMAND
CONFIRMING --NO--> ASK_WHAT_WRONG ("Kya galat hai?") → CORRECTION → CONFIRMING
CONFIRMING --CORRECTION--> CONFIRMING (updated)
AWAIT_COMMAND --ASK_BALANCE--> (speak) → AWAIT_COMMAND
AWAIT_COMMAND --MAKE_RECORD--> (open record) → AWAIT_COMMAND
any --NOISE x1--> retry prompt (same state)
any --NOISE x2--> SLOT_MODE: ASK_FIELD(contractor) → ASK_FIELD(agreed) → ASK_FIELD(paid) → CONFIRMING
any --SILENCE 6s--> nudge · --SILENCE 15s--> END (draft persisted)
ONBOARDING (unknown phone) → ASK_NAME → GIVE_NAME → AWAIT_COMMAND
```
Context carried: `worker`, `contractors`, `draft`, `failCount`, `lastIntent`.

## 8. Speech layer

**STT (`lib/speech/stt.ts`)**
- `webkitSpeechRecognition`, `interimResults=true`, `continuous=false`, `maxAlternatives=3`, `lang` from the worker setting.
- Push-to-talk (hold mic or Space) **and** tap-to-toggle.
- Use `result[0].confidence`. If 0 or undefined (Chrome sometimes reports 0), treat it as 0.7. If the transcript is empty → NOISE.
- Try the alternatives through the parser; pick the first non-UNKNOWN.
- Silence timers: 6 s nudge, 15 s end, reset on speech.
- Simultaneously record via `MediaRecorder` for audio replay; upload after a confirmed save.
- Must run on `localhost` or HTTPS (secure context). Detect unsupported → banner + demo text input.

**TTS (`lib/speech/tts.ts`)**
- Prefer voices with `lang` starting `hi` (e.g. "Google हिन्दी"); fallback to any voice; always show captions.
- **Speak the Devanagari version** of each reply (a Hindi voice mispronounces Roman Hindi); show the Roman version as the caption subtitle.
- A queue so replies don't overlap; stop listening while speaking (avoid self-hearing).
- `rate` 0.95.

**Reply templates (`lib/dialog/replies.ts`)**: each key has `{ deva, roman }` with `{vars}`. Example:
```ts
confirmWork: {
  deva: '{date}, {contractor} ठेकेदार, {site} साइट। {agreed} तय, {paid} मिले, {balance} बाकी। सही है?',
  roman: '{date}, {contractor} thekedaar, {site} site. {agreed} tay, {paid} mile, {balance} baaki. Sahi hai?'
}
```
Speak numbers as digits; Chrome's Hindi voice reads them natively in Hindi.

## 9. API contracts

| Method | Route | Body / Query | Response |
|---|---|---|---|
| GET | `/api/health` | — | `{ok:true, llm:boolean}` |
| GET | `/api/session?phone=` | — | `{worker\|null, contractors, drafts, balances}` |
| POST | `/api/parse` | `{text, alternatives?, context:{state, contractors, lang}}` | `ParseResult & {engine:'rules'\|'llm'}` |
| GET | `/api/entries?phone=&contractorId=` | — | `Entry[]` |
| POST | `/api/entries` | `Entry` without id (confirmed must be true) | `Entry` |
| PATCH | `/api/entries/:id` | partial | `Entry` |
| POST/DELETE | `/api/drafts` | `Entry` | `{ok}` |
| GET | `/api/balance?phone=&contractorId?` | — | `{total, byContractor:[{id,name,balance,days}]}` |
| POST | `/api/audio` | multipart blob, entryId | `{audioUrl}` |
| POST | `/api/demo/reset` | — | `{ok}` |

The LLM path in `/api/parse`: send a strict JSON-schema prompt; validate with Zod; on any failure or timeout (2 s) → rule parser. Never block the flow on the LLM.

## 10. Environment

`.env.example`:
```
# All optional. The app runs fully without these.
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
LLM_PROVIDER=            # anthropic | openai (empty = rule parser only)
SARVAM_API_KEY=          # reserved: server-side Indian-language ASR/TTS (not required)
DATA_DIR=/app/data
```
The settings drawer in the UI shows "LLM: key not set (using built-in parser)" when absent.

## 11. Docker

`Dockerfile`: multi-stage `node:20-alpine`; `next build` with `output: 'standalone'`; run `node server.js`; `EXPOSE 3000`; create `/app/data`; seed on first start if `db.json` is missing.

`docker-compose.yml`:
```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATA_DIR=/app/data
    env_file:
      - path: .env
        required: false
    volumes:
      - ./data:/app/data
```
(If the Compose version doesn't support `required: false`, omit `env_file` and document `docker compose --env-file`. The app must start without `.env`.)

Microphone note: the browser allows the mic on `http://localhost:3000` (secure context). Remote hosts need HTTPS, which the live link provides.

## 12. Live link (optional bonus)

Deploy to Vercel. Vercel's filesystem is ephemeral, so when `process.env.VERCEL` is set the store falls back to an in-memory DB seeded per instance, plus browser `localStorage` mirroring. Document this.

## 13. Quality bar

- TypeScript strict; no `any` in `lib/`.
- `lib/parser` and `lib/dialog` are pure and fully unit-tested.
- No secrets committed; `data/` gitignored.
- README: run steps (Docker and `npm run dev`), Chrome-only note, voice tips, demo script, architecture diagram (Mermaid), keyless design explanation.
