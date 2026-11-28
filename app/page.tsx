'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeCheck, FileSignature, FileText, Keyboard, Landmark, PhoneOff } from 'lucide-react';
import { SAMPLE_SMS, SmsSheet } from '@/components/SmsSheet';
import { isDemoPhone } from '@/lib/demo';
import { useCall, type CallDoc } from '@/hooks/useCall';
import { useSettings } from '@/components/shell/SettingsProvider';
import { Banner } from '@/components/Banner';
import { CaptionList } from '@/components/CaptionList';
import { DraftCard } from '@/components/DraftCard';
import { MicButton, MicLabel } from '@/components/MicButton';
import { Waveform } from '@/components/Waveform';
import { DemoInput } from '@/components/DemoInput';
import { SayHint, Welcome } from '@/components/Welcome';
import { SavedToast } from '@/components/SavedToast';
import { FirstGuide } from '@/components/FirstGuide';
import { entryLine } from '@/lib/speakLines';
import type { SessionData } from '@/lib/store/queries';
import type { Lang } from '@/lib/types';

const VOICE_NOTE = {
  mr: { deva: 'इस फ़ोन में मराठी आवाज़ नहीं है, इसलिए हिंदी आवाज़ मराठी पढ़ेगी।', en: 'No Marathi voice on this device: the Hindi voice reads the Marathi replies.' },
  hiMissing: { deva: 'इस फ़ोन में हिंदी आवाज़ नहीं है।', en: 'No Hindi voice on this device: replies are read with an English voice. Captions stay bilingual.' },
  none: { deva: 'इस ब्राउज़र में बोलने वाली आवाज़ नहीं है।', en: 'No speech voice in this browser: read the captions.' },
};

const HINT: Record<Lang, string> = {
  hi: 'Space दबाकर भी बोल सकते हैं',
  mr: 'Space दाबूनही बोलू शकता',
  en: 'You can also press Space',
};

type Call = ReturnType<typeof useCall>;

/** Desktop gets a side panel, phones a floating dock: render each control once, in the right place. */
function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return desktop;
}

