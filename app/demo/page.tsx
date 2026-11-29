'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Check, CloudOff, Play, RotateCcw, Sparkles, UserRound } from 'lucide-react';
import { useSettings } from '@/components/shell/SettingsProvider';
import { PageBody, PageHeader } from '@/components/Page';
import { DEMO_EVENT, demoDate, setDemoDate, setSimulatedOffline, simulatedOffline } from '@/lib/demo';
import { cacheSession } from '@/lib/outbox';
import { addDays } from '@/lib/parser';
import { todayLocal } from '@/lib/today';
import { SAMPLE_SMS } from '@/components/SmsSheet';

const PEOPLE = {
  raju: { phone: '+919800000001', name: 'Raju', note: 'owed by Ramesh, Suresh, Prakash' },
  sunita: { phone: '+919800000003', name: 'Sunita', note: 'has a witness request from Raju' },
  mohan: { phone: '+919800000004', name: 'Mohan', note: 'gets the gang day, after scene 4' },
  imran: { phone: '+919800000002', name: 'Imran', note: 'owed by Mahesh' },
  arjun: { phone: '+919800000006', name: 'Arjun', note: 'an advance from Prakash that never shrinks' },
} as const;
type Person = keyof typeof PEOPLE;

type Action =
  | { kind: 'say'; text: string; as?: Person }
  | { kind: 'sms'; label: string; as?: Person }
  | { kind: 'call'; as: Person; label: string }
  | { kind: 'link'; href: string; label: string };

interface Scene {
  n: number;
  hi: string;
  en: string;
  what: string;
  then?: string;
  actions: Action[];
}

