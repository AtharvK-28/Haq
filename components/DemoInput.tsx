'use client';

import { useState } from 'react';
import { Landmark, Send, X } from 'lucide-react';
import type { Lang } from '@/lib/types';

export const EXAMPLES: Record<Lang, string[]> = {
  hi: [
    'Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile',
    'haan',
    'Nahi, 650 nahi 600',
    'Ramesh ka kitna baaki hai?',
    'Ramesh ne 500 diye',
    'is hafte ka hisaab sunao',
    'teen din Suresh ki site pe kaam kiya, roz 700 tay, 1000 mile',
    'pichhli entry hatao',
    'phir se boliye',
    'Ramesh ki shikayat banao',
    'Ramesh ka record banao',
    'PIN lagao',
    'is saal kitne din kaam kiya?',
    'union ke saath share karo',
    'Ramesh ne bola shanivar ko 2000 dega',
    'Ramesh se 1000 advance liya',
    'Suresh ne 100 kaat liye',
    'aaj aadha din kaam kiya Ramesh ke yahan',
    '2 ghante overtime kiya Ramesh ke yahan 150 extra',
    'site pe chot lagi',
    'aaj kaam nahi mila',
    'kal kahan kaam kiya tha?',
    'Suresh ne aakhri baar kab diye?',
    'pichhli paanch entry sunao',
    'parson ka 650 nahi 600 tha',
    'Marathi mein bolo',
    'kya kya kar sakte ho?',
    'Mahesh ke saath kaam karun?',
    'Borivali naka pe aaj kya rate chal raha hai?',
    'Ramesh se kaise baat karun?',
    'Ramesh kab paise dete hain?',
    'aaj Mohan aur Imran bhi the, Ramesh ki Borivali site pe, sabko 650 tay, 200 mile',
    'Imran bhi wahan tha',
    'sarkari rate kitna hai?',
    'ghar ke liye hisaab banao',
    'kaun si yojana milegi?',
    'chai break',
    'bank ka SMS aaya',
    'mera saal',
    'Ramesh ke saath 700 roz pe baat pakki hui, das din ka kaam',
    'Ramesh bol raha hai sirf 650 baaki hai',
    'Ramesh ki shikayat labour office mein de di, sunwai 5 tareekh ko hai',
    'shikayat ka kya hua?',
    'Diwali tak 5000 bachane hain',
    'aaj 200 bachaye',
    'gullak mein kitna hai?',
    'मैं मीना बोल रही हूँ',
    'मैं राजू बोल रहा हूँ',
  ],
  mr: [
    'आज रमेश ठेकेदाराकडे काम केलं साडे सहाशे ठरले दोनशे मिळाले',
    'हो',
    'रमेशने पाचशे दिले',
    'रमेशकडे किती बाकी आहे',
    'या आठवड्याचा हिशोब सांगा',
    'रमेशची तक्रार अर्ज बनवा',
    'या वर्षात किती दिवस काम केलं',
    'पुन्हा सांगा',
    'सुरेश म्हणाला सोमवारी तीनशे देणार',
    'रमेशकडून हजार रुपये उचल घेतली',
    'सुरेशने शंभर रुपये कापले',
    'आज काम मिळालं नाही',
    'काल कुठे काम केलं?',
    'शेवटचे पैसे केव्हा मिळाले',
    'मागच्या तीन नोंदी ऐकवा',
    'हिंदीत बोला',
    'काय काय करू शकता',
    'महेशकडे काम करू का?',
    'रमेशकडे पैसे कसे मागू?',
    'रमेश कोणत्या दिवशी पैसे देतात?',
    'घरी पाठवा',
    'चहा ब्रेक',
    'माझं वर्ष',
    'रमेशसोबत रोज साडेसहाशे पक्की बोलणी झाली, दहा दिवसांचं काम',
    'रमेश म्हणतो फक्त पाचशे बाकी',
    'रमेशची तक्रार कामगार कार्यालयात दिली',
    'तक्रारीचं काय झालं',
    'दिवाळीपर्यंत 5000 वाचवायचे आहेत',
    'आज 200 वाचवले',
    'मी मीना बोलतेय',
    'मी राजू बोलतोय',
  ],
  en: [
    'I worked for Ramesh at Borivali site, 650 agreed, 200 received',
    'yes',
    'not 650, 600',
    'how much does Ramesh owe me?',
    'Ramesh paid 500',
    'tell me this week’s summary',
    'make a complaint letter about Ramesh',
    'how many days did I work this year?',
    'repeat',
    'Ramesh promised to pay 2000 on Saturday',
    'I took 1000 advance from Ramesh',
    'Suresh cut 100 from my pay',
    'I got hurt at the site',
    'no work today',
    'where did I work yesterday?',
    'when did Suresh last pay me?',
    'read my last 3 entries',
    'speak Hindi',
    'what can you do?',
    'should I work for Mahesh?',
    'how do I ask Ramesh for my money?',
    'when does Ramesh usually pay?',
    'what is the minimum wage?',
    'tea break',
    'my year',
    'deal with Ramesh 650 a day for 10 days',
    'Ramesh says I am owed only 650',
    'I filed the complaint against Ramesh at the labour office',
    'what happened to my complaint?',
    'I want to save 5000 by Diwali',
    'saved 200 today',
    'this is Meena',
    'this is Raju',
  ],
};

/** Fallback for judges / unsupported browsers: same parser and dialog, typed instead of spoken. */
export function DemoInput({ lang, onSend, onClose, onSms }: { lang: Lang; onSend: (t: string) => void; onClose: () => void; onSms?: () => void }) {
  const [text, setText] = useState('');
  const send = (t: string) => {
    onSend(t);
    setText('');
  };
  return (
    <div className="rise rounded-lg bg-surface p-3 shadow-lift">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-label uppercase text-muted">Demo input · typed instead of spoken</p>
        <button type="button" onClick={onClose} aria-label="Close demo input" className="press flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-2">
          <X size={18} aria-hidden />
        </button>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <label htmlFor="demo-text" className="sr-only">
          Type what the worker would say
        </label>
        <input
          id="demo-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={lang === 'en' ? 'Ramesh paid 500…' : lang === 'mr' ? 'रमेशने पाचशे दिले…' : 'Ramesh ne 500 diye…'}
          className="min-h-12 min-w-0 flex-1 rounded-md border border-border bg-bg px-3 text-body outline-none focus:border-primary"
          autoComplete="off"
        />
        <button type="submit" className="press flex min-h-12 w-12 items-center justify-center rounded-md bg-primary text-on-primary hover:bg-primary-hover" aria-label="Send">
          <Send size={18} aria-hidden />
        </button>
      </form>
      <div className="no-scrollbar -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 pb-1">
        {onSms && (
          <button type="button" onClick={onSms} className="press flex shrink-0 items-center gap-1.5 rounded-full border border-primary bg-primary-soft px-3 py-1.5 text-caption font-semibold text-primary">
            <Landmark size={14} aria-hidden /> {lang === 'en' ? 'Bank SMS' : lang === 'mr' ? 'बँक SMS' : 'बैंक SMS'}
          </button>
        )}
        {EXAMPLES[lang].map((ex) => (
          <button key={ex} type="button" onClick={() => send(ex)} className="press shrink-0 rounded-full border border-border bg-bg px-3 py-1.5 text-caption hover:border-primary hover:text-primary">
            {ex}
          </button>
        ))}
      </div>
    </div>
  );
}
