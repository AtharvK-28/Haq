'use client';

import { useEffect, useState } from 'react';
import { Check, Mic, Volume2 } from 'lucide-react';
import { Overlay } from './Overlay';
import { ReadingSwitches } from './ReadingPrefs';
import { hear } from './TapToHear';
import type { Bilingual } from '@/lib/dialog/replies';
import type { Lang } from '@/lib/types';

const SEEN = 'mh_guided';

type Step = { title: string; body: string; say: Bilingual };

const STEPS: Record<Lang, Step[]> = {
  hi: [
    { title: 'माइक दबाइए', body: 'बड़ा लाल बटन दबाइए। ऐप सुनने लगेगा।', say: { deva: 'माइक दबाइए। बड़ा लाल बटन दबाइए, ऐप सुनने लगेगा।', roman: 'Mic dabaiye. Bada laal button dabaiye, app sunne lagega.' } },
    { title: 'अपना हिसाब बोलिए', body: 'जैसे: “आज रमेश की साइट पे काम किया, 650 तय, 200 मिले”', say: { deva: 'अपना हिसाब बोलिए। जैसे: आज रमेश की साइट पे काम किया, साढ़े छह सौ तय, दो सौ मिले।', roman: 'Apna hisaab boliye. Jaise: aaj Ramesh ki site pe kaam kiya, saadhe chhe sau tay, do sau mile.' } },
    { title: '“हाँ” बोलिए', body: 'ऐप पढ़कर सुनाएगा। सही हो तो “हाँ” बोलिए, तभी लिखा जाएगा।', say: { deva: 'ऐप पढ़कर सुनाएगा। सही हो तो हाँ बोलिए, तभी लिखा जाएगा।', roman: 'App padhkar sunayega. Sahi ho to haan boliye, tabhi likha jayega.' } },
  ],
  mr: [
    { title: 'माइक दाबा', body: 'मोठं लाल बटण दाबा. ॲप ऐकायला लागेल.', say: { deva: 'माइक दाबा. मोठं लाल बटण दाबा, ॲप ऐकायला लागेल.', roman: 'Mic daba. Motha laal batan daba, app aikayla lagel.' } },
    { title: 'तुमचा हिशोब सांगा', body: 'जसं: “आज रमेशकडे काम केलं, 650 ठरले, 200 मिळाले”', say: { deva: 'तुमचा हिशोब सांगा. जसं: आज रमेशकडे काम केलं, साडेसहाशे ठरले, दोनशे मिळाले.', roman: 'Tumcha hishob sanga. Jasa: aaj Rameshkade kaam kela, sadesahashe tharle, donshe milale.' } },
    { title: '“हो” म्हणा', body: 'ॲप वाचून दाखवेल. बरोबर असेल तर “हो” म्हणा, तेव्हाच नोंद होईल.', say: { deva: 'ॲप वाचून दाखवेल. बरोबर असेल तर हो म्हणा, तेव्हाच नोंद होईल.', roman: 'App vachun dakhvel. Barobar asel tar ho mhana, tevhach nond hoil.' } },
  ],
  en: [
    { title: 'Press the mic', body: 'Press the big red button. The app starts listening.', say: { deva: '', roman: 'Press the mic. Press the big red button, and the app starts listening.' } },
    { title: 'Say your day', body: 'Like: “Worked for Ramesh today, 650 agreed, 200 received”', say: { deva: '', roman: 'Say your day. Like: worked for Ramesh today, six fifty agreed, two hundred received.' } },
    { title: 'Say “yes”', body: 'The app reads it back. If it’s right, say “yes”; only then is it saved.', say: { deva: '', roman: 'The app reads it back. If it is right, say yes. Only then is it saved.' } },
  ],
};

const UI: Record<Lang, { listen: string; next: string; start: string; later: string; reading: string; readingTitle: string; yes: string; sure: string; saved: string }> = {
  hi: { listen: 'सुनिए', next: 'आगे', start: 'शुरू करें', later: 'बाद में', readingTitle: 'पढ़ने में आसानी', reading: 'अक्षर बड़े या गहरे चाहिए? (बाद में सेटिंग में भी)', yes: 'हाँ', sure: 'आज, रमेश, ₹650 तय, ₹200 मिले। सही है?', saved: 'लिख लिया' },
  mr: { listen: 'ऐका', next: 'पुढे', start: 'सुरू करा', later: 'नंतर', readingTitle: 'वाचायला सोपं', reading: 'अक्षरं मोठी किंवा गडद हवीत? (नंतर सेटिंगमध्येही)', yes: 'हो', sure: 'आज, रमेश, ₹650 ठरले, ₹200 मिळाले. बरोबर आहे?', saved: 'लिहून घेतलं' },
  en: { listen: 'Listen', next: 'Next', start: 'Start', later: 'Later', readingTitle: 'Easier reading', reading: 'Bigger or darker letters? (also in Settings later)', yes: 'Yes', sure: 'Today, Ramesh, ₹650 agreed, ₹200 received. Is that right?', saved: 'Saved' },
};

