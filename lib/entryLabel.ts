// How each kind of entry is named on screen (diary, record, complaint letter). Pure.

import type { Entry, Lang } from './types';
import { formatINR } from './money';

function t(lang: Lang, hi: string, mr: string, en: string): string {
  return lang === 'mr' ? mr : lang === 'en' ? en : hi;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11-28" → "28 Nov". */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Work and payments move money; everything else is a note sealed into the record. */
export function isMoney(e: Entry): boolean {
  return e.kind === 'work' || e.kind === 'payment';
}

/** "Payment", "Advance", "Promise to pay", "Cut (disputed)", "Injury"… For work: the site. */
export function kindLabel(e: Entry, lang: Lang): string {
  switch (e.kind) {
    case 'payment':
      if (e.advance) return t(lang, 'एडवांस', 'उचल', 'Advance');
      return e.bank ? t(lang, 'भुगतान · बैंक SMS', 'भरणा · बँक SMS', 'Payment · bank SMS') : t(lang, 'भुगतान', 'भरणा', 'Payment');
    case 'promise': return t(lang, 'पैसे देने का वादा', 'पैसे देण्याचं वचन', 'Promise to pay');
    case 'broken': return t(lang, 'वादा टूटा', 'वचन मोडलं', 'Promise broken');
    case 'deduction': return t(lang, 'कटौती (विवादित)', 'कपात (वादग्रस्त)', 'Cut (disputed)');
    case 'incident': return t(lang, 'काम पर चोट', 'कामावर दुखापत', 'Injury at work');
    case 'nowork': return t(lang, 'काम नहीं मिला', 'काम मिळालं नाही', 'No work');
    case 'photo': return t(lang, 'फ़ोटो सबूत', 'फोटो पुरावा', 'Photo proof');
    case 'agreement': return t(lang, 'पक्की बात', 'पक्की बोलणी', 'Agreement at hiring');
    case 'void': return t(lang, 'हटाई गई', 'काढली', 'Undone');
    default: return e.site ?? t(lang, 'काम', 'काम', 'Work');
  }
}

/** The second line for a note, or the extras of a work day ("आधा दिन · ओवरटाइम ₹150"). */
export function noteDetail(e: Entry, lang: Lang): string {
  const by = (date: string) => t(lang, `${shortDate(date)} तक`, `${shortDate(date)} पर्यंत`, `by ${shortDate(date)}`);
  const amount = e.amount !== undefined ? formatINR(e.amount) : '';
  switch (e.kind) {
    case 'promise':
    case 'broken':
      return [amount, e.dueDate ? by(e.dueDate) : ''].filter(Boolean).join(' · ');
    case 'deduction':
      return [amount, t(lang, 'बाकी में से नहीं घटाया', 'बाकीतून कमी केली नाही', 'not taken off what is owed')].filter(Boolean).join(' · ');
    case 'agreement': {
      const rate = e.rate ? t(lang, `रोज़ ${formatINR(e.rate)}`, `रोज ${formatINR(e.rate)}`, `${formatINR(e.rate)}/day`) : '';
      const days = e.plannedDays ? t(lang, `${e.plannedDays} दिन`, `${e.plannedDays} दिवस`, `${e.plannedDays} days`) : '';
      return [rate, days, e.site].filter(Boolean).join(' · ');
    }
    case 'photo':
      return e.photoHash ? `SHA-256 ${e.photoHash.slice(0, 12)}…` : '';
    case 'incident':
      return [e.site, t(lang, 'डॉक्टर की पर्ची रखें', 'डॉक्टरची चिठ्ठी ठेवा', 'keep the doctor’s note')].filter(Boolean).join(' · ');
    case 'work': {
      const parts: string[] = [];
      if (e.half) parts.push(t(lang, 'आधा दिन', 'अर्धा दिवस', 'half day'));
      if (e.overtime) {
        const hours = e.hours ? t(lang, `${e.hours} घंटे `, `${e.hours} तास `, `${e.hours} h `) : '';
        parts.push(`${hours}${t(lang, 'ओवरटाइम', 'ओव्हरटाइम', 'overtime')} ${formatINR(e.overtime)}`);
      }
      return parts.join(' · ');
    }
    default:
      return '';
  }
}
