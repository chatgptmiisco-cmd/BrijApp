/**
 * Browser replacement for the part of the `expo-file-system` (SDK 58 object API) that Mera Brij uses: Paths, Directory and File with
 * exists / create / write / delete / size / uri / arrayBuffer / copy, plus File.downloadFileAsync. Metro aliases the package to this
 * file on web only (metro.config.js).
 *
 * Files are Blobs kept in memory for the synchronous calls the app makes (`exists`, `size`, `uri`) and written through to IndexedDB so
 * they survive a reload. `preload()` loads them at start (see src/web/init.web.ts). A File whose `uri` is a blob:/data:/http(s): address
 * is an EXTERNAL source: `copy()` into the store is asynchronous in a browser, so on web it returns a Promise (callers `await` it; on
 * a phone it returns nothing and the await is harmless).
 */

const DB_NAME = 'mera-brij-files';
const STORE = 'blobs';
const DOCUMENT = 'idb://document';
const CACHE = 'idb://cache';

const blobs = new Map<string, Blob>();
const dirs = new Set<string>([DOCUMENT, CACHE]);
const urls = new Map<string, string>();
const pending = new Map<string, Promise<void>>();
let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function persist(path: string, blob: Blob | null): Promise<void> {
  try {
    const d = await db();
    await new Promise<void>((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite');
      if (blob) tx.objectStore(STORE).put(blob, path);
      else tx.objectStore(STORE).delete(path);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // IndexedDB unavailable (private mode): the file lives for this tab only.
  }
}

let preloaded: Promise<void> | null = null;
/** Load every stored file into memory so the synchronous calls see them. Safe to call repeatedly. */
export function preload(): Promise<void> {
  preloaded ??= (async () => {
    try {
      const d = await db();
      await new Promise<void>((resolve, reject) => {
        const store = d.transaction(STORE, 'readonly').objectStore(STORE);
        const req = store.openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) return resolve();
          if (!blobs.has(String(cursor.key))) blobs.set(String(cursor.key), cursor.value as Blob);
          cursor.continue();
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      // nothing stored / unavailable
    }
  })();
  return preloaded;
}

const EXTERNAL = /^(blob:|data:|https?:|file:)/i;
const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', m4a: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', json: 'application/json', txt: 'text/plain' };

function join(parts: readonly unknown[]): { path: string; external: boolean } {
  const strs = parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri));
  if (strs.length === 1 && EXTERNAL.test(strs[0]!)) return { path: strs[0]!, external: true };
  const cleaned = strs.map((s, i) => (i === 0 ? s.replace(/\/+$/, '') : s.replace(/^\/+|\/+$/g, ''))).filter((s) => s.length > 0);
  return { path: cleaned.join('/'), external: false };
}

function release(path: string): void {
  const u = urls.get(path);
  if (u) URL.revokeObjectURL(u);
  urls.delete(path);
}

function store(path: string, blob: Blob): void {
  release(path);
  blobs.set(path, blob);
  pending.set(path, persist(path, blob).finally(() => pending.delete(path)));
}

export const Paths = { document: DOCUMENT, cache: CACHE };

export class Directory {
  readonly path: string;
  constructor(...parts: unknown[]) {
    this.path = join(parts).path;
  }
  get uri(): string {
    return this.path;
  }
  get exists(): boolean {
    return dirs.has(this.path);
  }
  create(_options?: { intermediates?: boolean; idempotent?: boolean; overwrite?: boolean }): void {
    // Create the whole chain, so every parent exists too.
    const segs = this.path.split('/');
    for (let i = 3; i <= segs.length; i++) dirs.add(segs.slice(0, i).join('/'));
    dirs.add(this.path);
  }
  delete(): void {
    const prefix = this.path + '/';
    for (const key of [...blobs.keys()]) {
      if (key.startsWith(prefix)) {
        release(key);
        blobs.delete(key);
        void persist(key, null);
      }
    }
    for (const d of [...dirs]) if (d === this.path || d.startsWith(prefix)) dirs.delete(d);
  }
}

export class File {
  readonly path: string;
  private readonly external: boolean;
  constructor(...parts: unknown[]) {
    const j = join(parts);
    this.path = j.path;
    this.external = j.external;
  }

  get uri(): string {
    if (this.external) return this.path;
    const blob = blobs.get(this.path);
    if (!blob) return this.path;
    let u = urls.get(this.path);
    if (!u) {
      u = URL.createObjectURL(blob);
      urls.set(this.path, u);
    }
    return u;
  }
  get exists(): boolean {
    return this.external ? true : blobs.has(this.path);
  }
  get size(): number {
    return blobs.get(this.path)?.size ?? 0;
  }
  create(_options?: { intermediates?: boolean; overwrite?: boolean }): void {
    if (!blobs.has(this.path)) store(this.path, new Blob([]));
  }
  write(content: string | Uint8Array): void {
    const ext = this.path.split('.').pop()?.toLowerCase() ?? '';
    store(this.path, new Blob([content as BlobPart], { type: MIME[ext] ?? 'application/octet-stream' }));
  }
  delete(): void {
    release(this.path);
    blobs.delete(this.path);
    void persist(this.path, null);
  }
  async arrayBuffer(): Promise<ArrayBuffer> {
    await pending.get(this.path);
    if (this.external) return (await fetch(this.path)).arrayBuffer();
    const blob = blobs.get(this.path);
    if (!blob) throw new Error('File does not exist');
    return blob.arrayBuffer();
  }
  async bytes(): Promise<Uint8Array> {
    return new Uint8Array(await this.arrayBuffer());
  }
  async text(): Promise<string> {
    return new TextDecoder().decode(await this.arrayBuffer());
  }
  /** Copy into `dest`. Asynchronous in a browser (the source may be a blob: or data: address): `await` it. */
  async copy(dest: File): Promise<void> {
    if (this.external) {
      const res = await fetch(this.path);
      if (!res.ok) throw new Error('Could not read the source file');
      store(dest.path, await res.blob());
    } else {
      const blob = blobs.get(this.path);
      if (!blob) throw new Error('File does not exist');
      store(dest.path, blob);
    }
    await pending.get(dest.path);
  }
  static async downloadFileAsync(url: string, dest: File): Promise<File> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Download failed (${res.status})`);
    store(dest.path, await res.blob());
    await pending.get(dest.path);
    return dest;
  }
}
