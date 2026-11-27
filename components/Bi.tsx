/** Bilingual label: Devanagari primary, Roman below or beside it. */
export function Bi({ deva, roman, inline = false, className = '' }: { deva: string; roman: string; inline?: boolean; className?: string }) {
  if (inline) {
    return (
      <span className={className}>
        <span lang="hi">{deva}</span>
        <span lang="en" className="text-muted"> · {roman}</span>
      </span>
    );
  }
  return (
    <span className={`flex flex-col ${className}`}>
      <span lang="hi">{deva}</span>
      <span lang="en" className="text-caption text-muted">
        {roman}
      </span>
    </span>
  );
}