const SCENES: Scene[] = [
  {
    n: 1, hi: 'सुबह की कॉल', en: 'A worker’s morning',
    what: 'Press the mic as Raju. The app greets Raju, says Suresh is 9 days late (and, on a Friday or Saturday, that Ramesh usually pays on Saturdays), then offers the labour-office file for Prakash (33 days unpaid).',
    then: 'Say or press “haan”: the file opens. Then “Sab milke?”: “haan” again makes Raju the third to agree. Then the last day of work is offered again: “haan” and the money received is the whole entry.',
    actions: [{ kind: 'call', as: 'raju', label: 'Be Raju, then press the mic' }],
  },
  {
    n: 2, hi: 'एक दिन का हिसाब', en: 'Log a day by voice',
    what: 'One sentence becomes a read-back. Nothing is saved until “haan”. Then: the balance, the gap to the legal minimum, and co-workers who logged the same day.',
    then: 'Answer “haan” (or “nahi, 650 nahi 600”).',
    actions: [{ kind: 'say', as: 'raju', text: 'Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile' }],
  },
  {
    n: 3, hi: 'नाका से पूछो', en: 'Ask the naka',
    what: 'Answers built from co-workers’ sealed records (counts only, never names).',
    actions: [
      { kind: 'say', as: 'raju', text: 'Mahesh ke saath kaam karun?' },
      { kind: 'say', as: 'raju', text: 'Borivali naka pe aaj kya rate chal raha hai?' },
      { kind: 'say', as: 'raju', text: 'Ramesh se kaise baat karun?' },
      { kind: 'say', as: 'raju', text: 'Ramesh kab paise dete hain?' },
    ],
  },
  {
    n: 4, hi: 'पूरी टोली', en: 'One entry for a whole gang',
    what: 'The gang leader logs the day for the crew. Each named co-worker is asked on their own call; nobody’s diary is written without their own “haan”.',
    then: 'Answer “haan”, then become Mohan.',
    actions: [
      { kind: 'say', as: 'raju', text: 'aaj Mohan aur Imran bhi the, Ramesh ki Borivali site pe, sabko 650 tay, 200 mile' },
      { kind: 'call', as: 'mohan', label: 'Be Mohan' },
    ],
  },
  {
    n: 5, hi: 'साथी की गवाही', en: 'A co-worker’s word',
    what: 'Raju asked Sunita to vouch for one of his days. Her call asks her, privately: “Raju keh rahe hain ki parson aap… saath the. Sahi hai?”',
    then: 'Answer “haan”: Raju’s day now carries a named witness (diary, claim file, verify).',
    actions: [{ kind: 'call', as: 'sunita', label: 'Be Sunita' }, { kind: 'say', as: 'raju', text: 'Imran bhi wahan tha' }],
  },
  {
    n: 6, hi: 'सब मिलके', en: 'Acting together, safely',
    what: 'Members owed by the same overdue contractor are asked privately. The union’s collective complaint opens only when three say yes, and names only them. Mahesh’s is already open; Suresh’s opens with Raju’s “haan” in scene 1.',
    actions: [{ kind: 'link', href: '/union', label: 'Open the union console (code SANGH-2026)' }],
  },
  {
    n: 7, hi: 'पैसा आया', en: 'Paid by UPI: the bank SMS',
    what: 'Contractors increasingly pay by UPI. The worker shares (or pastes) the bank’s credit SMS; the app reads the amount, date, sender and reference, matches the contractor, and reads it back. The entry is marked bank-backed and the same SMS can’t be added twice.',
    then: 'Answer “haan”. Or use the 🏦 button on the call screen to paste any SMS.',
    actions: [{ kind: 'sms', as: 'raju', label: 'Add a sample bank SMS (Demo Bank)' }],
  },
  {
    n: 11, hi: 'पक्की बात, वादे, कटौती', en: 'Agreements, promises, cuts, injuries, fixes',
    what: 'The wage agreed at hiring is sealed, and every later day is checked against it. When the contractor quotes a smaller balance, “hisaab milao” lays out the unpaid days and finds the one missing from his count. After the complaint letter, the case is followed: where it was handed in, the hearing date (a reminder the day before), and what has been paid since. A promise is asked about on its due day.',
    actions: [
      { kind: 'say', as: 'raju', text: 'Ramesh ke saath 700 roz pe baat pakki hui, das din ka kaam' },
      { kind: 'say', as: 'raju', text: 'Ramesh bol raha hai sirf 650 baaki hai' },
      { kind: 'say', as: 'raju', text: 'Ramesh ki shikayat labour office mein de di, sunwai 5 tareekh ko hai' },
      { kind: 'say', as: 'raju', text: 'shikayat ka kya hua?' },
      { kind: 'say', as: 'raju', text: 'Ramesh ne bola shanivar ko 2000 dega' },
      { kind: 'say', as: 'raju', text: 'Suresh ne 100 kaat liye' },
      { kind: 'say', as: 'raju', text: 'Ramesh ki site pe chot lagi' },
      { kind: 'say', as: 'raju', text: 'parson ka 650 nahi 600 tha' },
      { kind: 'say', as: 'raju', text: 'aaj kaam nahi mila' },
    ],
  },
  {
    n: 13, hi: 'पेशगी का जाल', en: 'The advance that never ends',
    what: 'Arjun took ₹5,000 from Prakash 26 days ago and has worked 10 days since, paid in full each day, so the advance never goes down. That is how debt bondage starts. The app notices, and asks rather than accuses: “Is this advance stopping you from leaving?” On “haan” it explains the Bonded Labour System (Abolition) Act, 1976 and makes the labour-office file. Asked at most once a month.',
    then: 'Start Arjun’s call and answer “haan”.',
    actions: [{ kind: 'call', as: 'arjun', label: 'Be Arjun' }],
  },
  {
    n: 12, hi: 'एक फ़ोन, दो लोग', en: 'One phone, two people',
    what: 'Many couples share one phone. Meena says who she is and gets her own diary on Raju’s phone: her own entries, her own PIN, her own sealed record. Raju’s diary stays separate, and stays locked if he has a PIN. Switching back is just “मैं राजू बोल रहा हूँ”.',
    then: 'Answer “haan” to make Meena’s diary, log her day, then switch back to Raju. The call screen shows everyone on the phone.',
    actions: [
      { kind: 'say', as: 'raju', text: 'मैं मीना बोल रही हूँ' },
      { kind: 'say', text: 'aaj Mahesh ki Andheri site pe kaam kiya 500 tay 500 mile' },
      { kind: 'say', text: 'मैं राजू बोल रहा हूँ' },
    ],
  },
  {
    n: 10, hi: 'भाषा और थोड़ी ख़ुशी', en: 'Language, and a little joy',
    what: 'Switch language by voice mid-call, a daily line about a right, or the full list of what to say.',
    actions: [
      { kind: 'say', as: 'raju', text: 'Marathi mein bolo' },
      { kind: 'say', as: 'raju', text: 'chai break' },
      { kind: 'say', as: 'raju', text: 'Diwali tak 5000 bachane hain' },
      { kind: 'say', as: 'raju', text: 'aaj 200 bachaye' },
      { kind: 'say', as: 'raju', text: 'mera saal' },
      { kind: 'say', as: 'raju', text: 'kya kya kar sakte ho?' },
    ],
  },
];

