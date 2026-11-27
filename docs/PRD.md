# Mazdoori Hisaab — Product Requirements Document (PRD)

Version 1.0 · Round 2 prototype · Owner: Atharv Kharade
Related: `IDEATION.md`, `TRD.md`, `DESIGN_SYSTEM.md`

---

## 1. Goal

Ship a browser prototype where a daily-wage worker can log work, confirm it by voice, ask their balance, log payments and generate a private record, **entirely by speaking**, with **no API keys required**.

## 2. Users and persona

**Raju (primary demo persona)**
- 34, construction labourer, from Darbhanga (Bihar), works in Mumbai
- Speaks Hindi plus some Bhojpuri; says numbers in Hindi and English
- Reads very little; uses a cheap Android phone mostly for calls and WhatsApp voice notes
- Works for 2–3 contractors a month; has lost money to "next week" promises

**Secondary:** union or NGO volunteer who receives the worker's printed record (view-only, no account).

## 3. User stories

| ID | As a… | I want to… | So that… | Priority |
|---|---|---|---|---|
| US-1 | worker | be greeted by name when I start | I know it's my diary | P0 |
| US-2 | worker | log a day's work in one sentence | it takes seconds | P0 |
| US-3 | worker | hear the entry read back and say haan/nahi | I can trust it without reading | P0 |
| US-4 | worker | correct one part by voice ("650 nahi, 600") | I don't repeat everything | P0 |
| US-5 | worker | ask how much a contractor owes me | I know before payday | P0 |
| US-6 | worker | log a payment ("Ramesh ne 500 diye") | the balance stays right | P0 |
| US-7 | worker | say "record banao" to get a dated record | I can show a union or helpline | P0 |
| US-8 | worker | be asked one simple question at a time if I'm not understood | noise doesn't stop me | P0 |
| US-9 | worker | have any unconfirmed entry read out next time | nothing is lost | P1 |
| US-10 | worker | replay my original audio for an entry | it's my own proof | P1 |
| US-11 | new worker | give my name by voice the first time | onboarding needs no typing | P1 |
| US-12 | worker | choose Hindi or Marathi | I hear my language | P2 |

## 4. Core flow (the demo flow, must work end to end)

| # | Worker says | System does | System says (spoken + caption) |
|---|---|---|---|
| 1 | *(presses mic)* | Looks up phone number | "Namaste Raju bhai. Aaj ka hisaab boliye." |
| 2 | "Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile." | Parses: date=today, contractor=Ramesh, site=Borivali, agreed=650, paid=200, balance=450. Creates a **draft** | "Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?" |
| 3a | "Haan" | Saves entry (confirmed=true) | "Likh liya. Ramesh ka kul baaki ₹1,350." |
| 3b | "Nahi, 650 nahi 600" | Updates only `agreed` | Re-reads the corrected entry, asks "Sahi hai?" |
| 4 | "Ramesh ka kitna baaki hai?" | Sums the balance for Ramesh | "Ramesh thekedaar ka kul ₹1,350 baaki hai, teen din ka." |
| 5 | "Ramesh ne 500 diye." | Creates a payment draft | "500 mile. Ab Ramesh ka baaki ₹850. Sahi hai?" → "haan" → saved |
| 6 | "Record banao" (optionally "Ramesh ka") | Generates a printable record | "Ramesh thekedaar ka record bana diya. Aap ise union ya helpline ko bhej sakte hain." |

## 5. Intents

| Intent | Example utterances (Roman and Devanagari both supported) |
|---|---|
| `LOG_WORK` | "aaj Ramesh ki site pe kaam kiya 650 tay 200 mile", "कल सुरेश के यहाँ काम किया सात सौ तय" |
| `LOG_PAYMENT` | "Ramesh ne 500 diye", "सुरेश ने दो सौ दिए" |
| `ASK_BALANCE` | "Ramesh ka kitna baaki hai", "कुल कितना बाकी है" |
| `MAKE_RECORD` | "record banao", "Ramesh ka record banao", "रिकॉर्ड बनाओ" |
| `CONFIRM_YES` | "haan", "ha", "sahi hai", "theek hai", "हाँ", "हां", "सही है" |
| `CONFIRM_NO` | "nahi", "galat", "नहीं", "गलत" |
| `CORRECTION` | "650 nahi 600", "Borivali nahi Andheri", "६५० नहीं ६००" |
| `GIVE_NAME` | onboarding: "Mera naam Raju hai", "Raju" |
| `UNKNOWN` | anything else → help prompt |

