import { readDB } from '@/lib/store/db';
import { bad } from '@/lib/store/queries';
import { parseCode, verifyCode } from '@/lib/verify';

export const dynamic = 'force-dynamic';

// Codes are short, so slow down anyone trying to guess them.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = (globalThis as unknown as { __mhVerifyHits?: Map<string, number[]> }).__mhVerifyHits ?? new Map<string, number[]>();
(globalThis as unknown as { __mhVerifyHits?: Map<string, number[]> }).__mhVerifyHits = hits;

function limited(req: Request): boolean {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

/** GET /api/verify?code=MH-XXXX-XXXX → is this shared record genuine and unchanged? */
export async function GET(req: Request) {
  if (limited(req)) return bad('too many checks, wait a minute', 429);
  const code = parseCode(new URL(req.url).searchParams.get('code') ?? '');
  if (!code) return bad('enter a code like MH-EB3A-40E6');
  return Response.json(verifyCode(await readDB(), code));
}
