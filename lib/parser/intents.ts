// Keyword rules → Intent (TRD §5.3, first match wins; REPEAT/UNDO/SUMMARY added).

import type { Intent, ParseContext } from '../types';
import { hasKw, isKw, type Keyword, type Token } from './normalize';
import { extractBuilder, extractDays, extractTheka } from './entities';

const raw = (tokens: Token[]) => tokens.flatMap((t) => (t.kind === 'num' ? [] : [t.raw.toLowerCase()]));

/** "shikayat de di / kar di / jama ki", "तक्रार दिली / केली", "filed the complaint": handed in (past). */
function filedPhrase(tokens: Token[]): boolean {
  const w = raw(tokens);
  if (w.some((x) => ['jama', 'जमा', 'filed', 'submitted', 'lodged', 'gave', 'दाखल', 'dakhal', 'दिली', 'dili', 'केली', 'keli', 'नोंदवली', 'nondavli'].includes(x))) return true;
  for (let i = 0; i < w.length - 1; i++) {
    if (['de', 'दे', 'kar', 'कर'].includes(w[i]) && ['di', 'दी', 'diya', 'दिया', 'dee', 'dii'].includes(w[i + 1])) return true;
  }
  return w.includes('kardi') || w.includes('dedi');
}

const THEKA_FINISHED = new Set(['khatam', 'khatm', 'खत्म', 'ख़त्म', 'complete', 'completed', 'finished', 'finish', 'done', 'over', 'संपला', 'संपलं', 'sampla', 'पूर्ण', 'purna', 'nipat']);

/** "kya hua", "काय झालं", "what happened", "status". */
function statusPhrase(tokens: Token[]): boolean {
  const w = raw(tokens);
  const pair = (a: string[], b: string[]) => w.some((x) => a.includes(x)) && w.some((x) => b.includes(x));
  return pair(['kya', 'क्या'], ['hua', 'हुआ', 'hui', 'हुई']) || pair(['काय', 'kay', 'kaay'], ['झालं', 'झाले', 'झाला', 'jhala', 'zala', 'jhale']) || (w.includes('what') && w.includes('happened')) || w.includes('status');
}

/** Index of a NO token that sits between two comparable things (650 nahi 600). */
export function correctionPivot(tokens: Token[]): number {
  for (let i = 1; i < tokens.length - 1; i++) {
    if (!isKw(tokens[i], 'NO')) continue;
    const a = tokens[i - 1];
    const b = tokens[i + 1];
    if (a.kind === 'num' && b.kind === 'num') return i;
    if (a.kind === 'word' && b.kind === 'word') return i;
    if (isKw(a, 'TODAY', 'YESTERDAY', 'DAY_BEFORE') && isKw(b, 'TODAY', 'YESTERDAY', 'DAY_BEFORE')) return i;
  }
  return -1;
}

const MARATHI_YES = new Set(['ho', 'हो']);

/** "kaam nahi mila" / "काम मिळालं नाही" / "no work": the "no" is about the work itself, not the money. */
function noWorkPhrase(tokens: Token[]): boolean {
  return tokens.some(
    (t, i) =>
      isKw(t, 'KAAM') &&
      (isKw(tokens[i + 1], 'NO') || isKw(tokens[i - 1], 'NO') || (isKw(tokens[i + 1], 'MILE') && isKw(tokens[i + 2], 'NO'))),
  );
}

