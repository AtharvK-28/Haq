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
    id: 'gudipadwa', dates: ['2026-03-19'],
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
    id: 'rakhi', dates: ['2026-08-28'],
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
    id: 'dussehra', dates: ['2026-10-20', '2026-10-21'],
    wish: { hi: { deva: 'दशहरे की शुभकामनाएँ!', roman: 'Dussehre ki shubhkaamnayein!' }, mr: { deva: 'दसऱ्याच्या हार्दिक शुभेच्छा!', roman: 'Dasaryachya hardik shubhechha!' }, en: en('दशहरे की शुभकामनाएँ!', 'Happy Dussehra!') },
  },
  {
    id: 'diwali', dates: ['2026-11-08', '2026-11-09'],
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
