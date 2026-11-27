'use client';

import type { Caption } from '@/hooks/useCall';

/** The conversation, newest at the bottom. Every spoken reply is also shown here. */
export function CaptionList({ captions, interim }: { captions: Caption[]; interim: string }) {
  return (
    <div className="flex flex-col gap-3" aria-live="polite" aria-relevant="additions">
      {captions.map((c) =>
        c.who === 'worker' ? (
          <div key={c.id} className="rise ml-8 self-end rounded-xl rounded-br-md bg-primary-soft px-4 py-2.5 md:ml-16">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-primary">
              <span lang="hi">आपने कहा</span> · You said
            </p>
            <p className="text-body-lg">{c.text}</p>
          </div>
        ) : (
          <div key={c.id} className="rise mr-8 self-start rounded-xl rounded-bl-md bg-surface px-4 py-2.5 shadow-card md:mr-16">
            {c.lang === 'en' ? (
              <>
                <p lang="en" className="text-body-lg">
                  {c.roman}
                </p>
                <p lang="hi" className="mt-0.5 text-caption text-muted">
                  {c.deva}
                </p>
              </>
            ) : (
              <>
                <p lang={c.lang === 'mr' ? 'mr' : 'hi'} className="text-body-lg">
                  {c.deva}
                </p>
                <p lang="en" className="mt-0.5 text-caption text-muted">
                  {c.roman}
                </p>
              </>
            )}
          </div>
        ),
      )}
      {interim && (
        <div className="ml-8 self-end rounded-xl bg-primary-soft px-4 py-2.5 italic opacity-60 md:ml-16">
          <p className="text-body-lg">{interim}</p>
        </div>
      )}
    </div>
  );
}
