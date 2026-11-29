// Complaint letter about unpaid wages, built from the worker's own sealed record. Pure.
// It is a letter *from the worker*: no official form, letterhead or authority is imitated.

import type { Contractor, Entry, Lang, Worker } from './types';
import { activeEntries, balanceFor, daysBetween, formatINR, heldIds, isWorkDay, unpaidSince } from './money';
import { devaName } from './parser';
import { peshgiSignals } from './peshgi';
import { unpaidByDay } from './hotspots';

export interface LetterFacts {
  worker: Pick<Worker, 'name' | 'nameDeva' | 'phone'>;
  contractor: Contractor;
  entries: Entry[];
  today: string;
  code: string;
}

export interface Letter {
  lang: Lang;
  to: string;
  recipientHint: string;
  /** "Builder / company that owns the site (principal employer):", with a blank to fill in by hand. */
  principalLabel: string;
  principalHint: string;
  /** The builder, when the worker has said it (otherwise the line stays blank to fill in by hand). */
  principal?: string;
  subject: string;
  salutation: string;
  paragraphs: string[];
  closing: string;
  applicant: string;
  signature: string;
  dateLabel: string;
  tableTitle: string;
  columns: [string, string, string, string, string];
  /** The rows of work and payments for this contractor (undone entries excluded). */
  rows: Entry[];
  /** Rows whose money is held for a running theka: shown, not taken off what is owed. */
  held: string[];
  /** Broken promises, disputed cuts and injuries with this contractor, as sentences. */
  notes: string[];
  owed: number;
  totals: { days: number; earned: number; received: number; owed: number; oldestDays: number };
}

function fmtDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  const locale = lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN';
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function dates(list: Entry[], lang: Lang, pick: (e: Entry) => string = (e) => e.date): string {
  return list.map((e) => fmtDate(pick(e), lang)).join(', ');
}

