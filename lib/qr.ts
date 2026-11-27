// QR codes for the printed papers and the hisaab card: scan one and /verify opens with the code filled in. Pure.

import qrcode from 'qrcode-generator';

/** The QR modules for `text` (error correction M: still reads with a crease or a smudge). */
export function qrModules(text: string): boolean[][] {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}

/** One SVG path for the dark modules, with a quiet zone of `margin` modules around it. */
export function qrPath(text: string, margin = 4): { size: number; d: string } {
  const m = qrModules(text);
  const parts: string[] = [];
  m.forEach((row, r) => {
    for (let c = 0; c < row.length; ) {
      if (!row[c]) {
        c++;
        continue;
      }
      let run = 1;
      while (row[c + run]) run++;
      parts.push(`M${c + margin} ${r + margin}h${run}v1h-${run}z`);
      c += run;
    }
  });
  return { size: m.length + margin * 2, d: parts.join('') };
}
