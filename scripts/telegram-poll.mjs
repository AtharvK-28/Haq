// Run the Telegram bot against a local app, without a public URL (long polling).
//
//   npm run telegram                (reads TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET from .env)
//   npm run telegram -- http://host:port   (another app address; default http://localhost:3000)
//
// It fetches updates from Telegram, hands each one to the app's /api/telegram (the same route a
// webhook would call), and sends back the reply the app returns. Nothing is logged about messages.
// The token stays in your environment; never commit it.

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const app = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');

if (!token || !secret || secret.length < 16) {
  console.error('Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET (16+ characters), the same secret the app has.');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = (method, body) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());

// Polling and a webhook can't both be on.
await api('deleteWebhook', {});
console.log(`Telegram line → ${app}/api/telegram (Ctrl+C to stop)`);

let offset = 0;
for (;;) {
  const r = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] }).catch(() => null);
  if (!r?.ok) {
    await sleep(3000);
    continue;
  }
  for (const update of r.result) {
    offset = update.update_id + 1;
    const res = await fetch(`${app}/api/telegram`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret },
      body: JSON.stringify(update),
    }).catch(() => null);
    if (!res?.ok) {
      console.error(`app answered ${res?.status ?? 'nothing'}`);
      continue;
    }
    const reply = await res.json().catch(() => null);
    if (reply?.method) {
      const { method, ...body } = reply;
      await api(method, body).catch(() => undefined);
    }
  }
}
