// Shared domain types. Pure: no browser or Node APIs.

export type Lang = 'hi' | 'mr' | 'en';

/** Someone on the same phone (a shared family phone): each has their own diary, PIN and record. */
export interface HouseholdMember {
  /** The identity key: the number, plus "#2".."#4" for the second to fourth person. */
  key: string;
  name: string;
  nameDeva?: string;
  hasPin?: boolean;
}

export interface Worker {
  id: string;
  phone: string;
  name: string;
  /** Devanagari form for TTS (e.g. राजू); Roman→Devanagari can't recover long vowels. */
  nameDeva?: string;
  lang: Lang;
  createdAt: string;
  /** Server only: sha256 of the voice PIN. Never sent to the browser. */
  pinHash?: string;
  /** Sent to the browser instead of pinHash. */
  hasPin?: boolean;
  /** The union or NGO the worker belongs to. */
  unionId?: string;
  /** Consent: the union may see this worker's records (and they count as corroboration). */
  shareWithUnion?: boolean;
  /** Escalation already offered per contractor id (15 or 30 days), so it is asked once. */
  escalated?: Record<string, number>;
  /** The peshgi question, per contractor id: the date it was last asked (asked again after 30 days). */
  peshgiAsked?: Record<string, string>;
  /** Helper, semi-skilled or skilled (mistri): which legal minimum applies. */
  skill?: Skill;
  /** When "mistri hain ya helper?" was last asked (asked again after 30 days, until answered). */
  skillAsked?: string;
}

/** The skill level the legal minimum wage depends on. */
export type Skill = 'unskilled' | 'semiskilled' | 'skilled';

/** "Imran bhi wahan tha": a co-worker is asked, on their own next call, to confirm a day. */
export interface WitnessRequest {
  id: string;
  entryId: string;
  fromWorkerId: string;
  toWorkerId: string;
  status: 'pending' | 'yes' | 'no';
  createdAt: string;
  answeredAt?: string;
}

/** "Hum paanch log the": a gang leader's day, offered to each named crew member for their own diary. */
export interface CrewRequest {
  id: string;
  entryId: string;
  fromWorkerId: string;
  toWorkerId: string;
  status: 'pending' | 'yes' | 'no';
  createdAt: string;
}

/** The day of the week a contractor usually pays, learned from payments (0 = Sunday). */
export interface Payday {
  weekday: number;
  /** Payments on that weekday… */
  times: number;
  /** …out of this many. */
  of: number;
}

/** "Sab milke": a member's private yes/no to a collective complaint about one contractor. */
export interface Pledge {
  /** Contractor cluster key (name key across workers). */
  key: string;
  workerId: string;
  yes: boolean;
  at: string;
}

/** A day's public fingerprint of every worker's record (Merkle root of chain heads). */
export interface Anchor {
  date: string;
  root: string;
  /** Number of chain heads (workers with records) included. */
  count: number;
  /** Leaves (sha256 of each head), sorted; public, reveal nothing about anyone. */
  leaves: string[];
  createdAt: string;
  /** Optional OpenTimestamps receipt (base64), if one was requested. */
  ots?: string;
}

/** Questions the server has for this worker at the start of a call. */
export type CallAsk =
  | { kind: 'witness'; id: string; fromName: string; fromNameDeva?: string; date: string; site?: string; contractor: string }
  | { kind: 'collective'; key: string; contractor: string; count: number; needed: number }
  | { kind: 'crew'; id: string; fromName: string; fromNameDeva?: string; date: string; site?: string; contractor: string; agreed: number };

export interface Union {
  id: string;
  name: string;
  place: string;
}

export interface Contractor {
  id: string;
  workerId: string;
  name: string; // Roman display name, e.g. "Ramesh"
  aliases: string[]; // e.g. ["rameshji", "रमेश"]
  defaultSite?: string;
  /** The builder or company whose site it is (the principal employer), as the worker said it. */
  builder?: string;
  /** …and in Devanagari, when it was said that way ("लोढा"). */
  builderDeva?: string;
}

