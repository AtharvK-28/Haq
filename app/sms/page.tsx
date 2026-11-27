import { redirect } from 'next/navigation';

/**
 * Share target: in the installed app, "Share → Mazdoori Hisaab" from the SMS app lands here with
 * the message text, and the call reads it as a payment to confirm. Nothing is stored before "haan".
 */
export default function ShareSms({ searchParams }: { searchParams: { text?: string; title?: string } }) {
  const text = [searchParams.title, searchParams.text].filter(Boolean).join(' ').slice(0, 1000);
  redirect(text ? `/?sms=${encodeURIComponent(text)}` : '/');
}