## 6. Error and edge-case behaviour (scored heavily, must be implemented)

| Situation | Detection | Response |
|---|---|---|
| Noise or low confidence | ASR confidence < 0.5 or empty transcript | "Awaaz saaf nahi aayi, ek baar phir boliye." |
| Two failures in a row | failure counter ≥ 2 | Switch to **slot mode**: ask one field at a time: "Kis thekedaar ke paas kaam kiya?" → "Kitne paise tay hue?" → "Kitne mile?" |
| Missing field | required field null after parse | Ask only for that field, e.g. "Kitne paise mile?" |
| Mixed languages / number words | normalizer | "six fifty" = "saade chhe sau" = "650" = "६५०" |
| Fuzzy contractor name | similarity to saved names | If ≥0.8, auto-match. If 0.5–0.8, ask "Ramesh thekedaar, Borivali wale?" |
| New contractor | no match | "Naya thekedaar: Mahesh. Sahi hai?" |
| Suspicious numbers | paid > agreed, or agreed > 3× worker's median | "200 tay aur 650 mile? Sahi hai?" |
| Silence | no speech 6 s | "Main sun raha hoon, boliye." At 15 s: "Phir se call kariye." and the session ends |
| Unconfirmed draft at session end | draft exists | Saved as draft; read out at the next session start |
| Unknown intent | parser returns UNKNOWN | "Aap bol sakte hain: aaj ka kaam, kitna baaki, ya record banao." |
| Mic blocked or unsupported browser | permission error or no SpeechRecognition | Clear banner, plus a text box marked "demo input" so judges can still test |

**Rule: never save a work entry or payment without a spoken confirmation.**

## 7. Screens

1. **Call screen** (home): phone-number field (simulated caller ID), language toggle, big mic button, live waveform, conversation captions (worker and app bubbles), current draft card.
2. **Diary screen:** balance card per contractor, list of entries (date, contractor, site, agreed, paid, balance, status, ▶ replay audio).
3. **Record screen:** printable dated summary for one or all contractors (Print / Save as PDF). Reachable **only** via the "record banao" voice intent or from the diary.

## 8. Demo data (preloaded)

- Worker: Raju, phone `+919800000001`, language `hi`
- Contractors: Ramesh (Borivali), Suresh (Andheri)
- 5 past entries giving Ramesh a balance of ₹900 across 2 days and Suresh a balance of ₹300, so that after logging today's ₹450, Ramesh = ₹1,350 across three days (matching the demo script)
- A "Reset demo" button restores this state

## 9. Non-functional requirements

- **Starts with no keys**: `docker compose up` → `http://localhost:3000` shows the call screen.
- Works in desktop Chrome (primary) and Android Chrome.
- Response latency: spoken reply begins < 1.5 s after the worker stops speaking (rule parser path).
- All money in whole rupees (integers). Indian digit grouping (₹1,35,000).
- Accessible: mic operable by keyboard (Space), captions for every spoken line, large touch targets.

## 10. Acceptance criteria (definition of done)

- [ ] The full demo flow (§4) runs end to end by voice in Chrome with no `.env`
- [ ] Every row in §6 is handled and demonstrable
- [ ] Parser unit tests pass (see TRD §6)
- [ ] `docker compose up` from a fresh clone works; port 3000 shows the app
- [ ] `.env.example` present; optional keys documented; app shows "key not set" for optional upgrades
- [ ] README explains run steps, voice tips and the demo script
- [ ] ≥300 lines of original code

## 11. Demo video script (≤3 min)

1. 0:00–0:20 Problem: one line plus a photo of a labour naka (own photo or none)
2. 0:20–2:15 Live flow (§4): log → correct → confirm → balance → payment → noise retry → slot mode → record
3. 2:15–2:45 Why voice, privacy by default, keyless architecture
4. 2:45–3:00 Pilot plan and ask

## 12. Pitch deck must-haves (judges read text, not images)

1. Problem and solution · 2. Users and how many · 3. Dependencies (Web Speech API, optional Sarvam/Bhashini/LLM) and **what happens if they get costly or stop working** (rule parser fallback, on-device browser speech, swap providers behind one interface) · 4. Launch plan (union/NGO partner, three Mumbai nakas, 1,000 workers, metrics from IDEATION §9)
