// Welfare-board help a registered construction worker can ask for. Pure, display only.
// Registration needs 90 days of construction work in the last 12 months and age 18–60
// (Maharashtra BOCW board). Only amounts we could confirm on the board's site are given;
// the board's own list (mahabocw.in → Workers → Welfare Schemes) is the authority.

import type { Lang } from './types';

export interface Scheme {
  id: string;
  name: Record<Lang, string>;
  /** Confirmed amount, if any. */
  amount?: number;
}

export const SCHEMES: Scheme[] = [
  { id: 'education', name: { hi: 'बच्चों की पढ़ाई के लिए मदद', mr: 'मुलांच्या शिक्षणासाठी मदत', en: 'Help with children’s education' } },
  { id: 'accident', name: { hi: 'दुर्घटना और इलाज में मदद', mr: 'अपघात आणि उपचारासाठी मदत', en: 'Accident and medical help' } },
  { id: 'marriage', name: { hi: 'पहली शादी के खर्च की भरपाई', mr: 'पहिल्या लग्नाच्या खर्चाची भरपाई', en: 'First-marriage expenses' }, amount: 30000 },
];

export const SCHEME_DOCS: Record<Lang, string> = {
  hi: 'फ़ॉर्म V, आधार, उम्र का प्रमाण, 90 दिन का काम का प्रमाण, तीन फ़ोटो',
  mr: 'फॉर्म V, आधार, वयाचा पुरावा, 90 दिवसांच्या कामाचा दाखला, तीन फोटो',
  en: 'Form V, Aadhaar, proof of age, proof of 90 days’ work, three photos',
};

export const SCHEME_SOURCE = 'mahabocw.in (Maharashtra Building and Other Construction Workers’ Welfare Board)';
