'use client';

import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { askPlace, placeOn, setPlaceOn } from '@/lib/placeClient';
import type { Lang } from '@/lib/types';

const T: Record<Lang, { title: string; what: string; denied: string; none: string; asking: string }> = {
  hi: {
    title: 'काम की जगह भी सील करें',
    what: 'हर काम के साथ फ़ोन की जगह (लगभग 100 मीटर तक) आपके रिकॉर्ड में सील होगी: साइट पर होने का एक और सबूत। सिर्फ़ आपके अपने रिकॉर्ड और कागज़ों में; यूनियन रिपोर्ट या ठेकेदार को कभी नहीं।',
    denied: 'फ़ोन ने जगह बताने की इजाज़त नहीं दी। फ़ोन की सेटिंग में इस साइट के लिए "Location" चालू करें।',
    none: 'इस फ़ोन या ब्राउज़र में जगह नहीं मिलती।',
    asking: 'फ़ोन से पूछ रहे हैं…',
  },
  mr: {
    title: 'कामाची जागाही सील करा',
    what: 'प्रत्येक कामासोबत फोनची जागा (साधारण 100 मीटरपर्यंत) तुमच्या रेकॉर्डमध्ये सील होईल: साइटवर असल्याचा आणखी एक पुरावा. फक्त तुमच्या स्वतःच्या रेकॉर्ड आणि कागदांत; युनियन अहवाल किंवा ठेकेदाराला कधीच नाही.',
    denied: 'फोनने जागा सांगायची परवानगी दिली नाही. फोनच्या सेटिंगमध्ये या साइटसाठी "Location" सुरू करा.',
    none: 'या फोन किंवा ब्राउझरमध्ये जागा मिळत नाही.',
    asking: 'फोनला विचारत आहोत…',
  },
  en: {
    title: 'Seal where you worked',
    what: 'Each day of work also seals where the phone was (to about 100 m): one more proof you were at the site. Only in your own record and papers; never in union reports, never to a contractor.',
    denied: 'The phone did not allow location. Turn on "Location" for this site in the phone’s settings.',
    none: 'This phone or browser can’t give a location.',
    asking: 'Asking the phone…',
  },
};

/** Settings: the opt-in location stamp. Off by default; turning it on asks the phone once. */
export function PlaceSwitch({ lang }: { lang: Lang }) {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setOn(placeOn()), []);
  const t = T[lang];

  const flip = async () => {
    if (on) {
      setPlaceOn(false);
      setOn(false);
      setNote(null);
      return;
    }
    if (!('geolocation' in navigator)) return setNote(t.none);
    setBusy(true);
    setNote(t.asking);
    const geo = await askPlace();
    setBusy(false);
    if (!geo) return setNote(t.denied);
    setPlaceOn(true);
    setOn(true);
    setNote(null);
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy}
        onClick={() => void flip()}
        className={`press flex min-h-16 items-center gap-3 rounded-lg border-2 px-4 py-3 text-left ${on ? 'border-primary bg-primary-soft' : 'border-border bg-surface'}`}
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${on ? 'bg-primary text-on-primary' : 'bg-surface-2 text-muted'}`}>
          <MapPin size={22} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body-lg font-semibold">{t.title}</span>
          <span className="block text-caption text-muted">{t.what}</span>
        </span>
        <span className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${on ? 'bg-primary' : 'bg-border'}`} aria-hidden>
          <span className={`block h-5 w-5 rounded-full bg-surface shadow-card transition-transform ${on ? 'translate-x-5' : ''}`} />
        </span>
      </button>
      {note && (
        <p role="status" className="text-caption text-muted">
          {note}
        </p>
      )}
    </div>
  );
}
