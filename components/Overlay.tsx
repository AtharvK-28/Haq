'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Renders a sheet or dialog at the end of <body>. Inside an animated card (a CSS transform), a
 * "fixed" element is placed relative to the card instead of the screen, so sheets must live outside.
 */
export function Overlay({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(children, document.body) : null;
}