export function detectIntent(tokens: Token[], question: boolean, ctx: ParseContext): Intent {
  const nums = tokens.filter((t) => t.kind === 'num').length;
  const has = (k: Keyword) => hasKw(tokens, k);
  const workish = has('KAAM') || has('TAY') || has('SITE') || has('OVERTIME') || (has('HALF') && has('DIN')) || ((has('SQFT') || has('RFT')) && nums > 0);
  const quiet = !workish && nums === 0;
  const short = tokens.length <= 6;

  // "phir se boliye", "dobara", "kya bola?"
  if (has('REPEAT') && quiet && tokens.length <= 5) return 'REPEAT';

  // "chai break" / "haq ki baat" / "चहा ब्रेक"
  // (the mic also writes "टी ब्रेक" or "छाय ब्रेक": only "break" makes those tea)
  const breakSaid = tokens.some((t) => ['break', 'brek', 'ब्रेक', 'ब्रैक', 'बरेक'].includes(t.raw));
  const teaHeard = tokens.some((t) => ['tea', 'टी', 'छाय', 'छाया', 'जाय', 'chhai', 'chhay'].includes(t.raw));
  if ((has('CHAI') && quiet && tokens.length <= (breakSaid ? 8 : 5)) || (breakSaid && teaHeard && quiet && short)) return 'CHAI_BREAK';

  // "mera saal" / "saal bhar ka hisaab sunao" / "माझं वर्ष" / "my year" (not "is saal kitne din…")
  const mine = tokens.some((t) => ['mera', 'meraa', 'मेरा', 'माझं', 'माझे', 'my', 'hisaab', 'हिसाब', 'हिशोब', 'hishob'].includes(t.raw));
  if (has('SAAL') && nums === 0 && !has('KITNA') && !has('DIN') && !has('WELFARE') && (mine || has('SUNAO') || tokens.length <= 3)) return 'YEAR_REVIEW';

  // "bank ka SMS aaya" / "paise ka message aaya"
  if (has('SMS') && nums === 0 && tokens.length <= 7) return 'SMS_HELP';

  // "helpline pe kya bolun?" / "labour line ko kya bataun": the case to say on the call
  // ("do" in "what do I tell" is a number word, so money words decide, not the count of numbers)
  if (has('HELPLINE') && !has('COMPLAINT') && !has('HEARING') && !has('TAY') && !has('MILE') && !has('DIYE')) return 'HELPLINE';

  // Lump-sum work: finished, agreed, or asked about. "Theke pe kaam kiya" stays a day of work, and
  // "theke ke 3000 diye" stays money received.
  if (has('THEKA') && !has('COMPLAINT') && !has('UNDO') && !has('RECORD')) {
    const w = raw(tokens);
    const finished = w.some((x) => THEKA_FINISHED.has(x)) || (has('KUL') && w.some((x) => ['hua', 'हुआ', 'ho', 'हो', 'kiya', 'किया', 'झाला', 'झालं', 'zala', 'jhala'].includes(x)));
    if (nums === 0 && (has('KITNA') || question || has('BAAKI'))) return 'THEKA_STATUS';
    if (nums === 0 && finished && !has('NO')) return 'THEKA_DONE';
    if (has('KIYA')) return 'LOG_WORK';
    const t = extractTheka(tokens, extractDays(tokens).used);
    if (t.total !== undefined) return 'THEKA_START';
    if (t.paid !== undefined) return 'LOG_PAYMENT';
    if (nums === 0 && (has('TAY') || has('PAKKI') || w.some((x) => ['liya', 'लिया', 'घेतला', 'घेतलं', 'ghetla', 'mila', 'मिला'].includes(x)))) return 'THEKA_START';
  }

  // "Main mistri hoon" / "मी हेल्पर आहे": the skill level, said on its own (not "Ramesh mistri ke saath kaam kiya").
  if ((has('SKILLED') || has('SEMISKILLED') || has('UNSKILLED')) && nums === 0 && tokens.length <= 6 && !has('KAAM') && !has('KIYA') && !has('MILE') && !has('DIYE') && !has('TAY')) return 'SET_SKILL';

  // "Ramesh ki site Lodha builder ki hai": who owns the site. Only as a statement on its own.
  const plainStatement = nums === 0 && !has('KAAM') && !has('KIYA') && !has('MILE') && !has('DIYE') && !has('TAY') && !has('INJURY') && !has('KAHAN') && !has('KITNA') && !has('COMPLAINT');
  if (plainStatement && extractBuilder(tokens, ctx.contractors)) return 'SET_BUILDER';

  // "kya kya kar sakte ho?", "madad"
  if (has('HELP') && short && nums === 0) return 'HELP';

  // "Marathi mein bolo", "हिंदीत बोला", "speak English"
  if (has('LANGNAME') && quiet && short && !has('RECORD') && !has('COMPLAINT')) return 'SET_LANG';

  // "Ramesh se kaise baat karun?" / "paise kaise maangun?" / "how do I ask Ramesh for my money?"
  if (has('KAISA') && (has('MAANG') || has('BAAT')) && nums === 0) return 'HOW_TO_ASK';

  // "Ramesh kab paise dete hain?" / "Ramesh kis din paise deta hai?" / "when does Ramesh usually pay?"
  if (nums === 0 && ((has('HABIT') && (has('KAB') || has('KISDIN'))) || (has('KISDIN') && (has('DIYE') || has('MONEY'))))) return 'ASK_PAYDAY';

  // "Mahesh ke saath kaam karun?" / "Mahesh kaisa thekedaar hai?" / "should I work for Mahesh?"
  if (nums === 0 && !has('BAAKI') && ((has('SHOULD') && has('KAAM')) || has('TRUST') || (has('KAISA') && (has('THEKEDAAR') || tokens.length <= 5)))) {
    return 'CHECK_CONTRACTOR';
  }

  // "sarkari rate kitna hai?" / "kam se kam kitna milna chahiye?"
  if (has('SARKARI') && nums === 0) return 'ASK_MIN_WAGE';
  // "Borivali naka pe aaj kya rate chal raha hai?"
  if (has('RATE') && nums === 0) return 'ASK_RATE';

  // "ghar ke liye hisaab banao" / "ghar bhejo" / "send it home"
  if (has('GHAR') && nums === 0 && !has('KAAM') && (has('SEND') || has('BANAO') || has('SUNAO') || tokens.length <= 4)) return 'HOME_NOTE';

  // "Imran gawaah hai" / "Imran bhi wahan tha" / "Imran was there too"
  if (nums === 0 && (has('WITNESS') || (has('THERE') && tokens.some((t) => ['bhi', 'भी', 'too', 'also', 'पण', 'pan', 'सुद्धा'].includes(t.raw))))) return 'ADD_WITNESS';

  // "kaun si yojana milegi?" / "welfare board ki yojana"
  if (has('YOJANA') && nums === 0) return 'SCHEMES';

  // The gullak: a goal, money put aside or taken out, or how much is saved
  const w0 = raw(tokens);
  const wantSave = w0.includes('save') && (w0.includes('want') || w0.includes('need') || w0.includes('by'));
  if ((has('GOAL') || wantSave) && nums > 0) return 'GOAL_SET';
  if (nums > 0 && (has('SAVED') || (has('GULLAK') && !has('KAAM')))) return 'SAVE';
  if (nums === 0 && (has('GULLAK') || has('GOAL') || (has('SAVED') && (has('KITNA') || question)))) return 'GOAL_STATUS';

  // A complaint after it is handed in: closed, asked about, filed, or a hearing date
  const aboutComplaint = has('COMPLAINT') || has('HEARING');
  // "band" stays the OFF word ("union share band karo"); with a complaint it means closed.
  if (aboutComplaint && (has('CLOSED') || has('OFF')) && !has('PIN') && !has('SHARE')) return 'COMPLAINT_CLOSED';
  if (aboutComplaint && (statusPhrase(tokens) || (has('KAB') && has('HEARING')))) return 'COMPLAINT_STATUS';
  // "de di" arrives as one "paid" word: with no amount (or with a hearing), it means handed in.
  if (has('COMPLAINT') && !has('BANAO') && (filedPhrase(tokens) || (has('DIYE') && (nums === 0 || has('HEARING'))))) return 'COMPLAINT_FILED';
  if (has('HEARING') && !has('BANAO')) return 'COMPLAINT_HEARING';

  // "Ramesh bol raha hai sirf 500 baaki hai" / "Ramesh says I'm owed only 500": check his number against the record
  if (has('BAAKI') && has('CLAIM') && nums > 0 && !has('PROMISE') && !has('KITNA')) return 'RECONCILE';

  // "Ramesh ke saath 650 roz pe baat pakki hui, das din ka kaam": an agreement, not a day of work
  if (has('PAKKI') && nums > 0 && !has('MILE') && !has('DIYE')) return 'AGREEMENT';

  // "site pe chot lagi": before work, since it often mentions the site
  if (has('INJURY')) return 'INCIDENT';

  // "aaj kaam nahi mila" / "आज काम मिळालं नाही" / "no work today"
  if (noWorkPhrase(tokens) && nums === 0 && !has('HALF') && !has('OVERTIME')) return 'NO_WORK';

  // 1. YES alone ("हो" alone is Marathi yes; in Hindi it never stands alone)
  if (has('YES') && !has('NO') && nums === 0 && tokens.length <= 4 && !workish && !has('UNDO')) return 'CONFIRM_YES';
  if (tokens.length === 1 && tokens[0].kind === 'word' && MARATHI_YES.has(tokens[0].raw)) return 'CONFIRM_YES';

  // "pichhli entry hatao", "galti ho gayi, hata do"
  if (has('UNDO') && quiet) return 'UNDO';

  // "Ramesh ki shikayat banao", "complaint letter"
  if (has('COMPLAINT') && quiet && !has('WELFARE')) return 'COMPLAINT';

  // "PIN lagao", "पिन बदलो", "set my PIN"
  if (has('PIN') && nums === 0 && ctx.expect !== 'pin') return 'SET_PIN';

  // 2. CORRECTION: "650 nahi 600", "Borivali nahi Andheri", "aaj nahi kal"
  if (correctionPivot(tokens) >= 0) return 'CORRECTION';
  // "nahi, 600" while an entry is being checked
  const inReview = ctx.expect === 'correction' || ctx.expect === 'confirm';
  if (inReview && has('NO') && nums > 0 && !workish) return 'CORRECTION';

  // 3. NO alone
  if (has('NO') && nums === 0 && tokens.length <= 4 && !workish) return 'CONFIRM_NO';

  // 4. Record
  if (has('RECORD')) return 'MAKE_RECORD';

  // "Ramesh ne 100 kaat liye": a disputed deduction
  if (has('DEDUCT') && !has('UNDO')) return 'DEDUCTION';

  // "Ramesh ne bola shanivar ko dega": a promise to pay (not money received)
  if (has('PROMISE') && !has('DIYE') && !has('MILE')) return 'PROMISE';

  // "Ramesh se 1000 advance liya": money before the work
  if (has('ADVANCE') && !workish) return 'LOG_PAYMENT';

  // Questions about the past
  if (has('KAHAN') && nums === 0) return 'ASK_WHERE';
  if (has('KAB') && (has('DIYE') || has('MILE') || has('MONEY') || tokens.some((t) => t.raw === 'pay'))) return 'ASK_LAST_PAYMENT';
  if (has('ENTRY') && !has('UNDO') && (has('SUNAO') || nums > 0 || question)) return 'READ_ENTRIES';

  // Spoken summary: "is hafte ka hisaab sunao", "is mahine ka hisaab", "hisaab sunao"
  if (quiet && (has('HAFTA') || has('MAHINA'))) return 'SUMMARY';
  if (quiet && has('SUNAO') && !has('BAAKI') && !has('KITNA')) return 'SUMMARY';

  // "union ke saath share karo" / "union share band karo"
  if (has('UNION') && (has('SHARE') || has('OFF')) && nums === 0) return 'UNION_SHARE';

  // "is saal kitne din kaam kiya?", "welfare board ke liye praman patra"
  if (quiet && has('WELFARE')) return 'WORKDAYS';
  if (nums === 0 && has('KITNA') && has('DIN') && !has('BAAKI')) return 'WORKDAYS';

  // 5. Balance question
  if (has('BAAKI') && (has('KITNA') || question || has('KUL') || (nums === 0 && !workish))) return 'ASK_BALANCE';
  if (has('KITNA') && has('KUL')) return 'ASK_BALANCE';

  // 6. Work
  if (workish) return 'LOG_WORK';

  // 7. Payment
  if (has('DIYE') || has('MILE')) return 'LOG_PAYMENT';

  // 8. Onboarding: any utterance is a name
  if (ctx.onboarding || ctx.expect === 'name') return 'GIVE_NAME';

  return 'UNKNOWN';
}
