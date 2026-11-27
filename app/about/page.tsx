import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, BadgeCheck, FileSignature, KeyRound, Languages, Mic, Repeat2, ShieldCheck, Undo2, Users, WifiOff } from 'lucide-react';
import { PageBody } from '@/components/Page';

export const metadata: Metadata = { title: 'About' };

const STEPS = [
  {
    n: '1',
    deva: 'बोलिए',
    title: 'Say what happened',
    body: '“Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile.” One sentence, the way you’d tell a friend. Hindi, Marathi, English or a mix.',
  },
  {
    n: '2',
    deva: 'सुनिए, हाँ बोलिए',
    title: 'Hear it back, say haan',
    body: 'The app reads the entry back: “650 tay, 200 mile, 450 baaki. Sahi hai?” Nothing is saved until you say haan. A reader isn’t needed to check it.',
  },
  {
    n: '3',
    deva: 'हिसाब साथ रखिए',
    title: 'Keep a record that holds up',
    body: 'Every entry is sealed into a tamper-evident chain. Ask “kitna baaki?” any time, make a dated record, or a complaint letter for a union or labour office.',
  },
];

const FEATURES = [
  { icon: Mic, title: 'Voice in, voice out', body: 'Works without reading or typing. Captions mirror every word for those who can.' },
  { icon: Repeat2, title: 'Forgiving by design', body: 'Mixed languages, number words (“saade chhe sau”), noise and half sentences are normal. After two misses it asks one question at a time.' },
  { icon: Undo2, title: 'Mistakes undone by voice', body: '“Pichhli entry hatao” cancels the last entry, and the record shows it struck out instead of quietly erasing it.' },
  { icon: ShieldCheck, title: 'Tamper-evident', body: 'Each entry carries a seal that covers the one before. Changing any past amount breaks the chain, and the record says where.' },
  { icon: FileSignature, title: 'From record to action', body: '“Shikayat banao” drafts a signed-ready complaint letter with dates, amounts and a verification code.' },
  { icon: BadgeCheck, title: 'Your diary is your welfare card', body: '“Is saal kitne din kaam kiya?” counts sealed work days and prints a statement for welfare-board registration, with a box for the union to attest it.' },
  { icon: Users, title: 'Co-workers vouch for each other', body: 'When workers at the same site record the same day, each record backs the others up automatically. A self-written log becomes a shared one.' },
  { icon: KeyRound, title: 'Private on shared phones', body: 'An optional four-digit voice PIN. The contractor is never contacted; only the worker decides what to share.' },
  { icon: Languages, title: 'Hindi, Marathi, English', body: 'Switch any time, even mid-call. Replies change language with you.' },
  { icon: WifiOff, title: 'No keys, no lock-in', body: 'Runs on the browser’s own speech and a built-in parser. An LLM is an optional upgrade with silent fallback.' },
];

export default function AboutPage() {
  return (
    <PageBody width="page">
      <section className="brick-on-primary rise relative overflow-hidden rounded-xl px-6 py-10 text-on-primary shadow-lift md:px-12 md:py-14">
        <p className="text-label uppercase opacity-80">India Runs on Voice · Livelihoods</p>
        <h1 className="mt-3 max-w-[18ch] text-[40px] font-extrabold leading-[1.05] tracking-tight md:text-[56px]">
          <span lang="hi">रोज़ की मज़दूरी का पक्का हिसाब।</span>
        </h1>
        <p className="mt-4 max-w-[52ch] text-body-lg opacity-90">
          A voice-only wage diary for daily-wage workers. Contractors delay, forget days, and dispute amounts. Workers have only their memory. Mazdoori Hisaab turns one spoken sentence a day into
          a record a union can act on.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/" className="press flex min-h-12 items-center gap-2 rounded-full bg-surface px-6 text-body-lg font-semibold text-primary">
            <Mic size={20} aria-hidden /> Try a call
          </Link>
          <Link href="/verify" className="press flex min-h-12 items-center gap-2 rounded-full bg-black/15 px-6 text-body-lg font-semibold">
            I’m from a union <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-4">
        <h2 id="how" className="text-h1 tracking-tight">
          How it works
        </h2>
        <ol className="flex flex-col gap-4">
          {STEPS.map((s, i) => (
            <li key={s.n} className={`rise rise-${i + 1} grid items-start gap-4 rounded-xl bg-surface p-5 shadow-card md:grid-cols-[auto_1fr] md:p-7 ${i % 2 ? 'md:ml-16' : 'md:mr-16'}`}>
              <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary-soft text-[28px] font-extrabold text-primary">{s.n}</span>
              <div>
                <p lang="hi" className="text-h2">
                  {s.deva}
                </p>
                <p className="text-body-lg font-semibold text-muted">{s.title}</p>
                <p className="mt-2 max-w-[62ch] text-body">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="inside" className="flex flex-col gap-4">
        <h2 id="inside" className="text-h1 tracking-tight">
          What’s inside
        </h2>
        <div className="grid gap-x-8 gap-y-6 rounded-xl bg-surface p-6 shadow-card sm:grid-cols-2 md:p-8">
          {FEATURES.map((f) => (
            <div key={f.title} className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                <f.icon size={20} strokeWidth={1.75} aria-hidden />
              </span>
              <div>
                <h3 className="text-body-lg font-semibold">{f.title}</h3>
                <p className="text-body text-muted">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="rounded-xl bg-surface-2 p-6 md:p-8">
          <h2 className="text-h2">Who it’s for</h2>
          <p className="mt-2 max-w-[60ch] text-body">
            Construction, brick-kiln and farm workers paid in cash on spoken terms. Many are migrants, many read little, and almost all use a phone for calls every day. That’s why the whole app
            works by voice, and why the screen is only a mirror of the conversation.
          </p>
        </div>
        <div className="rounded-xl bg-surface-2 p-6 md:p-8">
          <h2 className="text-h2">For unions and helplines</h2>
          <p className="mt-2 text-body">
            Members who choose to share appear in the union console: which contractors owe how many members, who is ready for welfare registration, and one-click collective
            complaints. Anyone can check a shared record’s verification code.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/union" className="press inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
              <Users size={18} aria-hidden /> Union console
            </Link>
            <Link href="/verify" className="press inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 font-semibold hover:text-primary">
              <ShieldCheck size={18} aria-hidden /> Verify a record
            </Link>
          </div>
        </div>
      </section>
      <p className="text-caption text-muted">
        Voices: Marathi by Piper <span className="font-mono">mr_IN-google-medium</span>, trained on Google&apos;s crowdsourced Marathi speech (OpenSLR 64, CC BY-SA 4.0). Hindi by Piper{' '}
        <span className="font-mono">hi_IN-priyamvada-medium</span> (AI4Bharat Indic corpus, CC BY-NC-SA 4.0). English by your device.
      </p>
    </PageBody>
  );
}
