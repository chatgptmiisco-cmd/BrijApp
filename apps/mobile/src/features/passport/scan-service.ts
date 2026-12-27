import { randomUUID } from 'expo-crypto';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { registerScan, type ScanOutcome } from './qr';

const log = createLogger('qr-scan');

/** Phone and web QR check-in: validates, stores as pending, and never throws (a storage failure reads as 'invalid'). */
export async function handleScannedCode(raw: string): Promise<ScanOutcome> {
  try {
    const owner = await identityRepository.ensureActiveOwner();
    const { db } = await getDatabase();
    return await registerScan(db, owner.id, raw, { id: randomUUID(), now: new Date().toISOString() });
  } catch (error) {
    log.warn('could not save the scan', error);
    return 'invalid';
  }
}
