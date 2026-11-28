// "Main Sunita bol rahi hoon": who is speaking on a shared phone. Pure.
//
// Only a whole-sentence introduction counts, so "main Ramesh ke yahan tha" never switches diaries.
// "Strong" forms (bol rahi hoon / बोलतेय / this is) may create a new diary; a bare "main Sunita hoon"
// only switches to someone already on this phone, so "main theek hoon" can never become a person.

import { normalize } from './normalize';
import { extractName } from './entities';

export interface Intro {
  name: string;
  deva?: string;
  strong: boolean;
}

const LEAD = String.raw`(main|mai|mein|मैं|मै|में|मी|mi|i\s+am|i'?m|this\s+is|it'?s)`;
const STRONG = String.raw`(?:bol\s*(?:rahi|raha|rhi|rha)(?:\s*(?:hoon|hun|hu|hai|hain|hoo))?|बोल\s*(?:रही|रहा)(?:\s*(?:हूँ|हूं|हू|हु|है))?|boltey|bolte|boltoy|boltoi|बोलतेय|बोलतोय|बोलते|बोलतो|बोलत\s*आहे|speaking|here|calling)`;
const WEAK = String.raw`(?:hoon|hun|hu|हूँ|हूं|हू|हु|aahe|ahe|आहे)`;
// A second name word ("Sunita Devi"), but never the verb itself ("सुनीता बोलतेय").
const NAME = String.raw`([\p{L}\p{M}]{2,}(?:\s+(?!(?:${STRONG}|${WEAK}|bol|बोल)(?:\s|$))[\p{L}\p{M}]{2,})?)`;
const INTRO = new RegExp(String.raw`^${LEAD}\s+${NAME}\s*(?:ji|जी)?\s*(${STRONG}|${WEAK})?\s*[.!?।]*$`, 'iu');

/** Words that follow "main … hoon" but are not names. */
const NOT_NAMES = new Set(
  'theek thik ठीक fine ok okay ready free busy ghar घर kaam काम bimar बीमार thaka thaki थका थकी khush ख़ुश खुश pareshan यहाँ yahan wahan वहाँ naka नाका site साइट aa आ ja जा baad बाद abhi अभी tayyar तैयार majboor bahar बाहर andar अंदर raste rasta'.split(' '),
);

export function selfIntro(text: string): Intro | undefined {
  const m = INTRO.exec(text.trim().replace(/\s+/g, ' '));
  if (!m) return undefined;
  const lead = m[1].toLowerCase();
  const words = m[2].split(' ');
  if (words.some((w) => NOT_NAMES.has(w.toLowerCase()))) return undefined;
  const verb = m[3] ?? '';
  const strong = new RegExp(`^${STRONG}$`, 'iu').test(verb) || /^(this\s+is|it'?s)$/i.test(lead);
  const n = extractName(normalize(words[0]).tokens);
  if (!n) return undefined;
  return { name: n.display, ...(n.deva ? { deva: n.deva } : {}), strong };
}
