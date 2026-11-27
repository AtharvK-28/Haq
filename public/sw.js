// Mazdoori Hisaab service worker: the app opens with no signal.
// Pages are network-first (fresh when online, the last copy when not); built assets are
// cache-first (their names change on every build). API calls are never cached here: personal
// data stays in the app's own storage, and saves go through the offline outbox.

const VERSION = 'mh-v2';
const SHELL = ['/', '/diary', '/papers', '/phone', '/icon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'mh-config').map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith('/_next/static/') || url.pathname === '/icon.svg') {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === 'navigate' || req.headers.get('RSC') === '1') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && req.mode === 'navigate') caches.open(VERSION).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('/'))),
    );
  }
});

// ── The evening reminder (installed app) ──
// The browser wakes the worker about once a day (Periodic Background Sync, where supported).
// After 7 pm, if nothing was logged today and it hasn't reminded yet, it shows one notification.
const REMIND_TEXT = {
  hi: { title: 'मज़दूरी हिसाब', body: 'आज का हिसाब लिखवाया? एक वाक्य बोलिए।' },
  mr: { title: 'मजुरी हिशोब', body: 'आजचा हिशोब नोंदवला का? एक वाक्य सांगा.' },
  en: { title: 'Mazdoori Hisaab', body: 'Did you log today’s work? Just say one sentence.' },
};

function localDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function remindIfNeeded() {
  const c = await caches.open('mh-config');
  const r = await c.match('/__mh/remind');
  if (!r) return;
  const cfg = await r.json();
  const now = new Date();
  if (!cfg.on || now.getHours() < (cfg.hour || 19)) return;
  const day = localDay(now);
  const shown = await c.match('/__mh/remind-shown');
  if (shown && (await shown.text()) === day) return;
  let logged = false;
  try {
    const s = await (await fetch(`/api/session?phone=${encodeURIComponent(cfg.phone)}`, { credentials: 'same-origin' })).json();
    if (!s.locked) logged = (s.entries || []).some((e) => e.kind !== 'void' && (e.date === day || String(e.createdAt || '').slice(0, 10) === day));
  } catch (_) {
    /* offline: remind anyway */
  }
  if (logged) return;
  await c.put('/__mh/remind-shown', new Response(day));
  const t = REMIND_TEXT[cfg.lang] || REMIND_TEXT.hi;
  await self.registration.showNotification(t.title, { body: t.body, tag: 'mh-remind', icon: '/icon.svg', data: { url: '/' } });
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'mh-remind') event.waitUntil(remindIfNeeded());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const w of list) {
        if ('focus' in w) return w.focus();
      }
      return self.clients.openWindow('/');
    }),
  );
});
