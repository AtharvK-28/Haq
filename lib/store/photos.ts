// Private photo storage (server only): data/photos/<sha256>.jpg, or memory when the disk can't be written.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { dataDir, storeMode } from './db';

const mem = globalThis as unknown as { __mhPhotos?: Map<string, Buffer> };

function photoDir(): string {
  return path.join(dataDir(), 'photos');
}

export async function storePhoto(hash: string, bytes: Buffer): Promise<void> {
  const name = `${hash}.jpg`;
  const keep = () => {
    mem.__mhPhotos ??= new Map();
    mem.__mhPhotos.set(name, bytes);
  };
  if (storeMode() === 'memory') return keep();
  try {
    await fs.mkdir(photoDir(), { recursive: true });
    await fs.writeFile(path.join(photoDir(), name), bytes);
  } catch {
    keep();
  }
}

export async function readPhoto(hash: string): Promise<Buffer | undefined> {
  const name = `${hash}.jpg`;
  return mem.__mhPhotos?.get(name) ?? (storeMode() === 'file' ? await fs.readFile(path.join(photoDir(), name)).catch(() => undefined) : undefined);
}
