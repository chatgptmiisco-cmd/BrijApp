import { Image } from 'expo-image';
import { Check, ImageOff, RotateCcw } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/Buttons';
import { BrijSpinner } from '@/components/BrijLoader';
import { EmptyState } from '@/components/States';
import { PressableScale } from '@/components/PressableScale';
import { SectionHeader } from '@/components/SectionHeader';
import { useToast } from '@/components/Toast';
import { haptic } from '@/core/haptics';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { iconsInCategory, type AppIconCategory, type AppIconId } from './app-icon-catalog';
import { appIconSupported, changeAppIcon, readActiveAppIcon } from './app-icon-service';
import { DEFAULT_ICON_THUMB, ICON_THUMBS } from './app-icon-thumbs';
import { FollowCard } from './FollowCard';
import { iconFollow, useIconFollow } from './follow-runtime';

const COLUMNS = 3;
const GAP = spacing.md;
/** The superellipse the home screen draws is close to a 22.4 % rounded square. */
const CORNER = 0.224;
const CATEGORIES: readonly AppIconCategory[] = ['signature', 'festival'];

/** Profile > Settings > Appearance > App icon: pick the icon shown on the phone's home screen. */
export function AppIconScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const entering = useEntering();
  const { width } = useWindowDimensions();
  const [supported] = useState(appIconSupported);
  // The OS is the source of truth: re-read after every change made here, and whenever Follow Brij reports activity (it may have
  // changed the icon at launch, on return to the foreground, or because of the switch).
  const [active, setActive] = useState<AppIconId | null>(readActiveAppIcon);
  const follow = useIconFollow();
  useEffect(() => iconFollow.subscribe(() => setActive(readActiveAppIcon())), []);
  const [pending, setPending] = useState<AppIconId | 'default' | null>(null);

  const tileSize = Math.floor(
    (Math.min(width, 640) - screenPadding * 2 - GAP * (COLUMNS - 1)) / COLUMNS,
  );
  const nameOf = useCallback(
    (id: AppIconId | null) => (id ? t(`appIcon.names.${id}`) : t('appIcon.defaultName')),
    [t],
  );

  const apply = useCallback(
    async (next: AppIconId | null) => {
      if (pending || next === active) return;
      setPending(next ?? 'default');
      const result = await changeAppIcon(next);
      setPending(null);
      if (result.ok) {
        setActive(readActiveAppIcon());
        haptic.success();
        // A choice made here always wins: it stops Follow Brij so the icon is never changed back behind the person's back.
        const wasFollowing = follow.follow;
        void iconFollow.manualChoice();
        const key = next
          ? wasFollowing
            ? 'appIcon.changedFollowOff'
            : 'appIcon.changed'
          : wasFollowing
            ? 'appIcon.restoredFollowOff'
            : 'appIcon.restored';
        toast.show(t(key, { name: nameOf(result.active) }), 'success');
      } else {
        // The OS is the source of truth: re-read it so the screen never claims an icon that is not set.
        setActive(readActiveAppIcon());
        toast.show(
          t(result.reason === 'unsupported' ? 'appIcon.unsupportedShort' : 'appIcon.failed'),
          'error',
        );
      }
    },
    [active, follow.follow, nameOf, pending, t, toast],
  );

  return (
    <AppScreen edges={['top', 'bottom']} gap={spacing.xl}>
      <AppHeader title={t('appIcon.title')} />

      {!supported ? (
        <EmptyState
          icon={ImageOff}
          title={t('appIcon.unsupportedTitle')}
          body={t('appIcon.unsupportedBody')}
        />
      ) : (
        <>
          <Animated.View
            entering={entering(0)}
            style={[styles.hero, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={[styles.glow, { backgroundColor: colors.primarySoft }]} />
            <View style={[styles.heroIconWrap, { shadowColor: colors.primary }]}>
              <Image
                source={active ? ICON_THUMBS[active] : DEFAULT_ICON_THUMB}
                style={styles.heroIcon}
                contentFit="cover"
                transition={180}
                accessible={false}
              />
            </View>
            <AppText variant="caption" weight="semibold" color="textSecondary" align="center">
              {t('appIcon.current').toUpperCase()}
            </AppText>
            <AppText
              variant="title"
              display
              color="heading"
              align="center"
              accessibilityLiveRegion="polite"
            >
              {nameOf(active)}
            </AppText>
            <SecondaryButton
              size="sm"
              label={t('appIcon.restore')}
              icon={<RotateCcw size={16} color={colors.primary} strokeWidth={2.2} />}
              onPress={() => void apply(null)}
              disabled={active === null}
              loading={pending === 'default'}
              accessibilityHint={t('appIcon.restoreHint')}
              style={styles.restore}
            />
          </Animated.View>

          <Animated.View entering={entering(1)}>
            <FollowCard
              view={follow}
              nameOf={nameOf}
              onToggle={(on) => void iconFollow.setFollow(on)}
              onApplyPending={() => {
                void iconFollow.applyPending().then((ok) => {
                  if (ok) haptic.success();
                  else toast.show(t('appIcon.failed'), 'error');
                });
              }}
            />
          </Animated.View>

          {CATEGORIES.map((category, section) => (
            <Animated.View key={category} entering={entering(section + 2)}>
              <SectionHeader
                title={t(`appIcon.${category}`)}
                subtitle={t(`appIcon.${category}Hint`)}
              />
              <View style={styles.grid}>
                {iconsInCategory(category).map((icon) => {
                  const selected = icon.id === active;
                  const busy = pending === icon.id;
                  const name = nameOf(icon.id);
                  return (
                    <PressableScale
                      key={icon.id}
                      onPress={() => void apply(icon.id)}
                      disabled={pending !== null}
                      accessibilityRole="radio"
                      accessibilityLabel={name}
                      accessibilityHint={t('appIcon.tileHint')}
                      accessibilityState={{ selected, busy, disabled: pending !== null && !busy }}
                      style={[styles.tile, { width: tileSize }]}
                    >
                      <View
                        style={[
                          styles.thumbFrame,
                          {
                            width: tileSize,
                            height: tileSize,
                            borderRadius: tileSize * CORNER + 4,
                            borderColor: selected ? colors.primary : 'transparent',
                          },
                        ]}
                      >
                        <Image
                          source={ICON_THUMBS[icon.id]}
                          style={{
                            width: tileSize - 8,
                            height: tileSize - 8,
                            borderRadius: (tileSize - 8) * CORNER,
                          }}
                          contentFit="cover"
                          recyclingKey={icon.id}
                          accessible={false}
                        />
                        {busy ? (
                          <View style={[styles.busy, { borderRadius: (tileSize - 8) * CORNER }]}>
                            <BrijSpinner color="#FFFFFF" />
                          </View>
                        ) : null}
                        {selected ? (
                          <View
                            style={[
                              styles.check,
                              { backgroundColor: colors.primary, borderColor: colors.card },
                            ]}
                          >
                            <Check size={13} color={colors.onPrimary} strokeWidth={3} />
                          </View>
                        ) : null}
                      </View>
                      <AppText
                        variant="caption"
                        weight={selected ? 'semibold' : 'medium'}
                        color={selected ? 'primary' : 'text'}
                        align="center"
                        numberOfLines={2}
                      >
                        {name}
                      </AppText>
                    </PressableScale>
                  );
                })}
              </View>
            </Animated.View>
          ))}

          <AppText variant="caption" color="textSecondary" align="center">
            {t(Platform.OS === 'ios' ? 'appIcon.noteIos' : 'appIcon.noteAndroid')}
          </AppText>
        </>
      )}
    </AppScreen>
  );
}

const HERO_ICON = 112;

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    top: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.7,
  },
  heroIconWrap: {
    marginBottom: spacing.sm,
    borderRadius: HERO_ICON * CORNER,
    shadowOpacity: 0.35,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  heroIcon: { width: HERO_ICON, height: HERO_ICON, borderRadius: HERO_ICON * CORNER },
  restore: { marginTop: spacing.sm, alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, rowGap: spacing.lg },
  tile: { gap: spacing.xs, alignItems: 'center' },
  thumbFrame: { alignItems: 'center', justifyContent: 'center', borderWidth: 2.5 },
  busy: {
    ...(StyleSheet.absoluteFill as object),
    margin: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  check: {
    position: 'absolute',
    right: -4,
    top: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
