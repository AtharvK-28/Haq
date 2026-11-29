# Demo video script (3 minutes, PRD §11)

Record the screen at phone size with sound. Say the Hindi lines yourself into a real microphone; the app's replies are its own voice. English subtitles for every Hindi line.

**Before recording**

- `docker compose up -d --build`, then open http://localhost:3000/demo and press **Reset demo**.
- Chrome, microphone allowed, Hindi selected. Close other tabs; turn off notifications.
- Do one full practice call, then **Reset demo** again.
- The payday line is only said on Fridays and Saturdays; the rest is the same every day.

| Time | On screen | You say | Expect from the app |
|---|---|---|---|
| **0:00–0:20 The problem** | A black or plain cement-colour card, or your own photo of a labour naka (no one else's photo) | (voice-over) "A construction worker is hired by word of mouth and paid in cash. When the contractor says 'next week', it's the worker's memory against the contractor's. Many can't read or write. So we built a diary you only have to speak to." | |
| **0:20–0:40 Start** | Call screen; press the mic | "Nahi." "Nahi." (the two start-of-call questions) | It greets Raju, then offers the last day: "Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?" |
| **0:40–1:00 A day, three words** | The read-back card | "Haan." … "Do sau." … "Haan." | "Kitne paise mile?" → "…650 tay, 200 mile, 450 baaki. Sahi hai?" → "Likh liya. Ramesh ka kul baaki ₹1,350." |
| **1:00–1:20 Correct it** | | "Parson ka 650 nahi 600 tha." … "Nahi." | It asks before changing a saved day. (Voice-over: "Nothing changes without a yes.") |
| **1:20–1:35 Ask** | | "Ramesh ka kitna baaki hai?" … "Ramesh ne 500 diye." … "Haan." | "…₹1,350 baaki hai" → "Ab Ramesh ka baaki ₹850. Sahi hai?" → "Likh liya…" |
| **1:35–1:50 When it goes wrong** | | Mumble twice (nonsense sounds) | The first time it asks again; the second, it asks one question at a time. (Voice-over: "If it can't understand you, it helps. It doesn't give up.") |
| **1:50–2:15 Getting it paid** | The claim file opens | "Helpline pe kya bolun?" | It reads out Raju's case against Prakash, and the number. Show the same lines at the top of the claim file. |
| **2:15–2:45 Why it's safe, why it lasts** | Verify page, then the terminal with `docker compose up` | (voice-over) "The contractor is never contacted. No wage is saved without 'haan'. Every entry is sealed, so it can't be quietly changed. And it runs with no API keys: our own rules understand the speech, and the voices are free and offline." | |
| **2:45–3:00 Pilot and ask** | The naka poster page (/poster) | (voice-over) "Next: three Mumbai nakas, a thousand workers, with a union or NGO partner. We'd like an introduction to one. हक़: say what happened, and it can't go missing." | |

**Keep it honest on camera**

- Say the data is fictional. Don't show a real person's number, or a real bank or contractor.
- The ₹70 crore figure (June 2026) is India Labourline's, reported by Aajeevika Bureau. It is not ours.
- Don't call the record "legal proof". Say "dated evidence a union or helpline can use".
- Don't say the app keeps audio on the device: Chrome sends speech to Google.

**If the microphone misbehaves:** press लिखें / Type and type the same words. It is the same conversation; say so on camera.
