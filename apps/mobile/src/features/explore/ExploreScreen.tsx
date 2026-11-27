import { useRouter } from 'expo-router';
import { Headphones, Stamp } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { LargeTitle } from '@/components/AppHeader';
import { Art } from '@/components/art/Art';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { MODULE_META } from '@/features/modules/module-meta';
import { isPreviewModule } from '@/core/config/feature-flags';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { type ModuleId } from '@mera-braj/domain';

/**
 * Explore ("Brij Darshan"): the two modules that live here, as large illustrated cards. They stay
 * honestly labelled until built; no place catalogue or map is implied.
 */
function DiscoveryCard({
  module,
  art,
  icon: Icon,
  blurb,
  tone,
  index,
}: {
  module: Extract<ModuleId, 'shravan' | 'passport'>;
  art: 'flute' | 'templeArch';
  icon: typeof Headphones;
  blurb: string;
  tone: 'primarySoft' | 'accentSoft';
  index: number;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const enabled = useModuleEnabled(module);
  const enter = useEntering();
  const name = t(`modules.${module}.name`);

  return (
    <Animated.View entering={enter(index)}>
      <PressableScale
        onPress={() => router.push(MODULE_META[module].route)}
        feedback
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={enabled && isPreviewModule(module) ? `${name}. ${t('ui.previewTag')}` : name}
        accessibilityHint={blurb}
        style={[styles.card, { backgroundColor: colors[tone] }]}
      >
        <View pointerEvents="none" style={styles.art}>
          <Art name={art} width={196} />
        </View>
        <View style={[styles.iconWell, { backgroundColor: colors.card }]}>
          <Icon size={20} color={colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.text}>
          <AppText variant="title" numberOfLines={2}>
            {name}
          </AppText>
          <AppText variant="body" color="textSecondary">
            {blurb}
          </AppText>
          {enabled && isPreviewModule(module) ? <StatusPill label={t('ui.previewTag')} dot={false} /> : null}
        </View>
      </PressableScale>
    </Animated.View>
  );
}

export function ExploreScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen>
      <LargeTitle title={t('nav.explore')} subtitle={t('ui.exploreSubtitle')} />
      <View style={styles.list}>
        <DiscoveryCard
          module="shravan"
          art="flute"
          icon={Headphones}
          blurb={t('ui.shravanBlurb')}
          tone="primarySoft"
          index={0}
        />
        <DiscoveryCard
          module="passport"
          art="templeArch"
          icon={Stamp}
          blurb={t('ui.passportBlurb')}
          tone="accentSoft"
          index={1}
        />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
  card: {
    minHeight: 220,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    gap: spacing.lg,
  },
  art: { position: 'absolute', right: -20, top: -6, opacity: 0.9 },
  iconWell: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.sm, maxWidth: '82%' },
});
