import { createHash } from 'node:crypto';
import { mutateDB, readDB } from '@/lib/store/db';
import { anchorText } from '@/lib/anchor';
import { bad } from '@/lib/store/queries';

export const dynamic = 'force-dynamic';

const CALENDAR = process.env.OTS_CALENDAR || 'https://a.pool.opentimestamps.org';
// OpenTimestamps detached-proof header, then the op tag for SHA-256 and the file digest.
const OTS_MAGIC = Buffer.from('004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e89294', 'hex');

/** GET: the anchor as text (what gets printed, and what OpenTimestamps stamps). ?ots=1: the .ots proof. */
export async function GET(req: Request, { params }: { params: { date: string } }) {
  const db = await readDB();
  const a = db.anchors?.find((x) => x.date === params.date);
  if (!a) return bad('no anchor for that date', 404);
  const ots = new URL(req.url).searchParams.get('ots');
  if (ots) {
    if (!a.ots) return bad('not stamped yet', 404);
    return new Response(new Blob([Buffer.from(a.ots, 'base64')]), {
      headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="mazdoori-anchor-${a.date}.txt.ots"` },
    });
  }
  return new Response(anchorText(a), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `inline; filename="mazdoori-anchor-${a.date}.txt"` },
  });
}

/**
 * POST: stamp the anchor on Bitcoin through a public OpenTimestamps calendar (free, no account).
 * Only the SHA-256 of the anchor text leaves the server. The proof becomes complete once the
 * calendar's transaction confirms (a few hours); `ots upgrade` / `ots verify` finish it.
 */
export async function POST(_req: Request, { params }: { params: { date: string } }) {
  const db = await readDB();
  const a = db.anchors?.find((x) => x.date === params.date);
  if (!a) return bad('no anchor for that date', 404);
  if (a.ots) return Response.json({ ok: true, already: true });
  const digest = createHash('sha256').update(anchorText(a), 'utf8').digest();
  let receipt: Buffer;
  try {
    const res = await fetch(`${CALENDAR}/digest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/vnd.opentimestamps.v1' },
      body: new Blob([new Uint8Array(digest)]),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return bad(`calendar answered ${res.status}`, 502);
    receipt = Buffer.from(await res.arrayBuffer());
  } catch (err) {
    return bad(`calendar unreachable (${err instanceof Error ? err.message : 'error'}); try again later`, 502);
  }
  const file = Buffer.concat([OTS_MAGIC, Buffer.from([0x01, 0x08]), digest, receipt]).toString('base64');
  await mutateDB((d) => {
    const x = d.anchors?.find((y) => y.date === params.date);
    if (x && !x.ots) x.ots = file;
  });
  return Response.json({ ok: true });
}
