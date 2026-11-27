'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DEMO_PHONE } from '@/lib/seed';
import type { Lang } from '@/lib/types';

interface Settings {
  phone: string;
  lang: Lang;
  setPhone: (p: string) => void;
  setLang: (l: Lang) => void;
}

const Ctx = createContext<Settings | null>(null);
const LS_PHONE = 'mh.phone';
const LS_LANG = 'mh.lang';

/** Cookies let server-rendered pages (diary, record, letters) know who is calling and in which language. */
function writeCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function SettingsProvider({ children, initialPhone, initialLang }: { children: React.ReactNode; initialPhone?: string; initialLang?: Lang }) {
  const router = useRouter();
  const [phone, setPhoneState] = useState(initialPhone ?? DEMO_PHONE);
  const [lang, setLangState] = useState<Lang>(initialLang ?? 'hi');

  useEffect(() => {
    const p = localStorage.getItem(LS_PHONE);
    const l = localStorage.getItem(LS_LANG);
    if (p && p !== phone) setPhoneState(p);
    if ((l === 'hi' || l === 'mr' || l === 'en') && l !== lang) setLangState(l);
    writeCookie('mh_phone', p ?? phone);
    writeCookie('mh_lang', l ?? lang);
    // Read once on mount; later changes go through the setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : lang;
  }, [lang]);

  const setPhone = useCallback(
    (p: string) => {
      setPhoneState(p);
      localStorage.setItem(LS_PHONE, p);
      writeCookie('mh_phone', p);
      router.refresh();
    },
    [router],
  );
  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      localStorage.setItem(LS_LANG, l);
      writeCookie('mh_lang', l);
      router.refresh();
    },
    [router],
  );

  const value = useMemo(() => ({ phone, lang, setPhone, setLang }), [phone, lang, setPhone, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings(): Settings {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSettings outside SettingsProvider');
  return s;
}
