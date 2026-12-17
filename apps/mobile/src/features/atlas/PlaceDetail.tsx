import { track } from '@/core/analytics/analytics-runtime';
import { Image } from 'expo-image';
import { MapPin } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { useTheme } from '@/theme/ThemeProvider';
import { usePlaceDetail } from './atlas-hooks';
import { GROUP_COLORS } from './map-icons';
import { categoryLabel, displayName, groupLabel, isMapped, nameIsMachine, precisionNote } from './search';
import { str, verificationLabel } from './strings';
import { commonsImageUrl, pickText, stripCitations } from './text';
import type { AtlasDetail, AtlasGroup, AtlasItem, AtlasPlace, PlacePhoto } from './types';

function fmtDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

function Heading({ children }: { children: string }) {
  return <AppText variant="subtitle" weight="semibold" accessibilityRole="header" style={styles.h}>{children}</AppText>;
}

function Chips({ items }: { items: readonly string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.chipRow}>
      {items.map((x) => (
        <View key={x} style={[styles.chip, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="small" color="primary">{x}</AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * Dynamic place detail: a section is rendered only when the database holds meaningful data for it.
 * Machine-written Hindi/Gujarati text and AI scripture readings are labelled; nothing is invented.
 */
export function PlaceDetail({ detail, groups, onOpenPlace, onShowOnMap }: { detail: AtlasDetail; groups: readonly AtlasGroup[]; onOpenPlace?: (p: AtlasItem) => void; onShowOnMap?: (p: AtlasPlace) => void }) {
  const { colors, language } = useTheme();
  const { place: p, evidence: cites, near } = detail;
  const [allEvidence, setAllEvidence] = useState(false);
  const group = groups.find((g) => g.id === p.g);
  const prec = precisionNote(p, language === 'hi' ? 'hi' : 'en');

  const sections = useMemo(() => {
    const out: { key: 'short' | 'spiritual' | 'historical'; label: string; text: string; machine: boolean }[] = [];
    for (const [key, label] of [['short', str('about', language)], ['spiritual', str('spiritual', language)], ['historical', str('history', language)]] as const) {
      const picked = pickText(p.pf?.[key], language);
      if (picked) out.push({ key, label, text: picked.text, machine: picked.lang !== 'en' });
    }
    return out;
  }, [p, language]);

  const names = useMemo(() => {
    const shown = displayName(p, language);
    return [...new Set([p.n.en, p.n.hi, p.n.gu, p.n.raw, ...(p.alt ?? [])].filter((x): x is string => !!x && x !== shown))];
  }, [p, language]);

  const en = p.en;
  const mentions: [string, readonly string[] | undefined][] = [
    [str('deities', language), en?.deities], [str('saints', language), en?.saints], [str('leelas', language), en?.leelas], [str('festivals', language), en?.festivals], [str('traditions', language), p.tr],
  ];
  const hasMentions = mentions.some(([, v]) => v && v.length > 0);
  const hasMachineText = sections.some((s) => s.machine) || nameIsMachine(p, language);
  const empty = sections.length === 0 && !hasMentions && !p.sc?.length && !p.vis && !p.ph?.length;
  const evidenceShown = allEvidence ? cites : cites.slice(0, 3);

  return (
    <View style={styles.wrap}>
      <View style={styles.pillRow}>
        {group ? (
          <View style={[styles.catPill, { backgroundColor: GROUP_COLORS[p.g] ?? colors.primary }]}>
            <AppText variant="small" weight="semibold" style={styles.catText}>{groupLabel(group, language)}</AppText>
          </View>
        ) : null}
        <StatusPill label={verificationLabel(p.vl, language)} tone={p.vl === 'field_verified' ? 'success' : 'neutral'} />
        {p.tier === 'restricted' ? <StatusPill label={str('restricted', language)} tone="warning" /> : null}
      </View>

      {names.length > 0 ? <AppText variant="small" color="textSecondary">{str('names', language)}: {names.join(' · ')}</AppText> : null}
      <AppText variant="small" color="textSecondary">{categoryLabel(p.cat)}</AppText>

      {p.ph && p.ph.length > 0 ? (
        <View style={styles.block}>
          {p.ph.map((ph) => <PhotoCard key={ph.a} photo={ph} label={displayName(p, language)} />)}
        </View>
      ) : null}

      <Heading>{str('where', language)}</Heading>
      {[p.set, p.di, p.st].some(Boolean) ? <AppText variant="small">{str('area', language)}: {[p.set, p.di, p.st].filter(Boolean).join(', ')}</AppText> : null}
      <AppText variant="small" color="textSecondary">{prec.text}</AppText>
      {p.note ? <AppText variant="small" color="textSecondary">{p.note}</AppText> : null}
      {isMapped(p) && onShowOnMap ? (
        <PressableScale onPress={() => onShowOnMap(p)} style={[styles.linkBtn, { borderColor: colors.primary }]} accessibilityRole="button" accessibilityLabel={str('openMapPos', language)}>
          <MapPin size={16} color={colors.primary} />
          <AppText variant="small" weight="semibold" color="primary">{str('openMapPos', language)}</AppText>
        </PressableScale>
      ) : null}

      {sections.map((s) => (
        <View key={s.key} style={styles.block}>
          {s.key === 'short' ? null : <Heading>{s.label}</Heading>}
          <AppText variant="body">{stripCitations(s.text)}</AppText>
        </View>
      ))}

      {p.vis ? (
        <View style={styles.block}>
          <Heading>{str('timings', language)}</Heading>
          {p.vis.t.map((x, i) => <AppText key={i} variant="small">{x}</AppText>)}
          <AppText variant="caption" color="textSecondary">
            {`${p.vis.site ?? ''} · ${p.vis.on ?? ''}${p.vis.st === 'official_moderate' ? ' (official by self-description)' : ''}. ${str('timingsNote', language)}`}
            {p.vis.ph ? ` ${p.vis.ph}` : ''}
          </AppText>
        </View>
      ) : null}

      {hasMentions ? (
        <View style={styles.block}>
          <Heading>{str('mentions', language)}</Heading>
          {mentions.map(([label, v]) => (v && v.length > 0 ? (
            <View key={label} style={styles.mention}>
              <AppText variant="small" weight="semibold">{label}</AppText>
              <Chips items={v.slice(0, 12)} />
            </View>
          ) : null))}
        </View>
      ) : null}

      {p.sc && p.sc.length > 0 ? (
        <View style={styles.block}>
          <Heading>{str('scripture', language)}</Heading>
          {p.sc.slice(0, 8).map((r, i) => (
            <AppText key={i} variant="small">
              {`${r.w}${r.d ? `, ${r.d}` : ''}${r.ch ? ` ${r.ch}` : ''}${r.l ? ` — ${r.l}` : ''} (${r.k === 'explicit_in_text' ? str('explicit', language) : str('later', language)})`}
            </AppText>
          ))}
          <AppText variant="caption" color="textSecondary">{str('scriptureNote', language)}</AppText>
        </View>
      ) : null}

      {near.dest.length > 0 ? (
        <View style={styles.block}>
          <Heading>{str('nearby', language)}</Heading>
          {near.dest.map((x) => <NearRow key={x.id} place={x} meters={x.d ?? 0} onOpen={onOpenPlace} />)}
        </View>
      ) : null}
      {near.fac.length > 0 ? (
        <View style={styles.block}>
          <Heading>{str('facilitiesNearby', language)}</Heading>
          {near.fac.map((x) => <NearRow key={x.id} place={x} meters={x.d ?? 0} onOpen={onOpenPlace} />)}
        </View>
      ) : null}

      {cites.length > 0 ? (
        <View style={styles.block}>
          <Heading>{str('sources', language)}</Heading>
          {evidenceShown.map(({ id, claim, source }) => (
            <View key={id} style={styles.evidence}>
              <AppText variant="caption" weight="semibold">{source}</AppText>
              <AppText variant="caption" color="textSecondary">{claim.c.replace(/_/g, ' ')} · {id}</AppText>
              <AppText variant="small">{claim.t}</AppText>
              {claim.n ? <AppText variant="caption" color="textSecondary">{str('conflict', language)}: {claim.n}</AppText> : null}
            </View>
          ))}
          {cites.length > 3 ? (
            <AppText variant="small" color="primary" weight="semibold" onPress={() => setAllEvidence((v) => !v)} accessibilityRole="button">
              {allEvidence ? str('showLess', language) : `${str('showAll', language)} (${cites.length})`}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {empty ? <AppText variant="small" color="textSecondary">{str('noInfo', language)}</AppText> : null}
      {hasMachineText ? <AppText variant="caption" color="textSecondary">{str('machine', language)}</AppText> : null}
      <AppText variant="caption" color="textSecondary">{str('review', language)}</AppText>
    </View>
  );
}

/**
 * One licensed photograph. Loading, slow connections and broken URLs never affect the rest of the screen:
 * a placeholder shows while loading, a plain notice replaces the picture on failure (with a retry), and the
 * credit and source link always stay visible.
 */
function PhotoCard({ photo: ph, label }: { photo: PlacePhoto; label: string }) {
  const { colors, language } = useTheme();
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  return (
    <View style={styles.photo}>
      <View style={[styles.img, { backgroundColor: colors.primarySoft }]}>
        {state !== 'failed' ? (
          <Image
            key={attempt}
            source={{ uri: commonsImageUrl(ph.f) }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="disk"
            transition={200}
            accessibilityLabel={label}
            onLoad={() => setState('ok')}
            onError={() => setState('failed')}
          />
        ) : (
          <View style={styles.imgNotice}>
            <AppText variant="small" color="textSecondary" align="center">{str('photoFailed', language)}</AppText>
            <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={() => { setState('loading'); setAttempt((n) => n + 1); }}>{str('retry', language)}</AppText>
          </View>
        )}
        {state === 'loading' ? (
          <View style={styles.imgNotice} pointerEvents="none">
            <AppText variant="caption" color="textSecondary">{str('photoLoading', language)}</AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="caption" color="textSecondary">{ph.at ?? `${ph.cr ?? ''} ${ph.li ?? ''}`.trim()}</AppText>
      {ph.u ? <AppText variant="caption" color="primary" accessibilityRole="link" onPress={() => void Linking.openURL(ph.u!).catch(() => undefined)}>{str('opensPage', language)}</AppText> : null}
    </View>
  );
}

function NearRow({ place, meters, onOpen }: { place: AtlasItem; meters: number; onOpen?: (p: AtlasItem) => void }) {
  const { colors, language } = useTheme();
  return (
    <PressableScale onPress={() => onOpen?.(place)} style={[styles.near, { borderColor: colors.separator, backgroundColor: colors.card }]} accessibilityRole="button" accessibilityLabel={displayName(place, language)}>
      <View style={[styles.dot, { backgroundColor: GROUP_COLORS[place.g] ?? colors.primary }]} />
      <AppText variant="small" style={styles.nearName} numberOfLines={1}>{displayName(place, language)}</AppText>
      <AppText variant="small" color="primary" weight="semibold">{fmtDistance(meters)}</AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, paddingBottom: spacing.xl },
  notice: { gap: spacing.sm, paddingVertical: spacing.lg },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  catPill: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  catText: { color: '#FFFFFF' },
  h: { marginTop: spacing.md },
  block: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  mention: { gap: spacing.xs },
  photo: { gap: spacing.xs },
  img: { width: '100%', height: 200, borderRadius: radius.lg, overflow: 'hidden' },
  imgNotice: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.md },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 44 },
  evidence: { gap: 2, marginBottom: spacing.xs },
  near: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: spacing.md, minHeight: 48 },
  nearName: { flex: 1 },
  dot: { width: 12, height: 12, borderRadius: 6 },
});

/** Loads one place on demand (when it is opened) and shows loading / error states instead of the record until it arrives. */
export function PlaceDetailLoader({ id, groups, onOpenPlace, onShowOnMap }: { id: string; groups: readonly AtlasGroup[]; onOpenPlace?: (p: AtlasItem) => void; onShowOnMap?: (p: AtlasPlace) => void }) {
  const { language } = useTheme();
  const { detail, status, retry } = usePlaceDetail(id);
  if (status === 'loading') return <AppText variant="small" color="textSecondary" style={styles.notice}>{str('loading', language)}</AppText>;
  if (!detail) {
    return (
      <View style={styles.notice}>
        <AppText variant="small" color="textSecondary">{str('loadFailed', language)}</AppText>
        <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={retry}>{str('retry', language)}</AppText>
      </View>
    );
  }
  return <TrackedPlace id={id} town={detail.place.set ?? undefined} detail={detail} groups={groups} onOpenPlace={onOpenPlace} onShowOnMap={onShowOnMap} />;
}

function TrackedPlace({ id, town, detail, groups, onOpenPlace, onShowOnMap }: { id: string; town?: string; detail: AtlasDetail; groups: readonly AtlasGroup[]; onOpenPlace?: (p: AtlasItem) => void; onShowOnMap?: (p: AtlasPlace) => void }) {
  useEffect(() => {
    track('place_view', { place_id: id, ...(town ? { town } : {}) });
  }, [id, town]);
  return <PlaceDetail key={id} detail={detail} groups={groups} onOpenPlace={onOpenPlace} onShowOnMap={onShowOnMap} />;
}
