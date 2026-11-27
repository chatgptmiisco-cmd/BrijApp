import { randomUUID } from 'expo-crypto';
import { ScanLine } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { StatusPill } from '@/components/StatusPill';
import { identityRepository } from '@/core/identity/identity-repository';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import { listScans, parseCheckinQr, saveScan, type QrScan } from './qr';

const log = createLogger('qr-scanner');
type Outcome = null | 'saved' | 'duplicate' | 'invalid';

/**
 * DEVELOPMENT PREVIEW of the Passport QR scanner. The camera opens only after the person taps (and only
 * then is camera permission asked). A recognised code is stored as "pending": the app cannot verify
 * signatures, expiry or place binding without the server verifier and partner keys, so it never calls
 * a scan a visit or proof of presence, and it never opens a link from a code.
 */
export function QrScannerPreview() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const cam = optionalModules.camera();
  const [scanning, setScanning] = useState(false);
  const [denied, setDenied] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [scans, setScans] = useState<QrScan[]>([]);
  const handled = useRef(false);

  const reload = useCallback(async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setScans(await listScans(db, owner.id, 10));
    } catch (error) {
      log.warn('could not read scans', error);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const rows = await listScans(db, owner.id, 10);
        if (!cancelled) setScans(rows);
      } catch (error) {
        log.warn('could not read scans', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const open = async () => {
    if (!cam) return;
    const permission = await cam.Camera.requestCameraPermissionsAsync().catch(() => null);
    if (!permission?.granted) {
      setDenied(true);
      return;
    }
    setDenied(false);
    setOutcome(null);
    handled.current = false;
    setScanning(true);
  };

  const onScanned = async (data: string) => {
    if (handled.current) return; // one scan per opening; the camera fires repeatedly
    handled.current = true;
    setScanning(false);
    const parsed = parseCheckinQr(data);
    if (!parsed.ok) {
      setOutcome('invalid');
      return;
    }
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const result = await saveScan(db, owner.id, {
        id: randomUUID(),
        placeCode: parsed.placeCode,
        token: parsed.token,
        scannedAt: new Date().toISOString(),
      });
      setOutcome(result === 'SAVED' ? 'saved' : 'duplicate');
      await reload();
    } catch (error) {
      log.warn('could not save the scan', error);
      setOutcome('invalid');
    }
  };

  const CameraView = cam?.CameraView;

  return (
    <View style={styles.wrap}>
      <StatusPill label={t('ui.devPreviewBanner')} tone="warning" />
      <AppText color="textSecondary">{t('ui.qrExplain')}</AppText>

      {!cam || !CameraView ? (
        <AppText color="textSecondary">{t('ui.qrUnavailable')}</AppText>
      ) : scanning ? (
        <>
          <View style={[styles.camera, { backgroundColor: colors.primarySoft }]}>
            <CameraView
              style={styles.fill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={(r) => void onScanned(r.data)}
            />
          </View>
          <SecondaryButton label={t('common.cancel')} onPress={() => setScanning(false)} />
        </>
      ) : (
        <PrimaryButton label={t('ui.qrScan')} icon={<ScanLine size={20} color={colors.onPrimary} />} onPress={() => void open()} />
      )}

      {denied ? <AppText color="textSecondary">{t('ui.qrCameraDenied')}</AppText> : null}
      {outcome === 'saved' ? (
        <View style={[styles.result, { backgroundColor: colors.card }]} accessibilityLiveRegion="polite">
          <AppText variant="bodyLarge" weight="bold">
            {t('ui.qrPendingTitle')}
          </AppText>
          <AppText color="textSecondary">{t('ui.qrPendingBody')}</AppText>
        </View>
      ) : null}
      {outcome === 'duplicate' ? <AppText color="textSecondary">{t('ui.qrDuplicate')}</AppText> : null}
      {outcome === 'invalid' ? <AppText color="error">{t('ui.qrInvalid')}</AppText> : null}

      {scans.length > 0 ? (
        <>
          <AppText variant="bodyLarge" weight="bold" accessibilityRole="header">
            {t('ui.qrScansTitle')}
          </AppText>
          {scans.map((s) => (
            <AppText key={s.id} variant="small" color="textSecondary">
              {`${new Date(s.scannedAt).toLocaleString()} · ${s.placeCode} · ${t('ui.qrStatusPending')}`}
            </AppText>
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  camera: { height: 320, borderRadius: radius.xl, overflow: 'hidden' },
  fill: { flex: 1 },
  result: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
});