/**
 * work / payment move money. The rest are facts the worker records, sealed like everything else:
 * - promise: "Ramesh ne bola shanivar ko dega" (dueDate, optional amount)
 * - deduction: "Ramesh ne 100 kaat liye", disputed, does not reduce what is owed (amount)
 * - incident: "site pe chot lagi"
 * - broken: a promise that was not kept (`promiseId`), said "nahi" when asked on the due day
 * - nowork: "aaj kaam nahi mila" (no contractor)
 * - agreement: "pakki baat" at hiring: the day rate (`rate`) and planned days (`plannedDays`)
 * - photo: a picture of the site or register for the entry named in `ref` (its SHA-256 is sealed)
 * - void: append-only undo of the entry named in `voids`
 */
export type EntryKind = 'work' | 'payment' | 'promise' | 'deduction' | 'incident' | 'broken' | 'nowork' | 'photo' | 'agreement' | 'complaint' | 'goal' | 'saving' | 'void';
/** Where a complaint was handed in. */
export type ComplaintOffice = 'labour' | 'union' | 'police' | 'helpline';
/** A complaint's story: handed in, a hearing date, closed. */
export type ComplaintStage = 'filed' | 'hearing' | 'closed';
export const MONEY_KINDS: EntryKind[] = ['work', 'payment'];

export interface Entry {
  id: string;
  workerId: string;
  contractorId: string;
  /** Only set on drafts whose contractor does not exist yet. */
  contractorName?: string;
  kind: EntryKind;
  date: string; // YYYY-MM-DD
  site?: string;
  agreed: number; // work: agreed wage; payment: 0
  paid: number; // money received in this entry
  transcript: string;
  audioUrl?: string;
  confirmed: boolean;
  createdAt: string;
  /** Drafts only: fields still unanswered (their amount is stored as 0). */
  missing?: Slot[];
  /** Drafts only: a multi-day work draft ("teen din") ending on `date`. */
  days?: number;
  /** kind 'void' only: the entry being cancelled. */
  voids?: string;
  /** payment: money taken before the work ("advance", "peshgi", "उचल"); later wages count against it. */
  advance?: boolean;
  /** work: half a day ("aadha din"). */
  half?: boolean;
  /** work: overtime money, already included in `agreed`. */
  overtime?: number;
  /** work: overtime hours, if said. */
  hours?: number;
  /** work paid by the piece: how much was done, in what unit, at what rate (agreed = qty × rate). */
  pieceQty?: number;
  pieceUnit?: 'sqft' | 'rft';
  pieceRate?: number;
  /** agreement: one price for the whole job ("pura kaam 20,000 ka theka"), instead of a day rate. */
  lump?: number;
  /** work / payment: the theka (agreement id) this day, money, or completion belongs to. */
  theka?: string;
  /** work: the theka is finished; `agreed` is its total. Not a day of work by itself. */
  thekaDone?: boolean;
  /** work: where the phone was when it was saved (opt-in in Settings; about 100 m). */
  geo?: { lat: number; lon: number; acc: number };
  /** complaint: filed, a hearing date (in dueDate), or closed. */
  stage?: ComplaintStage;
  /** complaint: where it was handed in. */
  office?: ComplaintOffice;
  /** goal: the festival it is for ("diwali"). */
  label?: string;
  /** saving: money taken out instead of put in. */
  withdraw?: boolean;
  /** promise / deduction: the amount promised or cut. */
  amount?: number;
  /** promise / broken: the day the contractor said they would pay. */
  dueDate?: string;
  /** broken: the promise that was not kept. */
  promiseId?: string;
  /** agreement: the day rate agreed at hiring, and for how many days. */
  rate?: number;
  plannedDays?: number;
  /** payment: read from a bank/UPI credit SMS the worker shared (and its reference number). */
  bank?: boolean;
  bankRef?: string;
  /** photo: SHA-256 of the stored image, and the entry it is proof for. */
  photoHash?: string;
  ref?: string;
  /** Tamper-evident chain (set by the server on save): sha256(prevHash + entry). */
  prevHash?: string;
  hash?: string;
}

