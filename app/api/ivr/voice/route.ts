import { ivrStart, verifyRequest } from '@/lib/store/ivr';

export const dynamic = 'force-dynamic';

const XML = { 'Content-Type': 'text/xml; charset=utf-8' };

/** Phone line: a call comes in (Twilio voice webhook). Answers with TwiML. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const params: Record<string, string> = {};
  form?.forEach((v, k) => {
    if (typeof v === 'string') params[k] = v;
  });
  if (!verifyRequest(req.url, params, req.headers.get('x-twilio-signature'))) return new Response('Forbidden', { status: 403 });
  if (!params.CallSid || !params.From) return new Response('CallSid and From are required', { status: 400 });
  return new Response(await ivrStart(params.CallSid, params.From), { headers: XML });
}
