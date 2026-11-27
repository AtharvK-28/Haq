import { ivrTurn, verifyRequest } from '@/lib/store/ivr';

export const dynamic = 'force-dynamic';

const XML = { 'Content-Type': 'text/xml; charset=utf-8' };

/** Phone line: what the caller said or pressed (or nothing). Answers with TwiML. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const params: Record<string, string> = {};
  form?.forEach((v, k) => {
    if (typeof v === 'string') params[k] = v;
  });
  if (!verifyRequest(req.url, params, req.headers.get('x-twilio-signature'))) return new Response('Forbidden', { status: 403 });
  if (!params.CallSid) return new Response('CallSid is required', { status: 400 });
  const confidence = params.Confidence ? Number(params.Confidence) : undefined;
  const twiml = await ivrTurn(params.CallSid, {
    speech: params.SpeechResult,
    confidence: Number.isFinite(confidence) ? confidence : undefined,
    digits: params.Digits,
    from: params.From,
  });
  return new Response(twiml, { headers: XML });
}
