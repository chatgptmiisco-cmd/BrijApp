import { useFocusEffect, useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { elevation, radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { GhostButton } from '@/components/Buttons';
import { EmptyState } from '@/components/States';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { clearNotifications, listNotifications, markNotificationRead, type InboxNotification } from './notifications-sql';

const log = createLogger('notifications-inbox');

function NotificationRow({
  item,
  intl,
  isToday,
  onPress,
}: {
  item: InboxNotification;
  intl: string;
  isToday: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const when = isToday
    ? new Intl.DateTimeFormat(intl, { hour: 'numeric', minute: '2-digit' }).format(new Date(item.receivedAt))
    : new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'short' }).format(new Date(item.receivedAt));
  return (
    <PressableScale
      onPress={onPress}
      style={[
        styles.row,
        { backgroundColor: item.read ? colors.card : colors.primarySoft },
        item.read ? elevation.card : null,
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.surface }]}>
        <Bell size={20} color={colors.primary} strokeWidth={2} />
      </View>
      <View style={styles.rowText}>
        <View style={styles.rowHead}>
          <AppText variant="subtitle" display weight="bold" numberOfLines={1} style={styles.grow}>
            {item.title}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {when}
          </AppText>
        </View>
        {item.body ? (
          <AppText variant="small" color="textSecondary" numberOfLines={2}>
            {item.body}
          </AppText>
        ) : null}
      </View>
      {!item.read ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
    </PressableScale>
  );
}

/**
 * The notifications inbox, opened from the bell on Home. Lists what `local_notifications` holds
 * (see push/PushBridge, which logs every push delivered or tapped); an honest empty state shows
 * until there is something real to list.
 */
export function NotificationsInboxScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const intl = intlLocaleFor(language);
  const [items, setItems] = useState<InboxNotification[] | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setOwnerId(owner.id);
      setToday(localDateOf(Date.now(), deviceTimeZone()));
      setItems(await listNotifications(db, owner.id));
    } catch (error) {
      log.warn('could not read notifications', error);
      setItems([]);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const open = async (item: InboxNotification) => {
    if (!ownerId) return;
    if (!item.read) {
      setItems((prev) => prev?.map((x) => (x.id === item.id ? { ...x, read: true } : x)) ?? prev);
      try {
        const { db } = await getDatabase();
        await markNotificationRead(db, ownerId, item.id);
      } catch (error) {
        log.warn('could not mark notification read', error);
      }
    }
    if (item.route) {
      try {
        router.push(item.route as never);
      } catch {
        /* not a reachable path right now; the tap is simply not followed */
      }
    }
  };

  const clearAll = async () => {
    if (!ownerId) return;
    setItems([]);
    try {
      const { db } = await getDatabase();
      await clearNotifications(db, ownerId);
    } catch (error) {
      log.warn('could not clear notifications', error);
      void reload();
    }
  };

  const todays = today === null ? [] : (items ?? []).filter((n) => localDateOf(Date.parse(n.receivedAt), deviceTimeZone()) === today);
  const earlier = today === null ? (items ?? []) : (items ?? []).filter((n) => localDateOf(Date.parse(n.receivedAt), deviceTimeZone()) !== today);

  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader
        title={t('notifications.title')}
        trailing={items && items.length > 0 ? <GhostButton label={t('notifications.clearAll')} onPress={() => void clearAll()} /> : null}
      />
      {items === null ? null : items.length === 0 ? (
        <EmptyState icon={Bell} title={t('notifications.emptyTitle')} body={t('notifications.emptyBody')} />
      ) : (
        <>
          {todays.length > 0 ? (
            <>
              <AppText variant="caption" weight="bold" color="textSecondary" style={styles.label}>
                {t('notifications.today')}
              </AppText>
              {todays.map((n) => (
                <NotificationRow key={n.id} item={n} intl={intl} isToday onPress={() => void open(n)} />
              ))}
            </>
          ) : null}
          {earlier.length > 0 ? (
            <>
              <AppText variant="caption" weight="bold" color="textSecondary" style={styles.label}>
                {t('notifications.earlier')}
              </AppText>
              {earlier.map((n) => (
                <NotificationRow key={n.id} item={n} intl={intl} isToday={false} onPress={() => void open(n)} />
              ))}
            </>
          ) : null}
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  label: { textTransform: 'uppercase', letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, borderRadius: radius.xl, padding: spacing.md },
  rowIcon: { width: 42, height: 42, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: spacing.xxs },
  rowHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  grow: { flex: 1 },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: spacing.xs },
});
