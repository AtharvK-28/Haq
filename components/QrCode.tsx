import { qrPath } from '@/lib/qr';

/** A scannable link to /verify, printed on the papers. Ink on paper, from the design tokens. */
export function QrCode({ value, caption, size = 104 }: { value: string; caption?: string; size?: number }) {
  const q = qrPath(value);
  return (
    <figure className="flex shrink-0 flex-col items-center gap-1">
      <svg
        viewBox={`0 0 ${q.size} ${q.size}`}
        width={size}
        height={size}
        role="img"
        aria-label={`QR code: ${value}`}
        shapeRendering="crispEdges"
        className="rounded-sm bg-paper text-ink"
      >
        <path d={q.d} fill="currentColor" />
      </svg>
      {caption && <figcaption className="max-w-[8rem] text-center text-caption leading-tight text-ink-muted">{caption}</figcaption>}
    </figure>
  );
}
