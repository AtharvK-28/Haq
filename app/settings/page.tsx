'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, BellRing, Bot, Glasses, KeyRound, MapPin, Phone, RotateCcw, Users, Volume2 } from 'lucide-react';
import { ReadingSwitches } from '@/components/ReadingPrefs';
import { PlaceSwitch } from '@/components/PlaceSwitch';
import { notify, reminderOn, setReminder } from '@/lib/reminder';
import { useSettings } from '@/components/shell/SettingsProvider';
import { LangSwitch } from '@/components/LangSwitch';
import { PageBody, PageHeader } from '@/components/Page';
import { Speaker, type VoiceKind } from '@/lib/speech/tts';
import { DEMO_PHONE } from '@/lib/seed';
import type { SessionData } from '@/lib/store/queries';
import type { Lang } from '@/lib/types';

type Voices = Record<Lang, VoiceKind>;

function Section({ icon, title, children }: { icon: React.ReactNode; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rise flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card">
      <h2 className="flex items-center gap-2 text-body-lg font-semibold">
        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const VOICE_TEXT: Record<VoiceKind, string> = {
  server: 'Natural voice (Piper, free and offline on the server)',
  native: 'Installed on this device',
  hindi: 'Not installed: the Hindi voice reads it',
  english: 'Not installed: an English voice reads it',
  none: 'No voice: captions only',
};

/** "Aaj ka hisaab likhwaya?" at 7 pm, only if nothing was logged that day. Off unless the worker turns it on. */
function Reminder({ phone, lang }: { phone: string; lang: Lang }) {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => setOn(reminderOn()), []);
  const toggle = async () => {
    const r = await setReminder(!on, phone, lang);
    setOn(r === 'on');
    setNote(
      r === 'denied'
        ? 'Notifications are blocked for this site. Allow them in the browser settings, then try again.'
        : r === 'unsupported'
          ? 'This browser can’t show notifications.'
          : r === 'on'
            ? 'On. You’ll be reminded at 7 pm on days with nothing logged.'
            : 'Off.',
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body">
        <span lang="hi">शाम 7 बजे, अगर उस दिन कुछ नहीं लिखवाया तो एक याद।</span> <span className="text-muted">At 7 pm, one reminder on days with nothing logged.</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void toggle()}
          aria-pressed={on}
          className={`press flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold ${on ? 'bg-primary text-on-primary hover:bg-primary-hover' : 'bg-surface-2 hover:text-primary'}`}
        >
          <BellRing size={18} aria-hidden /> {on ? 'चालू · On' : 'बंद · Off'}
        </button>
        {on && (
          <button type="button" onClick={() => void notify(lang).then((ok) => setNote(ok ? 'Sent a test reminder.' : 'Could not show a notification.'))} className="press min-h-12 rounded-full px-4 font-semibold text-muted hover:text-text">
            Test it now
          </button>
        )}
      </div>
      {note && <p className="text-caption text-muted" role="status">{note}</p>}
      <p className="text-caption text-muted">
        No server sends this: the app reminds you while it’s open, and the installed app is woken by the browser about once a day (the browser picks the exact time). Opening the app after 7 pm shows the reminder too.
      </p>
    </div>
  );
}

export default function SettingsPage() {
  const { phone, setPhone, lang } = useSettings();
  const [draftPhone, setDraftPhone] = useState(phone);
  const [voices, setVoices] = useState<Voices | null>(null);
  const [health, setHealth] = useState<{ llm: boolean; store: string } | null>(null);
  const [session, setSession] = useState<SessionData | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => setDraftPhone(phone), [phone]);
  useEffect(() => {
    const sp = new Speaker();
    void sp.init().then(() => setVoices({ hi: sp.voiceFor('hi'), mr: sp.voiceFor('mr'), en: sp.voiceFor('en') }));
    fetch('/api/health').then((r) => r.json()).then(setHealth).catch(() => undefined);
  }, []);
  useEffect(() => {
    fetch(`/api/session?phone=${encodeURIComponent(phone)}`).then((r) => r.json()).then(setSession).catch(() => undefined);
  }, [phone]);

  const savePhone = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = draftPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setNotice('Enter a 10-digit mobile number.');
      return;
    }
    setPhone(draftPhone.trim());
    setNotice('Caller ID updated.');
  };

  const removePin = async () => {
    const res = await fetch(`/api/pin?phone=${encodeURIComponent(phone)}`, { method: 'DELETE' });
    setNotice(res.ok ? 'PIN removed.' : 'Say your PIN on a call first, then try again.');
    fetch(`/api/session?phone=${encodeURIComponent(phone)}`).then((r) => r.json()).then(setSession).catch(() => undefined);
  };

  const setShare = async (share: boolean) => {
    const res = await fetch('/api/union/share', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, share }) });
    setNotice(res.ok ? (share ? 'Your records are shared with your union.' : 'Sharing with your union is off.') : 'Say your PIN on a call first, then try again.');
    fetch(`/api/session?phone=${encodeURIComponent(phone)}`).then((r) => r.json()).then(setSession).catch(() => undefined);
  };

  const reset = async () => {
    await fetch('/api/demo/reset', { method: 'POST' });
    setPhone(DEMO_PHONE);
    setConfirmReset(false);
    setNotice('Demo data restored: Raju, Ramesh ₹900, Suresh ₹300.');
  };

  return (
    <PageBody width="call">
      <PageHeader deva="सेटिंग" roman="Settings" />
      {notice && (
        <p role="status" className="rounded-md bg-info-soft px-4 py-3 text-body text-info">
          {notice}
        </p>
      )}

      <Section icon={<Glasses size={18} aria-hidden />} title={<>पढ़ने में आसानी · Easier reading</>}>
        <ReadingSwitches lang={lang} />
      </Section>

      <Section icon={<MapPin size={18} aria-hidden />} title={<>काम की जगह · Work location</>}>
        <PlaceSwitch lang={lang} />
      </Section>

      <Section icon={<Phone size={18} aria-hidden />} title={<>फ़ोन नंबर · Caller ID</>}>
        <p className="text-body text-muted">In the real service the phone number identifies the worker. Here you can pretend to call from any number; a new number starts voice onboarding.</p>
        <form onSubmit={savePhone} className="flex flex-wrap gap-2">
          <label htmlFor="phone" className="sr-only">
            Phone number
          </label>
          <input
            id="phone"
            inputMode="tel"
            value={draftPhone}
            onChange={(e) => setDraftPhone(e.target.value)}
            className="tabular min-h-12 min-w-0 flex-1 rounded-md border border-border bg-bg px-3 text-body-lg outline-none focus:border-primary"
          />
          <button type="submit" className="press min-h-12 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
            Save
          </button>
        </form>
        {phone !== DEMO_PHONE && (
          <button type="button" onClick={() => setPhone(DEMO_PHONE)} className="self-start text-caption text-primary underline underline-offset-4">
            Use the demo number ({DEMO_PHONE})
          </button>
        )}
      </Section>

      <Section icon={<Volume2 size={18} aria-hidden />} title={<>भाषा और आवाज़ · Language & voice</>}>
        <LangSwitch />
        <p className="text-body text-muted">Changes what the app listens for and how it replies, even in the middle of a call.</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
          {(['hi', 'mr', 'en'] as Lang[]).map((l) => (
            <div key={l} className="contents">
              <dt className="font-semibold">{l === 'hi' ? 'हिंदी voice' : l === 'mr' ? 'मराठी voice' : 'English voice'}</dt>
              <dd className={voices?.[l] === 'native' || voices?.[l] === 'server' ? 'text-success' : 'text-muted'}>{voices ? VOICE_TEXT[voices[l]] : 'Checking…'}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section icon={<KeyRound size={18} aria-hidden />} title={<>पिन · Voice PIN</>}>
        <p className="text-body text-muted">
          For shared phones. With a PIN, balances are only read out and the diary only opens after the worker says their four digits. Set it by voice: during a call, say
          <span className="font-semibold text-text"> “PIN lagao”</span>.
        </p>
        <p className="text-body">
          Status:{' '}
          <span className="font-semibold">
            {!session?.worker ? '—' : session.worker.hasPin ? (session.locked ? 'PIN set · locked on this device' : 'PIN set · unlocked on this device') : 'No PIN'}
          </span>
        </p>
        {session?.worker?.hasPin && !session.locked && (
          <button type="button" onClick={() => void removePin()} className="press min-h-12 self-start rounded-full bg-danger-soft px-5 font-semibold text-danger">
            Remove PIN
          </button>
        )}
      </Section>

      <Section icon={<Users size={18} aria-hidden />} title={<>यूनियन · Union</>}>
        {session?.union ? (
          <>
            <p className="text-body">
              Member of <span className="font-semibold">{session.union.name}</span>, {session.union.place}.
            </p>
            <p className="text-body text-muted">
              When you share, the union can see your records, add them to a collective complaint, and attest your work-day statement. Your days also back up co-workers who worked the
              same day at the same site. Nothing is ever sent to a contractor. You can also say <span className="font-semibold text-text">“union ke saath share karo”</span> on a call.
            </p>
            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-md bg-bg px-4">
              <span className="font-semibold">Share my records with the union</span>
              <input
                type="checkbox"
                role="switch"
                checked={!!session.worker?.shareWithUnion}
                disabled={session.locked}
                onChange={(e) => void setShare(e.target.checked)}
                className="h-6 w-11 cursor-pointer appearance-none rounded-full bg-border transition-colors before:block before:h-5 before:w-5 before:translate-x-0.5 before:rounded-full before:bg-surface before:shadow-card before:transition-transform checked:bg-success checked:before:translate-x-[22px] disabled:opacity-50"
              />
            </label>
          </>
        ) : (
          <p className="text-body text-muted">{session?.locked ? 'Say your PIN on a call to see union settings.' : 'Not part of a union.'}</p>
        )}
        <Link href="/union" className="self-start text-caption text-primary underline underline-offset-4">
          Are you a union office? Open the union console
        </Link>
      </Section>

      <Section icon={<BellRing size={18} aria-hidden />} title={<>शाम की याद · Evening reminder</>}>
        <Reminder phone={phone} lang={lang} />
      </Section>

      <Section icon={<Bot size={18} aria-hidden />} title={<>समझने का तरीका · Understanding</>}>
        <p className="text-body">
          {health?.llm ? 'LLM upgrade on: Claude reads each sentence first, the built-in parser is the fallback.' : 'LLM: key not set (using the built-in parser). Everything works without it.'}
        </p>
        <p className="text-caption text-muted">Storage: {health?.store === 'memory' ? 'in memory (resets on restart)' : 'data/db.json on this machine'}</p>
      </Section>

      <Section icon={<RotateCcw size={18} aria-hidden />} title={<>डेमो · Demo</>}>
        <p className="text-body text-muted">
          Restore the demo naka: Raju (Ramesh owes ₹900, Suresh ₹300, a year of work history), five co-workers at the same sites, and the demo union. This removes everything
          recorded since.
        </p>
        {confirmReset ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void reset()} className="press min-h-12 rounded-full bg-danger px-5 font-semibold text-on-primary">
              Yes, reset the demo
            </button>
            <button type="button" onClick={() => setConfirmReset(false)} className="press min-h-12 rounded-full bg-surface-2 px-5 font-semibold">
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="press min-h-12 self-start rounded-full bg-surface-2 px-5 font-semibold hover:text-danger">
            Reset demo data
          </button>
        )}
      </Section>

      {[
        ['/demo', 'डेमो टूर', 'Demo tour: every feature, one click away'],
        ['/phone', 'साधारण फ़ोन', 'The same call on a keypad phone'],
        ['/ledger', 'सार्वजनिक मुहर', 'Public ledger: nightly anchors'],
      ].map(([href, hi, en]) => (
        <Link key={href} href={href} className="press flex min-h-14 items-center justify-between rounded-xl bg-surface px-5 font-semibold shadow-card hover:text-primary">
          <span>
            <span lang="hi">{hi}</span> · {en}
          </span>
          <ArrowRight size={18} aria-hidden />
        </Link>
      ))}
      <Link href="/about" className="press flex min-h-14 items-center justify-between rounded-xl bg-surface px-5 font-semibold shadow-card hover:text-primary">
        <span>
          <span lang="hi">जानकारी</span> · About and how it works
        </span>
        <ArrowRight size={18} aria-hidden />
      </Link>
    </PageBody>
  );
}
