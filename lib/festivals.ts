// Festival wishes at the start of a call. Just wishes: no reminders, no money talk. Pure.
//
// Fixed-date days repeat every year. Lunar festivals are listed per year from published 2026–27
// calendars; where sources differ by a day the wish covers both days (an "Eid Mubarak" a day
// late is natural; a confident wrong date is not). Extend from the state's holiday notification.

import type { Bilingual } from './dialog/replies';
import type { Lang } from './types';

export interface Festival {
  id: string;
  /** "MM-DD", every year. */
  yearly?: string[];
  /** "YYYY-MM-DD", specific days. */
  dates?: string[];
  wish: Record<Lang, Bilingual>;
}

const en = (hiDeva: string, english: string): Bilingual => ({ deva: hiDeva, roman: english });

export const FESTIVALS: Festival[] = [
  {
    id: 'newyear', yearly: ['01-01'],
    wish: { hi: { deva: 'नए साल की शुभकामनाएँ!', roman: 'Naye saal ki shubhkaamnayein!' }, mr: { deva: 'नवीन वर्षाच्या हार्दिक शुभेच्छा!', roman: 'Navin varshachya hardik shubhechha!' }, en: en('नए साल की शुभकामनाएँ!', 'Happy New Year!') },
  },
  {
    id: 'sankranti', dates: ['2026-01-14', '2027-01-14', '2027-01-15'],
    wish: {
      hi: { deva: 'मकर संक्रांति की शुभकामनाएँ!', roman: 'Makar Sankranti ki shubhkaamnayein!' },
      mr: { deva: 'मकर संक्रांतीच्या शुभेच्छा! तिळगूळ घ्या, गोड गोड बोला।', roman: 'Makar Sankrantichya shubhechha! Tilgul ghya, god god bola.' },
      en: en('मकर संक्रांति की शुभकामनाएँ!', 'Happy Makar Sankranti!'),
    },
  },
  {
    id: 'republic', yearly: ['01-26'],
    wish: { hi: { deva: 'गणतंत्र दिवस की शुभकामनाएँ!', roman: 'Gantantra Diwas ki shubhkaamnayein!' }, mr: { deva: 'प्रजासत्ताक दिनाच्या शुभेच्छा!', roman: 'Prajasattak dinachya shubhechha!' }, en: en('गणतंत्र दिवस की शुभकामनाएँ!', 'Happy Republic Day!') },
  },
  {
    id: 'holi', dates: ['2026-03-04', '2027-03-22', '2027-03-23'],
    wish: { hi: { deva: 'होली मुबारक! रंगों भरी शुभकामनाएँ।', roman: 'Holi mubarak! Rangon bhari shubhkaamnayein.' }, mr: { deva: 'होळीच्या रंगीबेरंगी शुभेच्छा!', roman: 'Holichya rangiberangi shubhechha!' }, en: en('होली मुबारक!', 'Happy Holi!') },
  },
  {
    // Gudi Padwa is greeted in Marathi for everyone: it is Maharashtra's new year.
    id: 'gudipadwa', dates: ['2026-03-19', '2027-04-07'],
    wish: {
      hi: { deva: 'गुढीपाडव्याच्या हार्दिक शुभेच्छा! गुड़ी पड़वा की शुभकामनाएँ।', roman: 'Gudhipadvyachya hardik shubhechha! Gudi Padwa ki shubhkaamnayein.' },
      mr: { deva: 'गुढीपाडव्याच्या आणि नवीन वर्षाच्या हार्दिक शुभेच्छा!', roman: 'Gudhipadvyachya ani navin varshachya hardik shubhechha!' },
      en: en('गुढीपाडव्याच्या हार्दिक शुभेच्छा!', 'Gudhipadvyachya hardik shubhechha! Happy Gudi Padwa.'),
    },
  },
  {
    id: 'eid', dates: ['2026-03-20', '2026-03-21', '2027-03-10', '2027-03-11'],
    wish: { hi: { deva: 'ईद मुबारक!', roman: 'Eid Mubarak!' }, mr: { deva: 'ईद मुबारक!', roman: 'Eid Mubarak!' }, en: en('ईद मुबारक!', 'Eid Mubarak!') },
  },
  {
    // 1 May: Labour Day, and Maharashtra Day.
    id: 'mayday', yearly: ['05-01'],
    wish: {
      hi: { deva: 'मज़दूर दिवस की शुभकामनाएँ! आपकी मेहनत से ही शहर खड़ा है।', roman: 'Mazdoor Diwas ki shubhkaamnayein! Aapki mehnat se hi shehar khada hai.' },
      mr: { deva: 'महाराष्ट्र दिन आणि कामगार दिनाच्या शुभेच्छा! तुमच्या कष्टावरच शहर उभं आहे।', roman: 'Maharashtra Din ani Kamgar Dinachya shubhechha! Tumchya kashtavarach shahar ubha aahe.' },
      en: en('मज़दूर दिवस की शुभकामनाएँ!', 'Happy Labour Day! This city stands on your work.'),
    },
  },
  {
    id: 'bakrid', dates: ['2026-05-27', '2026-05-28'],
    wish: { hi: { deva: 'बक़रीद मुबारक!', roman: 'Bakrid Mubarak!' }, mr: { deva: 'बकरी ईद मुबारक!', roman: 'Bakri Eid Mubarak!' }, en: en('बक़रीद मुबारक!', 'Eid al-Adha Mubarak!') },
  },
  {
    id: 'independence', yearly: ['08-15'],
    wish: { hi: { deva: 'स्वतंत्रता दिवस की शुभकामनाएँ!', roman: 'Swatantrata Diwas ki shubhkaamnayein!' }, mr: { deva: 'स्वातंत्र्य दिनाच्या शुभेच्छा!', roman: 'Swatantrya dinachya shubhechha!' }, en: en('स्वतंत्रता दिवस की शुभकामनाएँ!', 'Happy Independence Day!') },
  },
  {
    id: 'rakhi', dates: ['2026-08-28', '2027-08-17'],
    wish: { hi: { deva: 'रक्षाबंधन की शुभकामनाएँ!', roman: 'Raksha Bandhan ki shubhkaamnayein!' }, mr: { deva: 'रक्षाबंधनाच्या शुभेच्छा!', roman: 'Rakshabandhanachya shubhechha!' }, en: en('रक्षाबंधन की शुभकामनाएँ!', 'Happy Raksha Bandhan!') },
  },
  {
    id: 'ganesh', dates: ['2026-09-14', '2027-09-04'],
    wish: {
      hi: { deva: 'गणेश चतुर्थी की शुभकामनाएँ! गणपति बप्पा मोरया!', roman: 'Ganesh Chaturthi ki shubhkaamnayein! Ganpati Bappa Morya!' },
      mr: { deva: 'गणेशोत्सवाच्या हार्दिक शुभेच्छा! गणपती बाप्पा मोरया!', roman: 'Ganeshotsavachya hardik shubhechha! Ganpati Bappa Morya!' },
      en: en('गणपति बप्पा मोरया!', 'Happy Ganesh Chaturthi! Ganpati Bappa Morya!'),
    },
  },
  {
    id: 'dussehra', dates: ['2026-10-20', '2026-10-21', '2027-10-09'],
    wish: { hi: { deva: 'दशहरे की शुभकामनाएँ!', roman: 'Dussehre ki shubhkaamnayein!' }, mr: { deva: 'दसऱ्याच्या हार्दिक शुभेच्छा!', roman: 'Dasaryachya hardik shubhechha!' }, en: en('दशहरे की शुभकामनाएँ!', 'Happy Dussehra!') },
  },
  {
    id: 'diwali', dates: ['2026-11-08', '2026-11-09', '2027-10-29'],
    wish: {
      hi: { deva: 'दिवाली की शुभकामनाएँ! आपके घर रोशनी और ख़ुशियाँ रहें।', roman: 'Diwali ki shubhkaamnayein! Aapke ghar roshni aur khushiyan rahein.' },
      mr: { deva: 'दिवाळीच्या हार्दिक शुभेच्छा! घरात आनंद आणि प्रकाश नांदो।', roman: 'Diwalichya hardik shubhechha! Gharat anand ani prakash nando.' },
      en: en('दिवाली की शुभकामनाएँ!', 'Happy Diwali! Light and joy to your home.'),
    },
  },
  {
    id: 'christmas', yearly: ['12-25'],
    wish: { hi: { deva: 'क्रिसमस की शुभकामनाएँ!', roman: 'Christmas ki shubhkaamnayein!' }, mr: { deva: 'नाताळच्या शुभेच्छा!', roman: 'Natalchya shubhechha!' }, en: en('क्रिसमस की शुभकामनाएँ!', 'Merry Christmas!') },
  },
];

