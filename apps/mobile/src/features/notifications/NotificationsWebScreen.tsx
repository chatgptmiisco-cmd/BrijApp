import { useFocusEffect, useRouter } from 'expo-router';
import { Bell, BellRing, ChevronLeft } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { AppText } from '@/components/AppText';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { SkeletonLoader } from '@/components/Progress';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebListDetail } from '@/web/ui/WebListDetail';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { clearNotifications, listNotifications, markNotificationRead, type InboxNotification } from './notifications-sql';

const log = createLogger('notifications-inbox-web');

function Row({ item, intl, isToday, selected, onPress }: { item: InboxNotification; intl: string; isToday: boolean; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const when = new Intl.DateTimeFormat(intl, isToday ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' }).format(new Date(item.receivedAt));
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={`${item.read ? '' : `${t('web.settings.inboxUnread')}. `}${item.title}. ${when}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.row,
        { backgroundColor: selected ? colors.primarySoft : hovered ? colors.surface : colors.card, borderColor: selected ? colors.primary : colors.separator },
        { transitionProperty: 'background-color, border-color', transitionDuration: '140ms' } as never,
        focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: item.read ? colors.surface : colors.primarySoft }]}>
        {item.read ? <Bell size={20} color={colors.textSecondary} /> : <BellRing size={20} color={colors.primary} />}
      </View>
      <View style={styles.flex}>
        <View style={styles.rowHead}>
          <AppText variant="body" weight={item.read ? 'medium' : 'bold'} numberOfLines={1} style={styles.flex}>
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
      {!item.read ? <View accessible={false} style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
    </WebPressable>
  );
}

/** /notifications: the inbox as a list beside a reading pane. Reads and clears the same local log as the phone screen. */
export function NotificationsWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, colors } = useTheme();
  const { isMobile, isTablet, height } = useBreakpoint();
  const intl = intlLocaleFor(language);
  const [items, setItems] = useState<InboxNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const reload = useCallback(async () => {
    setFailed(false);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setOwnerId(owner.id);
      setToday(localDateOf(Date.now(), deviceTimeZone()));
      setItems(await listNotifications(db, owner.id));
    } catch (error) {
      log.warn('could not read notifications', error);
      setFailed(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const select = async (item: InboxNotification) => {
    setSelectedId(item.id);
    if (!ownerId || item.read) return;
    setItems((prev) => prev?.map((x) => (x.id === item.id ? { ...x, read: true } : x)) ?? prev);
    try {
      const { db } = await getDatabase();
      await markNotificationRead(db, ownerId, item.id);
    } catch (error) {
      log.warn('could not mark notification read', error);
    }
  };

  const openRelated = (item: InboxNotification) => {
    if (!item.route) return;
    try {
      router.push(item.route as never);
    } catch {
      /* not a reachable path right now; the click is simply not followed */
    }
  };

  const clearAll = async () => {
    setConfirmClear(false);
    if (!ownerId) return;
    setItems([]);
    setSelectedId(null);
    try {
      const { db } = await getDatabase();
      await clearNotifications(db, ownerId);
    } catch (error) {
      log.warn('could not clear notifications', error);
      void reload();
    }
  };

  const all = items ?? [];
  const isTodayItem = (n: InboxNotification) => today !== null && localDateOf(Date.parse(n.receivedAt), deviceTimeZone()) === today;
  const todays = all.filter(isTodayItem);
  const earlier = all.filter((n) => !isTodayItem(n));
  const unread = all.filter((n) => !n.read).length;
  const selected = all.find((n) => n.id === selectedId) ?? null;

  const group = (label: string, list: InboxNotification[], isToday: boolean) =>
    list.length === 0 ? null : (
      <View key={label} style={styles.group}>
        <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(1.4) }}>
          {label.toUpperCase()}
        </AppText>
        {list.map((n) => (
          <Row key={n.id} item={n} intl={intl} isToday={isToday} selected={n.id === selectedId} onPress={() => void select(n)} />
        ))}
      </View>
    );

  const list = (
    <View accessibilityLabel={t('web.settings.inboxList')} style={styles.list}>
      {group(t('notifications.today'), todays, true)}
      {group(t('notifications.earlier'), earlier, false)}
    </View>
  );

  const detail = selected ? (
    <Panel padding={28} style={styles.detail}>
      {isMobile ? <WebButton kind="quiet" icon={ChevronLeft} label={t('web.settings.inboxBack')} onPress={() => setSelectedId(null)} /> : null}
      <View style={[styles.detailIcon, { backgroundColor: colors.primarySoft }]}>
        <Bell size={26} color={colors.primary} />
      </View>
      <AppText display variant="headline" color="heading" role="heading" aria-level={2} style={styles.detailTitle}>
        {selected.title}
      </AppText>
      <AppText variant="small" color="textSecondary">
        {new Intl.DateTimeFormat(intl, { dateStyle: 'full', timeStyle: 'short' }).format(new Date(selected.receivedAt))}
      </AppText>
      {selected.body ? <AppText variant="bodyLarge">{selected.body}</AppText> : null}
      {selected.route ? (
        <View style={styles.detailActions}>
          <WebButton label={t('web.settings.inboxOpenRelated')} onPress={() => openRelated(selected)} />
        </View>
      ) : null}
    </Panel>
  ) : (
    <Panel padding={40} style={styles.pick}>
      <Bell size={32} color={colors.textSecondary} />
      <AppText display variant="title" color="heading" align="center">
        {t('web.settings.inboxSelect')}
      </AppText>
      <AppText color="textSecondary" align="center">
        {t('web.settings.inboxSelectBody')}
      </AppText>
    </Panel>
  );

  let content;
  if (failed) {
    content = <WebEmpty icon={Bell} title={t('web.settings.inboxErrTitle')} body={t('web.settings.inboxErrBody')} actionLabel={t('common.retry')} onAction={() => void reload()} />;
  } else if (items === null) {
    content = (
      <View accessibilityLabel={t('web.settings.inboxLoading')} accessibilityLiveRegion="polite" style={styles.list}>
        {[0, 1, 2, 3].map((i) => (
          <SkeletonLoader key={i} height={78} borderRadius={18} />
        ))}
      </View>
    );
  } else if (items.length === 0) {
    content = <WebEmpty icon={Bell} title={t('notifications.emptyTitle')} body={t('notifications.emptyBody')} />;
  } else {
    content = (
      <WebListDetail list={list} detail={detail} showDetail={selected !== null} listWidth={isTablet ? 300 : 400} {...(isMobile ? {} : { fixedHeight: Math.max(460, height - 330) })} />
    );
  }

  return (
    <WebPage maxWidth={1160} contentStyle={styles.page}>
      <Reveal style={styles.head}>
        <View style={styles.headTexts}>
          <AppText variant="caption" weight="bold" color="primary" style={{ letterSpacing: track(2) }}>
            {t('web.settings.inboxKicker').toUpperCase()}
          </AppText>
          <AppText display variant="headline" color="heading" role="heading" aria-level={1} style={isMobile ? styles.titleSmall : styles.title}>
            {t('notifications.title')}
          </AppText>
          <AppText variant="bodyLarge" color="textSecondary" serif>
            {t('web.settings.inboxLead')}
          </AppText>
        </View>
        {items && items.length > 0 ? (
          <View style={styles.headActions}>
            {unread > 0 ? (
              <AppText variant="small" weight="bold" color="primary" accessibilityLiveRegion="polite">
                {t('web.settings.inboxUnreadCount', { count: unread })}
              </AppText>
            ) : null}
            <WebButton kind="quiet" label={t('notifications.clearAll')} onPress={() => setConfirmClear(true)} />
          </View>
        ) : null}
      </Reveal>
      {content}
      <AppText variant="small" color="textSecondary">
        {t('web.settings.inboxNote')}
      </AppText>
      <ConfirmationDialog
        visible={confirmClear}
        title={t('web.settings.inboxClearTitle')}
        message={t('web.settings.inboxClearBody')}
        destructive
        confirmLabel={t('notifications.clearAll')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => void clearAll()}
      />
    </WebPage>
  );
}

const styles = StyleSheet.create({
  page: { gap: 24 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  headTexts: { gap: 6, flexShrink: 1, maxWidth: 720 },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  title: { fontSize: 38, lineHeight: 50 },
  titleSmall: { fontSize: 30, lineHeight: 42 },
  flex: { flex: 1, minWidth: 0 },
  list: { gap: 18 },
  group: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, padding: 14, borderRadius: 18, borderWidth: 1 },
  rowIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  detail: { gap: 14 },
  detailIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  detailTitle: { fontSize: 30, lineHeight: 42 },
  detailActions: { flexDirection: 'row', marginTop: 8 },
  pick: { alignItems: 'center', gap: 12, minHeight: 320, justifyContent: 'center' },
});
