# Demo video script (3 minutes, PRD §11)

**The plan:** play one conversation whole, so a judge believes it. Then move fast: one line, one screen, one label, for everything else. It ends at 2:57, so three seconds are spare.

The app's replies are its own voice and some are long (the Mahesh answer is 16 seconds). Don't wait for them. Record them whole, then **cut to the words in the "Keep" column** and let the subtitle carry the rest.

## Before recording

1. `docker compose up -d --build`, open http://localhost:3000/demo, press **Reset demo**.
2. Chrome at phone size (390 × 844), Hindi, microphone allowed. Close the first-run guide. Turn notifications off.
3. Practise Take A once, then **Reset demo** again. Reset before every take, so the amounts match this page.
4. Make a small label for the top corner of the screen (the **Label** column). Labels are how a judge counts features when the sound is moving fast.
5. Say the Hindi lines yourself, in a normal voice. Record the voice-over (VO) last, over the finished cut.

## The takes

Record these as five separate clips. Each line was typed into the app in this order and gave the reply described. Your microphone is the one thing only you can test.

| Take | Reset, press the mic, then say | What you get |
|---|---|---|
| **A. The day** | "Nahi" · "Nahi" (two start-of-call questions) · **"Haan" · "Do sau" · "Haan"** · "Parson ka 650 nahi 600 tha" · "Haan" · "Aaj Ramesh ki Borivali site pe 200 square foot tile lagaya, 15 rupaye foot, 1000 mile" · "Haan" · "Ramesh ke saath pura kaam 20000 ka theka, 5000 advance mila" · "Haan" · then mumble nonsense, twice | The whole core exchange, a correction, per-foot, theka, the helping hand |
| **B. The money** | "Nahi" × 3 · "Mahesh ke saath kaam karun?" · "Borivali naka pe aaj kya rate chal raha hai?" · "Ramesh bol raha hai sirf 650 baaki hai" · "Nahi" · "Prakash ki site Sai builder ki hai" · "Haan" · "Helpline pe kya bolun?" | The naka check, going rate, hisaab milao, builder, helpline |
| **C. Everyone** | "Nahi" × 3 · "Marathi mein bolo" · "Chai break" · "Hindi mein bolo" · "Aaj Mohan aur Imran bhi the, Ramesh ki Borivali site pe, sabko 650 tay, 200 mile" · "Haan" · "Main Meena bol rahi hoon" | Marathi, a rhyme, a gang, two people on one phone |
| **D. Taps** | On the call screen: **बैंक SMS** → the sample → send. Then tour scene 9 (no signal): save one day, then bring the signal back | Bank SMS, offline |
| **E. Pages, silent** | `/phone` (press the green button) · `/claim?contractor=c_prakash` · `/complaint?contractor=c_ramesh` · `/union` (code SANGH-2026), then its Monthly report and Mahesh's joint complaint · `/statement` · `/verify` with a code from any paper · `/diary?view=wall` · `/year` · `/ledger` · `/poster` · a terminal running `docker compose up` · a terminal running `npm test` | Cutaways from 1:07 to the end |

## The cut

**0:00–0:12 · The dispute** — plain dark card, two lines of text appearing
> VO: "Tuesday's wage is due. *Which Tuesday? Show me the account.* There isn't one: agreed by mouth, paid in cash. So we made a diary you just talk to."

**0:12–0:41 · One day, three words** — Take A, whole, no VO

| You | App | Label |
|---|---|---|
| | "Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?" | It remembers yesterday |
| "Haan." | "Kitne paise mile?" | One question at a time |
| "Do sau." | "…650 tay, 200 mile, 450 baaki. Sahi hai?" | Read back, before saving |
| "Haan." | "Likh liya. Ramesh ka kul baaki ₹1,350." | Saved only on "haan" |

Then one second of the minimum-wage line: "…sarkari kam se kam lagbhag ₹864 roz hai." Label: **Below minimum wage**.

**0:41–0:55 · However they're paid** — four quick cuts

| Take | Keep | Label |
|---|---|---|
| A | "…200 square foot, 15 rupaye foot. 3,000 tay" | By the square foot |
| A | "…poore kaam ka ₹20,000 ka theka" | A whole job, owed when finished |
| C | "Mohan aur Imran ki diary mein bhi yeh din jayega" | A gang: each confirms their own |
| D | the SMS, then the ₹500 read-back card | Paid by UPI: the bank's SMS |

> VO: "By the day, the square foot, the whole job, the gang, or UPI."

**0:55–1:07 · It forgives** — three cuts

| Take | Keep | Label |
|---|---|---|
| A | mumble → "Koi baat nahi, ek-ek karke poochhti hoon." | Can't understand? It guides |
| A | the card: Agreed ₹650 → ₹600, old one struck out | Corrections leave a trace |
| D | the saved day waiting, then sealed | No signal: kept, then sealed |

> VO: "If you stumble, it helps. If you're wrong, nothing is erased. If there's no signal, it waits."

