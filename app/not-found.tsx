import Link from 'next/link';
import { Mic } from 'lucide-react';
import { LogoMark } from '@/components/Logo';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <LogoMark size={56} />
      <h1 className="text-h1">
        <span lang="hi">यह पन्ना नहीं मिला</span>
      </h1>
      <p className="text-body text-muted">This page doesn’t exist. Your diary is safe. Go back to the call screen.</p>
      <Link href="/" className="press flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-body-lg font-semibold text-on-primary hover:bg-primary-hover">
        <Mic size={20} aria-hidden /> <span lang="hi">कॉल</span> · Call
      </Link>
    </div>
  );
}