/** "He promised to pay on 26 November and did not." and the like, in the letter's language. */
function noteSentences(mine: Entry[], lang: Lang): string[] {
  const pacts = mine.filter((e) => e.kind === 'agreement' && e.rate);
  const pact = pacts.at(-1);
  // Full days paid at less than the agreed rate, after the agreement.
  const under = pact?.rate
    ? mine.filter((e) => e.kind === 'work' && !e.half && !e.pieceQty && e.date >= pact.date && e.agreed - (e.overtime ?? 0) > 0 && e.agreed - (e.overtime ?? 0) < (pact.rate ?? 0)).length
    : 0;
  const broken = mine.filter((e) => e.kind === 'broken');
  const cuts = mine.filter((e) => e.kind === 'deduction');
  const hurt = mine.filter((e) => e.kind === 'incident');
  const cut = formatINR(cuts.reduce((s, e) => s + (e.amount ?? 0), 0));
  const due = (e: Entry) => e.dueDate ?? e.date;
  const out: string[] = [];
  if (pact?.rate) {
    const rate = formatINR(pact.rate);
    const n = pact.plannedDays;
    if (lang === 'en') out.push(`On ${fmtDate(pact.date, lang)} the contractor and I agreed on ${rate} a day${n ? ` for ${n} days of work` : ''}.${under ? ` On ${under} days I was paid less than this agreed rate.` : ''}`);
    else if (lang === 'mr') out.push(`${fmtDate(pact.date, lang)} रोजी ठेकेदारासोबत रोज ${rate} मजुरी ठरली होती${n ? `, ${n} दिवसांच्या कामासाठी` : ''}.${under ? ` ${under} दिवस मला या ठरलेल्या दरापेक्षा कमी दिले.` : ''}`);
    else out.push(`${fmtDate(pact.date, lang)} को ठेकेदार के साथ रोज़ ${rate} की मज़दूरी तय हुई थी${n ? `, ${n} दिन के काम के लिए` : ''}।${under ? ` ${under} दिन मुझे इस तय दर से कम दिया गया।` : ''}`);
  }
  // Work agreed at one price, and finished.
  for (const t of mine.filter((e) => e.kind === 'agreement' && e.lump)) {
    const end = mine.find((e) => e.thekaDone && e.theka === t.id);
    const total = formatINR(t.lump ?? 0);
    const on = fmtDate(t.date, lang);
    const by = end ? fmtDate(end.date, lang) : '';
    const got = formatINR(mine.filter((e) => e.theka === t.id).reduce((s, e) => s + e.paid, 0));
    if (lang === 'en') out.push(`On ${on} the contractor and I agreed on ${total} for the whole job.${end ? ` I finished it on ${by}.` : ` The job is not finished yet; ${got} has been received for it.`}`);
    else if (lang === 'mr') out.push(`${on} रोजी ठेकेदारासोबत संपूर्ण कामाचे ${total} ठरले होते.${end ? ` ते काम ${by} रोजी पूर्ण झाले.` : ` ते काम अजून पूर्ण झालेले नाही; त्यासाठी ${got} मिळाले आहेत.`}`);
    else out.push(`${on} को ठेकेदार के साथ पूरे काम के ${total} तय हुए थे।${end ? ` वह काम ${by} को पूरा हुआ।` : ` वह काम अभी पूरा नहीं हुआ है; उसके लिए ${got} मिले हैं।`}`);
  }
  if (lang === 'en') {
    if (broken.length) out.push(`The contractor promised to pay on ${dates(broken, lang, due)} and did not keep ${broken.length === 1 ? 'that promise' : 'those promises'}.`);
    if (cuts.length) out.push(`The contractor also cut ${cut} from my wages without my agreement (${dates(cuts, lang)}). I dispute these cuts.`);
    if (hurt.length) out.push(`I was injured while working for this contractor on ${dates(hurt, lang)}.`);
  } else if (lang === 'mr') {
    if (broken.length) out.push(`ठेकेदाराने ${dates(broken, lang, due)} रोजी पैसे देण्याचे वचन दिले होते, ते पाळले नाही.`);
    if (cuts.length) out.push(`ठेकेदाराने माझ्या मजुरीतून ${cut} माझ्या संमतीशिवाय कापले (${dates(cuts, lang)}). ही कपात मला मान्य नाही.`);
    if (hurt.length) out.push(`${dates(hurt, lang)} रोजी या ठेकेदाराच्या कामावर मला दुखापत झाली.`);
  } else {
    if (broken.length) out.push(`ठेकेदार ने ${dates(broken, lang, due)} को पैसे देने का वादा किया था, जो पूरा नहीं हुआ।`);
    if (cuts.length) out.push(`ठेकेदार ने मेरी मज़दूरी में से ${cut} बिना मेरी सहमति के काटे (${dates(cuts, lang)})। मैं इस कटौती से असहमत हूँ।`);
    if (hurt.length) out.push(`${dates(hurt, lang)} को इस ठेकेदार के काम पर मुझे चोट लगी।`);
  }
  // The advance: never recovered from wages, or cut beyond what it was.
  for (const g of peshgiSignals(mine)) {
    const [adv, debt, all, cutAll, extra] = [g.advance, g.debt, g.advanced, g.cut, g.cut - g.advanced].map(formatINR);
    const when = fmtDate(g.since, lang);
    if (g.kind === 'overcut') {
      if (lang === 'en') out.push(`The contractor gave me an advance of ${all} but has cut ${cutAll} from my wages, ${extra} more than the advance.`);
      else if (lang === 'mr') out.push(`ठेकेदाराने मला ${all} उचल दिली होती, पण माझ्या मजुरीतून ${cutAll} कापले, म्हणजे ${extra} जास्त.`);
      else out.push(`ठेकेदार ने मुझे ${all} एडवांस दिया था, पर मेरी मज़दूरी में से ${cutAll} काटे, यानी ${extra} ज़्यादा।`);
    } else if (lang === 'en') out.push(`On ${when} I took an advance of ${adv} from the contractor. I have worked ${g.days} days since, and ${debt} is still shown as outstanding: the advance has not been recovered from my wages.`);
    else if (lang === 'mr') out.push(`${when} रोजी मी ठेकेदाराकडून ${adv} उचल घेतली होती. त्यानंतर ${g.days} दिवस काम केलं, तरी ${debt} बाकी दाखवले जाते: उचल माझ्या मजुरीतून कापली गेली नाही.`);
    else out.push(`${when} को मैंने ठेकेदार से ${adv} एडवांस लिया था। उसके बाद ${g.days} दिन काम किया, फिर भी ${debt} बाकी बताया जाता है: एडवांस मेरी मज़दूरी में से नहीं कटा।`);
  }
  return out;
}