/** The picture for each step, drawn from the app's own pieces. */
function Picture({ step, lang }: { step: number; lang: Lang }) {
  const u = UI[lang];
  if (step === 0) {
    return (
      <div className="relative flex h-40 items-center justify-center">
        <span className="absolute h-36 w-36 animate-ping rounded-full bg-primary/20" aria-hidden />
        <span className="relative flex h-28 w-28 items-center justify-center rounded-full bg-primary text-on-primary shadow-lift">
          <Mic size={48} aria-hidden />
        </span>
      </div>
    );
  }
  if (step === 1) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-3">
        <div className="flex h-10 items-end gap-1" aria-hidden>
          {[14, 26, 38, 22, 34, 18, 30, 12].map((h, i) => (
            <span key={i} className="w-2 animate-pulse rounded-full bg-primary" style={{ height: h, animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
        <p className="max-w-[18rem] rounded-2xl rounded-bl-sm bg-primary-soft px-4 py-2 text-center text-body font-semibold">{STEPS[lang][1].body.replace(/^[^“"]*/, '')}</p>
      </div>
    );
  }
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-2">
      <p className="max-w-[18rem] rounded-lg border-2 border-warning bg-surface px-3 py-2 text-center text-caption font-semibold">{u.sure}</p>
      <div className="flex gap-2">
        <span className="flex h-11 items-center gap-1.5 rounded-md border-2 border-success bg-success-soft px-5 text-body-lg font-bold text-success">
          <Check size={20} aria-hidden /> {u.yes}
        </span>
      </div>
      <span className="text-caption font-semibold text-success">✓ {u.saved}</span>
    </div>
  );
}

/**
 * The first time on a phone: press, speak, say "हाँ", in three pictures (each can be heard), then the
 * easier-reading switches. Shown once; "बाद में" skips it. Not over the demo tour (?say=, ?sms=).
 */
export function FirstGuide({ lang }: { lang: Lang }) {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has('say') || q.has('sms') || localStorage.getItem(SEEN)) return;
    setStep(0);
  }, []);
  if (step === null) return null;
  const steps = STEPS[lang];
  const u = UI[lang];
  const done = () => {
    localStorage.setItem(SEEN, '1');
    setStep(null);
  };
  const last = step >= steps.length;

  return (
    <Overlay>
      <div className="fixed inset-0 z-overlay flex items-end justify-center bg-black/50 sm:items-center">
        <section role="dialog" aria-modal="true" aria-label={last ? u.readingTitle : steps[step].title} className="rise flex w-full max-w-call flex-col gap-4 rounded-t-xl bg-surface p-6 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-lift sm:rounded-xl">
          <div className="flex justify-center gap-2" aria-hidden>
            {[...steps, null].map((_, i) => (
              <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-8 bg-primary' : 'w-2 bg-border'}`} />
            ))}
          </div>

          {!last ? (
            <>
              <Picture step={step} lang={lang} />
              <div className="text-center">
                <p className="text-label text-muted">{step + 1} / {steps.length}</p>
                <h2 className="text-h1">{steps[step].title}</h2>
                <p className="mt-1 text-body-lg text-muted">{steps[step].body}</p>
              </div>
              <button type="button" onClick={() => hear(steps[step].say, lang)} className="press flex min-h-12 items-center justify-center gap-2 self-center rounded-full border-2 border-info px-5 font-semibold text-info">
                <Volume2 size={20} aria-hidden /> {u.listen}
              </button>
            </>
          ) : (
            <>
              <h2 className="text-center text-h1">{u.readingTitle}</h2>
              <p className="text-center text-body text-muted">{u.reading}</p>
              <ReadingSwitches lang={lang} />
            </>
          )}

          <div className="flex gap-2">
            {!last && (
              <button type="button" onClick={done} className="press min-h-14 flex-1 rounded-lg bg-surface-2 text-body-lg font-semibold text-muted">
                {u.later}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (last) return done();
                const next = step + 1;
                setStep(next);
                if (next < steps.length) hear(steps[next].say, lang); // a tap is a gesture: the next step can be heard
              }}
              className="press min-h-14 flex-[2] rounded-lg bg-primary text-body-lg font-bold text-on-primary hover:bg-primary-hover"
            >
              {last ? u.start : u.next}
            </button>
          </div>
        </section>
      </div>
    </Overlay>
  );
}
