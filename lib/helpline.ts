// Who recovers the money: a free workers' helpline whose counsellors phone the employer and
// settle wage disputes. Pure, display only.
//
// India Labourline (run by Aajeevika Bureau and the Working Peoples' Charter, based in Mumbai):
// toll-free 1800 833 9020, Monday to Saturday, 8 am to 6 pm, counsellors who speak Hindi and
// Marathi among others. Aajeevika Bureau, June 2026: 57,000 cases registered, ₹70 crore recovered.
// Checked November 2026 against workingpeoplescharter.in, aajeevika.org and news reports; the
// hours come from one report, so the paper says "usually".
//
// Calling is always the worker's choice. The app never calls anyone on the worker's behalf.

import type { Bilingual } from './dialog/replies';
import type { Lang } from './types';

export const HELPLINE = {
  name: 'India Labourline',
  number: '1800 833 9020',
  tel: 'tel:18008339020',
} as const;

const NAME: Record<Lang, string> = { hi: 'इंडिया लेबरलाइन', mr: 'इंडिया लेबरलाइन', en: HELPLINE.name };

/** The card's words: a title, one line on what they do, and when to call. */
export function helplineText(lang: Lang): { name: string; title: string; what: string; hours: string; call: string } {
  if (lang === 'en')
    return {
      name: NAME.en,
      title: 'Help getting your money back',
      what: 'Free call. Their counsellors phone the contractor or the company and help settle unpaid wages. Keep this record with you when you call.',
      hours: 'Usually Monday to Saturday, 8 am to 6 pm',
      call: 'Call',
    };
  if (lang === 'mr')
    return {
      name: NAME.mr,
      title: 'पैसे परत मिळवण्यासाठी मदत',
      what: 'फोन मोफत. त्यांचे सल्लागार ठेकेदाराशी किंवा कंपनीशी बोलून थकीत मजुरी मिळवून द्यायला मदत करतात. फोन करताना हा रेकॉर्ड जवळ ठेवा.',
      hours: 'साधारण सोमवार ते शनिवार, सकाळी 8 ते संध्याकाळी 6',
      call: 'फोन करा',
    };
  return {
    name: NAME.hi,
    title: 'पैसा वापस दिलाने में मदद',
    what: 'मुफ़्त कॉल। इनके सलाहकार ठेकेदार या कंपनी से बात करके बकाया मज़दूरी दिलाने में मदद करते हैं। फ़ोन करते समय यह रिकॉर्ड पास रखें।',
    hours: 'आम तौर पर सोमवार से शनिवार, सुबह 8 से शाम 6',
    call: 'फ़ोन करें',
  };
}

/** The same, as one line to hear (the number is spoken digit by digit by the voice layer). */
export function helplineSay(lang: Lang): Bilingual {
  if (lang === 'en') return { deva: '', roman: `India Labourline helps get unpaid wages back. The call is free: ${HELPLINE.number}.` };
  if (lang === 'mr')
    return {
      deva: `इंडिया लेबरलाइन थकीत मजुरी परत मिळवायला मदत करते. फोन मोफत आहे: ${HELPLINE.number}.`,
      roman: `India Labourline thakit majuri parat milvayla madat karte. Phone mofat aahe: ${HELPLINE.number}.`,
    };
  return {
    deva: `इंडिया लेबरलाइन बकाया मज़दूरी वापस दिलाने में मदद करती है। कॉल मुफ़्त है: ${HELPLINE.number}।`,
    roman: `India Labourline bakaya mazdoori wapas dilane mein madad karti hai. Call muft hai: ${HELPLINE.number}.`,
  };
}
