'use client';

import { useState } from 'react';
import { Download, ImageIcon, Share2, X } from 'lucide-react';
import type { Lang } from '@/lib/types';
import { qrModules } from '@/lib/qr';

export interface CardData {
  name: string;
  bricks: Array<{ date: string; unpaid: number }>;
  owed: number;
  code: string;
  /** The /verify link for the QR code. */
  url?: string;
}

const W = 1080;
const H = 1350;
const PER_ROW = 10;

const TEXT: Record<Lang, { app: string; title: string; period: string; days: string; owed: string; paid: string; sealed: string; own: string; target: string; scan: string }> = {
  hi: { app: 'मज़दूरी हिसाब', title: 'मेहनत की दीवार', period: 'पिछले 12 महीने', days: 'दिन काम', owed: 'अभी भी बाकी', paid: 'सब चुकता', sealed: 'हर एंट्री सील', own: 'आवाज़ से दर्ज, अपना रिकॉर्ड', target: '90 दिन', scan: 'स्कैन करके जाँचें' },
  mr: { app: 'मजुरी हिशोब', title: 'कष्टाची भिंत', period: 'मागचे 12 महिने', days: 'दिवस काम', owed: 'अजूनही बाकी', paid: 'सगळं चुकतं', sealed: 'प्रत्येक नोंद सील', own: 'आवाजात नोंदलेलं, स्वतःचं रेकॉर्ड', target: '90 दिवस', scan: 'स्कॅन करून तपासा' },
  en: { app: 'Mazdoori Hisaab', title: 'My wall of work', period: 'Last 12 months', days: 'days of work', owed: 'still owed', paid: 'all paid', sealed: 'every entry sealed', own: 'Recorded by voice, my own record', target: '90 days', scan: 'Scan to verify' },
};

