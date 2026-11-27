'use client';

import { useState } from 'react';
import { Landmark, Send, X } from 'lucide-react';

/** A demo-only sample, from a made-up bank, so nothing imitates a real bank's message. */
export const SAMPLE_SMS = 'Rs.500.00 credited to A/c XX4821 on {date} by UPI from RAMESH KUMAR. UPI Ref 633145872210 -Demo Bank';

/**
 * "Paisa aaya": paste the bank/UPI credit SMS. It never leaves the phone except as the one entry
 * the worker confirms by voice; the app reads only the amount, date, sender and reference.
 */
export function SmsSheet({ onSend, onClose, sample }: { onSend: (t: string) => void; onClose: () => void; sample?: string }) {
  const [text, setText] = useState('');
  return (
    <div className="rise rounded-lg bg-surface p-3 shadow-lift">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-2 text-label uppercase text-muted">
          <Landmark size={16} aria-hidden /> <span lang="hi">बैंक SMS</span> · Paste the bank SMS
        </p>
        <button type="button" onClick={onClose} aria-label="Close bank SMS" className="press flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-2">
          <X size={18} aria-hidden />
        </button>
      </div>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSend(text);
          setText('');
          onClose();
        }}
      >
        <label htmlFor="sms-text" className="sr-only">
          Bank SMS
        </label>
        <textarea
          id="sms-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Rs.500.00 credited to A/c XX… by UPI from …"
          className="min-h-20 rounded-md border border-border bg-bg px-3 py-2 text-body outline-none focus:border-primary"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="press flex min-h-12 items-center gap-2 rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">
            <Send size={16} aria-hidden /> <span lang="hi">हिसाब में जोड़ें</span>
          </button>
          {sample && (
            <button type="button" onClick={() => setText(sample)} className="press min-h-12 rounded-md px-3 text-caption font-semibold text-muted hover:text-primary">
              Demo: fill a sample SMS
            </button>
          )}
          <p className="text-caption text-muted">Only the amount, date, sender and reference are read. It is saved only after your “haan”.</p>
        </div>
      </form>
    </div>
  );
}
