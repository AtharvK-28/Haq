import { bad } from '@/lib/store/queries';
import { synthesize } from '@/lib/speech/serverTts';
import type { Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * POST {text, lang} → audio/wav spoken by the free Piper voice (Hindi, Marathi).
 * 404 when there is no server voice for this language: the browser then speaks instead.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { text?: unknown; lang?: unknown } | null;
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const lang = body?.lang;
  if (!text || (lang !== 'hi' && lang !== 'mr' && lang !== 'en')) return bad('text and lang (hi|mr|en) are required');
  if (text.length > 600) return bad('text too long');
  const audio = await synthesize(text, lang as Lang);
  if (!audio) return bad('no server voice for this language', 404);
  return new Response(new Blob([audio as Uint8Array<ArrayBuffer>], { type: "audio/wav" }), {
    headers: { 'Content-Type': 'audio/wav', 'Content-Length': String(audio.byteLength), 'Cache-Control': 'private, max-age=86400' },
  });
}