const NEWEST: Scene[] = [
  {
    n: 14, hi: 'फ़ुट का रेट और ठेका', en: 'Paid by the foot, or by the job',
    what: 'Not everyone has a day wage. Tilers and painters are paid for area: the measure and the rate are sealed with the day, because measurement is where the dispute starts. A whole job at one price (“theka”) is sealed when it is agreed, and owed only once the worker says it is finished.',
    then: 'Answer “haan” after the theka and after each step. Until it is finished, nothing is owed for it.',
    actions: [
      { kind: 'say', as: 'raju', text: 'aaj Ramesh ki Borivali site pe 200 square foot tile lagaya, 15 rupaye foot, 1000 mile' },
      { kind: 'say', as: 'raju', text: 'Ramesh ke saath pura kaam 20000 ka theka, 5000 advance mila' },
      { kind: 'say', as: 'raju', text: 'Ramesh ka theka poora ho gaya' },
    ],
  },
  {
    n: 15, hi: 'पैसा दिलाने वाले तक', en: 'To the people who recover the money',
    what: 'A record alone rarely gets wages paid; helpline counsellors who phone the employer do. The app reads out what to say on that call, keeps the builder’s name (who must pay if the contractor doesn’t), and puts both on the papers. It never calls anyone: the worker does.',
    then: 'After the builder, answer “haan”. The claim file opens with the same lines at the top.',
    actions: [
      { kind: 'say', as: 'raju', text: 'helpline pe kya bolun?' },
      { kind: 'say', as: 'raju', text: 'Prakash ki site Lodha builder ki hai' },
      { kind: 'link', href: '/claim?contractor=c_prakash', label: 'Open the claim file' },
    ],
  },
  {
    n: 16, hi: 'हर मज़दूर के हिसाब से', en: 'Meeting the worker where they are',
    what: 'The legal minimum depends on skill, so the app compares each day with the right one. Most days repeat the last: the call offers it again, and “haan” and the money received is the whole entry. Someone new is asked one thing at a time; anyone who goes quiet is helped, not cut off.',
    then: 'For the offer: be Raju, press the mic, and answer the first two questions “nahi”.',
    actions: [
      { kind: 'say', as: 'raju', text: 'main mistri hoon' },
      { kind: 'call', as: 'raju', label: 'Be Raju, for “same as last time?”' },
    ],
  },
];
SCENES.push(...NEWEST);

const PAPERS: Array<[string, string, string]> = [
  ['/diary', 'Diary', 'The brick wall, the hisaab card; 📷 add a photo as proof to any day'],
  ['/year', 'My year', 'The year in swipeable cards, ending on the brick wall'],
  ['/claim?contractor=c_prakash', 'Labour-office file', 'Everything in one file, with its public anchor'],
  ['/ledger', 'Public ledger', 'Nightly fingerprints; stamp one on Bitcoin'],
  ['/verify', 'Verify', 'What a union sees from a shared code'],
  ['/home-note', 'Note for home', 'The week as a voice note for the family'],
  ['/statement', 'Work-day statement', '90 days for the welfare board, with schemes'],
  ['/phone', 'Keypad phone', 'The same call on an ₹800 phone'],
  ['/poster', 'Naka poster', 'One A4 page for the naka: QR codes to the app and the Telegram bot, and the phone line'],
  ['/settings', 'Evening reminder', 'Settings → turn it on, then “Test it now”'],
];

function nextSaturday(from: string): string {
  const wd = new Date(`${from}T00:00:00Z`).getUTCDay();
  return addDays(from, ((6 - wd + 7) % 7) || 7);
}