function inr(n: number): string {
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n))}`;
}

/** The design tokens, read from the page so the card matches the app (no colours hard-coded). */
function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { bg: v('--bg'), surface: v('--surface'), text: v('--text'), muted: v('--text-muted'), primary: v('--primary'), primaryDark: v('--primary-hover'), onPrimary: v('--on-primary'), accent: v('--accent'), danger: v('--danger'), mortar: v('--surface-2') };
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function draw(d: CardData, lang: Lang): Promise<Blob> {
  await document.fonts?.ready;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  const k = tokens();
  const t = TEXT[lang];
  const font = (size: number, weight = 700) => `${weight} ${size}px Mukta, 'Noto Sans Devanagari', system-ui, sans-serif`;

  // Page and brick-coloured header
  ctx.fillStyle = k.bg;
  ctx.fillRect(0, 0, W, H);
  const head = ctx.createLinearGradient(0, 0, W, 360);
  head.addColorStop(0, k.primary);
  head.addColorStop(1, k.primaryDark);
  ctx.fillStyle = head;
  ctx.fillRect(0, 0, W, 360);
  ctx.fillStyle = k.onPrimary;
  ctx.font = font(36, 600);
  ctx.fillText(t.app.toUpperCase(), 72, 96);
  const textW = d.url ? W - 72 - 72 - 232 - 32 : W - 144;
  ctx.font = font(96, 800);
  ctx.fillText(d.name, 72, 220, textW);
  ctx.font = font(40, 500);
  ctx.fillText(`${t.title} · ${t.period}`, 72, 290, textW);

  // QR to /verify, top right: dark modules on a light tile so any phone can scan it
  if (d.url) {
    const m = qrModules(d.url);
    const tile = 232;
    const tx = W - 72 - tile;
    const ty = 48;
    ctx.fillStyle = k.surface;
    rounded(ctx, tx, ty, tile, tile, 16);
    ctx.fill();
    const cell = Math.floor((tile - 24) / m.length);
    const off = (tile - cell * m.length) / 2;
    ctx.fillStyle = k.text;
    m.forEach((row, r) => row.forEach((dark, c) => dark && ctx.fillRect(tx + off + c * cell, ty + off + r * cell, cell, cell)));
    ctx.fillStyle = k.onPrimary;
    ctx.font = font(26, 600);
    ctx.textAlign = 'center';
    ctx.fillText(t.scan, tx + tile / 2, ty + tile + 38);
    ctx.textAlign = 'left';
  }

  // The wall: running bond, oldest at the bottom
  const area = { x: 72, y: 410, w: W - 144, h: 560 };
  ctx.fillStyle = k.mortar;
  rounded(ctx, area.x, area.y, area.w, area.h, 24);
  ctx.fill();
  const rows = Math.max(Math.ceil(d.bricks.length / PER_ROW), 10);
  const gap = 6;
  const bw = (area.w - 32 - gap * PER_ROW) / (PER_ROW + 0.5);
  const bh = Math.min(40, (area.h - 32 - gap * (rows - 1)) / rows);
  const bottom = area.y + area.h - 16 - bh;
  d.bricks.forEach((b, i) => {
    const row = Math.floor(i / PER_ROW);
    const col = i % PER_ROW;
    const x = area.x + 16 + (row % 2 ? bw / 2 : 0) + col * (bw + gap);
    const y = bottom - row * (bh + gap);
    rounded(ctx, x, y, bw, bh, 6);
    if (b.unpaid > 0) {
      ctx.fillStyle = k.surface;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = k.danger;
      ctx.stroke();
    } else {
      ctx.fillStyle = col % 3 === 1 ? k.primaryDark : k.primary;
      ctx.fill();
    }
  });
  // The welfare-board line at 90 bricks
  const lineY = bottom - 9 * (bh + gap) + bh + gap / 2 - (bh + gap);
  ctx.setLineDash([16, 12]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = k.accent;
  ctx.beginPath();
  ctx.moveTo(area.x, lineY);
  ctx.lineTo(area.x + area.w, lineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = font(30, 800);
  const label = t.target;
  const lw = ctx.measureText(label).width + 32;
  ctx.fillStyle = k.accent;
  rounded(ctx, area.x + area.w - lw - 16, lineY - 24, lw, 48, 24);
  ctx.fill();
  ctx.fillStyle = k.text;
  ctx.fillText(label, area.x + area.w - lw, lineY + 11);

  // The numbers
  ctx.fillStyle = k.text;
  ctx.font = font(120, 800);
  ctx.fillText(String(d.bricks.length), 72, 1130);
  const dw = ctx.measureText(String(d.bricks.length)).width;
  ctx.font = font(44, 500);
  ctx.fillStyle = k.muted;
  ctx.fillText(t.days, 72 + dw + 20, 1130);
  ctx.textAlign = 'right';
  ctx.font = font(72, 800);
  ctx.fillStyle = d.owed > 0 ? k.danger : k.primary;
  ctx.fillText(d.owed > 0 ? inr(d.owed) : t.paid, W - 72, 1118);
  if (d.owed > 0) {
    ctx.font = font(36, 500);
    ctx.fillStyle = k.muted;
    ctx.fillText(t.owed, W - 72, 1166);
  }
  ctx.textAlign = 'left';

  // Proof
  ctx.fillStyle = k.mortar;
  ctx.fillRect(0, H - 150, W, 150);
  ctx.fillStyle = k.text;
  ctx.font = font(36, 700);
  ctx.fillText(`${d.code} · ${t.sealed}`, 72, H - 88);
  ctx.font = font(30, 500);
  ctx.fillStyle = k.muted;
  ctx.fillText(t.own, 72, H - 42);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('png failed'))), 'image/png'));
}

/** "Hisaab card": one image of the wall, the balance and the verification code, shared by the worker. */
export function HisaabCard({ data, lang }: { data: CardData; lang: Lang }) {
  const [img, setImg] = useState<{ url: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState(false);
  const file = () => (img ? new File([img.blob], `hisaab-${data.name.toLowerCase()}.png`, { type: 'image/png' }) : null);

  const open = async () => {
    setBusy(true);
    try {
      const blob = await draw(data, lang);
      setImg({ url: URL.createObjectURL(blob), blob });
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    const f = file();
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (f && nav.canShare?.({ files: [f] })) {
      await navigator.share({ files: [f], title: TEXT[lang].title }).catch(() => undefined);
      return;
    }
    download();
  };
  const download = () => {
    if (!img) return;
    const a = document.createElement('a');
    a.href = img.url;
    a.download = `hisaab-${data.name.toLowerCase()}.png`;
    a.click();
  };

  return (
    <div className="no-print flex flex-col gap-3">
      {!img ? (
        <button
          type="button"
          onClick={() => void open()}
          disabled={busy}
          className="press flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60"
        >
          <ImageIcon size={18} aria-hidden /> <span lang="hi">हिसाब कार्ड बनाइए</span> <span className="text-caption font-normal opacity-90">· Make a hisaab card</span>
        </button>
      ) : (
        <div className="rise flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-card sm:flex-row sm:items-end">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.url} alt={`${TEXT[lang].title}: ${data.bricks.length} ${TEXT[lang].days}`} className="w-full max-w-[280px] rounded-lg shadow-lift" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void share()} className="press flex min-h-12 items-center gap-2 rounded-full bg-success px-5 font-semibold text-on-primary hover:brightness-95">
              <Share2 size={18} aria-hidden /> <span lang="hi">भेजिए</span> · Share
            </button>
            <button type="button" onClick={download} className="press flex min-h-12 items-center gap-2 rounded-full bg-surface-2 px-5 font-semibold hover:text-primary">
              <Download size={18} aria-hidden /> Download
            </button>
            <button type="button" onClick={() => setImg(null)} aria-label="Close the card" className="press flex h-12 w-12 items-center justify-center rounded-full text-muted hover:bg-surface-2">
              <X size={18} aria-hidden />
            </button>
            <p className="w-full text-caption text-muted">No phone number on the card. Only you share it.</p>
          </div>
        </div>
      )}
    </div>
  );
}
