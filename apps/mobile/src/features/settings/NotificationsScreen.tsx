import { useFocusEffect, useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Toggle } from '@/components/Toggle';
import type { PushEnableResult, PushState } from '@/core/push/push-logic';
import { pushService } from '@/core/push/push-runtime';
import { useIdentityStore } from '@/stores/identity-store';

/** Settings > Notifications: the one place push is turned on (asks the OS for permission) or off. */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const signedIn = useIdentityStore((s) => s.kind) === 'account';
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Exclude<PushEnableResult, 'ok'> | null>(null);

  const reload = useCallback(async () => {
    setState(await pushService.state(ownerId, signedIn));
  }, [ownerId, signedIn]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const change = async (next: boolean) => {
    if (!ownerId) return;
    setBusy(true);
    setProblem(null);
    try {
      if (next) {
        const result = await pushService.enable(ownerId, signedIn);
        if (result !== 'ok') setProblem(result);
      } else {
        await pushService.disable(ownerId);
      }
    } finally {
      await reload();
      setBusy(false);
    }
  };

  const on = state === 'on';
  const message: string | null =
    state === 'denied' || problem === 'denied' ? t('notifications.errDenied')
    : state === 'unavailable' || problem === 'unavailable' ? t('notifications.errUnavailable')
    : problem === 'network' ? t('notifications.errNetwork')
    : null;

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('notifications.title')} />
      <AppText color="textSecondary">{t('notifications.intro')}</AppText>

      {state === 'signed-out' ? (
        <View style={styles.block}>
          <AppText variant="small" color="textSecondary">{t('notifications.signedOut')}</AppText>
          <PrimaryButton label={t('notifications.logIn')} onPress={() => router.push('/login' as never)} />
        </View>
      ) : (
        <View style={styles.block}>
          <ListGroup>
            <ListRow
              icon={Bell}
              title={t('notifications.toggle')}
              subtitle={t(on ? 'notifications.stateOn' : 'notifications.stateOff')}
              trailing={
                <Toggle
                  value={on}
                  disabled={busy || state === null || state === 'unavailable'}
                  onValueChange={(next) => void change(next)}
                  accessibilityLabel={t('privacy.toggleLabel', { name: t('notifications.toggle'), state: t(on ? 'privacy.on' : 'privacy.off') })}
                />
              }
            />
          </ListGroup>
        </View>
      )}

      {message ? (
        <View style={styles.block}>
          <AppText variant="small" color="error" accessibilityLiveRegion="polite">{message}</AppText>
          {state === 'denied' || problem === 'denied' ? (
            <SecondaryButton label={t('presence.openSettings')} onPress={() => void Linking.openSettings()} size="sm" />
          ) : null}
        </View>
      ) : null}

      <AppText variant="small" color="textSecondary" style={styles.note}>{t('notifications.privacyNote')}</AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: spacing.lg, gap: spacing.md },
  note: { marginTop: spacing.lg },
});