export interface DB {
  workers: Worker[];
  contractors: Contractor[];
  entries: Entry[];
  drafts: Entry[];
  unions?: Union[];
  witnesses?: WitnessRequest[];
  crew?: CrewRequest[];
  pledges?: Pledge[];
  anchors?: Anchor[];
  /** Chats linked to a number (the Telegram line). Only the sender's own, Telegram-verified number. */
  links?: Array<{
    channel: 'telegram';
    id: string;
    phone: string;
    at: string;
    /** /remind_off: no reminders pushed to this chat. */
    quiet?: boolean;
    /** Reminders already sent (keys like "evening:2026-11-28"), so each goes once. */
    sent?: string[];
  }>;
}

export type Intent =
  /** "Helpline pe kya bolun?": the case, read out to say on the call. */
  | 'HELPLINE'
  /** "Ramesh ki site Lodha builder ki hai": who owns the site (the principal employer). */
  | 'SET_BUILDER'
  /** "Main mistri hoon" / "मी हेल्पर आहे": the skill level the legal minimum depends on. */
  | 'SET_SKILL'
  /** Lump-sum work: agreed, finished, or asked about. */
  | 'THEKA_START'
  | 'THEKA_DONE'
  | 'THEKA_STATUS'
  | 'LOG_WORK'
  | 'LOG_PAYMENT'
  | 'ASK_BALANCE'
  | 'MAKE_RECORD'
  | 'CONFIRM_YES'
  | 'CONFIRM_NO'
  | 'CORRECTION'
  | 'GIVE_NAME'
  | 'REPEAT'
  | 'UNDO'
  | 'SUMMARY'
  | 'COMPLAINT'
  | 'SET_PIN'
  | 'WORKDAYS'
  | 'UNION_SHARE'
  | 'PROMISE'
  | 'DEDUCTION'
  | 'INCIDENT'
  | 'NO_WORK'
  | 'ASK_WHERE'
  | 'ASK_LAST_PAYMENT'
  | 'READ_ENTRIES'
  | 'SET_LANG'
  | 'HELP'
  | 'CHECK_CONTRACTOR'
  | 'ASK_RATE'
  | 'ASK_MIN_WAGE'
  | 'HOME_NOTE'
  | 'ADD_WITNESS'
  | 'SCHEMES'
  | 'HOW_TO_ASK'
  | 'CHAI_BREAK'
  | 'SMS_HELP'
  | 'AGREEMENT'
  | 'YEAR_REVIEW'
  | 'RECONCILE'
  /** "Main Sunita bol rahi hoon": someone else on a shared phone. */
  | 'SWITCH_PERSON'
  /** "Ramesh ki shikayat labour office mein de di" */
  | 'COMPLAINT_FILED'
  /** "sunwai 5 tareekh ko hai" */
  | 'COMPLAINT_HEARING'
  /** "shikayat ka faisla ho gaya" */
  | 'COMPLAINT_CLOSED'
  /** "shikayat ka kya hua?" */
  | 'COMPLAINT_STATUS'
  /** "Diwali tak 5000 bachane hain" */
  | 'GOAL_SET'
  /** "aaj 200 bachaye" / "gullak se 500 nikale" */
  | 'SAVE'
  /** "gullak mein kitna hai?" */
  | 'GOAL_STATUS'
  | 'ASK_PAYDAY'
  | 'UNKNOWN';

export type Period = 'today' | 'week' | 'month';

