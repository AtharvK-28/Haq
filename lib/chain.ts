// Tamper-evident record: every saved entry carries sha256(prevHash + its own fields).
// Changing, deleting or reordering any past entry breaks every hash after it.
// Pure TypeScript SHA-256 so the same check runs on the server, in the browser and in tests.

import type { Entry } from './types';

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 2 ** 32));
  view.setUint32(padded.length - 4, bitLen >>> 0);

  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
}

export const GENESIS = '0'.repeat(64);

/** Only the facts of an entry are hashed; the audio link is attached later and is not. */
export function entryHash(e: Entry, prevHash: string): string {
  const facts: unknown[] = [
    e.id, e.workerId, e.contractorId, e.kind, e.date, e.site ?? '', e.agreed, e.paid,
    e.transcript, e.createdAt, e.voids ?? '',
  ];
  // Newer facts are sealed only when present, so entries saved before they existed still verify.
  const extra = Object.fromEntries(
    Object.entries({
      advance: e.advance, half: e.half, overtime: e.overtime, hours: e.hours, amount: e.amount, dueDate: e.dueDate, promiseId: e.promiseId,
      photoHash: e.photoHash, ref: e.ref, bank: e.bank, bankRef: e.bankRef, rate: e.rate, plannedDays: e.plannedDays,
      stage: e.stage, office: e.office, label: e.label, withdraw: e.withdraw,
      pieceQty: e.pieceQty, pieceUnit: e.pieceUnit, pieceRate: e.pieceRate, geo: e.geo,
      lump: e.lump, theka: e.theka, thekaDone: e.thekaDone,
    }).filter(([, v]) => v !== undefined),
  );
  if (Object.keys(extra).length) facts.push(extra);
  return sha256(`${prevHash}|${JSON.stringify(facts)}`);
}

/** Append an entry to a worker's chain (entries in saved order). */
export function sealEntry(e: Entry, chain: Entry[]): Entry {
  const prevHash = chain.length ? chain[chain.length - 1].hash ?? GENESIS : GENESIS;
  return { ...e, prevHash, hash: entryHash(e, prevHash) };
}

export function sealAll(entries: Entry[]): Entry[] {
  const out: Entry[] = [];
  for (const e of entries) out.push(sealEntry(e, out));
  return out;
}

export interface ChainCheck {
  ok: boolean;
  count: number;
  /** Id of the first entry whose hash no longer matches. */
  brokenAt?: string;
  /** Short human code from the latest hash, e.g. "MH-3F9A-21C0". */
  code: string;
}

export function shortCode(hash: string): string {
  const h = hash.slice(0, 8).toUpperCase();
  return `MH-${h.slice(0, 4)}-${h.slice(4)}`;
}

export function verifyChain(entries: Entry[]): ChainCheck {
  let prev = GENESIS;
  for (const e of entries) {
    if (e.prevHash !== prev || e.hash !== entryHash(e, prev)) {
      return { ok: false, count: entries.length, brokenAt: e.id, code: shortCode(e.hash ?? GENESIS) };
    }
    prev = e.hash;
  }
  return { ok: true, count: entries.length, code: shortCode(prev) };
}
