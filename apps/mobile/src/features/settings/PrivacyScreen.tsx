import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Download, ShieldAlert, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { LoadingOverlay } from '@/components/BrijLoader';
import { Toggle } from '@/components/Toggle';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { useToast } from '@/components/Toast';
import { accountSession } from '@/core/auth/account-session';
import { isGranted, type ConsentPurpose } from '@/core/consent/consent';
import { identityRepository } from '@/core/identity/identity-repository';
import { deleteAllBhajanFiles } from '@/features/bhajan/bhajan-files';
import { deleteOwnerData, exportForSharing, exportOwnerData } from '@/core/privacy/local-data';
import { shareExportFile } from '@/core/privacy/export-file';
import { deleteAllPhotoFiles } from '@/features/yatra/photo-service';
import { getDatabase } from '@/core/storage/database';
import { useConsentStore } from '@/stores/consent-store';
import { useIdentityStore } from '@/stores/identity-store';
import { useYatraStore } from '@/stores/yatra-store';

/** Optional purposes the user can control today. More are added as their features are built. */
const CONTROLS: readonly { purpose: ConsentPurpose; title: string; body: string }[] = [
  { purpose: 'analytics', title: 'privacy.analyticsTitle', body: 'privacy.analyticsBody' },
  { purpose: 'marketing', title: 'privacy.marketingTitle', body: 'privacy.marketingBody' },
];

/**
 * Consent controls. Every choice is OFF by default, independent of the others, and withdrawing is
 * exactly as easy as granting. A choice is written to the append-only ledger before the switch
 * changes, so the UI never claims a state that was not saved.
 */
export function PrivacyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const consent = useConsentStore((s) => s.state);
  const setPurpose = useConsentStore((s) => s.setPurpose);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const [busy, setBusy] = useState<ConsentPurpose | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const exportData = async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const data = await exportOwnerData(db, owner.id, new Date().toISOString());
      // Preferred: a real file with EVERYTHING (all recorded points), shared through the system sheet.
      const stamp = new Date().toISOString().slice(0, 10);
      const full = JSON.stringify(data, null, 2);
      const result = await shareExportFile(full, `mera-brij-data-${stamp}.json`);
      if (result === 'failed') throw new Error('export failed');
      if (result === 'unavailable') {
        // This build has no file/sharing module: fall back to sharing text (large exports omit raw points).
        await Share.share({ title: 'mera-brij-data.json', message: exportForSharing(data).text });
      }
    } catch {
      toast.show(t('ui.dataExportFailed'), 'error');
    }
  };

  const deleteData = async () => {
    setConfirmDelete(false);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      if ((await deleteOwnerData(db, owner.id)) === 'OPEN_JOURNEY') {
        toast.show(t('ui.dataDeleteBlocked'), 'error');
        return;
      }
      deleteAllPhotoFiles(owner.id); // the photo files of the deleted owner
      deleteAllBhajanFiles(owner.id); // the recordings of the deleted owner
      // Everything keyed to the old owner is gone: clear in-memory copies and start a fresh guest.
      useYatraStore.getState().reset();
      await useIdentityStore.getState().hydrate();
      toast.show(t('ui.dataDeleted'));
    } catch {
      toast.show(t('privacy.saveError'), 'error');
    }
  };

  /** Permanently deletes the cloud account (self only), then clears what this phone holds for it. */
  const deleteAccountNow = async () => {
    setConfirmDeleteAccount(false);
    setDeletingAccount(true);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const r = await accountSession.deleteAccount();
      if (!r.ok) {
        toast.show(t(r.reason === 'journey-open' ? 'auth.logOutBlocked' : 'account.deleteFailed'), 'error');
        return;
      }
      try {
        const { db } = await getDatabase();
        await deleteOwnerData(db, owner.id);
        deleteAllPhotoFiles(owner.id);
        deleteAllBhajanFiles(owner.id);
        useYatraStore.getState().reset();
      } catch {
        // The account is already gone server-side; a leftover local cache is cleaned up at next sign-in.
      }
      await useIdentityStore.getState().hydrate();
      router.replace('/login' as never);
      toast.show(t('account.deleted'));
    } catch {
      toast.show(t('account.deleteFailed'), 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const change = async (purpose: ConsentPurpose, granted: boolean) => {
    setBusy(purpose);
    try {
      // (the Toggle itself gives the tap haptic)
      await setPurpose(purpose, granted, 'settings');
    } catch {
      toast.show(t('privacy.saveError'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('privacy.title')} />
      <AppText color="textSecondary">{t('privacy.subtitle')}</AppText>
      <View style={styles.list}>
        <ListGroup>
          {CONTROLS.map(({ purpose, title, body }) => {
            const granted = isGranted(consent, purpose);
            const name = t(title);
            return (
              <ListRow
                key={purpose}
                title={name}
                subtitle={t(body)}
                trailing={
                  <Toggle
                    value={granted}
                    disabled={busy === purpose}
                    onValueChange={(next) => void change(purpose, next)}
                    accessibilityLabel={t('privacy.toggleLabel', {
                      name,
                      state: t(granted ? 'privacy.on' : 'privacy.off'),
                    })}
                  />
                }
              />
            );
          })}
        </ListGroup>
      </View>
      <AppText variant="small" color="textSecondary">
        {t('privacy.withdrawNote')}
      </AppText>
      <AppText variant="small" color="textSecondary" style={styles.note}>
        {t('privacy.nothingCollected')}
      </AppText>

      <View style={styles.list}>
        <ListGroup title={t('ui.dataTitle')} footer={t('ui.dataExportHint')}>
          <ListRow icon={Download} title={t('ui.dataExport')} onPress={() => void exportData()} />
          <ListRow
            icon={Trash2}
            title={t('ui.dataDelete')}
            destructive
            onPress={() => setConfirmDelete(true)}
          />
        </ListGroup>
      </View>

      {signedIn ? (
        <View style={styles.list}>
          <ListGroup title={t('account.title')} footer={t('account.deleteHint')}>
            <ListRow
              icon={ShieldAlert}
              title={t('account.delete')}
              destructive
              onPress={() => setConfirmDeleteAccount(true)}
            />
          </ListGroup>
        </View>
      ) : null}

      <ConfirmationDialog
        visible={confirmDelete}
        title={t('ui.dataDeleteTitle')}
        message={t('ui.dataDeleteBody')}
        destructive
        confirmLabel={t('ui.dataDelete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void deleteData()}
      />
      <ConfirmationDialog
        visible={confirmDeleteAccount}
        title={t('account.deleteTitle')}
        message={t('account.deleteBody')}
        destructive
        confirmLabel={t('account.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDeleteAccount(false)}
        onConfirm={() => void deleteAccountNow()}
      />
      <LoadingOverlay visible={deletingAccount} label={t('account.deleting')} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, marginVertical: spacing.lg },
  note: { marginTop: spacing.sm },
});
