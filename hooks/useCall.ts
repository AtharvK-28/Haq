'use client';

// Call controller: runs the pure dialog machine and executes its effects
// (speech out, listening, saving) one at a time, in order.

import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizePhone } from '@/lib/phone';
import { initialState, isPinMode, parseContext, reduce, SILENCE_END_S, SILENCE_NUDGE_S, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { parse } from '@/lib/parser';
import { createRecognizer, secureContext, STT_LANG, sttSupported, type Alternative, type Recognizer } from '@/lib/speech/stt';
import { Speaker, ttsSupported, type VoiceKind } from '@/lib/speech/tts';
import { openMic, type Mic } from '@/lib/speech/mic';
import { todayLocal } from '@/lib/today';
import type { Entry, Lang, ParseResult } from '@/lib/types';
import type { SessionData } from '@/lib/store/queries';
import type { ContractorReport, RateReport } from '@/lib/insights';
import { cacheAppend, cachedSession, cacheSession, enqueue, flush, isOffline, pending } from '@/lib/outbox';
import { callToday, simulatedOffline } from '@/lib/demo';
import { placeForSave, warmPlace } from '@/lib/placeClient';

export type MicState = 'idle' | 'listening' | 'processing' | 'speaking' | 'blocked';

export interface Caption {
  id: number;
  who: 'worker' | 'app';
  deva?: string;
  roman?: string;
  text?: string;
  engine?: 'rules' | 'llm';
  /** Reply language: in English the Roman line is the primary one. */
  lang?: Lang;
}

export interface Support {
  stt: boolean;
  tts: boolean;
  secure: boolean;
  hindiVoice: boolean;
  /** How replies in the current language will sound: server (Piper), device voice, or a stand-in. */
  voice: VoiceKind;
}

export interface CallDoc {
  kind: 'record' | 'complaint' | 'statement' | 'claim' | 'home' | 'year';
  url: string;
}

const PARSE_TIMEOUT_MS = 2500;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  if (!res.ok) throw new Error(`${init?.method ?? 'GET'} ${url} → ${res.status}`);
  return (await res.json()) as T;
}

/**
 * `onLang` is called when the worker switches language by voice ("Marathi mein bolo").
 * `onPhone` is called when someone else on a shared phone takes over ("Main Sunita bol rahi hoon").
 */
