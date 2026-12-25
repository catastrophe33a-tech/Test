// Stands in for Cloudflare R2 inside a browser page. `store` keeps the bytes: a Map, or the browser's own storage.
import { sha256Hex } from '../public/js/password.js';

export function createR2(store) {
  return {
    async put(key, value, { sha256 } = {}) {
      const bytes = new Uint8Array(await new Response(value).arrayBuffer());
      if (sha256 && await sha256Hex(bytes) !== sha256) throw new Error('put: the SHA-256 checksum does not match');
      await store.set(key, bytes);
      return { key, size: bytes.length };
    },
    async get(key, { range } = {}) {
      const bytes = await store.get(key);
      if (!bytes) return null;
      const body = range ? bytes.slice(range.offset, range.offset + range.length) : bytes;
      return { key, size: bytes.length, body, arrayBuffer: async () => body.slice().buffer };
    },
    // R2 lists 1,000 at a time. The trial never holds that many backups, so one page is the whole list.
    async list({ prefix = '' } = {}) {
      const objects = [];
      for (const key of await store.keys()) {
        if (typeof key !== 'string' || !key.startsWith(prefix)) continue;
        objects.push({ key, size: (await store.get(key)).length, uploaded: null });
      }
      return { objects, truncated: false };
    },
    async delete(keys) {
      for (const key of [].concat(keys)) await store.delete(key);
    }
  };
}