/** The festival on this day, if any. */
export function festivalOn(today: string): Festival | undefined {
  const md = today.slice(5);
  return FESTIVALS.find((f) => f.yearly?.includes(md) || f.dates?.includes(today));
}

/** Festival names as said (for "Diwali tak 5000 bachane hain"). */
const SAID: Record<string, string[]> = {
  diwali: ['diwali', 'divali', 'दिवाली', 'दीवाली', 'दिवाळी', 'deepavali', 'दीपावली'],
  holi: ['holi', 'होली', 'होळी'],
  eid: ['eid', 'ईद'],
  ganesh: ['ganpati', 'ganesh', 'गणपति', 'गणपती', 'गणेश'],
  dussehra: ['dussehra', 'dasara', 'dashahra', 'दशहरा', 'दसरा'],
  rakhi: ['rakhi', 'राखी', 'rakshabandhan', 'रक्षाबंधन'],
  christmas: ['christmas', 'क्रिसमस', 'ख्रिसमस'],
  sankranti: ['sankranti', 'संक्रांति', 'संक्रांत'],
  gudipadwa: ['padwa', 'पाडवा', 'पड़वा', 'गुढीपाडवा'],
};

/** How each festival is named in replies: Hindi, Marathi, English. */
export const FESTIVAL_NAME: Record<string, Record<Lang, Bilingual>> = {
  diwali: { hi: { deva: 'दिवाली', roman: 'Diwali' }, mr: { deva: 'दिवाळी', roman: 'Diwali' }, en: { deva: 'दिवाली', roman: 'Diwali' } },
  holi: { hi: { deva: 'होली', roman: 'Holi' }, mr: { deva: 'होळी', roman: 'Holi' }, en: { deva: 'होली', roman: 'Holi' } },
  eid: { hi: { deva: 'ईद', roman: 'Eid' }, mr: { deva: 'ईद', roman: 'Eid' }, en: { deva: 'ईद', roman: 'Eid' } },
  ganesh: { hi: { deva: 'गणपति', roman: 'Ganpati' }, mr: { deva: 'गणपती', roman: 'Ganpati' }, en: { deva: 'गणपति', roman: 'Ganpati' } },
  dussehra: { hi: { deva: 'दशहरा', roman: 'Dussehra' }, mr: { deva: 'दसरा', roman: 'Dasara' }, en: { deva: 'दशहरा', roman: 'Dussehra' } },
  rakhi: { hi: { deva: 'राखी', roman: 'Rakhi' }, mr: { deva: 'राखी', roman: 'Rakhi' }, en: { deva: 'राखी', roman: 'Rakhi' } },
  christmas: { hi: { deva: 'क्रिसमस', roman: 'Christmas' }, mr: { deva: 'ख्रिसमस', roman: 'Christmas' }, en: { deva: 'क्रिसमस', roman: 'Christmas' } },
  sankranti: { hi: { deva: 'संक्रांति', roman: 'Sankranti' }, mr: { deva: 'संक्रांत', roman: 'Sankrant' }, en: { deva: 'संक्रांति', roman: 'Sankranti' } },
  gudipadwa: { hi: { deva: 'गुड़ी पड़वा', roman: 'Gudi Padwa' }, mr: { deva: 'गुढीपाडवा', roman: 'Gudhipadwa' }, en: { deva: 'गुड़ी पड़वा', roman: 'Gudi Padwa' } },
};

/** The festival a word names, if any ("दिवाळीपर्यंत" works too). */
export function festivalSaid(word: string): string | undefined {
  const w = word.toLowerCase();
  return Object.keys(SAID).find((id) => SAID[id].some((n) => w === n || ((n.length >= 5 || /[^ -]/.test(n)) && w.startsWith(n))));
}

/** The next day of a festival, from today on (only days the calendar actually knows). */
export function nextFestivalDate(id: string, today: string): string | undefined {
  const f = FESTIVALS.find((x) => x.id === id);
  if (!f) return undefined;
  const y = Number(today.slice(0, 4));
  const days = [...(f.dates ?? []), ...(f.yearly ?? []).flatMap((md) => [`${y}-${md}`, `${y + 1}-${md}`])].filter((d) => d >= today).sort();
  return days[0];
}
