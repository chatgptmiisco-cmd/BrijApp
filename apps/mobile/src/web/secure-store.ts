/**
 * Browser replacement for `expo-secure-store` (Metro aliases the package to this file on web only; see metro.config.js).
 *
 * A browser has no Keychain. This keeps the same async API and gives the best protection a web page can:
 * values are AES-GCM encrypted with a NON-EXTRACTABLE key that lives in IndexedDB, and only the ciphertext is written to
 * localStorage. So a copy of the profile folder or of localStorage alone does not reveal a token. It does NOT protect against
 * script running inside this page (XSS), which can ask the browser to decrypt; the app's Content-Security-Policy and having no
 * third-party scripts are the defence there. Where WebCrypto or IndexedDB is missing (very old browsers, some private modes)
 * `isAvailableAsync()` is false and reads return null, so the app simply asks the person to sign in again.
 */

export const AFTER_FIRST_UNLOCK = 0;
export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 1;
export const ALWAYS = 2;
export const WHEN_PASSCODE_SET_THIS_DEVICE_ONLY = 3;
export const ALWAYS_THIS_DEVICE_ONLY = 4;
export const WHEN_UNLOCKED = 5;
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 6;

export interface SecureStoreOptions {
  keychainService?: string;
  keychainAccessible?: number;
  requireAuthentication?: boolean;
  authenticationPrompt?: string;
}

const DB_NAME = 'mera-brij-secure';
const STORE = 'keys';
const KEY_ID = 'aes-gcm-v1';
const PREFIX = 'mb.secure.';

function supported(): boolean {
  return typeof indexedDB !== 'undefined' && typeof crypto !== 'undefined' && !!crypto.subtle && typeof localStorage !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idb<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let keyPromise: Promise<CryptoKey> | null = null;

function getKey(): Promise<CryptoKey> {
  keyPromise ??= (async () => {
    const db = await openDb();
    const existing = await idb<CryptoKey | undefined>(db, 'readonly', (s) => s.get(KEY_ID));
    if (existing) return existing;
    const fresh = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await idb(db, 'readwrite', (s) => s.put(fresh, KEY_ID));
    return fresh;
  })().catch((e) => {
    keyPromise = null;
    throw e;
  });
  return keyPromise;
}

const toB64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
const fromB64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function isAvailableAsync(): Promise<boolean> {
  if (!supported()) return false;
  try {
    await getKey();
    return true;
  } catch {
    return false;
  }
}

export async function setItemAsync(key: string, value: string, _options?: SecureStoreOptions): Promise<void> {
  if (!supported()) throw new Error('Secure storage is not available in this browser');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getKey(), new TextEncoder().encode(value)));
  localStorage.setItem(PREFIX + key, `${toB64(iv)}.${toB64(cipher)}`);
}

export async function getItemAsync(key: string, _options?: SecureStoreOptions): Promise<string | null> {
  if (!supported()) return null;
  const raw = localStorage.getItem(PREFIX + key);
  if (!raw) return null;
  const [iv, cipher] = raw.split('.');
  if (!iv || !cipher) return null;
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, await getKey(), fromB64(cipher));
    return new TextDecoder().decode(plain);
  } catch {
    // Key lost (site data partly cleared) or value tampered with: treat as not signed in rather than crash.
    localStorage.removeItem(PREFIX + key);
    return null;
  }
}

export async function deleteItemAsync(key: string, _options?: SecureStoreOptions): Promise<void> {
  if (supported()) localStorage.removeItem(PREFIX + key);
}

/** Native-only features (biometric gate). */
export function canUseBiometricAuthentication(): boolean {
  return false;
}