export function buildLetter(f: LetterFacts, lang: Lang): Letter {
  const mine = activeEntries(f.entries)
    .filter((e) => e.contractorId === f.contractor.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const rows = mine.filter((e) => e.kind === 'work' || e.kind === 'payment');
  const notes = noteSentences(mine, lang);
  const work = rows.filter(isWorkDay);
  // Everything agreed, including a finished theka's total.
  const earned = rows.reduce((s, e) => s + e.agreed, 0);
  const held = heldIds(f.entries);
  const received = balanceFor(f.entries, f.contractor.id).paid;
  const owed = balanceFor(f.entries, f.contractor.id).balance;
  const since = unpaidSince(f.entries, f.contractor.id);
  const oldestDays = since ? daysBetween(since, f.today) : 0;
  const from = work[0]?.date ?? f.today;
  const to = work[work.length - 1]?.date ?? f.today;
  const sites = Array.from(new Set(work.map((e) => e.site).filter((s): s is string => !!s)));
  const site = sites.join(', ') || f.contractor.defaultSite || '—';

  const workerHi = f.worker.nameDeva ?? devaName(f.worker.name);
  const contractorHi = devaName(f.contractor.name, f.contractor.aliases);
  const v = {
    name: lang === 'en' ? f.worker.name : workerHi,
    phone: f.worker.phone.split('#')[0],
    contractor: lang === 'en' ? f.contractor.name : contractorHi,
    site,
    days: String(work.length),
    from: fmtDate(from, lang),
    to: fmtDate(to, lang),
    earned: formatINR(earned),
    received: formatINR(received),
    owed: formatINR(owed),
    age: String(oldestDays),
    code: f.code,
  };
  const builder = f.contractor.builder;
  // As it was said: a guessed spelling of a company's name has no place on a letter.
  const principal = builder ? (lang === 'en' ? builder : f.contractor.builderDeva ?? builder) : undefined;
  const base = { lang, rows, held: rows.filter((e) => held.has(e.id)).map((e) => e.id), notes, owed, totals: { days: work.length, earned, received, owed, oldestDays }, ...(principal ? { principal } : {}) };
  // Code on Wages, 2019 (in force since 21 November 2025), s. 17(1)(i): a worker engaged on a daily
  // basis is to be paid "at the end of the shift". Said only when something is actually held back.
  // Only for days engaged at a day wage: not lump-sum (theka) or by-the-foot work.
  const left = unpaidByDay(mine);
  const lateDay = work.find((e) => (left.get(e.id) ?? 0) > 0 && !e.theka && e.pieceQty === undefined)?.date;
  const lateDays = lateDay ? daysBetween(lateDay, f.today) : 0;
  const late = owed > 0 && lateDays > 0;
  // OSH Code, 2020: when a contractor does not pay, the principal employer (the builder or company
  // whose site it is) must, and recovers it from the contractor. Helpline counsellors need that name.
  const owes = owed > 0;

  if (lang === 'en') {
    return {
      ...base,
      to: 'To,',
      recipientHint: 'Union / Labour office / India Labourline (write the name and address)',
      principalLabel: 'Builder / company that owns the site (principal employer):',
      principalHint: 'write the name, if known',
      subject: 'Subject: Complaint about unpaid wages',
      salutation: 'Sir / Madam,',
      paragraphs: [
        `I, ${v.name} (phone ${v.phone}), am a daily-wage worker. I worked for contractor ${v.contractor} at the ${v.site} site for ${v.days} days between ${v.from} and ${v.to}.`,
        `At the agreed wage I earned ${v.earned} in total, of which I have received only ${v.received}. ${v.owed} is still unpaid, and the oldest amount has been due for ${v.age} days.`,
        ...notes,
        ...(owes ? [`If the contractor does not pay, the law (Occupational Safety, Health and Working Conditions Code, 2020) makes the principal employer, the builder or company whose site it is, responsible for the wages.${principal ? ' Their name is written below.' : ''}`] : []),
        ...(late ? [`Under the Code on Wages, 2019 (section 17), a worker engaged on a daily basis is to be paid at the end of the shift. My wages have been held back for ${lateDays} days.`] : []),
        `The day-by-day account is below. I recorded and confirmed each entry by voice at the time, and every entry is sealed in a tamper-evident record (verification code ${v.code}).`,
        `I request your help in getting my unpaid wages of ${v.owed} from the contractor.`,
      ],
      closing: 'Thank you.',
      applicant: `Applicant: ${v.name}`,
      signature: 'Signature / thumbprint',
      dateLabel: `Date: ${fmtDate(f.today, lang)}`,
      tableTitle: 'Day-by-day account',
      columns: ['Date', 'Site', 'Agreed', 'Received', 'Owed'],
    };
  }

  if (lang === 'mr') {
    return {
      ...base,
      to: 'प्रति,',
      recipientHint: 'युनियन / कामगार कार्यालय / इंडिया लेबरलाइन (नाव आणि पत्ता लिहा)',
      principalLabel: 'साइटचे बिल्डर / कंपनी (मुख्य नियोक्ता):',
      principalHint: 'माहीत असल्यास नाव लिहा',
      subject: 'विषय: थकीत मजुरी मिळण्याबाबत तक्रार',
      salutation: 'महोदय / महोदया,',
      paragraphs: [
        `मी, ${v.name} (फोन ${v.phone}), रोजंदारी मजूर आहे. मी ठेकेदार ${v.contractor} यांच्याकडे ${v.site} साइटवर ${v.from} ते ${v.to} या काळात ${v.days} दिवस काम केले.`,
        `ठरलेल्या मजुरीनुसार एकूण ${v.earned} होतात, त्यापैकी मला फक्त ${v.received} मिळाले आहेत. ${v.owed} अजूनही बाकी आहेत, आणि सर्वात जुनी थकबाकी ${v.age} दिवसांपासून आहे.`,
        ...notes,
        ...(owes ? [`ठेकेदाराने पैसे दिले नाहीत, तर कायद्यानुसार (व्यावसायिक सुरक्षा, आरोग्य व कामाच्या स्थितीबाबत संहिता, 2020 / OSH Code) मजुरी देण्याची जबाबदारी मुख्य नियोक्त्याची, म्हणजे ज्याची साइट आहे त्या बिल्डर किंवा कंपनीची आहे.${principal ? ' त्यांचं नाव खाली लिहिलं आहे.' : ''}`] : []),
        ...(late ? [`वेतन संहिता, 2019 (Code on Wages), कलम 17 नुसार रोजंदारी मजुराची मजुरी शिफ्ट संपताच द्यायला हवी. माझी मजुरी ${lateDays} दिवसांपासून थकली आहे.`] : []),
        `खाली प्रत्येक दिवसाचा हिशोब दिला आहे. या नोंदी मी त्याच वेळी माझ्या आवाजात नोंदवल्या आणि पुष्टी केल्या, आणि प्रत्येक नोंद सील केलेली आहे (पडताळणी कोड ${v.code}).`,
        `ठेकेदाराकडून माझी थकीत मजुरी ${v.owed} मिळवून देण्यासाठी मदत करावी, ही विनंती.`,
      ],
      closing: 'धन्यवाद.',
      applicant: `अर्जदार: ${v.name}`,
      signature: 'सही / अंगठा',
      dateLabel: `दिनांक: ${fmtDate(f.today, lang)}`,
      tableTitle: 'दिवसवार हिशोब',
      columns: ['तारीख', 'साइट', 'ठरले', 'मिळाले', 'बाकी'],
    };
  }

  return {
    ...base,
    to: 'सेवा में,',
    recipientHint: 'यूनियन / श्रम कार्यालय / इंडिया लेबरलाइन (नाम और पता लिखें)',
    principalLabel: 'साइट का बिल्डर / कंपनी (प्रधान नियोक्ता):',
    principalHint: 'पता हो तो नाम लिखें',
    subject: 'विषय: बकाया मज़दूरी के भुगतान के लिए शिकायत',
    salutation: 'महोदय / महोदया,',
    paragraphs: [
      `मैं, ${v.name} (फ़ोन ${v.phone}), दिहाड़ी मज़दूर हूँ। मैंने ठेकेदार ${v.contractor} के यहाँ ${v.site} साइट पर ${v.from} से ${v.to} के बीच ${v.days} दिन काम किया।`,
      `तय मज़दूरी के हिसाब से कुल ${v.earned} बनते थे, जिनमें से मुझे सिर्फ़ ${v.received} मिले हैं। ${v.owed} अभी भी बाकी हैं, और सबसे पुराना बकाया ${v.age} दिन से है।`,
      ...notes,
      ...(owes ? [`ठेकेदार पैसा न दे, तो क़ानून (व्यावसायिक सुरक्षा, स्वास्थ्य और कार्य दशा संहिता, 2020 / OSH Code) के अनुसार मज़दूरी की ज़िम्मेदारी प्रधान नियोक्ता की है, यानी जिसकी साइट है उस बिल्डर या कंपनी की।${principal ? ' उनका नाम नीचे लिखा है।' : ''}`] : []),
      ...(late ? [`मज़दूरी संहिता, 2019 (Code on Wages) की धारा 17 के अनुसार दिहाड़ी मज़दूर की मज़दूरी शिफ़्ट ख़त्म होते ही दी जानी चाहिए। मेरी मज़दूरी ${lateDays} दिन से रुकी हुई है।`] : []),
      `नीचे हर दिन का हिसाब दिया गया है। ये एंट्री मैंने उसी समय अपनी आवाज़ से दर्ज और पुष्टि की थीं, और हर एंट्री सील की गई है (सत्यापन कोड ${v.code})।`,
      `आपसे निवेदन है कि ठेकेदार से मेरी बकाया मज़दूरी ${v.owed} दिलवाने में मदद करें।`,
    ],
    closing: 'धन्यवाद।',
    applicant: `प्रार्थी: ${v.name}`,
    signature: 'हस्ताक्षर / अंगूठा',
    dateLabel: `तारीख: ${fmtDate(f.today, lang)}`,
    tableTitle: 'हर दिन का हिसाब',
    columns: ['तारीख', 'साइट', 'तय', 'मिले', 'बाकी'],
  };
}
