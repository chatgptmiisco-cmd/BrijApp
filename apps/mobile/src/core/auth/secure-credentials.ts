import * as SecureStore from 'expo-secure-store';

/**
 * Platform-backed storage for credentials and keys (Keychain on iOS, Keystore-encrypted prefs on
 * Android). Session tokens, refresh tokens and any local database key belong here, never in
 * SQLite, AsyncStorage or React state (spec §7.4).
 *
 * Values are namespaced per OWNER (guest id or account id) so one profile's credentials can never
 * be read while another is active (AUTH-07, INT-16).
 */

export type CredentialName = 'session' | 'db-key';

export class CredentialError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CredentialError';
  }
}

const OWNER_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
/** iOS Keychain guidance: keep values small. Fail loudly rather than storing something partial. */
const MAX_VALUE_BYTES = 2048;

const OPTIONS: SecureStore.SecureStoreOptions = {
  // Readable after first unlock so a background recording can still reach its session while the
  // screen is locked; THIS_DEVICE_ONLY keeps it out of device-to-device migration and backups.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

function keyFor(ownerId: string, name: CredentialName): string {
  if (!OWNER_ID_PATTERN.test(ownerId)) {
    throw new CredentialError('Invalid owner id for credential storage');
  }
  // SecureStore keys may contain only alphanumerics, ".", "-" and "_".
  return `mb.${ownerId}.${name}`;
}

function byteLength(value: string): number {
  // UTF-8 size without TextEncoder dependency
  let bytes = 0;
  for (const ch of value) {
    const cp = ch.codePointAt(0) ?? 0;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

export const credentialStore = {
  isAvailable: (): Promise<boolean> => SecureStore.isAvailableAsync(),

  async get(ownerId: string, name: CredentialName): Promise<string | null> {
    return SecureStore.getItemAsync(keyFor(ownerId, name), OPTIONS);
  },

  async set(ownerId: string, name: CredentialName, value: string): Promise<void> {
    if (byteLength(value) > MAX_VALUE_BYTES) {
      throw new CredentialError(`Credential exceeds ${MAX_VALUE_BYTES} bytes`);
    }
    await SecureStore.setItemAsync(keyFor(ownerId, name), value, OPTIONS);
  },

  async remove(ownerId: string, name: CredentialName): Promise<void> {
    await SecureStore.deleteItemAsync(keyFor(ownerId, name), OPTIONS);
  },

  /** Removes every credential of an owner (logout, account switch, deletion). */
  async removeAll(ownerId: string): Promise<void> {
    const names: CredentialName[] = ['session', 'db-key'];
    await Promise.all(names.map((n) => SecureStore.deleteItemAsync(keyFor(ownerId, n), OPTIONS)));
  },
};
