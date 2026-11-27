'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Loader2 } from 'lucide-react';

const MAX_SIDE = 1280;

/** Re-encode to JPEG on the phone: smaller, and drops location and other metadata from the camera. */
async function reencode(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', 0.82));
}

/** 📷 Add a photo of the site or the attendance register to an entry; its fingerprint is sealed. */
export function PhotoButton({ entryId }: { entryId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (ev) => {
          const file = ev.target.files?.[0];
          ev.target.value = '';
          if (!file) return;
          setBusy(true);
          setError(false);
          try {
            const form = new FormData();
            form.append('file', await reencode(file), 'photo.jpg');
            form.append('entryId', entryId);
            const res = await fetch('/api/photo', { method: 'POST', body: form });
            if (!res.ok) throw new Error(String(res.status));
            router.refresh();
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label="फ़ोटो जोड़िए · Add a photo as proof"
        title={error ? 'Could not add the photo. Try again.' : 'Add a photo as proof'}
        className={`no-print flex h-12 w-12 items-center justify-center rounded-full border ${error ? 'border-danger text-danger' : 'border-border text-muted'} hover:bg-surface-2 hover:text-primary`}
      >
        {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Camera size={18} aria-hidden />}
      </button>
    </>
  );
}
