import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PUBLIC_ROOT = new URL('../public/', import.meta.url);
const cache = new Map();

export function assetHash(file) {
  let h = cache.get(file);
  if (!h) {
    h = createHash('sha256').update(readFileSync(new URL(file, PUBLIC_ROOT))).digest('hex').slice(0, 10);
    cache.set(file, h);
  }
  return h;
}

export function assetUrl(file, rel = '') {
  return `${rel}${file}?v=${assetHash(file)}`;
}
