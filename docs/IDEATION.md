# Mazdoori Hisaab — Ideation

> A voice-only wage diary for India's daily-wage workers.
> Hackathon: **India Runs on Voice** (Scaler × Wispr) · Round 2 build · Theme: **Livelihoods and small business**
> Round 2 deadline: **30 Nov 2026, 11:59 pm IST** (single submission)

---

## 1. One-line pitch

A worker says one sentence at the end of the day — *"Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile"* — and Mazdoori Hisaab turns it into a voice-confirmed, timestamped wage record they can query any time by asking.

## 2. The problem

- Daily-wage construction, brick-kiln and farm workers are paid in cash, by the day or week, on verbal terms.
- Contractors delay ("baad mein dunga"), forget days, or dispute amounts.
- The worker has no record — it's their memory against the contractor's.
- Unions, NGOs and labour helplines can't act on "he still owes me something". They need dates and amounts.

## 3. Who has it

| Attribute | Detail |
|---|---|
| Users | Daily-wage labourers at city labour nakas and sites |
| Scale | Roughly 5 crore construction workers in India, plus crores more in kilns and farms |
| Where | Mumbai, Surat, Delhi sites; many are migrants from Bihar, UP, Odisha, Jharkhand |
| Languages | Hindi, Bhojpuri, Marathi, Odia, frequently mixed; English number words ("six fifty") |
| Literacy | Many cannot read or write comfortably |
| Devices | Many basic keypad phones; some low-end Android smartphones |
| Context | Noisy sites, hands full of cement or soil, ends of long shifts |
| Frequency | Daily: every working day creates a wage that can go missing |

## 4. Why voice is essential (not a feature)

1. Many users can't read a screen or type, so text UIs exclude them entirely.
2. Wage deals are made by mouth and disputes are argued by mouth. Voice matches the existing behaviour.
3. A phone call is the one technology every user already uses daily.
4. The read-back step ("450 baaki. Sahi hai?") lets a non-reader verify their own record by listening.
5. **Without voice, the product has no users.**

## 5. Core insight

Don't make workers learn bookkeeping. Let them *say what happened*, the way they'd tell a friend, and do the structuring for them.

## 6. Principles

- **Voice in, voice out.** Every action works without reading or typing. The screen is a mirror, not the interface.
- **Confirm before saving.** Nothing is saved without a spoken "haan".
- **Private by default.** The contractor is never contacted. The worker decides when a record is shared.
- **Forgiving.** Mixed languages, accents, noise and partial sentences are normal, not errors.
- **Works with zero setup.** The prototype runs without any API keys (a hackathon rule and a real-world constraint).

## 7. Prototype scope (Round 2)

The judges asked for **one core flow that works end to end**. Ours:

```
Press mic → "Namaste Raju bhai, aaj ka hisaab boliye"
→ worker logs a day → read-back → "haan" → saved, total announced
→ "Ramesh ka kitna baaki hai?" → spoken balance
→ "Ramesh ne 500 diye" → payment logged, new balance
→ "record banao" → dated, printable record
```

Simulated in a browser: the phone call becomes a big mic button. Caller ID becomes a phone-number field.

## 8. Out of scope for Round 2 (finale material)

- Real telephony (Exotel/Twilio IVR) and WhatsApp voice-note ingestion
- Multi-worker accounts with authentication
- Union/NGO dashboard
- Server-side Indian-language ASR/TTS (Sarvam, Bhashini). These are wired as optional upgrades only.

## 9. Success metrics (from the Round 1 impact answer)

3-month pilot, 1,000 workers, three Mumbai labour nakas, with a union or NGO partner:
- ≥60% of enrolled workers log ≥3 days a week by month two
- ≥90% of entries confirmed "haan" on first read-back
- ₹10 lakh of disputed wages recovered using records
- ≥70% say they'd keep using it (spoken survey)

## 10. Main risks

| Risk | Mitigation |
|---|---|
| Fear of contractor retaliation | Private diary; contractor never contacted; sharing is worker-initiated |
| Self-recorded log isn't legal proof | Pilot through unions and NGOs who use records in negotiation; timestamps plus original audio |
| ASR accuracy in noise and dialects | Read-back confirmation, slot-by-slot fallback questions, number sanity checks |
| Browser speech API limits (prototype) | Chrome supported; graceful "mic unavailable" message plus demo text input |
