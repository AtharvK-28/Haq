import { telegramAllowed, telegramUpdate, type TgUpdate } from '@/lib/store/telegram';

export const dynamic = 'force-dynamic';

/**
 * Telegram webhook (or the local poller, scripts/telegram-poll.mjs). The reply is returned as the
 * webhook response (a Bot API method), so this server never needs to call Telegram itself.
 */
export async function POST(req: Request) {
  if (!telegramAllowed(req.headers.get('x-telegram-bot-api-secret-token'))) return new Response('closed', { status: 403 });
  const update = (await req.json().catch(() => null)) as TgUpdate | null;
  if (!update || typeof update.update_id !== 'number') return new Response('bad update', { status: 400 });
  const reply = await telegramUpdate(update);
  return Response.json(reply ?? {});
}
