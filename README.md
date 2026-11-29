# मज़दूरी हिसाब · Mazdoori Hisaab (Haq)

**A wage diary for India's daily-wage workers that is used entirely by speaking.**
Built for **India Runs on Voice** (Scaler × Wispr), Round 2 · Theme: Livelihoods and small business.

A construction worker is hired by word of mouth and paid in cash. When the contractor says "I'll pay next week", it is the worker's memory against the contractor's. Unions and helplines can get wages paid, but they need dates and amounts, and many workers can't read or write them down. So the worker says one sentence at the end of the day:

> *"Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile."*
> (Worked at Ramesh's Borivali site today, 650 agreed, 200 received.)

The app reads it back, *"…650 tay, 200 mile, 450 baaki. Sahi hai?"*, and keeps it only when the worker says **"haan"** (yes).

| Say it | Hear it back, then "haan" | A diary that adds up | A file others can act on |
|---|---|---|---|
| ![Call screen with one mic button and what is owed](docs/screenshots/1-call.png) | ![The read-back waiting for a spoken yes](docs/screenshots/2-read-back.png) | ![Month calendar: green paid, red outline unpaid](docs/screenshots/3-diary.png) | ![Claim file with what to say to the helpline](docs/screenshots/4-claim.png) |

## Try it in 60 seconds

No API keys, no accounts, no `.env`.

```bash
git clone https://github.com/AtharvK-28/Haq.git && cd Haq
docker compose up --build        # about 4 minutes the first time
```

1. Open **http://localhost:3000** in **Chrome**. Press the mic. Say **"nahi"** to the first two questions.
2. The call offers the last day again: *"Aaj bhi Ramesh thekedaar ke yahan kaam kiya…?"* Say **"haan"**, then **"do sau"** (200), then **"haan"**. That is a day's wage recorded.
3. Say **"Ramesh ka kitna baaki hai?"** (how much does Ramesh owe?).
4. Say **"helpline pe kya bolun?"** The app reads out the worker's case for a labour helpline, and opens the file behind it.

No microphone, or not Chrome? Press **लिखें / Type** and type the same words: it is the same parser and the same conversation. Every feature is one click away at **http://localhost:3000/demo**. All people, contractors and the union in the demo are fictional.

## Why it has to be voice

- Many of its users can't comfortably read or type. With no voice, the product has no users.
- Wage deals are made by mouth and argued by mouth. The read-back lets someone who can't read check their own record.
- A call is the one technology every worker already uses. The same conversation also runs on Telegram, and over an ordinary phone call through a Twilio-compatible webhook.

## What we will not compromise on

| Rule | How it is kept |
|---|---|
| **No work day or payment is saved without a spoken "haan"** | The conversation is a pure reducer (`lib/dialog/machine.ts`); the server refuses unconfirmed entries. |
| **The contractor is never contacted** | There is no code path that messages one. A worker at a naka can lose tomorrow's work for complaining. |
| **The record can't be quietly changed** | Every entry is sealed into a SHA-256 chain. Undo adds a cancelling entry; nothing is edited. Anyone with the code can check it at `/verify`, which shows only a summary. |
| **The worker owns it** | Records stay on the machine that runs the app (speech itself is recognised by Chrome; see below). Sharing is the worker's act. Co-workers see counts, never names, and only above a minimum group size. A union sees only members who chose to share. |
| **It works with nothing** | No keys, no native dependencies, no database. The parser is rules; an LLM is optional and never required. It works without signal and syncs later. |

## What's in it

- **Any way of being paid:** by the day, half day, overtime, by the square foot, or a whole job at one price (*theka*), with advances, cuts, promises and bank-SMS payments.
- **Hindi, Marathi and English,** mixed freely, with free offline Hindi and Marathi voices ([Piper](https://huggingface.co/rhasspy/piper-voices)).
- **Help for those who struggle:** one question at a time for new workers; silence is helped, not cut off; every line can be heard; bigger and darker letters.
- **What gets wages paid:** a complaint letter, a labour-office claim file, the builder's name, and what to say to [India Labourline](https://aajeevika.org/what-we-do-program/) (1800-833-9020, free), where counsellors phone employers. Aajeevika Bureau reports 57,000 cases registered, 22,000 resolved and ₹70 crore recovered as of June 2026.
- **Strength together:** co-workers vouching, the going rate at the naka, a private "sab milke" complaint that opens only when three agree, and a union console.
- **Also:** 90-day proof for the welfare board, the legal minimum by skill, a warning when an advance stops shrinking (debt bondage), a savings goal, and an evening reminder.

Every feature, with the words to say: [Demo script](#demo-script-prd-4) and the tables after it.

## How it is built

Next.js 14 and TypeScript (strict). `lib/parser` turns speech into facts; `lib/dialog` decides what to say; both are pure functions with no browser or server in them, which is why the same conversation runs in the app, on Telegram and on a phone line. **594 tests** (`npm test`). See [Architecture](#architecture), including what happens if each dependency fails.

## What is not proven yet

- **Not piloted.** It has not been used by workers on a real site. Speech was developed with typed and simulated input as well as a microphone; noisy sites and dialects such as Bhojpuri are untested.
- **Speech leaves the device.** In this prototype Chrome's speech recognition sends the audio to Google to turn it into text (Telegram voice notes go to Telegram, and to Sarvam if a key is set). The recogniser sits behind one small wrapper, so an on-device or Indian-hosted one can replace it.
- **The phone line** has been tested with simulated calls only, not a real number.
- **A self-recorded log is not legal proof.** It is dated evidence for a union, helpline or labour office to use.
- **Minimum wages and law:** the wage figures come from HR sites and are unverified. The laws cited (Code on Wages, 2019, s. 17; OSH Code, 2020) were read from secondary copies. Check both before relying on them.

---

## Run it

### Docker (recommended)

```bash
git clone <this repo> && cd <repo>
docker compose up --build
```

Open **http://localhost:3000** in **Google Chrome**, press the mic, and allow microphone access.

### Without Docker

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # parser + dialog unit tests (Vitest)
npm run build && npm start   # production (standalone) build
```

Requires Node 20+.

### Free natural voices (Hindi, Marathi)

`docker compose up` also starts **`tts`**, a small Python service running [Piper](https://huggingface.co/rhasspy/piper-voices): free, offline neural voices that run on an ordinary CPU (about 0.2–0.5 s per reply). It speaks Hindi (`hi_IN-priyamvada-medium`) and Marathi (`mr_IN-google-medium`). Both are female voices, so the Hindi replies use the feminine first person ("sun rahi hoon") and the Marathi ones are gender-neutral. On first start it downloads the voices (~140 MB) into `data/voices`. English replies use the device's Indian-English voice, since Piper has no Indian-English voice.

- **Optional by design.** If the `tts` service is down or the voices couldn't download, every reply falls back to the browser voice automatically, and the app keeps working.
- **Without Docker:** `pip install -r tts/requirements.txt`, then `VOICE_DIR=./data/voices python tts/server.py`, and set `TTS_URL=http://127.0.0.1:5000` in `.env`.
- **Settings → Language & voice** shows which voice each language uses on this device.

### Browser notes

- **Voices:** Chrome on desktop ships a Hindi voice ("Google हिन्दी") but usually no Marathi voice. In Marathi the replies are Marathi text read by the Hindi voice, and the app says so on the call screen. Settings lists which voices this device has.

- **Chrome (desktop or Android)** is required for speech recognition (Web Speech API). Other browsers get a banner and the **Demo input** text box. It uses the same parser and dialog, so every flow can still be tested.
- The microphone only works on a **secure origin**: `http://localhost:3000` or HTTPS. Opening the app on a LAN IP over plain HTTP shows the banner plus Demo input.
- Replies are spoken with a Hindi voice when the browser has one (Chrome ships "Google हिन्दी"). Without one, replies are read in Indian English. Captions always show both scripts.

---

## Guided tour: start here

Open **http://localhost:3000/demo**. Every scene is one click away, on fictional demo data:

- **Calling as** Raju, Sunita, Mohan or Imran (switches the caller ID).
- **▶ “…”** buttons (a sentence in quotes) open the call and say the sentence for you (the same path as speaking or typing it); answer with the हाँ / नहीं buttons.
- **Pretend it's another day** (demo phones only): Diwali, Ramesh's Saturday payday, Christmas, Labour Day. A yellow "Demo date" chip shows while it's on.
- **Pretend there's no signal**: the same code path as a real outage; entries wait on the phone and are sealed when it's switched back.
- **Reset demo** restores everything.

## Demo script (PRD §4)

Caller ID is prefilled with the demo worker **Raju (+91 98000 00001)**. Ramesh already owes ₹900 for 2 days, Suresh ₹300. Use **Reset demo** to restore this.

| # | Say | App says |
|---|---|---|
| 1 | *(press the mic)* | "Namaste Raju ji." Then any reminders and one-time questions (say "nahi" to move on), then yesterday's day offered again: "Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?" Answer "haan" and the money ("haan, 200 mile"), or say the whole day as in step 2. |
| 2 | "Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile" | "Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?" |
| 3 | "Nahi, 650 nahi 600" → then "600 nahi 650" | Re-reads the corrected entry each time |
| 4 | "Haan" | "Likh liya. Ramesh ka kul baaki ₹1,350." |
| 5 | "Ramesh ka kitna baaki hai?" | "Ramesh thekedaar ka kul ₹1,350 baaki hai, teen din ka." |
| 6 | "Ramesh ne 500 diye" → "haan" | "500 mile. Ab Ramesh ka baaki ₹850. Sahi hai?" → "Likh liya…" |
| 7 | "Ramesh ka record banao" | Opens the printable record · "…record bana diya. Aap ise union ya helpline ko bhej sakte hain." |

**More voice features:**

| Say | What happens |
|---|---|
| "Phir se boliye" / "dobara" / "kya bola?" | Repeats the last reply (never the retry prompt). Works at any point. |
| "Pichhli entry hatao" | "Aakhri entry: Aaj, Ramesh, 650 tay, 200 mile. Hata doon?" → "haan" → "Hata di. Ramesh ka kul baaki ₹900." Saying "hatao" during a read-back drops that unsaved entry. |
| "Is hafte ka hisaab sunao" (also "is mahine ka", "aaj ka", "Ramesh ka hisaab sunao") | "Pichhle 7 din: teen din kaam, ₹1,900 kamaye, ₹1,200 mile. Kul baaki ₹1,200." |
| "Teen din Ramesh ki site pe kaam kiya, roz 650 tay, 800 mile" | "Teen din, Parson se Aaj… Roz 650 tay, kul ₹1,950. 800 mile, 1,150 baaki. Sahi hai?" Saves one entry per day; money received pays the oldest days first. "Do din pehle…" is a date, not a count. |
| Switch the toggle to **मराठी**, then "रमेशने पाचशे दिले" → "हो" | Replies in Marathi: "Aaj, Ramesh thekedarakadun 500 milale… Barobar aahe?" Works mid-call. |
| On the record page: **Share (WhatsApp)** | Opens the phone's share sheet (or WhatsApp) with a text summary and the verification code. Only the worker can trigger it, and nothing is ever sent to the contractor. |
| "Ramesh ki shikayat banao" / "रमेशची तक्रार अर्ज बनवा" / "make a complaint letter about Ramesh" | Opens a ready-to-sign complaint letter (Hindi, Marathi or English): dates, site, amounts, oldest unpaid day, verification code, and a signature/thumbprint box. The recipient line is editable before printing. With no name, it picks the contractor who owes the most. |
| Start a call (demo data) | After the greeting: "Yaad dila doon: Suresh ka ₹300 nau din se baaki hai." Any contractor who has owed money for 7+ days is mentioned (payments clear the oldest days first). |
| "PIN lagao", then four digits twice ("char saat do ek") | Sets a voice PIN. On the next call from a new browser: "Apna chaar ankon ka PIN boliye." The diary, papers and APIs stay locked until it's said; 5 wrong tries lock it for 5 minutes. Digits are masked on screen and never sent to an LLM. Remove it in Settings. |
| Switch to **English** | Replies are spoken in English ("Today, contractor Ramesh, Borivali site. 650 agreed, 200 received, 450 pending. Is that right?"), with the Hindi line kept underneath. English input works too: "Ramesh paid 500", "how much does Ramesh owe me?". |

### From one diary to collective power

Why doesn't this exist already? Ledger apps are built for whoever pays (shopkeepers), a self-written log isn't proof, and wage theft happens one worker at a time, too small to fight. Three features answer that:

| Say / open | What happens |
|---|---|
| "Is saal kitne din kaam kiya?" / "या वर्षात किती दिवस काम केलं" / "how many days did I work this year?" | "Pichhle 12 mahinon mein 97 din ka kaam darj hai. Welfare board ke 90 din poore." It opens a **work-day statement** (`/statement`) with months, sites, co-worker backing and a box for the union to attest. Construction workers' welfare boards ask for proof of 90 days' work a year, which contractors rarely certify. The diary turns unpaid days into proof of work. It is a supporting statement, not a government certificate. |
| Save a day at a site where co-workers also logged it | Right after "Likh liya…": "Isi din isi site par do aur saathiyon ne bhi kaam darj kiya hai. Aapka record aur mazboot hua." Records of the same contractor, site and day back each other up automatically (**corroboration**). The worker sees only a count, never who. Only workers who share with their union count. |
| `/union` (demo access code `SANGH-2026`) | The **union console**: owed to members, contractors overdue, members ready for welfare registration, and contractor patterns across members ("Mahesh: 3 workers, ₹7,100, 17 days"). One click makes a **collective complaint** to a labour office or helpline, with every member's verification code. It is never addressed to the contractor. Members who haven't consented (Arjun in the demo) never appear. |
| "Union ke saath share karo" / "union share band karo", or Settings | The worker turns sharing with their union on or off at any time. |

The demo data (`seedNaka`) is a fictional naka: Raju with a year of work history, five co-workers at the same Borivali, Andheri and Dadar sites, and a demo union. **Reset demo** restores it. Set `UNION_ACCESS_CODE` to replace the demo code.

### More things to say during a call

Everything below works in Hindi, Marathi and English. Each one is sealed into the same tamper-evident record. Money is only saved after a spoken "haan"; notes with no money (a day without work, a broken promise) are saved at once and can be undone with "hatao".

| Say | What happens |
|---|---|
| "Ramesh ke saath 650 roz pe baat pakki hui, das din ka kaam" / "रमेशसोबत रोज साडेसहाशे पक्की बोलणी झाली" | **Pakki baat: the agreement at hiring.** Sealed before work starts (rate, days, site). Every later day is checked against it: "Aaj roz 700 ki pakki baat hui thi, abhi 650 bol rahe hain. 650 hi likhun?"; a day said without a wage takes the agreed rate. It opens the complaint letter and claim file ("On 22 Nov we agreed ₹700 a day… on 2 days I was paid less"). |
| "Ramesh ki shikayat labour office mein de di, sunwai 5 tareekh ko hai" / "shikayat ka kya hua?" / "तक्रारीचं काय झालं" | **What happened to my complaint.** The story doesn't end at the letter. Handing it in (where: labour office, union, police, helpline), each hearing date and the end of the case are sealed notes (undo with "hatao"). The call reminds the day before and on the day ("Kal Ramesh thekedaar wale maamle ki sunwai hai. Claim file aur sab kaagaz saath le jaiye."), and after a hearing asks for the next date. "Shikayat ka kya hua?" reads it back: "Aapne Ramesh thekedaar ki shikayat 20 Nov ko labour office mein di thi. Sunwai 5 Dec ko hai. Tab se unhone ₹500 diye; abhi ₹400 baaki hai." Hearing days show on the diary calendar. |
| Start of a call (try Arjun in `/demo`) | **The peshgi guard.** An advance (peshgi, उचल) should be recovered from wages. When the advance on record hasn't gone down after 10 days of work since the latest advance, or the contractor has cut more than was ever advanced, the next call asks, rather than accuses: "Prakash thekedaar se 1 Nov ko ₹5,000 ka advance liya tha. Uske baad das din kaam kiya, phir bhi ₹5,000 baaki hai. Kya is advance ki wajah se aap unka kaam chhod nahi sakte?" On "haan": this may be bonded labour, illegal under the Bonded Labour System (Abolition) Act, 1976 (where proven, the law treats the debt as cancelled), and the labour-office file opens. The claim file states the facts only. Asked at most once a month per contractor; no new words to learn, it reads the advances already recorded. |
| "Diwali tak 5000 bachane hain" / "aaj 200 bachaye" / "gullak se 500 nikale" / "gullak mein kitna hai?" | **The gullak: a savings goal.** "Likh liya: Diwali tak ₹5,000 bachane hain. Yaani 336 din mein roz kareeb ₹20." Festival names resolve to the festival's next date from published calendars; a date works too ("31 December tak"). Money put aside or taken out is a sealed note (undo with "hatao"); taking out more than is there is refused. Right after a payment is confirmed (money in hand), once per call and not on a day something was already saved: "Diwali ke liye gullak mein ₹4,800 aur chahiye." A progress card sits beside the brick wall in the diary. Savings carry no contractor, so they never reach the record, claim file, letters or the union console. |
| "मैं मीना बोल रही हूँ" / "मी मीना बोलतेय" / "this is Meena" | **Two workers, one phone.** Many couples share a phone. A new person introducing themselves gets the offer of their own diary ("Is phone par Meena ji ki diary nahi hai. Alag diary banaun? Raju ji ka hisaab alag rahega."), made only on "haan". Each person has their own entries, PIN and sealed chain (keyed `+91…#2`; screens and letters show only the number). Naming someone already on the phone switches to their diary, even from a locked one; while a diary is locked, "nahi" goes back to the PIN and nothing else is accepted. Only a clear "bol rahi hoon / बोलतेय / this is" makes a new diary, so "main theek hoon" never becomes a person. Works on the phone line too. Up to four people per phone. |
| "Ramesh bol raha hai sirf 500 baaki hai" / "रमेश म्हणतो फक्त पाचशे बाकी" / "Ramesh says I'm owed only 500" | **Hisaab milao: checking the contractor's number.** His figure against the sealed record, day by day: "Aapke hisaab se ₹900 baaki hai: 23 Nov ka ₹250 aur parson ka ₹650. Ramesh ₹650 bol rahe hain, ₹250 ka fark hai. Shayad 23 Nov ka din unke hisaab mein nahi hai. Shikayat patra banaun?" It finds the day (or up to 4 days) whose unpaid amounts add up exactly to the gap. "haan" opens the complaint letter. If the numbers match, it says so; if he says more, it says that too. Nothing is sent to him. |
| "Ramesh ne bola shanivar ko 2000 dega" / "सुरेश म्हणाला सोमवारी तीनशे देणार" / "Ramesh promised to pay 2000 on Saturday" | Records a **promise to pay** with its due day ("kal tak", "agle somvar", "5 tareekh"). If no day is said: "Kab dene ko bola?" When the day comes, the next call asks: "Ramesh thekedaar ne kal tak ₹2,000 dene ka vaada kiya tha. Paise mile?" Saying "haan" (or "haan, 1500 mile") turns it into a payment to confirm. Saying "nahi" records a **broken promise**, which goes into the complaint letter. |
| "Ramesh se 1000 advance liya" / "रमेशकडून हजार रुपये उचल घेतली" | An **advance**. If it is more than what's owed: "Ramesh ka ₹100 advance aap par baaki hai, aage ki mazdoori mein katega." |
| "Suresh ne 100 kaat liye" | A **disputed cut**. It is recorded but not taken off what is owed, and it appears in the complaint letter and the union console. |
| "Aaj aadha din kaam kiya Ramesh ke yahan" | **Half day**: half the usual wage, read back so it can be corrected. |
| "650 tay, 2 ghante overtime 150 extra, 200 mile" | **Overtime** is added to the day: "…2 ghante overtime 150 milakar. 800 tay, 200 mile, 600 baaki." |
| "Ramesh ki site pe chot lagi" | An **injury at work**, with contractor and date: "Doctor ki parchi aur dawa ke bill sambhaal kar rakhiye." It is listed on the work-day statement for the welfare board. |
| "Aaj kaam nahi mila" / "आज काम मिळालं नाही" / "no work today" | A **day without work**. The union console counts these per member. |
| "Kal kahan kaam kiya tha?" | "Parson aapne Borivali site par Ramesh thekedaar ke paas kaam kiya." |
| "Suresh ne aakhri baar kab diye?" / "शेवटचे पैसे केव्हा मिळाले" | "Suresh thekedaar ne aakhri baar 24 Nov ₹200 diye." |
| "Ramesh ke yahan kitne din kaam kiya" | Days of work with that contractor. |
| "Pichhli paanch entry sunao" / "kal ki entry sunao" | Reads the last entries (3 by default, up to 10), newest first. |
| "Parson ka 650 nahi 600 tha" | **Fixes a saved entry**: "Parson, Ramesh, 650 tay, 200 mile. Isme 650 ki jagah 600 kar doon?" → "haan". The old entry stays in the record, struck out, and a corrected copy is sealed after it. |
| "Marathi mein bolo" / "हिंदीत बोला" / "speak English" | Switches language mid-call (voice, recognition and settings). An entry being confirmed is read again in the new language. Never during a PIN. |
| "Kya kya kar sakte ho?" / "madad" / "what can you do?" | Lists everything above. |

### The naka, together

These use what no one else has: many workers' sealed wage records, in one place, shared by consent. Everything that crosses between workers is a count, never a name, and nothing is said until enough co-workers are behind it (2 for a contractor check, 3 for a rate, 3 owed members for a collective complaint). Nothing ever goes to a contractor.

| Say / open | What happens |
|---|---|
| "Mahesh ke saath kaam karun?" / "महेशकडे काम करू का?" / "should I work for Mahesh?" | **Check a contractor before taking the work**: "Mahesh ke saath teen saathiyon ne kaam kiya. Inmein se teen ka ₹7,100 baaki hai, sabse puraana 17 din se. 2 vaade tode. Mazdoori se ₹200 kaate. Sambhal ke…" Built from co-workers' records only, never the asker's own. |
| "Borivali naka pe aaj kya rate chal raha hai?" / "आज बोरीवलीत भाव काय आहे" | **Today's rate at the naka**: "Pichhle 7 din mein Borivali mein teen saathiyon ko roz ₹650 se ₹700 mile, aam taur par ₹650. Aapko aakhri baar ₹500 mile the, yeh kam hai. Agli baar ₹650 maangiye." |
| "Sarkari rate kitna hai?" (and after saving a day below it) | **The gap to the legal minimum**: "Sarkari kam se kam mazdoori lagbhag ₹864 roz hai. Is mahine 4 din aapko isse kam mila, kul ₹856 ka fark." Said once per call after a save below it, and cited in the claim file. See the note on the figure below. |
| "Ghar ke liye hisaab banao" / "घरी पाठवा" | **A voice note for home** (`/home-note`): the week in the family's language, played in the server voice and shared from the worker's phone as an audio file (or text on WhatsApp). |
| `/ledger` | **A public timestamp every night**: one Merkle root of every worker's chain head, printable for a union notice board, and stampable on Bitcoin through OpenTimestamps (free; only a hash leaves the server; download the `.ots` proof). `/verify` shows the first anchor that contains a shared record. |
| Start a call while a contractor owes for 15 / 30+ days | **Escalation, one step at a time**: day 7 a reminder; day 15 "Shikayat patra bana doon?"; day 30 "Labour office ke liye poori file bana doon?" → `/claim`: the letter, every day of the account, broken promises, cuts, co-workers' backing, the minimum-wage gap, and the verification code with its public anchor. Each step is offered once and is the worker's choice. |
| `/phone` | **The keypad-phone version**: the same conversation on an ₹800 phone screen. 1 = haan, 2 = nahi, 9 = phir se, 0 = madad, digits + # for amounts, four digits for the PIN. In a real deployment a missed call gets a call back over an IVR line running the same dialog engine. |
| "Imran bhi wahan tha" / "Sunita ko gawaah banao" | **Co-worker witness by voice**: Imran (same union) is asked on his own next call: "Raju keh rahe hain ki parson aap Borivali site par Ramesh thekedaar ke yahan unke saath the. Sahi hai?" A "haan" puts a named witness on that day (diary badge, claim file, `/verify`). Demo: switch the caller ID to Sunita (+919800000003) to answer one from Raju. |
| "Kaun si yojana milegi?" | **Welfare schemes**: with 90+ work days, "…bachchon ki padhai, durghatna mein madad, aur pehli shaadi ke liye ₹30,000. Union ke saath Form V, Aadhaar aur yeh praman patra le jaiye." The statement lists them. |
| Start a call when you and co-workers are owed by the same overdue contractor | **"Sab milke"**: "Suresh par aap jaise teen saathiyon ka paisa ruka hai. Sab milkar union se ek saath shikayat karein? Jab teen saathi haan kahenge, tabhi shikayat jayegi." Each member answers privately; the union console's collective complaint opens only when enough agree, and names only those who said yes. In the demo, Raju's "haan" is the third. |

### On the site, for real

| Say / do | What happens |
|---|---|
| No signal at the site | **Works offline.** The app installs like a phone app (Add to Home screen) and opens without signal. A call starts from the last copy of the diary on the phone; confirmed entries wait on the phone ("सिग्नल नहीं। एंट्री फ़ोन पर रखी हैं") and are sent in the order they were said when signal returns, then sealed by the server. Retries never save twice. Speech recognition needs signal in Chrome, so typing works offline; replies use the device voice. |
| "Aaj Mohan aur Imran bhi the, Ramesh ki Borivali site pe, sabko 650 tay, 200 mile" | **One entry for a whole gang.** The leader's own day is read back and saved on "haan"; then "Mohan aur Imran ki diary mein bhi yeh din jayega, unki agli call par unse poochhkar." Mohan's next call: "Raju ne likhwaya hai ki aaj aap Borivali site par Ramesh thekedaar ke yahan the, 650 tay. Apni diary mein likh doon?" → his own read-back → his own "haan". A day they already have is not added twice. "Hum paanch log the" is a head count, not money. |
| Diary → 📷 on any entry | **A photo as proof** (site, attendance register). The phone re-encodes it (dropping location data), the server stores it privately and seals its SHA-256 into the chain as a `photo` entry, so it can't be swapped later. Shown on the entry, in the record and in the claim file. |
| Settings → **Evening reminder** (off by default) | **"Aaj ka hisaab likhwaya?" at 7 pm**, only on days with nothing logged. No server sends it: the open app reminds at 7 pm, the installed app is woken by the browser about once a day (Periodic Background Sync; the browser picks the exact time), and opening the app after 7 pm shows the reminder on screen. Tapping it opens the call. |
| "Ramesh se kaise baat karun?" / "रमेशकडे पैसे कसे मागू?" | **A script to ask for the money**, with the worker's own numbers: "Aise boliye: “Ramesh ji, mera do din ka ₹900 baaki hai, 23 Nov se. Mere paas har din ka hisaab likha hai. Kab tak de denge? Ek pakki tareekh bata dijiye.” Woh jo din batayein, mujhe boliye…" (which then becomes a tracked promise). The app itself never contacts the contractor. |
| "Ramesh kab paise dete hain?" (and at call start) | **Learns when each contractor pays**, from the weekdays of payments by the worker and consenting co-workers (4+ payments, 60%+ on one day). The day before or on that day: "Kal shanivar hai. Ramesh aam taur par shanivar ko paise dete hain, aur ₹900 baaki hai. Kal maang lijiye." |
| `/union` → "Where wages are held back" | **A map for unions**: a schematic of the nakas along the Western line, circles sized by money still unpaid there, and a naka × week table, from members who share. No names, no location data. |

### Money by UPI, a report for the union, and a real phone line

| Say / open | What happens |
|---|---|
| 🏦 on the call screen, "bank ka SMS aaya", or **Share → Mazdoori Hisaab** from the SMS app (installed app) | **"Paisa aaya" from the bank SMS.** The worker pastes or shares a credit SMS; the app reads the amount, date, sender and UPI/bank reference on the phone, matches the contractor, and reads it back: "Bank SMS se: aaj, Ramesh thekedaar se 500 mile… Sahi hai?". Saved on "haan" as a **bank-backed** payment (sealed, shown as "Payment · bank SMS"); the same SMS can't be added twice; debits and OTPs are ignored; an unknown sender is asked about. More than what's owed is read as "yeh baaki se ₹900 zyada hai", never a negative balance. The demo sample says "Demo Bank" (no real bank is imitated). |
| `/union/report` (button on the union console) | **Monthly naka report**: work days, earned, received, still held back (with the trend vs last month), days below the legal minimum and the shortfall, broken promises, disputed cuts, injuries, no-work days, bank-backed payments; by contractor and by naka. Counts and money only, across members who share; no names. Printable and shareable for a union meeting, a labour office or the press. |
| `/api/ivr/voice`, `/api/ivr/gather` | **The phone line** (Twilio-compatible webhook). The same conversation over an ordinary call: replies as `<Say>` in hi-IN / mr-IN / en-IN, the worker answers by voice or keys (1 = haan, 2 = nahi, 9 = phir se, 0 = madad, digits for amounts and the PIN). Every save, PIN check and co-worker request runs on the server through the same code as the app. Closed by default: set `TWILIO_AUTH_TOKEN` (requests are signature-checked; `IVR_PUBLIC_URL` if behind a proxy) and point the number's voice webhook at `/api/ivr/voice`. Optional `IVR_VOICE_HI` / `_MR` / `_EN` pick provider voices. Tested with simulated webhook calls; **not yet tried on a real phone number**. |
| `/poster` | **The naka poster.** One printable A4 page for a union to pin up where workers gather: "बोलकर हिसाब रखिए / बोलून हिशोब ठेवा", the three steps, and three ways in: a QR code to the app, a QR code to the Telegram bot (when `TELEGRAM_BOT_USERNAME` is set), and the phone line's number (or a blank to write it in). The promise in plain words: nothing is ever sent to the contractor. Blanks for the union's name and help-desk time. |
| Telegram: share your number, then type | **The Telegram line** (`/api/telegram`). The same conversation in a chat: type "aaj Ramesh ki site pe kaam kiya 650 tay 200 mile", get the read-back with हाँ / नहीं buttons, and the day is sealed only after "हाँ". Replies come in Devanagari with the Roman line under it. The chat is linked by Telegram's "share my number" button, and only the sender's own, Telegram-verified number is accepted; `/unlink` removes it. PINs (typed), the household switch and every other feature work as on a call. Group chats are ignored. **Voice notes** are heard when `SARVAM_API_KEY` is set (Sarvam `saaras:v4`, built for Indian languages; up to 30 seconds): the bot first shows what it heard (🎙️ “…”), then carries on as if it was typed, so the read-back and “हाँ” still guard every save. Without the key it asks for text. **Papers come into the chat**: when a conversation makes the complaint letter, claim file or a contractor's record, the reply is followed by the paper as a self-contained page (`.html`): it opens in any phone browser with proper Devanagari, the verification code and (with `PUBLIC_URL` set) a QR code, ready to print, save as PDF or forward to a union. **Reminders are pushed**: after 7 pm if nothing was logged that day, and for a complaint hearing the evening before and the morning of; each is sent once, and `/remind_off` / `/remind_on` switch them (a check every 10 minutes inside the app, started at server start). Replies go back in the webhook response; the server calls Telegram itself only for what a reply can't carry (downloading a voice note, sending a paper, a reminder) and only when `TELEGRAM_BOT_TOKEN` is set. Closed by default. Free to run; it needs a smartphone, so the phone line above stays the way in for keypad phones. |

### A little joy

| Say / open | What happens |
|---|---|
| Diary | **The brick wall** ("मेहनत की दीवार"): every day of work in the last 12 months is a brick, laid oldest at the bottom in a running bond. Paid days are brick; unpaid days are empty bricks glowing red until the money comes. A dashed line at 90 marks the welfare-board target, so the wall rises toward it. |
| "Mera saal" / "माझं वर्ष" / "my year" | **The year in review**: "Aapka saal: 98 din kaam, ₹59,000 kamaye. Sabse zyada Prakash ke saath, 62 din. ₹2,400 abhi bhi baaki hai. Aapki deewar 98 eent ki hai." Opens `/year`: swipeable cards (days, busiest month, longest run, money, who and where, proof) ending on the brick wall; shareable. |
| Diary or `/year` → **Make a hisaab card** | **Hisaab card**: one portrait image drawn on the phone (the brick wall, days worked, what is still owed, the verification code; no phone number), shared to WhatsApp through the phone's share sheet or downloaded. Colours come from the design tokens at runtime. |
| Any paper, or the hisaab card → **scan the QR** | **A QR code on every paper**: the record, claim file, complaint letter, statement and hisaab card carry a QR that opens `/verify` with the code filled in and checks it at once. An officer or union worker scans the printout instead of typing the code. Drawn in-app from the design tokens (`lib/qr.ts`, pure JS, error correction M so a creased printout still scans). |
| Diary → **the month calendar** | **The diary as a calendar**: every day of the month at a glance. Green when worked and paid, red outline when worked but unpaid, grey when no work was found, with a dot for a promise falling due and for an injury, a cut or an agreement. Tap a day to see what was said that day; page back through earlier months. Unpaid amounts use the same oldest-first allocation as the balance, so the month totals always add up to what is owed (`lib/calendar.ts`). |
| Papers, the complaint letter, the claim file (or the day-30 reply on a call) | **Who gets the money back: India Labourline.** A free helpline (1800 833 9020, run by Aajeevika Bureau and the Working Peoples' Charter, based in Mumbai) whose counsellors phone the employer and settle unpaid wages; Aajeevika Bureau reports 57,000 cases registered, 22,000 resolved and ₹70 crore recovered as of June 2026. A card with a tap-to-call button and a line to hear sits on the papers while money is owed, the letter offers it as a recipient, papers sent into Telegram carry the call link, and after the claim file is made the voice says the number, digit by digit ("एक आठ शून्य शून्य…") so it can be dialled while listening. Calling is always the worker's choice; the app never calls anyone. Hours ("usually Monday to Saturday, 8 am to 6 pm") come from one news report (`lib/helpline.ts`). |
| A complaint letter or claim file while wages are held back | **The law, in the letter.** Since 21 November 2025 the Code on Wages, 2019 is in force, and section 17 says a worker engaged on a daily basis is paid at the end of the shift. The letter now says so, with how many days the wages have been held ("…section 17… My wages have been held back for 33 days."), in Hindi, Marathi and English, and only for unpaid day wages (not lump-sum or by-the-foot work). The section was read from secondary copies of the Act (the official sites refused automated reads); check it against the Gazette before relying on it. |
| A complaint letter or claim file | **The builder's name.** Under the OSH Code, 2020, when a contractor doesn't pay, the principal employer (the builder or company whose site it is) must, and recovers it from the contractor; a helpline counsellor needs that name to make the call. While money is owed, the letter says so and points to a labelled line, "Builder / company that owns the site (principal employer):", which can be typed into on screen or filled in by hand on the printout (also on the claim file and on papers sent in Telegram). It can also be said on a call (see the builder row below). |
| "Aaj Ramesh ki site pe 200 square foot tile lagaya, 15 rupaye foot, 1000 mile" | **Piece rate (by the square foot).** Tilers, painters and plasterers are paid for area, and measurement is where their disputes start. The measure, its unit (square foot, or running foot when said) and the rate are heard in Hindi, Marathi and English ("300 फ़ुट, 12 रुपये फ़ुट के हिसाब से", "250 चौरस फूट, फुटाला 18 रुपये", "400 sq ft at 10 rupees per foot", "20 ka foot", "rate 25"); the wage is measure × rate unless a total is said, and it is read back first: "…200 स्क्वेयर फ़ुट, 15 रुपये फ़ुट। 3,000 तय, 1,000 मिले, 2,000 बाकी। सही है?". Saved only on "haan", with the measure and rate sealed into the entry (changing either breaks the seal), shown in the diary and on the letter's table ("Borivali · 200 sq ft × ₹15"). A piece job is not compared with a day rate or flagged as unusually high. Correcting the wage drops a measure that no longer matches it. A measure said over several days stays in the transcript only. |
| Settings → **काम की जगह भी सील करें · Seal where you worked** | **A location stamp on each day of work (opt-in).** Off by default. Turned on, the phone is asked once for permission; after that, each day of work saved on a call also seals where the phone was, rounded to about 100 m ("19.229, 72.857 (±32 मी)"): one more proof the worker was at the site, as worker-side wage apps such as Jornaler@ keep. Changing it later breaks the seal. It never holds up a save (a recent position is reused, a fresh one gets 2.5 s, and without one the day saves as before), is kept only on work entries, and appears only in the worker's own diary and claim file: never on the verify page, in union reports, in what a co-worker sees, or anything to a contractor. Calls on the phone line and Telegram don't carry it. |
| Start a call the day after working | **"Same as last time?"** If the worker logged a day in the last three days and nothing yet today, the call offers it again: "Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?" "Haan" (or the हाँ button) asks only "Kitne paise mile?"; "haan, 200 mile" or "700 tay tha, 300 mile" goes straight to the read-back; "nahi" turns into one question at a time; anything else (another contractor, "kaam nahi mila", a question, "pichhli entry hatao") is handled as itself. After a half day or piece work the wage is asked, not assumed. It comes after any start-of-call questions, and the read-back and "haan" still guard the save. |
| "Helpline pe kya bolun?" / "हेल्पलाइनला काय सांगू" / "what do I tell the helpline" | **What to say on the helpline call.** Helpline counsellors recover the money, but a worker has to explain the case on the phone. The call reads it out as a few short lines for the named (or the longest-unpaid) contractor, then the number, and opens the claim file: "Mera naam Raju hai, main dihaadi mazdoor hoon. Maine Prakash thekedaar ke yahan Malad site par 62 din kaam kiya… ₹1,200 baaki hai, sabse purana 33 din se… Mere paas har din ka record hai…". The same lines head the claim file (printed, with a Listen button), and the helpline card links to them. Broken promises, cuts and the builder are said only when there are some (`lib/caseSummary.ts`). |
| "Ramesh ki site Lodha builder ki hai" / "साइट लोढाची आहे" / "the site belongs to Godrej" | **The builder, by voice.** Who owns the site (the principal employer, who must pay when the contractor does not) is heard with "builder"/"company"/"belongs", or as "Lodha ki site hai", for the named contractor or the one last worked for. It is read back ("Ramesh thekedaar ki site Lodha ki hai. Sahi hai?") and kept only on "haan"; then it fills the principal-employer line on the complaint letter, the claim file and papers sent in Telegram (in the letter's script), and the helpline summary. Never a contractor or site the worker already has; the server keeps only a plain name. |
| "Main mistri hoon" / "मी गवंडी आहे" / "I am a helper" | **Skill level for the minimum wage.** The legal minimum depends on skill, so the app keeps whether the worker is a helper (unskilled), semi-skilled or skilled (mason, carpenter, painter, plumber, electrician, welder…). Said at any time, or asked at the start of a call ("aap mistri hain ya helper?") once 3 days are saved, then at most monthly until answered. The "below the minimum" warning, "sarkari rate kitna hai?", the claim file and the year review then use that level, for earlier days too. The union report still uses the unskilled rate. |
| "Ramesh ke saath pura kaam 20000 ka theka, 5000 advance mila" · "theka poora ho gaya" · "theke ka kitna baaki hai?" | **Lump-sum work ("theka" / "उक्तं").** One price for the whole job, read back and sealed; agreeing it moves no money. A day with that contractor and no wage said is a day on the theka ("theke ka kaam"): it counts for the 90 days, and shows as "theka", neither paid nor unpaid. Money said for it (with the agreement, "theke ke 3000 diye", or on a day of it) is read out as "₹8,000, ₹20,000 mein se" and held for the job: it neither pays off day wages nor looks like a debt. Other money from that contractor pays the day wages first. Only when "theka poora ho gaya" is confirmed is the total owed. Saying a wage keeps the day as day work; undo takes back the theka and the money said with it. Money received early is not mistaken for a peshgi trap unless it is more than the job is worth. A job stopped halfway is not yet handled. |
| "Chai break" / "चहा ब्रेक" / "tea break" | **"Haq ki baat, chai ke saath"**: one short rhyming line about a right ("Kaam kiya to daam milega, likh ke rakho to naam milega."). A new one each day; ask again for the next. 21 in Hindi (with English), 17 in Marathi, including the law since 21 Nov 2025: "Dihaadi ka daam usi shaam: shift khatm hote hi, yahi kanoon." |
| Start a call on a festival | **Festival wishes**, right after the namaste, in the worker's language: Diwali, Eid, Holi, Ganesh Chaturthi, Christmas, Labour Day / Maharashtra Day… Gudi Padwa is wished in Marathi for everyone. Just wishes, never money talk. Dates: `lib/festivals.ts` (2026 complete; moon-dependent festivals cover both days sources give). |

**The minimum wage figure is configuration, not legal advice.** The default (₹864/day: Maharashtra, Zone I, unskilled construction, from an aggregator's 2026 listing of ₹22,463/month ÷ 26) has not been checked against the state gazette, and sources disagree. The semi-skilled (₹906) and skilled (₹964) defaults come from one aggregator's table for July–December 2026 (₹23,543 and ₹25,058 a month ÷ 26) and are equally unverified. Set `MIN_WAGE_DAILY`, `MIN_WAGE_DAILY_SEMISKILLED` and `MIN_WAGE_DAILY_SKILLED` from the current notification. Welfare-scheme amounts are shown only where the board's site confirms them (the ₹30,000 marriage grant); see mahabocw.in for the full list.

### The app

| Tab | What it's for |
|---|---|
| **कॉल · Call** (`/`) | The voice conversation. Before a call: who's calling, what's owed, overdue warnings, and things to try. The mic stays docked in the thumb zone. |
| **डायरी · Diary** (`/diary`) | Total owed, one card per contractor (balance, oldest unpaid day, ▶ listen, record, complaint), and every entry grouped by day, with undone entries marked. |
| **कागज़ · Papers** (`/papers`) | Records and complaint letters for each contractor, plus the verification code. Record: `/record`, letter: `/complaint`. |
| **जाँच · Verify** (`/verify`) | For unions, NGOs and helplines: paste the shared message or type the code to see whether the record is genuine and unchanged, as it stood when shared. Phone numbers are masked, and lookups are rate-limited. |
| **सेटिंग · Settings** (`/settings`) | Caller ID (simulated), language, which voices this device has, PIN status, LLM status, and reset demo. |
| `/about` | What the product is, how it works, and who it's for. |
| `/union` | The union console (see above). Linked from the sidebar, Settings and About. |
| `/statement` | Work-day statement for welfare-board registration (the worker's own, or a sharing member's from the union console), with schemes and injuries. |
| `/claim` | The labour-office file for one contractor (offered by voice after 30 days unpaid). |
| `/home-note` | This week's account as a voice note for the family. |
| `/ledger` | Nightly public anchors; OpenTimestamps stamping. |
| `/phone` | The keypad-phone version of the call. |

Mobile gets a bottom tab bar; desktop gets a sidebar. Records and letters print clean.

**Error handling to show (PRD §6):**

| Try | What happens |
|---|---|
| Mumble or cough as the first thing in a call | Straight to **one question at a time**: "Koi baat nahi, ek-ek karke poochhti hoon. Kis thekedaar ke paas kaam kiya?" → "Kitne paise tay hue?" → "Kitne paise mile?" Later in a call: "Awaaz saaf nahi aayi…" once, then the same questions. A whole sentence answers every question at once. |
| "kal Suresh ke yahan kaam kiya saade chhe sau tay" | Understands *saade chhe sau* = 650 and *kal* = yesterday, then asks only "Kitne paise mile?" |
| "Rakesh ne 300 diye" | Fuzzy match: "Ramesh thekedaar, Borivali wale?" |
| "Mahesh ki Dadar site pe kaam kiya 700 tay 300 mile" | "Naya thekedaar: Mahesh. Sahi hai?" |
| "Ramesh ki site pe kaam kiya 200 tay 650 mile" | "200 tay aur 650 mile? Sahi hai?" |
| Stay silent | At the start of a call, 6 s of silence starts the questions one at a time instead of waiting. While a question is waiting, silence asks it again; a guided question gets one more try at 15 s before "Phir se call kariye." (Anything already said is kept as a draft and read out next call; a question nobody answered is not.) |
| "asdf" (after something else in the call) | "Aap bol sakte hain: aaj ka kaam, kitna baaki, ya record banao. Sab jaanne ke liye boliye: madad." |
| Change the caller ID to a new number | Voice onboarding: "Aapka naam kya hai?" → "Mera naam Sunita hai" → "Dhanyavaad Sunita ji. Ab aaj ka hisaab ek-ek karke likhte hain. Kis thekedaar ke paas kaam kiya?" A new worker is asked one thing at a time until 3 days are saved; then, until 10, the opening carries an example in their own words ("…jaise: Ramesh ke yahan kaam kiya, 650 tay, 200 mile"). |

### Voice tips

- Speak the way you would to a friend; mixing Hindi, English and Marathi is fine. Numbers can be digits or words: "650", "six fifty", "saade chhe sau", "छह सौ पचास".
- **Tap** the mic to start or stop. **Hold** it to talk and release when done. The **Space** key also works.
- The app stops listening while it talks, so wait for it to finish, or tap the mic to interrupt.
- The green ✓ हाँ / red ✗ नहीं buttons are a backup; voice stays primary.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser [Browser: Chrome]
    MIC[Mic button / Space] --> STT[Web Speech API<br/>hi-IN · mr-IN · en-IN]
    STT -->|transcript + alternatives + confidence| CTRL[useCall controller]
    DEMO[Demo input] --> CTRL
    CTRL --> PARSER[lib/parser<br/>rule-based, pure TS]
    CTRL --> MACHINE[lib/dialog/machine<br/>pure reducer]
    MACHINE -->|effects: speak, listen, save…| CTRL
    CTRL --> TTS[speechSynthesis<br/>Hindi voice]
    CTRL --> REC[MediaRecorder<br/>original audio]
  end
  subgraph Server [Next.js server: one container]
    API[/api routes/] --> STORE[(data/db.json<br/>+ data/audio)]
    PARSEAPI[/api/parse/] -.optional, 2 s timeout.-> LLM[Claude API]
    PARSEAPI --> PARSER2[same rule parser]
  end
  CTRL -->|fetch| API
  CTRL -.only if a key is set.-> PARSEAPI
  API --> PAGES[/diary · /record printable/]
```

- **`lib/parser`** turns ASR text (Devanagari or Roman) into intent + fields. It normalises script, digits and number words (Hindi/Marathi/English, *saadhe/dedh/dhai/sava/paune*), matches contractor names with Jaro-Winkler × edit similarity, and uses no browser or Node APIs.
- **`lib/dialog/machine.ts`** is a pure `(state, event) → {state, effects}` reducer. It owns every conversation rule: confirm-before-save, field-by-field fallback, fuzzy and new-contractor confirmation, sanity checks, silence handling and draft persistence.
- **`lib/dialog/replies.ts`** holds every line the app speaks, as `{deva, roman}`. TTS speaks Devanagari; captions show both.
- **Tamper-evident record** (`lib/chain.ts`): the server seals every saved entry with `sha256(previous hash + entry)`. The record page re-checks the whole chain and prints a verification code (e.g. `MH-EB3A-40E6`). Entries are append-only, so undo adds a cancelling entry instead of deleting; the API refuses edits and deletes. Changing any past amount in `db.json` makes the record show which entry was altered.
- **Storage** is a JSON file with a write lock (no native dependencies). When `VERCEL` is set, or the data folder isn't writable, it falls back to memory.

### Why keyless (and what happens if a dependency fails)

| Dependency | If it gets costly or stops working |
|---|---|
| Web Speech API (STT/TTS, free, in-browser) | Demo input still drives the same flow; STT sits behind one small wrapper (`lib/speech/stt.ts`) that a server ASR (Sarvam / Bhashini) can replace. |
| LLM (optional) | Never required. Any error, refusal or timeout (2 s) silently falls back to the rule parser. |
| Storage | Plain JSON file; no database to run. |

---

## Configuration (all optional)

Copy `.env.example` to `.env` to enable upgrades. Without it, the call screen shows *"LLM: key not set (using built-in parser)"*.

| Variable | Effect |
|---|---|
| `ANTHROPIC_API_KEY` | Enables the LLM parser in `/api/parse` (Claude, structured JSON output, validated with Zod). Never used while a PIN is being said. |
| `LLM_PROVIDER` | `anthropic` or empty. Only the Anthropic provider is implemented; `OPENAI_API_KEY` is reserved. |
| `LLM_MODEL` | Default `claude-opus-5-5`. |
| `LLM_TIMEOUT_MS` | Default `2000`. If the LLM is slower than this, the rule parser answers. |
| `SARVAM_API_KEY` | Optional: Telegram voice notes become text (Sarvam AI `saaras:v4`, Hindi/Marathi/English, up to 30 s). Needs `TELEGRAM_BOT_TOKEN` too. Unset: the bot asks for text. The audio goes to Sarvam only to be transcribed. |
| `UNION_ACCESS_CODE` | Access code for the union console. When unset, the demo code `SANGH-2026` is used and shown on the sign-in screen. |
| `TTS_URL` | Where the Piper voice service runs (`http://tts:5000` in Docker). Unset = browser voices only. |
| `TWILIO_AUTH_TOKEN` | Opens the phone line (`/api/ivr/*`) and checks every request's signature. Unset = the line is closed. |
| `TELEGRAM_WEBHOOK_SECRET` | Opens the Telegram line (`/api/telegram`): Telegram sends it in the `X-Telegram-Bot-Api-Secret-Token` header. 16+ random characters. Unset = closed. |
| `PUBLIC_URL` | This app's public address (`https://…`). Used for the verify link and QR code on papers sent into a Telegram chat. Unset: the paper still carries the verification code. |
| `TELEGRAM_BOT_USERNAME`, `IVR_PHONE_NUMBER` | Printed on the naka poster (`/poster`) as a QR code and a number. Not secret. Unset: the Telegram block is left out, and the number is a blank line to fill in by hand. |
| `TELEGRAM_BOT_TOKEN` | From @BotFather. Used by `npm run telegram` (local long polling, no public URL needed) or `setWebhook`, and by the app for what a webhook reply can't carry: voice-note downloads, papers sent as files, and pushed reminders. Unset: the bot still answers, without those three. Keep it in `.env`; never commit it. |
| `IVR_PUBLIC_URL`, `IVR_VOICE_HI` / `_MR` / `_EN` | The public base URL Twilio calls (for signature checks behind a proxy), and provider voice names. |
| `MIN_WAGE_DAILY`, `MIN_WAGE_DAILY_SEMISKILLED`, `MIN_WAGE_DAILY_SKILLED` | Legal minimum day wage (₹) for a helper, a semi-skilled and a skilled worker, from the current state notification. Defaults 864, 906, 964 (unverified; see above). |
| `OTS_CALENDAR` | OpenTimestamps calendar for `/ledger` stamping (default `https://a.pool.opentimestamps.org`). |
| `TTS_VOICE_HI`, `TTS_VOICE_MR`, `TTS_SPEAKER_MR` | Set on the `tts` service to pick other Piper voices, or one of the 9 Marathi speakers (0–8). |
| `DATA_DIR` | Where `db.json` and audio live (default `./data`, `/app/data` in Docker). |

### Try the Telegram line (free, about 5 minutes)

1. In Telegram, message **@BotFather**, send `/newbot`, and copy the token it gives you.
2. In `.env`: `TELEGRAM_BOT_TOKEN=<that token>` and `TELEGRAM_WEBHOOK_SECRET=<16+ random characters>`.
3. Run the app (`npm run dev` or `docker compose up --build`; both read `.env`), then in another terminal: `npm run telegram` (it reads `.env` too; no public URL needed).
4. Open your bot in Telegram, tap **Start**, then **📱 मेरा नंबर भेजिए**, and type a day of work.

For a deployed server instead of polling: `https://api.telegram.org/bot<token>/setWebhook?url=https://<your-host>/api/telegram&secret_token=<secret>`.

## Voice credits and licences

- **Marathi voice:** Piper `mr_IN-google-medium`, trained on Google's crowdsourced Marathi speech dataset ([OpenSLR 64](https://openslr.org/64/)), licensed **CC BY-SA 4.0**.
- **Hindi voice:** Piper `hi_IN-priyamvada-medium`, trained on the AI4Bharat Indic corpus by [PravalX](https://github.com/PravalX), licensed **CC BY-NC-SA 4.0**: fine for this non-commercial prototype, but a commercial launch needs a differently licensed Hindi voice.
- Other Hindi Piper voices: `hi_IN-pratham-medium` (CC BY-NC-SA 4.0) and `hi_IN-rohan-medium` (IIT Madras IndicTTS licence). Switch with `TTS_VOICE_HI` on the `tts` service.
- Piper itself: [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices).

## Privacy

- The contractor is never contacted. Nothing is ever sent to anyone; the worker decides when to share a record.
- **Speech recognition is Chrome's**, which sends audio to Google; nothing else about the record goes with it. Typing avoids it.
- Data stays in `data/` on the machine running the app (gitignored). The original audio of each confirmed entry is kept as the worker's own proof.
- Sharing a record only happens when the worker presses Share on the record page.
- The Piper voice service runs on the same machine as the app; reply text never leaves it.
- An optional voice PIN protects the diary on shared phones. Only a hash of it is stored, and unlocking lasts 30 minutes on that device (HttpOnly cookie).
- The Verify page shows only a summary (name, masked phone, amounts) to whoever holds the code the worker chose to share.
- The location stamp is off unless the worker turns it on in Settings. When on, it is rounded to about 100 m, stored only on that worker's work entries, and shown only in their own diary and claim file.

## Project layout

```
app/            page.tsx (call) · diary/ · papers/ · record/ · complaint/ · verify/ · settings/ · about/ · api/*
components/     MicButton, Waveform, CaptionList, DraftCard, StatusPill, Banner, DemoInput, PhoneBar…
hooks/useCall   runs the dialog machine and executes its effects
lib/parser      normalize · numbers · intents · entities · fuzzy · translit
lib/dialog      machine (pure) · replies {deva, roman} in Hindi and Marathi
lib/chain       SHA-256 hash chain: seal and verify
lib/letter      complaint letter (hi/mr/en) from the sealed record
lib/workdays    12-month work-day count + statement text (welfare board)
lib/corroborate co-worker corroboration (same contractor, site, day; consenting workers only)
lib/union       union overview, contractor patterns, collective complaint
lib/verify      code lookup for the Verify page
lib/store/auth  voice-PIN lock (hash, unlock token, lockout)
components/shell  app shell: tabs, sidebar, shared settings (phone, language)
lib/speech      stt · tts · mic
lib/store       JSON repository
tests/          parser, numbers, dialog machine, features, hash chain (Vitest)
docs/           ideation, PRD, TRD, design system
```

## Live link (Vercel)

On Vercel the filesystem is ephemeral, so the store runs in memory and is seeded per instance. Data can reset between visits, which is fine for a demo.