/** Questions asked one at a time. due: when a promise falls due · amount: how much was cut. */
export type Slot = 'contractor' | 'agreed' | 'paid' | 'due' | 'amount';
export type CorrectableField = 'agreed' | 'paid' | 'contractor' | 'site' | 'date';

export interface ContractorMatch {
  /** Id of the matched saved contractor, if any. */
  id?: string;
  score: number;
  /** auto: ≥0.8 · ask: 0.5–0.8 · new: <0.5 */
  status: 'auto' | 'ask' | 'new';
}

export interface ParseFields {
  /** SWITCH_PERSON: a "bol rahi hoon" introduction, which may make a new diary. */
  introStrong?: boolean;
  /** COMPLAINT_FILED: where it was handed in. */
  office?: ComplaintOffice;
  /** SET_BUILDER: the builder or company named. */
  builder?: string;
  /** SET_SKILL: the level said. */
  skill?: Skill;
  /** LOG_PAYMENT: the money was said to be for the theka ("theke ke 3000 diye"). */
  forTheka?: boolean;
  /** GOAL_SET: the festival it is for. */
  label?: string;
  /** SAVE: money taken out of the gullak. */
  withdraw?: boolean;
  date?: string;
  contractor?: string;
  site?: string;
  agreed?: number;
  paid?: number;
  correction?: { field: CorrectableField; from?: string | number; to: string | number };
  name?: string;
  /** "teen din kaam kiya": number of consecutive days ending on `date`. */
  days?: number;
  /** For multi-day work: true when the paid amount was said per day ("roz 200 mile"). */
  paidPerDay?: boolean;
  /** SUMMARY: which period to read out. */
  period?: Period;
  /** Four digits heard while a PIN is expected ("char saat do ek", "4721"). */
  pin?: string;
  /** UNION_SHARE: start (true) or stop (false) sharing with the union. */
  share?: boolean;
  /** LOG_PAYMENT: this was an advance. */
  advance?: boolean;
  /** LOG_WORK: half day / overtime amount / overtime hours. */
  half?: boolean;
  overtime?: number;
  hours?: number;
  /** LOG_WORK by the piece: "200 square foot, 15 rupaye foot". */
  pieceQty?: number;
  pieceUnit?: 'sqft' | 'rft';
  pieceRate?: number;
  /** PROMISE: when they said they would pay. DEDUCTION / PROMISE: amount. */
  dueDate?: string;
  amount?: number;
  /** READ_ENTRIES: how many to read. */
  count?: number;
  /** SET_LANG: the language asked for. */
  lang?: Lang;
  /** ADD_WITNESS: the co-worker named. */
  witness?: string;
  /** LOG_WORK for a gang: the crew members named ("Imran, Sunita aur Mohan bhi the, sabko 600"). */
  crew?: string[];
  /** A date said explicitly ("kal", "parson", "25 tareekh"), as opposed to the default "today". */
  dateSaid?: boolean;
}

export interface ParseResult {
  intent: Intent;
  confidence: number;
  fields: ParseFields;
  missing: Slot[];
  /** Fuzzy match of fields.contractor against saved contractors. */
  match?: ContractorMatch;
  /** Every number heard, in order (used for slot answers). */
  amounts: number[];
  /** Devanagari forms as heard, for TTS read-back. */
  deva?: { contractor?: string; site?: string; name?: string; builder?: string };
  engine?: 'rules' | 'llm';
}

/** What the dialog is waiting for, passed to the parser. */
export type Expectation = Slot | 'name' | 'confirm' | 'correction' | 'pin';

export interface DraftSnapshot {
  kind?: EntryKind;
  contractor?: string;
  site?: string;
  date?: string;
  agreed?: number;
  paid?: number;
  days?: number;
}

export interface ParseContext {
  contractors: Contractor[];
  /** Today's local date, YYYY-MM-DD. */
  today: string;
  expect?: Expectation;
  draft?: DraftSnapshot;
  onboarding?: boolean;
}