**1:07–1:19 · Any phone, any person** — four cuts

| Take | Keep | Label |
|---|---|---|
| C | "Theek aahe, aata mi Marathit bolen." | Hindi, Marathi, English |
| C | one line of the rhyme | And a little warmth |
| C | "Meena ji ki alag diary banaun?" | Two workers, one phone |
| E | `/phone` ringing | Keypad phone (simulated) |

> VO: "Same conversation in the app, on Telegram, or on a keypad phone, simulated here until we have a number."

**1:19–1:32 · Before taking the work** — Take B

| You | Keep | Label |
|---|---|---|
| "Mahesh ke saath kaam karun?" | "…teen ka ₹7,100 baaki hai… 2 vaade tode… Sambhal ke." | What co-workers' records say |
| "…aaj kya rate chal raha hai?" | "…roz ₹650 se ₹700 mile" | The naka's going rate |

> No VO. Subtitle: "Three co-workers. ₹7,100 unpaid. Two broken promises." Small: "Counts only, never names."

**1:32–1:52 · "He says it's only 650"** — Take B, then E

| You | Keep | Label |
|---|---|---|
| "Ramesh bol raha hai sirf 650 baaki hai." | "Aapke hisaab se ₹900… ₹250 ka fark hai. Shayad 25 Nov ka din…" | Hisaab milao: the missing day |
| | the complaint letter, scrolling | A letter in three languages |
| "Prakash ki site Sai builder ki hai." | "…builder ki zimmedari hai." | Names who else must pay |

> VO, over the letter: "It finds the day the contractor left out, and writes the letter."

(The date it says is four days before the day you record.)

**1:52–2:08 · Getting it paid** — Take B, then E

| You | Keep | Label |
|---|---|---|
| "Helpline pe kya bolun?" | "…Maine Prakash thekedaar ke yahan Malad site par 62 din kaam kiya…" then the number, read digit by digit | What to say, and who to call |
| | the claim file: same lines, then the day list | One file for the labour office |

> VO, over the claim file: "Helplines like India Labourline recover wages by phoning employers. What they need is a case. This is the case."

**2:08–2:22 · Together** — E

| Screen | Label |
|---|---|
| Union console: ₹13,200 owed, three contractors overdue | Only members who chose to share |
| The monthly report | One click |
| The joint complaint | Sab milke: needs three private yeses |
| The work-day statement | 90 days for the welfare board |

> VO: "One worker can be ignored. A union sees the pattern, and a joint complaint opens only when three workers privately agree."

**2:22–2:36 · Why you can trust it** — E

| Screen | Label |
|---|---|
| A paper's QR, then `/verify`: "Genuine and unchanged" | Anyone can check it |
| `/ledger` | A public fingerprint each night |
| The brick wall, then `/year` | Every day is a brick |

> VO: "Every entry is sealed to the one before. And one rule above all: the contractor is never contacted. A tool that calls the boss costs the worker tomorrow's job."

**2:36–2:47 · It runs on nothing** — E, the two terminals
> VO: "No API keys. No accounts. One command. Our own rules understand the speech, the voices are free and run on this machine, and 581 tests pass."

Label: **docker compose up**

**2:47–2:57 · The ask** — the poster, then a plain card: हक़ and the repo link
> VO: "No one has used it on site yet. Next: three nakas, a thousand workers. Introduce us to a union. *Which Tuesday?* Now there's an answer."

## If it runs long

Cut in this order: the rhyme, `/year`, `/ledger`, the going rate, the gang. Never cut 0:12–0:41, and never cut "never contacted".

## Features shown: 30

1 same as last time · 2 read-back · 3 saved only on "haan" · 4 running total · 5 minimum-wage check · 6 square foot · 7 theka · 8 gang · 9 bank SMS · 10 guided call · 11 correcting a saved day · 12 offline · 13 Marathi · 14 chai break · 15 two people, one phone · 16 keypad phone · 17 naka check · 18 going rate · 19 hisaab milao · 20 complaint letter · 21 builder · 22 helpline case · 23 claim file · 24 union console · 25 monthly report · 26 joint complaint · 27 welfare-board days · 28 verify · 29 public ledger · 30 brick wall and year

## Keep it honest on camera

- Put "Fictional data" in a corner for the whole video. No real person's number, bank, builder or contractor.
- "Simulated" stays on the keypad phone, and don't show Telegram unless you have it running.
- If you mention ₹70 crore, it is India Labourline's figure (Aajeevika Bureau, June 2026), not ours, and we are not affiliated.
- Don't call the record "legal proof". Say "dated evidence".
- Don't say audio stays on the device: Chrome sends speech to Google. The voices that speak are local.

## Subtitles and sound

English subtitles on every Hindi and Marathi line, at the bottom, two lines at most. Keep the app's voice at full volume and drop the VO under it. No music over 0:12–0:41.

**If the microphone misbehaves:** press लिखें / Type and type the same words. It is the same conversation; say so on camera.