/** A guided tour for judges: every scene one click away, on fictional demo data. */
export default function DemoTour() {
  const router = useRouter();
  const { phone, setPhone } = useSettings();
  const [date, setDate] = useState<string | undefined>();
  const [offline, setOffline] = useState(false);
  const [reset, setReset] = useState<'idle' | 'busy' | 'done'>('idle');
  const today = todayLocal();

  useEffect(() => {
    const read = () => {
      setDate(demoDate());
      setOffline(simulatedOffline());
    };
    read();
    window.addEventListener(DEMO_EVENT, read);
    return () => window.removeEventListener(DEMO_EVENT, read);
  }, []);

  const become = (who: Person) => {
    if (phone !== PEOPLE[who].phone) setPhone(PEOPLE[who].phone);
  };
  const run = (a: Action) => {
    if (a.kind === 'link') return router.push(a.href);
    if (a.as) become(a.as);
    if (a.kind === 'sms') {
      const d = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
      return router.push(`/?sms=${encodeURIComponent(SAMPLE_SMS.replace('{date}', d))}`);
    }
    router.push(a.kind === 'say' ? `/?say=${encodeURIComponent(a.text)}` : '/');
  };

  const doReset = async () => {
    setReset('busy');
    await fetch('/api/demo/reset', { method: 'POST' }).catch(() => undefined);
    for (const k of Object.keys(localStorage)) if (k.startsWith('mh_session:') || k === 'mh_outbox') localStorage.removeItem(k);
    setSimulatedOffline(false);
    setDemoDate(null);
    become('raju');
    setReset('done');
    setTimeout(() => setReset('idle'), 2000);
  };

  const toggleOffline = async () => {
    if (!offline) {
      // Keep a copy of the diary on the phone first, as a real phone would have from its last call.
      const s = await fetch(`/api/session?phone=${encodeURIComponent(phone)}`).then((r) => r.json()).catch(() => null);
      if (s) cacheSession(phone, s, !!s.worker?.hasPin || s.locked);
    }
    setSimulatedOffline(!offline);
  };

  const dates: Array<[string, string]> = [
    ['2026-11-08', 'Diwali'],
    [nextSaturday(today), 'Saturday: Ramesh’s payday'],
    ['2026-12-25', 'Christmas'],
    ['2027-05-01', 'Labour Day / Maharashtra Day'],
  ];

  return (
    <PageBody>
      <PageHeader
        deva="डेमो टूर"
        roman="Demo tour"
        sub="Every scene is one click away. All people, contractors, sites and the union are fictional demo data."
        actions={
          <button
            type="button"
            onClick={() => void doReset()}
            className="press flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 font-semibold shadow-card hover:text-primary"
          >
            {reset === 'done' ? <Check size={18} aria-hidden /> : <RotateCcw size={18} className={reset === 'busy' ? 'animate-spin' : ''} aria-hidden />}
            {reset === 'done' ? 'Demo reset' : 'Reset demo'}
          </button>
        }
      />

      <section aria-label="Who is calling" className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-4 shadow-card">
        <span className="mr-1 text-label uppercase text-muted">Calling as</span>
        {(Object.keys(PEOPLE) as Person[]).map((p) => {
          const on = phone === PEOPLE[p].phone;
          return (
            <button
              key={p}
              type="button"
              onClick={() => become(p)}
              aria-pressed={on}
              title={PEOPLE[p].note}
              className={`press flex min-h-11 items-center gap-1.5 rounded-full px-4 text-body font-semibold ${on ? 'bg-primary text-on-primary' : 'bg-surface-2 hover:text-primary'}`}
            >
              <UserRound size={16} aria-hidden /> {PEOPLE[p].name}
            </button>
          );
        })}
        <span className="ml-auto text-caption text-muted">Type or speak on the call screen; press हाँ / नहीं to answer.</span>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {SCENES.filter((x) => x.n < 8).map((s) => (
          <article key={s.n} className="rise flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card">
            <h2 className="text-h2">
              <span className="tabular mr-2 text-muted">{s.n}</span>
              <span lang="hi">{s.hi}</span> <span className="text-body font-medium text-muted">· {s.en}</span>
            </h2>
            <p className="text-body">{s.what}</p>
            {s.then && <p className="text-caption text-muted">Then: {s.then}</p>}
            <div className="mt-auto flex flex-col gap-2">
              {s.actions.map((a) => (
                <button
                  key={a.kind === 'say' ? a.text : a.label}
                  type="button"
                  onClick={() => run(a)}
                  className={`press flex min-h-12 items-center gap-2 rounded-md px-4 text-left font-semibold ${a.kind === 'say' ? 'bg-bg hover:text-primary' : 'bg-primary text-on-primary hover:bg-primary-hover'}`}
                >
                  {a.kind === 'say' ? <Play size={16} className="shrink-0 text-primary" aria-hidden /> : a.kind === 'link' ? <ArrowRight size={16} aria-hidden /> : <UserRound size={16} aria-hidden />}
                  <span className={a.kind === 'say' ? 'font-normal' : ''}>{a.kind === 'say' ? `“${a.text}”` : a.label}</span>
                </button>
              ))}
            </div>
          </article>
        ))}

        <article className="rise flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card">
          <h2 className="text-h2">
            <span className="tabular mr-2 text-muted">8</span>
            <span lang="hi">आज की तारीख़</span> <span className="text-body font-medium text-muted">· Pretend it’s another day</span>
          </h2>
          <p className="text-body">For the demo phones only: the call thinks it is that day. Festival wishes come right after the namaste; on Ramesh’s payday the reminder says “aaj”.</p>
          <div className="flex flex-wrap gap-2">
            {dates.map(([d, label]) => (
              <button
                key={d}
                type="button"
                onClick={() => setDemoDate(d)}
                aria-pressed={date === d}
                className={`press flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold ${date === d ? 'bg-accent text-text' : 'bg-surface-2 hover:text-primary'}`}
              >
                <CalendarDays size={16} aria-hidden /> {label}
              </button>
            ))}
            <button type="button" onClick={() => setDemoDate(null)} disabled={!date} className="press min-h-11 rounded-full px-4 font-semibold text-muted hover:text-text disabled:opacity-50">
              Back to today
            </button>
          </div>
          <button type="button" onClick={() => run({ kind: 'call', as: 'raju', label: '' })} className="press mt-auto flex min-h-12 items-center gap-2 rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">
            <Sparkles size={16} aria-hidden /> Start Raju’s call{date ? ` on ${date}` : ''}
          </button>
        </article>

        <article className="rise flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card">
          <h2 className="text-h2">
            <span className="tabular mr-2 text-muted">9</span>
            <span lang="hi">सिग्नल नहीं</span> <span className="text-body font-medium text-muted">· No signal at the site</span>
          </h2>
          <p className="text-body">
            The same code path as a real outage: the call starts from the copy on the phone, confirmed entries wait on the phone, and they are sealed when signal returns. (Or use airplane mode / DevTools → Offline.)
          </p>
          <button
            type="button"
            onClick={() => void toggleOffline()}
            aria-pressed={offline}
            className={`press flex min-h-12 items-center gap-2 rounded-md px-4 font-semibold ${offline ? 'bg-text text-bg' : 'bg-surface-2 hover:text-primary'}`}
          >
            <CloudOff size={16} aria-hidden /> {offline ? 'No signal (pretend) — tap to bring it back' : 'Pretend there’s no signal'}
          </button>
          <button
            type="button"
            onClick={() => run({ kind: 'say', as: 'raju', text: 'kal Suresh ki Andheri site pe kaam kiya 700 tay 300 mile' })}
            className="press flex min-h-12 items-center gap-2 rounded-md bg-bg px-4 text-left hover:text-primary"
          >
            <Play size={16} className="shrink-0 text-primary" aria-hidden /> “kal Suresh ki Andheri site pe kaam kiya 700 tay 300 mile”
          </button>
          <p className="text-caption text-muted">Then “haan”, come back here, bring the signal back, and open the diary: the day is sealed.</p>
        </article>
        {SCENES.filter((x) => x.n > 8).sort((a, b) => a.n - b.n).map((s) => (
          <article key={s.n} className="rise flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card">
            <h2 className="text-h2">
              <span className="tabular mr-2 text-muted">{s.n}</span>
              <span lang="hi">{s.hi}</span> <span className="text-body font-medium text-muted">· {s.en}</span>
            </h2>
            <p className="text-body">{s.what}</p>
            {s.then && <p className="text-caption text-muted">Then: {s.then}</p>}
            <div className="mt-auto flex flex-col gap-2">
              {s.actions.map((a) => (
                <button
                  key={a.kind === 'say' ? a.text : a.label}
                  type="button"
                  onClick={() => run(a)}
                  className={`press flex min-h-12 items-center gap-2 rounded-md px-4 text-left font-semibold ${a.kind === 'say' ? 'bg-bg hover:text-primary' : 'bg-primary text-on-primary hover:bg-primary-hover'}`}
                >
                  {a.kind === 'say' ? <Play size={16} className="shrink-0 text-primary" aria-hidden /> : a.kind === 'link' ? <ArrowRight size={16} aria-hidden /> : <UserRound size={16} aria-hidden />}
                  <span className={a.kind === 'say' ? 'font-normal' : ''}>{a.kind === 'say' ? `“${a.text}”` : a.label}</span>
                </button>
              ))}
            </div>
          </article>
        ))}

      </div>

      <section aria-label="Papers and proof" className="flex flex-col gap-3">
        <h2 className="text-h2">
          <span lang="hi">कागज़ और सबूत</span> · Papers and proof
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PAPERS.map(([href, title, sub]) => (
            <Link key={href} href={href} className="press flex items-center gap-3 rounded-xl bg-surface p-4 shadow-card hover:shadow-lift">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="block text-caption text-muted">{sub}</span>
              </span>
              <ArrowRight size={18} className="text-muted" aria-hidden />
            </Link>
          ))}
        </div>
      </section>
    </PageBody>
  );
}
