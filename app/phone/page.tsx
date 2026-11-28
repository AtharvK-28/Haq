'use client';

import { useCallback, useState } from 'react';
import { Mic, Phone, PhoneOff } from 'lucide-react';
import { useCall } from '@/hooks/useCall';
import { useSettings } from '@/components/shell/SettingsProvider';
import { expectationFor, isPinMode } from '@/lib/dialog/machine';
import { PageBody, PageHeader } from '@/components/Page';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'] as const;

/** What each key does right now, IVR-style (shown under the digit). */
function keyHint(key: string, mode: 'confirm' | 'digits' | 'pin' | 'menu'): string {
  if (mode === 'pin') return /\d/.test(key) ? '' : key === '*' ? 'बोलिए' : '';
  if (mode === 'digits') return key === '#' ? 'भेजिए' : key === '*' ? 'बोलिए' : '';
  if (key === '*') return 'बोलिए';
  if (mode === 'confirm' && key === '1') return 'हाँ';
  if (mode === 'confirm' && key === '2') return 'नहीं';
  if (key === '9') return 'फिर से';
  if (key === '0') return 'मदद';
  return '';
}

/**
 * The same conversation on an ₹800 keypad phone. On a real line, a missed call to a number makes
 * the server call back and this runs over the phone network (speech in, speech out, keys for
 * yes/no and digits). Here the browser stands in for the phone line.
 */
export default function FeaturePhonePage() {
  const { phone, lang, setLang, setPhone } = useSettings();
  const call = useCall(phone, lang, setLang, setPhone);
  const [buffer, setBuffer] = useState('');
  const expect = expectationFor(call.dialog);
  const mode: 'confirm' | 'digits' | 'pin' | 'menu' = isPinMode(call.dialog)
    ? 'pin'
    : expect === 'confirm'
      ? 'confirm'
      : expect === 'agreed' || expect === 'paid' || expect === 'amount'
        ? 'digits'
        : 'menu';
  const last = [...call.captions].reverse().find((c) => c.who === 'app');
  const heard = [...call.captions].reverse().find((c) => c.who === 'worker');

  const press = useCallback(
    (key: string) => {
      if (!call.active) return;
      if (key === '*') return call.toggleMic();
      if (mode === 'pin' && /\d/.test(key)) {
        const next = buffer + key;
        if (next.length >= 4) {
          setBuffer('');
          call.sendText(next.split('').join(' '));
        } else setBuffer(next);
        return;
      }
      if (mode === 'digits') {
        if (key === '#' && buffer) {
          call.sendText(buffer);
          setBuffer('');
        } else if (/\d/.test(key)) setBuffer((b) => (b + key).slice(0, 6));
        return;
      }
      if (mode === 'confirm' && key === '1') return call.pressButton('yes');
      if (mode === 'confirm' && key === '2') return call.pressButton('no');
      if (key === '9') return call.sendText('phir se boliye');
      if (key === '0') return call.sendText('madad');
    },
    [buffer, call, mode],
  );

  return (
    <PageBody>
      <PageHeader
        deva="साधारण फ़ोन"
        roman="Keypad phone"
        sub="The same conversation on an ₹800 phone: a missed call, the app calls back, and the worker talks. Keys stand in for yes/no and numbers."
      />
      <div className="mx-auto flex w-full max-w-[320px] flex-col items-center gap-4 rounded-[44px] bg-ink px-6 pb-8 pt-7 shadow-lift">
        <div className="h-2 w-16 rounded-full bg-ink-muted" aria-hidden />
        <div className="flex min-h-[168px] w-full flex-col justify-between rounded-md bg-paper p-3 font-mono text-ink" role="status" aria-live="polite">
          <div className="flex justify-between text-[11px] text-ink-muted">
            <span>{call.active ? '● Mazdoori Hisaab' : 'Mazdoori Hisaab'}</span>
            <span>{call.micState === 'listening' ? 'MIC' : call.micState === 'speaking' ? 'SPK' : '—'}</span>
          </div>
          <p lang="hi" className="line-clamp-4 text-[15px] leading-snug">
            {last?.deva ?? (call.active ? '…' : 'हरा बटन दबाइए · Press green to call')}
          </p>
          <p className="truncate text-[11px] text-ink-muted">
            {buffer ? `> ${mode === 'pin' ? '•'.repeat(buffer.length) : buffer}` : heard ? `> ${heard.text ?? heard.deva ?? ''}` : ' '}
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void call.start()}
            disabled={call.active}
            aria-label="Call"
            className="press flex h-12 items-center justify-center rounded-full bg-success text-on-primary disabled:opacity-50"
          >
            <Phone size={22} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => {
              setBuffer('');
              call.hangup();
            }}
            disabled={!call.active}
            aria-label="Hang up"
            className="press flex h-12 items-center justify-center rounded-full bg-danger text-on-primary disabled:opacity-50"
          >
            <PhoneOff size={22} aria-hidden />
          </button>
        </div>
        <div className="grid w-full grid-cols-3 gap-2.5">
          {KEYS.map((k) => {
            const hint = keyHint(k, mode);
            return (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                aria-label={`${k}${hint ? ` ${hint}` : ''}`}
                className="press flex h-14 flex-col items-center justify-center rounded-2xl bg-surface-2 text-ink hover:bg-surface"
              >
                <span className="text-h2 leading-none">{k === '*' ? <Mic size={20} aria-hidden /> : k}</span>
                <span lang="hi" className="h-3 text-[10px] leading-3 text-ink-muted">{hint}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mx-auto max-w-[520px] text-center text-caption text-muted">
        Speak after the beep, or use the keys: 1 = हाँ, 2 = नहीं, 9 = फिर से, 0 = मदद, numbers then # for amounts, four digits for the PIN.
        Nothing here needs a smartphone; a real deployment would use an IVR line with the same dialog engine.
      </p>
    </PageBody>
  );
}
