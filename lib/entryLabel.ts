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

/** Where a complaint was handed in: Hindi, Marathi, English. */
export const OFFICE: Record<NonNullable<Entry['office']>, [string, string, string]> = {
  labour: ['लेबर ऑफ़िस', 'कामगार कार्यालय', 'labour office'],
  union: ['यूनियन', 'युनियन', 'union'],
  police: ['पुलिस', 'पोलीस', 'police'],
  helpline: ['हेल्पलाइन', 'हेल्पलाइन', 'helpline'],
};

/** Work and payments move money; everything else is a note sealed into the record. */
export function isMoney(e: Entry): boolean {
  return e.kind === 'work' || e.kind === 'payment';
}

/** "Payment", "Advance", "Promise to pay", "Cut (disputed)", "Injury"… For work: the site. */
export function kindLabel(e: Entry, lang: Lang): string {
  switch (e.kind) {
    case 'payment':
      if (e.theka) return t(lang, 'ठेके के पैसे', 'ठेक्याचे पैसे', 'For the contract');
      if (e.advance) return t(lang, 'एडवांस', 'उचल', 'Advance');
      return e.bank ? t(lang, 'भुगतान · बैंक SMS', 'भरणा · बँक SMS', 'Payment · bank SMS') : t(lang, 'भुगतान', 'भरणा', 'Payment');
    case 'promise': return t(lang, 'पैसे देने का वादा', 'पैसे देण्याचं वचन', 'Promise to pay');
    case 'broken': return t(lang, 'वादा टूटा', 'वचन मोडलं', 'Promise broken');
    case 'deduction': return t(lang, 'कटौती (विवादित)', 'कपात (वादग्रस्त)', 'Cut (disputed)');
    case 'incident': return t(lang, 'काम पर चोट', 'कामावर दुखापत', 'Injury at work');
    case 'nowork': return t(lang, 'काम नहीं मिला', 'काम मिळालं नाही', 'No work');
    case 'photo': return t(lang, 'फ़ोटो सबूत', 'फोटो पुरावा', 'Photo proof');
    case 'agreement':
      if (e.lump) return t(lang, 'ठेका (पूरा काम)', 'ठेका (संपूर्ण काम)', 'Contract (whole job)');
      return t(lang, 'पक्की बात', 'पक्की बोलणी', 'Agreement at hiring');
    case 'goal': return t(lang, 'बचत का लक्ष्य', 'बचतीचं लक्ष्य', 'Savings goal');
    case 'saving': return e.withdraw ? t(lang, 'गुल्लक से निकाले', 'बचतीतून काढले', 'Taken out of savings') : t(lang, 'गुल्लक में डाले', 'बचतीत टाकले', 'Put into savings');
    case 'complaint':
      if (e.stage === 'hearing') return t(lang, 'सुनवाई की तारीख', 'सुनावणीची तारीख', 'Hearing date');
      if (e.stage === 'closed') return t(lang, 'शिकायत बंद', 'तक्रार बंद', 'Complaint closed');
      return t(lang, 'शिकायत दी', 'तक्रार दिली', 'Complaint filed');
    case 'void': return t(lang, 'हटाई गई', 'काढली', 'Undone');
    default: return e.site ?? t(lang, 'काम', 'काम', 'Work');
  }
}

/** The site, with the measure for piece work ("Borivali · 200 sq ft × ₹15"), for paper tables. */
export function siteCell(e: Entry, lang: Lang): string {
  const piece = e.kind === 'work' && e.pieceQty !== undefined ? noteDetail({ ...e, half: undefined, overtime: undefined }, lang) : '';
  return [e.site, piece, thekaWord(e, lang)].filter(Boolean).join(' · ') || '—';
}

/** "ठेके का काम" / "ठेका पूरा" for lump-sum work. */
export function thekaWord(e: Entry, lang: Lang): string {
  if (e.thekaDone) return t(lang, 'ठेका पूरा', 'ठेका पूर्ण', 'contract finished');
  return e.theka ? t(lang, 'ठेके का काम', 'ठेक्याचं काम', 'contract work') : '';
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
      if (e.lump) return [formatINR(e.lump), e.site].filter(Boolean).join(' · ');
      const rate = e.rate ? t(lang, `रोज़ ${formatINR(e.rate)}`, `रोज ${formatINR(e.rate)}`, `${formatINR(e.rate)}/day`) : '';
      const days = e.plannedDays ? t(lang, `${e.plannedDays} दिन`, `${e.plannedDays} दिवस`, `${e.plannedDays} days`) : '';
      return [rate, days, e.site].filter(Boolean).join(' · ');
    }
    case 'goal':
      return [amount, e.dueDate ? by(e.dueDate) : ''].filter(Boolean).join(' · ');
    case 'saving':
      return amount;
    case 'complaint': {
      const office = e.office ? OFFICE[e.office][lang === 'mr' ? 1 : lang === 'en' ? 2 : 0] : '';
      const hearing = e.dueDate ? t(lang, `सुनवाई ${shortDate(e.dueDate)}`, `सुनावणी ${shortDate(e.dueDate)}`, `hearing ${shortDate(e.dueDate)}`) : '';
      return [office, hearing].filter(Boolean).join(' · ');
    }
    case 'photo':
      return e.photoHash ? `SHA-256 ${e.photoHash.slice(0, 12)}…` : '';
    case 'incident':
      return [e.site, t(lang, 'डॉक्टर की पर्ची रखें', 'डॉक्टरची चिठ्ठी ठेवा', 'keep the doctor’s note')].filter(Boolean).join(' · ');
    case 'work': {
      const parts: string[] = [];
      // By the piece: "200 sq ft × ₹15"
      if (e.pieceQty !== undefined) {
        const unit = e.pieceUnit === 'rft' ? t(lang, 'रनिंग फ़ुट', 'रनिंग फूट', 'running ft') : t(lang, 'स्क्वेयर फ़ुट', 'चौरस फूट', 'sq ft');
        parts.push(`${e.pieceQty} ${unit}${e.pieceRate !== undefined ? ` × ${formatINR(e.pieceRate)}` : ''}`);
      }
      if (e.theka) parts.push(thekaWord(e, lang));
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
