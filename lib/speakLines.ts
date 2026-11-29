// What the screen says aloud when tapped (the total, an entry), from the same reply templates as the
// call, so it sounds the same. Pure.

import type { Contractor, Entry, Lang } from './types';
import { formatINR } from './money';
import { dateWord, renderReply, replyLang, type Bilingual, type ReplyKey } from './dialog/replies';
import { devaName } from './parser';
import { addDays } from './parser';

function who(c: Pick<Contractor, 'name' | 'aliases'> | undefined): Bilingual {
  return c ? { roman: c.name, deva: devaName(c.name, c.aliases) } : { roman: '', deva: '' };
}

/** "कुल ₹2,400 बाकी है। रमेश का ₹900, सुरेश का ₹300।" */
export function totalLine(lang: Lang, total: number, owing: Array<{ c?: Pick<Contractor, 'name' | 'aliases'>; amount: number }>): Bilingual {
  const l = replyLang(lang);
  if (total <= 0) return renderReply('balanceNone', {}, l);
  const parts = owing.map(({ c, amount }) => {
    const n = who(c);
    const a = formatINR(amount);
    if (l === 'mr') return { deva: `${n.deva}कडे ${a}`, roman: `${n.roman}kade ${a}` };
    if (l === 'en') return { deva: `${n.deva} का ${a}`, roman: `${a} from ${n.roman}` };
    return { deva: `${n.deva} का ${a}`, roman: `${n.roman} ka ${a}` };
  });
  const breakdown: Bilingual = { deva: parts.map((p) => p.deva).join(', '), roman: parts.map((p) => p.roman).join(', ') };
  return renderReply('balanceAll', { total: formatINR(total), breakdown }, l);
}

/** One entry as a sentence: "कल, रमेश, ₹650 तय, ₹200 मिले". */
export function entryLine(e: Entry, c: Pick<Contractor, 'name' | 'aliases'> | undefined, lang: Lang, today: string): Bilingual {
  const l = replyLang(lang);
  const date = dateWord(e.date, today, addDays(today, -1), addDays(today, -2), l);
  const contractor = who(c);
  const keyOf: Partial<Record<Entry['kind'], ReplyKey>> = {
    work: e.thekaDone ? 'lineThekaDone' : e.theka ? 'lineThekaDay' : 'lineWork',
    ...(e.lump ? { agreement: 'lineTheka' as const } : {}),
    payment: e.advance ? 'lineAdvance' : 'linePayment',
    nowork: 'lineNoWork',
    promise: 'linePromise',
    broken: 'lineBroken',
    deduction: 'lineDeduction',
    incident: 'lineIncident',
  };
  const key = keyOf[e.kind];
  if (!key) return { deva: '', roman: '' };
  return renderReply(
    key,
    {
      date,
      contractor,
      agreed: formatINR(e.agreed),
      total: formatINR(e.lump ?? 0),
      paid: formatINR(e.paid),
      amount: formatINR(e.amount ?? 0),
      due: e.dueDate ? dateWord(e.dueDate, today, addDays(today, -1), addDays(today, -2), l) : date,
    },
    l,
  );
}
