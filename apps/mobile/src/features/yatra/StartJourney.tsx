import { track } from '@/core/analytics/analytics-runtime';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Footprints, LocateFixed, MapPinOff, ShieldAlert } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PermissionCard } from '@/components/PermissionCard';
import { useToast } from '@/components/Toast';
import { decideNextStep, type PermissionStep } from '@/core/location/permission-flow';
import { useYatraStore } from '@/stores/yatra-store';
import { readPermissionSnapshot, yatraRecorder } from './yatra-recorder';

/**
 * Drives the contextual permission steps and then starts the journey. Foreground and background are
 * asked in separate steps, each preceded by a plain explanation; declining the background step
 * degrades to "record while the app is open" instead of blocking (spec §7.2).
 */
export function useStartJourney(journeyName: string, onForegroundOnly: (v: boolean) => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const router = useRouter();
  const refresh = useYatraStore((s) => s.refresh);
  const [step, setStep] = useState<PermissionStep | null>(null);
  const [starting, setStarting] = useState(false);
  const choices = useRef({ backgroundDeclined: false, approximateAccepted: false });

  const launch = async (mode: 'background' | 'foreground-only') => {
    setStarting(true);
    try {
      // Android 13+ hides the recording notification unless this is granted. Recording does not
      // depend on it: a refusal simply means the user will not see the notification.
      if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(
          () => undefined,
        );
      }
      onForegroundOnly(mode === 'foreground-only');
      const result = await yatraRecorder.start({
        name: journeyName.trim() || t('yatra.defaultName'),
        routeRef: null,
        background: mode === 'background',
      });
      if (result.ok) track('yatra_start');
      if (!result.ok) {
        toast.show(
          t(result.reason === 'ALREADY_ACTIVE' ? 'yatra.alreadyActive' : 'yatra.startFailed'),
          'error',
        );
      }
      await refresh();
    } finally {
      setStarting(false);
    }
  };

  const evaluate = async () => {
    const snapshot = await readPermissionSnapshot();
    const next = decideNextStep(snapshot, choices.current);
    if (next.kind === 'ready') {
      setStep(null);
      await launch(next.mode);
    } else {
      setStep(next);
    }
  };

  const begin = () => {
    choices.current = { backgroundDeclined: false, approximateAccepted: false };
    void evaluate();
  };

  const close = () => setStep(null);

  const modal = (() => {
    if (!step) return null;
    switch (step.kind) {
      case 'enable-services':
        return (
          <PermissionCard
            visible
            icon={MapPinOff}
            title={t('yatra.permEnableTitle')}
            body={t('yatra.permEnableBody')}
            primaryLabel={t('common.retry')}
            onPrimary={() => void evaluate()}
            secondaryLabel={t('common.cancel')}
            onSecondary={close}
          />
        );
      case 'request-foreground':
        return (
          <PermissionCard
            visible
            icon={LocateFixed}
            title={t('yatra.permFgTitle')}
            body={t('yatra.permFgBody')}
            primaryLabel={t('yatra.permAllow')}
            onPrimary={() => void Location.requestForegroundPermissionsAsync().then(evaluate)}
            secondaryLabel={t('yatra.permNotNow')}
            onSecondary={close}
          />
        );
      case 'foreground-blocked':
        return (
          <PermissionCard
            visible
            icon={MapPinOff}
            title={t('yatra.permBlockedTitle')}
            body={t('yatra.permBlockedBody')}
            primaryLabel={step.canOpenSettings ? t('yatra.permOpenSettings') : t('yatra.permAllow')}
            onPrimary={() =>
              step.canOpenSettings
                ? void Linking.openSettings()
                : void Location.requestForegroundPermissionsAsync().then(evaluate)
            }
            secondaryLabel={t('yatra.manualCta')}
            onSecondary={() => {
              close();
              router.push('/journey/manual');
            }}
          />
        );
      case 'approximate-warning':
        return (
          <PermissionCard
            visible
            icon={ShieldAlert}
            title={t('yatra.permApproxTitle')}
            body={t('yatra.permApproxBody')}
            primaryLabel={t('yatra.permApproxContinue')}
            onPrimary={() => {
              choices.current.approximateAccepted = true;
              void evaluate();
            }}
            secondaryLabel={t('yatra.permOpenSettings')}
            onSecondary={() => void Linking.openSettings()}
          />
        );
      case 'request-background':
        return (
          <PermissionCard
            visible
            icon={Footprints}
            title={t('yatra.permBgTitle')}
            body={t('yatra.permBgBody')}
            primaryLabel={t('yatra.permAllow')}
            onPrimary={() => void Location.requestBackgroundPermissionsAsync().then(evaluate)}
            secondaryLabel={t('yatra.permNotNow')}
            onSecondary={() => {
              choices.current.backgroundDeclined = true;
              void evaluate();
            }}
            note={t('yatra.foregroundOnlyNote')}
          />
        );
      case 'ready':
        return null;
    }
  })();

  return { begin, modal, starting };
}