/** A round button beside the mic, its word hanging underneath so the circle lines up with the mic's. */
function SideButton({ icon, word, label, onClick, on, tone }: { icon: React.ReactNode; word: string; label: string; onClick: () => void; on?: boolean; tone?: 'danger' }) {
  const fill = tone === 'danger' ? 'bg-danger text-on-primary' : on ? 'bg-primary-soft text-primary ring-2 ring-primary' : 'bg-surface-2 text-text hover:bg-border';
  return (
    <button type="button" onClick={onClick} aria-label={label} {...(tone ? {} : { 'aria-expanded': !!on })} className="press group relative flex flex-col items-center">
      <span className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors duration-200 ease-std ${fill}`}>{icon}</span>
      <span className={`absolute top-full mt-1.5 whitespace-nowrap text-caption font-semibold leading-none ${tone === 'danger' ? 'text-danger' : on ? 'text-primary' : 'text-muted group-hover:text-text'}`}>{word}</span>
    </button>
  );
}

/**
 * The mic in the middle, one round button on each side. Before a call: bank SMS · mic · type.
 * During a call, ending it takes the left place (a bank SMS is then a word away: "bank ka SMS aaya",
 * or the link in the typing sheet). Shared by the mobile dock and the desktop call panel.
 */
function Controls({ call, lang, demoOpen, onDemo, smsOpen, onSms, size }: { call: Call; lang: Lang; demoOpen: boolean; onDemo: () => void; smsOpen: boolean; onSms: () => void; size: 'md' | 'lg' }) {
  const t = (hi: string, mr: string, en: string) => (lang === 'en' ? en : lang === 'mr' ? mr : hi);
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex justify-center">
          {call.active ? (
            <SideButton tone="danger" onClick={call.hangup} icon={<PhoneOff size={22} aria-hidden />} word={t('कॉल खत्म', 'कॉल संपवा', 'End call')} label="End call" />
          ) : (
            <SideButton on={smsOpen} onClick={onSms} icon={<Landmark size={22} aria-hidden />} word={t('बैंक SMS', 'बँक SMS', 'Bank SMS')} label="बैंक SMS · Add a payment from a bank SMS" />
          )}
        </div>
        <MicButton state={call.micState} active={call.active} onToggle={call.toggleMic} lang={lang} size={size} showLabel={false} />
        <div className="flex justify-center">
          <SideButton on={demoOpen} onClick={onDemo} icon={<Keyboard size={22} aria-hidden />} word={t('लिखें', 'लिहा', 'Type')} label="Type instead of speaking (demo input)" />
        </div>
      </div>
      <MicLabel state={call.micState} active={call.active} lang={lang} size={size} />
    </div>
  );
}

const DOC_LABEL: Record<CallDoc['kind'], [string, string]> = {
  record: ['रिकॉर्ड खोलिए', 'Open the record'],
  complaint: ['शिकायत पत्र खोलिए', 'Open the complaint letter'],
  statement: ['काम के दिनों का विवरण खोलिए', 'Open the work-day statement'],
  claim: ['लेबर ऑफ़िस की फ़ाइल खोलिए', 'Open the labour-office file'],
  home: ['घर के लिए संदेश खोलिए', 'Open the note for home'],
  year: ['मेरा साल खोलिए', 'Open “my year”'],
};

export default function CallScreen() {
  const { phone, lang, setLang, setPhone } = useSettings();
  const call = useCall(phone, lang, setLang, setPhone);
  const [demoOpen, setDemoOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [flash, setFlash] = useState(false);
  const [preview, setPreview] = useState<SessionData | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const desktop = useIsDesktop();
  const showConversation = call.active || call.captions.length > 0;

  // Follow the conversation: the newest caption or confirm card stays in view above the dock.
  useEffect(() => {
    if (showConversation) anchor.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [showConversation, call.captions.length, call.interim, call.dialog.mode, call.doc]);

  // Who is calling, before the call starts (and refreshed after it ends).
  const loadPreview = useCallback(() => {
    fetch(`/api/session?phone=${encodeURIComponent(phone)}`)
      .then((r) => (r.ok ? (r.json() as Promise<SessionData>) : null))
      .then(setPreview)
      .catch(() => setPreview(null));
  }, [phone]);
  useEffect(() => {
    if (!call.active) loadPreview();
  }, [call.active, loadPreview]);

  // Demo tour: /?say=… opens the call and says that sentence (the same path as typing it).
  // /?sms=… (from the share sheet or the tour) adds a bank SMS the same way as pasting it.
  const { sendText, sendSms } = call;
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const say = q.get('say');
    const smsText = q.get('sms');
    if (!say && !smsText) return;
    const t = setTimeout(() => {
      window.history.replaceState(null, '', window.location.pathname);
      setDemoOpen(true);
      if (smsText) sendSms(smsText);
      else if (say) sendText(say);
    }, 500);
    return () => clearTimeout(t);
  }, [sendText, sendSms]);

  // "Bank ka SMS aaya": the call asks for the paste sheet.
  useEffect(() => {
    if (call.smsRequest) setSmsOpen(true);
  }, [call.smsRequest]);

  // Without speech recognition, the typed demo input is the way in.
  useEffect(() => {
    if (!call.support.stt || !call.support.secure || call.micState === 'blocked') setDemoOpen(true);
  }, [call.support.stt, call.support.secure, call.micState]);

  // Saved: the card turns green and collapses after 1.2 s.
  useEffect(() => {
    if (!call.savedFlash) return;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1200);
    return () => clearTimeout(t);
  }, [call.savedFlash]);

  // What was just saved, for the "लिख लिया" banner: the newest entry in the call.
  const lastSaved = call.savedFlash ? [...call.dialog.entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1) : undefined;
  const savedSpoken = lastSaved && lastSaved.kind !== 'void' ? entryLine(lastSaved, call.dialog.contractors.find((c) => c.id === lastSaved.contractorId), lang, call.dialog.today) : null;
  // A removal is not a "लिख लिया"; nor is a note with nothing to show.
  const savedLine = savedSpoken && (savedSpoken.deva || savedSpoken.roman) ? savedSpoken : null;
  const undoWord = lang === 'en' ? 'remove it' : lang === 'mr' ? 'काढून टाका' : 'hatao';
  const toast = <SavedToast signal={call.savedFlash} line={savedLine} lang={lang} onUndo={() => call.sendText(undoWord)} />;

  // Space = mic (unless typing or on a control).
  const { toggleMic } = call;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.code !== 'Space' || e.repeat || el.closest('input, textarea, select, button, a, [contenteditable]')) return;
      e.preventDefault();
      toggleMic();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleMic]);

  const sttMissing = !call.support.stt || !call.support.secure;
  const voiceNote =
    !call.support.tts || call.support.voice === 'none'
      ? VOICE_NOTE.none
      : lang === 'mr' && call.support.voice === 'hindi'
        ? VOICE_NOTE.mr
        : lang === 'hi' && call.support.voice === 'english'
          ? VOICE_NOTE.hiMissing
          : null;
  const toggleDemo = () => setDemoOpen((o) => !o);
  const toggleSms = () => setSmsOpen((o) => !o);
  const openSmsFromDemo = () => {
    setDemoOpen(false);
    setSmsOpen(true);
  };
  const demo = demoOpen && <DemoInput lang={lang} onSend={call.sendText} onClose={() => setDemoOpen(false)} onSms={openSmsFromDemo} />;
  const sample = isDemoPhone(phone) ? SAMPLE_SMS.replace('{date}', new Date().toLocaleDateString('en-GB').replace(/\//g, '-')) : undefined;
  // Something to try saying, by the mic, before a call (not over a conversation or a locked diary).
  const hint = !showConversation && preview?.worker && !preview.locked ? <SayHint lang={lang} onSay={call.sendText} /> : null;
  const sms = smsOpen && <SmsSheet onSend={call.sendSms} onClose={() => setSmsOpen(false)} sample={sample} />;

  return (
    <div className="flex flex-1 flex-col">
      <h1 className="sr-only">Mazdoori Hisaab: call</h1>

      {/* Desktop is app-like: the screen never scrolls as a whole; each column scrolls on its own. */}
      <div className="mx-auto w-full max-w-call flex-1 lg:grid lg:h-dvh lg:max-w-[1180px] lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10 lg:px-10 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Conversation / welcome */}
        <div className="flex min-w-0 flex-col gap-4 px-4 pt-4 lg:-mx-4 lg:h-dvh lg:overflow-y-auto lg:px-4 lg:py-10">
          {sttMissing && (
            <Banner variant="danger">
              <p lang="hi">माइक नहीं मिला। Chrome में खोलें और माइक की अनुमति दें।</p>
              <p lang="en" className="text-caption text-muted">
                {!call.support.secure
                  ? 'Speech needs a secure page: open http://localhost:3000 or the HTTPS link. You can type instead.'
                  : 'This browser has no speech recognition. Use Chrome, or type instead.'}
              </p>
            </Banner>
          )}
          {!sttMissing && call.micState === 'blocked' && (
            <Banner variant="danger">
              <p lang="hi">माइक बंद है। ब्राउज़र में माइक की अनुमति दीजिए।</p>
              <p lang="en" className="text-caption text-muted">Microphone permission was denied. Allow it from the address bar and press the mic again, or type instead.</p>
            </Banner>
          )}
          {call.error === 'network' && (
            <Banner variant="danger">
              <p lang="en">Chrome’s speech service is unreachable (offline?). Type instead.</p>
            </Banner>
          )}
          {call.error === 'server' && (
            <Banner variant="danger">
              <p lang="en">Could not reach the app server. Is it running?</p>
            </Banner>
          )}
          {voiceNote && (
            <p className="rounded-md bg-info-soft px-3 py-2 text-caption text-info" role="status">
              <span lang="hi">{voiceNote.deva}</span> <span lang="en">{voiceNote.en}</span>
            </p>
          )}

          {showConversation ? (
            <>
              <CaptionList captions={call.captions} interim={call.interim} />
              {!desktop && <DraftCard dialog={call.dialog} savedFlash={flash} onAnswer={call.pressButton} />}
            </>
          ) : (
            <>
              <FirstGuide lang={lang} />
              <Welcome session={preview} phone={phone} lang={lang} onSwitch={setPhone} />
              {/* The dock is sticky (it keeps its own place at the end), so only a little air is needed here. */}
              <div className="h-2 lg:hidden" aria-hidden />
            </>
          )}

          {call.doc && (
            <a
              href={call.doc.url}
              target="_blank"
              rel="noopener"
              className="press rise flex min-h-14 items-center gap-3 rounded-lg bg-info-soft px-4 font-semibold text-info hover:brightness-95"
            >
              {call.doc.kind === 'complaint' || call.doc.kind === 'claim' ? (
                <FileSignature size={22} aria-hidden />
              ) : call.doc.kind === 'statement' ? (
                <BadgeCheck size={22} aria-hidden />
              ) : (
                <FileText size={22} aria-hidden />
              )}
              <span className="flex flex-col leading-tight">
                <span lang="hi" className="text-body-lg">
                  {DOC_LABEL[call.doc.kind][0]}
                </span>
                <span lang="en" className="text-caption font-normal">
                  {DOC_LABEL[call.doc.kind][1]}
                </span>
              </span>
            </a>
          )}
          {/* Keeps the newest line and the confirm card clear of the mobile mic dock when scrolled into view. */}
          <div ref={anchor} className="scroll-mb-[230px] lg:scroll-mb-10" aria-hidden />
        </div>

        {/* Desktop: the call panel sits beside the conversation, never on top of it. */}
        {desktop && (
        <aside className="no-print lg:-mx-6 lg:h-dvh lg:overflow-y-auto lg:px-6 lg:py-10" aria-label="Call controls">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center gap-3 rounded-xl bg-surface px-5 pb-4 pt-6 shadow-lift">
              <Controls call={call} lang={lang} demoOpen={demoOpen} onDemo={toggleDemo} smsOpen={smsOpen} onSms={toggleSms} size="lg" />
              <Waveform active={call.micState === 'listening'} levels={call.levels} />
              <p className="text-caption text-muted">{HINT[lang]}</p>
              {hint}
            </div>
            {toast}
            <DraftCard dialog={call.dialog} savedFlash={flash} onAnswer={call.pressButton} />
            {sms}
            {demo}
          </div>
        </aside>
        )}
      </div>

      {/* Mobile: a floating mic over a soft fade, in the thumb zone above the tab bar. No slab. */}
      {!desktop && (
      <div className="no-print pointer-events-none sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-dock lg:hidden">
        <div className="mx-auto w-full max-w-call px-4 pb-2">{toast}</div>
        {(demoOpen || smsOpen) && (
          <div className="pointer-events-auto mx-auto flex w-full max-w-call flex-col gap-2 px-4 pb-2">
            {sms}
            {demo}
          </div>
        )}
        {/* A short fade, then solid: whatever scrolls underneath never shows behind the hint or the mic. */}
        <div className="h-8 bg-gradient-to-t from-bg to-transparent" aria-hidden />
        <div className="bg-bg pb-2">
          <div className="pointer-events-auto mx-auto flex w-full max-w-call flex-col items-center gap-1 px-4">
            {hint && <div className="mb-3 w-full">{hint}</div>}
            <Controls call={call} lang={lang} demoOpen={demoOpen} onDemo={toggleDemo} smsOpen={smsOpen} onSms={toggleSms} size="md" />
            <Waveform active={call.micState === 'listening'} levels={call.levels} />
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
