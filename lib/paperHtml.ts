// A paper (the complaint letter or the claim file) as one self-contained HTML page, to send as a file
// in a chat. It opens in any phone browser with proper Devanagari, and "Print → Save as PDF" makes a
// PDF. Pure: the same letter text as the app's pages (lib/letter.ts), every value escaped.

import type { Letter } from './letter';
import type { Lang } from './types';
import { formatINR } from './money';
import { qrPath } from './qr';
import { HELPLINE, helplineText } from './helpline';
import { kindLabel, siteCell } from './entryLabel';

export type PaperKind = 'complaint' | 'claim' | 'record';

const TITLE: Record<PaperKind, Record<Lang, string>> = {
  complaint: { hi: 'शिकायत पत्र', mr: 'तक्रार अर्ज', en: 'Complaint letter' },
  claim: { hi: 'लेबर ऑफ़िस की दावा फ़ाइल', mr: 'कामगार कार्यालयासाठी दावा फाइल', en: 'Claim file for the labour office' },
  record: { hi: 'काम और भुगतान का रिकॉर्ड', mr: 'काम आणि भरण्याचे रेकॉर्ड', en: 'Record of work and payments' },
};

const L: Record<Lang, { payment: string; owed: string; verify: string; scan: string; print: string }> = {
  hi: { payment: 'भुगतान', owed: 'कुल बाकी', verify: 'सत्यापन कोड', scan: 'स्कैन करके जाँचें', print: 'PDF बनाने के लिए: मेनू → प्रिंट → PDF के रूप में सेव करें।' },
  mr: { payment: 'भरणा', owed: 'एकूण बाकी', verify: 'पडताळणी कोड', scan: 'स्कॅन करून तपासा', print: 'PDF साठी: मेनू → प्रिंट → PDF म्हणून सेव्ह करा.' },
  en: { payment: 'Payment', owed: 'Total owed', verify: 'Verification code', scan: 'Scan to verify', print: 'For a PDF: menu → Print → Save as PDF.' },
};

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function day(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  const locale = lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN';
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function paperTitle(kind: PaperKind, lang: Lang): string {
  return TITLE[kind][lang];
}

export function paperHtml(p: { kind: PaperKind; letter: Letter; phone: string; code: string; verifyUrl?: string; lang: Lang }): string {
  const { letter: l, lang } = p;
  const t = L[lang];
  const title = TITLE[p.kind][lang];
  const rows = l.rows
    .map((e) => {
      const what = e.kind === 'payment' ? (e.theka ? kindLabel(e, lang) : t.payment) : siteCell(e, lang);
      const left = l.held.includes(e.id) ? '—' : e.kind === 'payment' ? `−${formatINR(e.paid)}` : formatINR(e.agreed - e.paid);
      return `<tr><td>${esc(day(e.date, lang))}</td><td>${esc(what)}</td><td class="n">${e.kind === 'payment' ? '—' : esc(formatINR(e.agreed))}</td><td class="n">${esc(formatINR(e.paid))}</td><td class="n">${esc(left)}</td></tr>`;
    })
    .join('');
  const qr = p.verifyUrl ? qrPath(p.verifyUrl) : undefined;
  // For the worker reading it on the phone (not printed): who can help get the money back.
  const h = helplineText(lang);
  const help = l.owed > 0 ? `<p class="tip help">${esc(h.title)}: <b>${esc(h.name)}</b> <a href="${HELPLINE.tel}">${esc(HELPLINE.number)}</a> · ${esc(h.hours)}<br>${esc(h.what)}</p>` : '';
  const letterPart =
    p.kind === 'record'
      ? ''
      : `<p>${esc(l.to)}<br><span class="hint">${esc(l.recipientHint)}</span></p>
<p class="b">${esc(l.subject)}</p>
<p>${esc(l.salutation)}</p>
${l.paragraphs.map((x) => `<p>${esc(x)}</p>`).join('\n')}
<p class="b">${esc(l.principalLabel)}<br><span class="hint">${l.principal ? esc(l.principal) : '&nbsp;'}</span></p>`;

  return `<!doctype html>
<html lang="${lang === 'en' ? 'en' : lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Mukta, 'Noto Sans Devanagari', 'Nirmala UI', system-ui, sans-serif; color: #1f1b16; background: #fff; margin: 0; padding: 18px; line-height: 1.6; font-size: 17px; }
  main { max-width: 760px; margin: 0 auto; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .date { text-align: right; }
  .b { font-weight: 700; }
  .hint { color: #5e564c; border-bottom: 1px dashed #d9d2c7; display: inline-block; min-width: 60%; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-variant-numeric: tabular-nums; font-size: 15px; }
  th, td { padding: 6px 6px 6px 0; border-bottom: 1px solid #d9d2c7; text-align: left; }
  th { border-bottom: 2px solid #1f1b16; }
  .n { text-align: right; }
  tfoot td { border-top: 2px solid #1f1b16; border-bottom: 0; font-weight: 700; }
  .sign { display: flex; justify-content: space-between; gap: 16px; margin-top: 24px; flex-wrap: wrap; }
  .box { width: 190px; height: 76px; border: 1px solid #d9d2c7; border-radius: 6px; }
  .proof { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-top: 28px; padding-top: 10px; border-top: 1px solid #d9d2c7; font-size: 14px; color: #5e564c; }
  .code { font-family: ui-monospace, monospace; font-weight: 700; color: #1f1b16; }
  .tip { margin-top: 18px; font-size: 13px; color: #5e564c; }
  .help { font-size: 15px; color: #1f1b16; border: 2px solid rgb(47, 93, 138); border-radius: 8px; padding: 10px 12px; }
  .help a { color: rgb(47, 93, 138); font-weight: 700; }
  @media print { .tip { display: none; } body { padding: 0; } }
</style>
</head>
<body>
<main>
<h1>${esc(title)}</h1>
<p class="date">${esc(l.dateLabel)}</p>
${letterPart}
<p class="b">${esc(l.tableTitle)}</p>
<table>
<thead><tr>${l.columns.map((c, i) => `<th${i >= 2 ? ' class="n"' : ''}>${esc(c)}</th>`).join('')}</tr></thead>
<tbody>${rows}</tbody>
<tfoot><tr><td colspan="4" class="n">${esc(t.owed)}</td><td class="n">${esc(formatINR(Math.max(0, l.owed)))}</td></tr></tfoot>
</table>
${p.kind === 'record' ? '' : `<p>${esc(l.closing)}</p>`}
<div class="sign">
  <div><p class="b">${esc(l.applicant)}</p><p>${esc(p.phone.split('#')[0])}</p></div>
  <div><div class="box"></div><p>${esc(l.signature)}</p></div>
</div>
<div class="proof">
  <div>${esc(t.verify)}: <span class="code">${esc(p.code)}</span>${p.verifyUrl ? `<br>${esc(p.verifyUrl)}` : ''}</div>
  ${qr ? `<div style="text-align:center"><svg viewBox="0 0 ${qr.size} ${qr.size}" width="104" height="104" role="img" aria-label="QR" shape-rendering="crispEdges" style="background:#fff"><path d="${qr.d}" fill="#1f1b16"/></svg><br>${esc(t.scan)}</div>` : ''}
</div>
${help}
<p class="tip">${esc(t.print)}</p>
</main>
</body>
</html>`;
}
