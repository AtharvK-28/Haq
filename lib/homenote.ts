// A weekly voice note for the family at home. Pure.
// Third person ("Raju ka is hafte ka hisaab…") so it reads right in any voice.

import type { Contractor, Entry, Lang, Worker } from './types';
import { balanceFor, formatINR, summarize } from './money';
import { addDays, devaName } from './parser';

export interface HomeNote {
  lang: Lang;
  /** What is spoken and shared. */
  text: string;
  /** The same in Roman script for captions (Hindi/Marathi), or empty in English. */
  roman: string;
  days: number;
  earned: number;
  received: number;
  owed: number;
}

export function homeNote(worker: Pick<Worker, 'name' | 'nameDeva'>, entries: Entry[], contractors: Contractor[], today: string, lang: Lang): HomeNote {
  const from = addDays(today, -6);
  const s = summarize(entries, from, today);
  const owing = contractors
    .map((c) => ({ c, b: balanceFor(entries, c.id).balance }))
    .filter((x) => x.b > 0)
    .sort((a, b) => b.b - a.b)
    .slice(0, 2);
  const name = worker.nameDeva ?? devaName(worker.name);
  const base = { lang, days: s.days, earned: s.earned, received: s.received, owed: s.owed };
  const inr = formatINR;

  if (lang === 'en') {
    const owe = owing.map((x) => `${x.c.name} still owes ${inr(x.b)}`).join(', ');
    return {
      ...base,
      text: `${worker.name}'s week: ${s.days} days of work, ${inr(s.earned)} earned, ${inr(s.received)} received.${owe ? ` ${owe}.` : ' Nothing is pending.'} All is well.`,
      roman: '',
    };
  }
  if (lang === 'mr') {
    const owe = owing.map((x) => `${devaName(x.c.name, x.c.aliases)} कडे ${inr(x.b)} बाकी`).join(', ');
    const oweR = owing.map((x) => `${x.c.name} kade ${inr(x.b)} baaki`).join(', ');
    return {
      ...base,
      text: `${name} चा या आठवड्याचा हिशोब: ${s.days} दिवस काम, ${inr(s.earned)} कमावले, ${inr(s.received)} मिळाले।${owe ? ` ${owe}।` : ' काहीही बाकी नाही।'} सगळं ठीक आहे।`,
      roman: `${worker.name} cha ya aathavdyacha hishob: ${s.days} divas kaam, ${inr(s.earned)} kamavle, ${inr(s.received)} milale.${oweR ? ` ${oweR}.` : ' Kahihi baaki nahi.'} Sagla theek aahe.`,
    };
  }
  const owe = owing.map((x) => `${devaName(x.c.name, x.c.aliases)} पर ${inr(x.b)} बाकी`).join(', ');
  const oweR = owing.map((x) => `${x.c.name} par ${inr(x.b)} baaki`).join(', ');
  return {
    ...base,
    text: `${name} का इस हफ़्ते का हिसाब: ${s.days} दिन काम, ${inr(s.earned)} कमाए, ${inr(s.received)} मिले।${owe ? ` ${owe}।` : ' कुछ बाकी नहीं।'} सब ठीक है।`,
    roman: `${worker.name} ka is hafte ka hisaab: ${s.days} din kaam, ${inr(s.earned)} kamaye, ${inr(s.received)} mile.${oweR ? ` ${oweR}.` : ' Kuch baaki nahi.'} Sab theek hai.`,
  };
}