export function useCall(phone: string, lang: Lang, onLang?: (lang: Lang) => void, onPhone?: (key: string) => void) {
  const [dialog, setDialog] = useState<DialogState>(initialState);
  const [active, setActive] = useState(false);
  const [micState, setMicState] = useState<MicState>('idle');
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [interim, setInterim] = useState('');
  const [support, setSupport] = useState<Support>({ stt: true, tts: true, secure: true, hindiVoice: true, voice: 'native' });
  const [llm, setLlm] = useState(false);
  const [doc, setDoc] = useState<CallDoc | null>(null);
  const [savedFlash, setSavedFlash] = useState(0);
  const [error, setError] = useState<string | null>(null);
  /** Bumped when the call asks to show the bank-SMS paste sheet. */
  const [smsRequest, setSmsRequest] = useState(0);

  const stateRef = useRef<DialogState>(dialog);
  const onPhoneRef = useRef(onPhone);
  onPhoneRef.current = onPhone;
  /** The diary to open once the phone setting has switched to it. */
  const switchTo = useRef<string | null>(null);
  const activeRef = useRef(false);
  const runner = useRef<Promise<void>>(Promise.resolve());
  /** Bumped when the worker interrupts: queued speech/listen from older turns is skipped, saves still run. */
  const epoch = useRef(0);
  const speaker = useRef<Speaker | null>(null);
  const recognizer = useRef<Recognizer | null>(null);
  const mic = useRef<Mic | null>(null);
  const wantListen = useRef(false);
  const blocked = useRef(false);
  const captionId = useRef(0);
  const silence = useRef<{ since: number | null; nudged: boolean; timer: ReturnType<typeof setInterval> | null }>({ since: null, nudged: false, timer: null });
  const lastBlob = useRef<Blob | null>(null);
  const draftBlob = useRef<Blob | null>(null);
  const langRef = useRef(lang);
  const llmRef = useRef(false);
  const onLangRef = useRef(onLang);
  /** Set when the call itself switched language, so the settings change is not echoed back. */
  const prevLang = useRef(lang);
  langRef.current = lang;
  onLangRef.current = onLang;

  useEffect(() => {
    speaker.current = new Speaker();
    const sp = speaker.current;
    void sp.init().then(() => setSupport((s) => ({ ...s, hindiVoice: sp.hasHindiVoice, voice: sp.voiceFor(langRef.current) })));
    setSupport((s) => ({ ...s, stt: sttSupported(), tts: ttsSupported(), secure: secureContext() }));
    api<{ llm: boolean }>('/api/health')
      .then((h) => {
        setLlm(h.llm);
        llmRef.current = h.llm;
      })
      .catch(() => undefined);
    return () => {
      sp.cancel();
      recognizer.current?.abort();
      mic.current?.close();
      if (silence.current.timer) clearInterval(silence.current.timer);
    };
  }, []);

  const addCaption = useCallback((c: Omit<Caption, 'id'>) => {
    setCaptions((list) => [...list.slice(-49), { ...c, id: ++captionId.current }]);
  }, []);

  // ───────── silence timers (6 s nudge, 15 s end) ─────────
  const clearSilenceTimer = () => {
    if (silence.current.timer) clearInterval(silence.current.timer);
    silence.current.timer = null;
  };
  const resetSilence = () => {
    clearSilenceTimer();
    silence.current.since = null;
    silence.current.nudged = false;
  };

  // ───────── listening ─────────
  const stopListening = useCallback(() => {
    wantListen.current = false;
    clearSilenceTimer();
    recognizer.current?.abort();
    recognizer.current = null;
  }, []);

  const dispatchRef = useRef<(ev: DialogEvent) => void>(() => undefined);

  const handleFinal = useCallback(async (alts: Alternative[]) => {
    wantListen.current = false;
    resetSilence();
    setInterim('');
    setMicState('processing');
    const blob = (await mic.current?.stopRecording()) ?? null;
    lastBlob.current = blob;
    const best = alts[0];
    // A PIN is never shown on screen and never sent to an LLM.
    const pinMode = isPinMode(stateRef.current);
    addCaption({ who: 'worker', text: pinMode ? '• • • •' : best.transcript });
    const ctx = parseContext(stateRef.current);
    let result: ParseResult | undefined;
    let text = best.transcript;
    if (llmRef.current && !pinMode) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), PARSE_TIMEOUT_MS);
        const r = await api<ParseResult & { text: string }>('/api/parse', {
          method: 'POST',
          body: JSON.stringify({ text, alternatives: alts.slice(1).map((a) => a.transcript), context: ctx }),
          signal: ctrl.signal,
        });
        clearTimeout(t);
        result = r;
        text = r.text;
      } catch {
        result = undefined; // silent fallback to the rule parser
      }
    }
    if (!result) {
      for (const a of alts) {
        const r = parse(a.transcript, ctx);
        if (r.intent !== 'UNKNOWN') {
          result = r;
          text = a.transcript;
          break;
        }
      }
    }
    dispatchRef.current({ type: 'UTTERANCE', text, confidence: best.confidence, parse: result, now: new Date().toISOString() });
  }, [addCaption]);

  const startListening = useCallback(() => {
    if (!activeRef.current || blocked.current) return;
    if (!sttSupported()) {
      setMicState('idle');
      return;
    }
    wantListen.current = true;
    speaker.current?.cancel();
    setMicState('listening');
    if (silence.current.since === null) {
      silence.current.since = Date.now();
      silence.current.nudged = false;
    }
    clearSilenceTimer();
    silence.current.timer = setInterval(() => {
      const since = silence.current.since;
      if (since === null || !wantListen.current) return;
      const elapsed = (Date.now() - since) / 1000;
      if (elapsed >= SILENCE_END_S) {
        resetSilence();
        stopListening();
        dispatchRef.current({ type: 'SILENCE', seconds: SILENCE_END_S, now: new Date().toISOString() });
      } else if (elapsed >= SILENCE_NUDGE_S && !silence.current.nudged) {
        silence.current.nudged = true;
        stopListening();
        dispatchRef.current({ type: 'SILENCE', seconds: SILENCE_NUDGE_S, now: new Date().toISOString() });
      }
    }, 250);

    mic.current?.startRecording();
    recognizer.current?.abort();
    const rec = createRecognizer(STT_LANG[langRef.current], {
      onSpeech: () => {
        silence.current.since = Date.now(); // speech resets the silence clock
        silence.current.nudged = false;
      },
      onInterim: (t) => setInterim(t),
      onFinal: (alts) => void handleFinal(alts),
      onNoMatch: () => {
        if (!wantListen.current) return;
        wantListen.current = false;
        resetSilence();
        setInterim('');
        void mic.current?.stopRecording();
        dispatchRef.current({ type: 'UTTERANCE', text: '', confidence: 0, now: new Date().toISOString() });
      },
      onEnd: () => {
        // Chrome stops after a few seconds of silence; keep listening until the timers decide.
        if (wantListen.current && activeRef.current) setTimeout(() => wantListen.current && recognizer.current === rec && rec?.start(), 120);
      },
      onError: (code) => {
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
          blocked.current = true;
          stopListening();
          setMicState('blocked');
          setError(code === 'audio-capture' ? 'mic-missing' : 'mic-blocked');
        } else if (code === 'network') {
          setError('network');
        }
      },
    });
    recognizer.current = rec;
    rec?.start();
  }, [handleFinal, stopListening]);

  // ───────── effects ─────────
  /** `proof` is the recording of the sentence that created the entry being saved in this step. */
  /** Returns, for saves, how many co-workers back the entry up. */
  const runEffect = useCallback(async (e: Effect, proof: Blob | null): Promise<number | void> => {
    const s = stateRef.current;
    switch (e.type) {
      case 'speak':
        // Never listen while talking, or the app hears itself.
        if (wantListen.current) stopListening();
        // The caption was added at dispatch time, so an interrupted reply is still on screen.
        setMicState('speaking');
        await speaker.current?.speak(e.text, e.lang);
        setMicState(blocked.current ? 'blocked' : 'idle');
        return;
      case 'listen':
        startListening();
        return;
      case 'saveEntry': {
        const blob = e.entry.kind === 'void' ? null : proof;
        setSavedFlash((n) => n + 1);
        // Opt-in (Settings): where the phone was, sealed with a day of work. Never blocks for long.
        const geo = e.entry.kind === 'work' ? await placeForSave() : undefined;
        const item = { entry: geo ? { ...e.entry, geo } : e.entry, contractor: e.contractor };
        // Anything already waiting goes first, so the chain keeps the order things were said.
        if (pending().length || simulatedOffline()) {
          enqueue(item);
          void flush();
          return 0;
        }
        try {
          // Sequential on purpose: the server appends each entry to the hash chain in order.
          const saved = await api<Entry & { corroborations?: number }>('/api/entries', { method: 'POST', body: JSON.stringify(item) });
          cacheAppend(s.phone, { entry: saved, contractor: e.contractor });
          if (blob) {
            const form = new FormData();
            form.append('file', blob, `${e.entry.id}.webm`);
            form.append('entryId', e.entry.id);
            void fetch('/api/audio', { method: 'POST', body: form });
          }
          return saved.corroborations ?? 0;
        } catch (err) {
          // No signal: keep it on the phone; it is sealed when the connection comes back.
          if (isOffline(err)) enqueue(item);
          else setError('save-failed');
        }
        return;
      }
      case 'saveDraft':
        await api('/api/drafts', { method: 'POST', body: JSON.stringify(e.draft) }).catch(() => undefined);
        return;
      case 'deleteDraft':
        await fetch(`/api/drafts?id=${encodeURIComponent(e.id)}`, { method: 'DELETE' }).catch(() => undefined);
        return;
      case 'createWorker':
        await api('/api/session', { method: 'POST', body: JSON.stringify({ ...e.worker, lang: langRef.current }) }).catch(() => setError('save-failed'));
        return;
      case 'openRecord': {
        const q = new URLSearchParams({ phone: s.phone });
        if (e.contractorId) q.set('contractor', e.contractorId);
        const url = `/record?${q.toString()}`;
        setDoc({ kind: 'record', url });
        window.open(url, '_blank', 'noopener');
        return;
      }
      case 'openStatement': {
        const url = `/statement?${new URLSearchParams({ phone: s.phone }).toString()}`;
        setDoc({ kind: 'statement', url });
        window.open(url, '_blank', 'noopener');
        return;
      }
      case 'setLang':
        // The machine already speaks the new language; recognition follows on the next listen.
        langRef.current = e.lang;
        prevLang.current = e.lang;
        if (speaker.current) setSupport((x) => ({ ...x, voice: speaker.current?.voiceFor(e.lang) ?? x.voice }));
        onLangRef.current?.(e.lang);
        return;
      case 'openYear': {
        const url = `/year?${new URLSearchParams({ phone: s.phone }).toString()}`;
        setDoc({ kind: 'year', url });
        window.open(url, '_blank', 'noopener');
        return;
      }
      case 'openSms':
        setSmsRequest((n) => n + 1);
        return;
      case 'checkContractor': {
        const q = new URLSearchParams({ phone: s.phone, name: e.name });
        const report = await api<ContractorReport>(`/api/insights/contractor?${q.toString()}`).catch(() => null);
        dispatchRef.current(report ? { type: 'CONTRACTOR_REPORT', report } : { type: 'CONTRACTOR_REPORT', report: { name: e.name, workers: 0, owedWorkers: 0, owed: 0, oldestDays: 0, brokenPromises: 0, cuts: 0, enough: false } });
        return;
      }
      case 'askRate': {
        const q = new URLSearchParams({ phone: s.phone, ...(e.site ? { site: e.site } : {}) });
        const report = await api<RateReport>(`/api/insights/rate?${q.toString()}`).catch(() => null);
        dispatchRef.current({ type: 'RATE_REPORT', report: report ?? { site: e.site, workers: 0, min: 0, max: 0, typical: 0, enough: false } });
        return;
      }
      case 'requestWitness': {
        const r = await api<{ ok: boolean; name?: string; nameDeva?: string }>('/api/witness', {
          method: 'POST',
          body: JSON.stringify({ phone: s.phone, entryId: e.entryId, name: e.name, nameDeva: e.nameDeva }),
        }).catch((): { ok: boolean; name?: string; nameDeva?: string } => ({ ok: false, name: e.name }));
        dispatchRef.current({ type: 'WITNESS_RESULT', ok: r.ok, name: r.name ?? e.name, nameDeva: r.nameDeva ?? e.nameDeva, date: e.date });
        return;
      }
      case 'requestCrew': {
        const r = await api<{ found: Array<{ name: string; nameDeva?: string }>; missing: string[] }>('/api/crew', {
          method: 'POST',
          body: JSON.stringify({ phone: s.phone, entryId: e.entryId, names: e.names }),
        }).catch(() => ({ found: [], missing: [] }));
        dispatchRef.current({ type: 'CREW_RESULT', found: r.found, missing: r.missing });
        return;
      }
      case 'answerCrew':
        await api('/api/crew', { method: 'PATCH', body: JSON.stringify({ phone: s.phone, id: e.id, yes: e.yes }) }).catch(() => undefined);
        return;
      case 'answerWitness':
        await api('/api/witness', { method: 'PATCH', body: JSON.stringify({ phone: s.phone, id: e.id, yes: e.yes }) }).catch(() => setError('save-failed'));
        return;
      case 'pledge':
        await api('/api/pledge', { method: 'POST', body: JSON.stringify({ phone: s.phone, key: e.key, yes: e.yes }) }).catch(() => setError('save-failed'));
        return;
      case 'peshgiAsked':
        await api('/api/escalate', { method: 'POST', body: JSON.stringify({ phone: s.phone, contractorId: e.contractorId, kind: 'peshgi' }) }).catch(() => undefined);
        return;
      case 'setSkill':
      case 'skillAsked':
        await api('/api/skill', { method: 'POST', body: JSON.stringify(e.type === 'setSkill' ? { phone: s.phone, skill: e.skill } : { phone: s.phone, asked: true }) }).catch(() => undefined);
        return;
      case 'setBuilder':
        await api('/api/contractor', { method: 'POST', body: JSON.stringify({ phone: s.phone, contractorId: e.contractorId, builder: e.builder, builderDeva: e.builderDeva }) }).catch(() => undefined);
        return;
      case 'escalate':
        await api('/api/escalate', { method: 'POST', body: JSON.stringify({ phone: s.phone, contractorId: e.contractorId, stage: e.stage }) }).catch(() => undefined);
        return;
      case 'openHomeNote': {
        const url = `/home-note?${new URLSearchParams({ phone: s.phone }).toString()}`;
        setDoc({ kind: 'home', url });
        window.open(url, '_blank', 'noopener');
        return;
      }
      case 'openClaim': {
        const url = `/claim?${new URLSearchParams({ phone: s.phone, contractor: e.contractorId }).toString()}`;
        setDoc({ kind: 'claim', url });
        window.open(url, '_blank', 'noopener');
        return;
      }
      case 'setUnionShare':
        await api('/api/union/share', { method: 'POST', body: JSON.stringify({ phone: s.phone, share: e.share }) }).catch(() => setError('save-failed'));
        return;
      case 'openComplaint': {
        const url = `/complaint?${new URLSearchParams({ phone: s.phone, contractor: e.contractorId }).toString()}`;
        setDoc({ kind: 'complaint', url });
        window.open(url, '_blank', 'noopener');
        return;
      }
      case 'unlock': {
        const res = await fetch('/api/session/unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: s.phone, pin: e.pin }),
        }).catch(() => null);
        const body = (await res?.json().catch(() => null)) as (SessionData & { ok?: boolean; lockedOut?: boolean }) | null;
        if (res?.ok && body?.ok) {
          dispatchRef.current({ type: 'UNLOCKED', contractors: body.contractors, entries: body.entries, drafts: body.drafts, asks: body.asks });
        } else {
          dispatchRef.current({ type: 'PIN_REJECTED', lockedOut: !!body?.lockedOut });
        }
        return;
      }
      case 'setPin':
        await api('/api/pin', { method: 'POST', body: JSON.stringify({ phone: s.phone, pin: e.pin }) }).catch(() => setError('save-failed'));
        return;
      case 'switchWorker':
      case 'createHousehold': {
        let key: string | null = e.type === 'switchWorker' ? e.phone : null;
        if (e.type === 'createHousehold') {
          const made = await api<{ key: string }>('/api/session/household', {
            method: 'POST',
            body: JSON.stringify({ phone: s.phone, name: e.name, nameDeva: e.nameDeva, lang: langRef.current }),
          }).catch(() => null);
          key = made?.key ?? null;
          if (!key) setError('save-failed');
        }
        // End this person's call quietly; the next one starts on the other diary.
        stopListening();
        resetSilence();
        activeRef.current = false;
        setActive(false);
        setMicState('idle');
        mic.current?.close();
        mic.current = null;
        if (key && onPhoneRef.current) {
          switchTo.current = key;
          onPhoneRef.current(key);
        }
        return;
      }
      case 'endSession':
        stopListening();
        resetSilence();
        activeRef.current = false;
        setActive(false);
        setMicState(blocked.current ? 'blocked' : 'idle');
        mic.current?.close();
        mic.current = null;
        return;
    }
  }, [startListening, stopListening]);

  const dispatch = useCallback((ev: DialogEvent) => {
    const before = stateRef.current;
    const step = reduce(before, ev);
    stateRef.current = step.state;
    setDialog(step.state);
    // The utterance that opened a draft carries the worker's own words: keep it as proof.
    if (ev.type === 'UTTERANCE' && !before.draft && step.state.draft) draftBlob.current = lastBlob.current;
    const proof = step.effects.some((x) => x.type === 'saveEntry') ? draftBlob.current : null;
    if (!step.state.draft) draftBlob.current = null;
    for (const e of step.effects) if (e.type === 'speak') addCaption({ who: 'app', deva: e.text.deva, roman: e.text.roman, lang: e.lang });
    const mine = epoch.current;
    runner.current = runner.current.then(async () => {
      let announced = false;
      for (const e of step.effects) {
        if (mine !== epoch.current && (e.type === 'speak' || e.type === 'listen')) continue;
        const r = await runEffect(e, proof).catch(() => undefined);
        // Co-workers recorded the same day at the same site: say so right after "likh liya" (once per save).
        if (e.type === 'saveEntry' && !e.quiet && typeof r === 'number' && r > 0 && !announced) {
          announced = true;
          dispatchRef.current({ type: 'CORROBORATED', count: r });
        }
      }
    });
  }, [addCaption, runEffect]);
  dispatchRef.current = dispatch;

  const interrupt = useCallback(() => {
    epoch.current++;
    speaker.current?.cancel();
  }, []);

  // ───────── public actions ─────────
  const start = useCallback(async () => {
    if (activeRef.current) return;
    setError(null);
    setCaptions([]);
    setDoc(null);
    speaker.current?.unlock();
    activeRef.current = true;
    setActive(true);
    setMicState('processing');
    blocked.current = false;
    if (sttSupported() && secureContext()) {
      try {
        mic.current = await openMic();
      } catch {
        blocked.current = true;
        setMicState('blocked');
        setError('mic-blocked');
      }
    }
    void flush();
    try {
      let s: SessionData | null = null;
      try {
        if (simulatedOffline()) throw new TypeError('no signal (simulated)');
        s = await api<SessionData>(`/api/session?phone=${encodeURIComponent(phone)}`);
        cacheSession(phone, s, !!s.worker?.hasPin || s.locked);
      } catch (err) {
        // No signal: start from the last session on this phone, plus anything still waiting to be sent.
        const cached = isOffline(err) ? cachedSession<SessionData>(phone) : null;
        if (!cached) throw err;
        const waiting = pending().map((x) => x.entry).filter((x) => x.workerId === cached.worker?.id);
        const extra = pending().flatMap((x) => (x.contractor ? [x.contractor] : []));
        s = { ...cached, entries: [...cached.entries, ...waiting], contractors: [...cached.contractors, ...extra.filter((c) => !cached.contractors.some((k) => k.id === c.id))], asks: [] };
      }
      warmPlace();
      dispatch({
        type: 'START', phone, today: callToday(phone, todayLocal()), lang: langRef.current, locked: s.locked,
        worker: s.worker, contractors: s.contractors, entries: s.entries, drafts: s.drafts, asks: s.asks, minWage: s.minWage, minWages: s.minWages, paydays: s.paydays,
        household: s.household,
      });
    } catch {
      activeRef.current = false;
      setActive(false);
      setMicState('idle');
      setError('server');
    }
  }, [dispatch, phone]);

  // After "Main Sunita bol rahi hoon": once the phone setting points at her diary, start her call.
  useEffect(() => {
    if (switchTo.current && normalizePhone(switchTo.current) === normalizePhone(phone)) {
      switchTo.current = null;
      void start();
    }
  }, [phone, start]);

  const hangup = useCallback(() => {
    if (!activeRef.current) return;
    interrupt();
    stopListening();
    dispatch({ type: 'HANGUP', now: new Date().toISOString() });
  }, [dispatch, interrupt, stopListening]);

  /** Mic button: start the call, or toggle listening (interrupting speech). */
  const toggleMic = useCallback(() => {
    if (!activeRef.current) {
      void start();
      return;
    }
    if (blocked.current) return;
    if (wantListen.current) {
      recognizer.current?.stop(); // finalise what was heard so far
      return;
    }
    interrupt();
    startListening();
  }, [interrupt, start, startListening]);

  /** Demo input: the same path as speech, without the microphone. */
  const sendText = useCallback((text: string) => {
    if (!text.trim()) return;
    const go = () => {
      stopListening();
      interrupt();
      void handleFinal([{ transcript: text.trim(), confidence: 1 }]);
    };
    if (!activeRef.current) void start().then(() => setTimeout(go, 50));
    else go();
  }, [handleFinal, interrupt, start, stopListening]);

  /** A bank/UPI credit SMS (pasted or shared): read on the phone, confirmed by voice. */
  const sendSms = useCallback((text: string) => {
    if (!text.trim()) return;
    const go = () => {
      stopListening();
      interrupt();
      addCaption({ who: 'worker', text: `🏦 SMS: ${text.replace(/\s+/g, ' ').trim().slice(0, 90)}…` });
      dispatchRef.current({ type: 'SMS', text, now: new Date().toISOString() });
    };
    if (!activeRef.current) void start().then(() => setTimeout(go, 50));
    else go();
  }, [addCaption, interrupt, start, stopListening]);

  const pressButton = useCallback((value: 'yes' | 'no') => {
    if (!activeRef.current) return;
    stopListening();
    interrupt();
    addCaption({ who: 'worker', text: value === 'yes' ? 'हाँ (बटन)' : 'नहीं (बटन)' });
    dispatch({ type: 'BUTTON', value, now: new Date().toISOString() });
  }, [addCaption, dispatch, interrupt, stopListening]);

  // Language toggle mid-call: the machine replies in the new language from the next turn.
  useEffect(() => {
    if (prevLang.current === lang) return;
    prevLang.current = lang;
    if (activeRef.current) dispatchRef.current({ type: 'SET_LANG', lang });
    if (speaker.current) setSupport((s) => ({ ...s, voice: speaker.current?.voiceFor(lang) ?? s.voice }));
    if (wantListen.current) {
      stopListening(); // restart recognition in the new language
      startListening();
    }
  }, [lang, startListening, stopListening]);

  const levels = useCallback((bars: number) => mic.current?.levels(bars) ?? new Array<number>(bars).fill(0), []);

  return { dialog, active, micState, captions, interim, support, llm, doc, savedFlash, error, smsRequest, start, hangup, toggleMic, sendText, sendSms, pressButton, levels };
}
