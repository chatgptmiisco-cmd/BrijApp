import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useContentList } from '@/core/content/content-service';
import { CONTENT_KINDS, KIND_META, pickLocalized, type ContentKind } from '@/core/content/content-types';
import { useTheme } from '@/theme/ThemeProvider';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebLink } from '@/web/ui/WebLink';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { WebTable } from '@/web/ui/WebTable';
import { ContentEditScreen } from './ContentManager';

/**
 * Web presentation of the developer content manager (development and staging builds only; the routes keep their production
 * redirect). These tools are English only by design. The data hooks and the save / delete paths are the ones the phone screens use.
 */

function isKind(value: unknown): value is ContentKind {
  return typeof value === 'string' && (CONTENT_KINDS as readonly string[]).includes(value);
}

export function ContentHomeWebScreen() {
  const { colors } = useTheme();
  return (
    <WebPage maxWidth={1040}>
      <WebPageHead kicker="Developer tool" title="Content manager" lead="Add your own stories, places, groups, events, NGOs and campaigns. They are kept in this browser only, and sample items are marked as sample until you edit them." />
      <View style={styles.grid}>
        {CONTENT_KINDS.map((k) => (
          <WebLink
            key={k}
            href={`/settings/content-list?kind=${k}`}
            style={({ hovered, focused }) => [
              styles.kindCard,
              { backgroundColor: hovered ? colors.primarySoft : colors.card, borderColor: colors.separator },
              focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
            ]}
          >
            <AppText display variant="title" color="heading">{KIND_META[k].plural}</AppText>
            <AppText variant="small" color="textSecondary">{`Add or edit ${KIND_META[k].plural.toLowerCase()}`}</AppText>
          </WebLink>
        ))}
      </View>
    </WebPage>
  );
}

export function ContentListWebScreen() {
  const router = useRouter();
  const { language } = useTheme();
  const { kind: raw } = useLocalSearchParams<{ kind?: string }>();
  const kind: ContentKind = isKind(raw) ? raw : 'story';
  const meta = KIND_META[kind];
  const { items, loaded } = useContentList(kind);
  const edit = (id?: string) => router.push({ pathname: '/settings/content-edit', params: id ? { kind, id } : { kind } } as never);
  return (
    <WebPage maxWidth={1040}>
      <WebPageHead
        kicker="Content manager"
        title={meta.plural}
        actions={<WebButton icon={Plus} label={`Add ${meta.label.toLowerCase()}`} onPress={() => edit()} />}
      />
      {loaded && items.length === 0 ? (
        <WebEmpty icon={Plus} title="Nothing here yet" body={`Add the first ${meta.label.toLowerCase()} to see it listed.`} actionLabel={`Add ${meta.label.toLowerCase()}`} onAction={() => edit()} />
      ) : (
        <WebTable
          rows={items}
          rowKey={(r) => r.id}
          columns={[
            { key: 'title', header: 'Title', flex: 3, render: (r) => <AppText weight="semibold" numberOfLines={2}>{pickLocalized(r.data, meta.titleBase, language) || r.id}</AppText> },
            { key: 'source', header: 'Source', flex: 1, render: (r) => <AppText variant="small" color="textSecondary">{r.sample ? 'Sample' : 'Added by you'}</AppText> },
            { key: 'edit', header: '', flex: 1, render: (r) => <WebButton kind="quiet" label="Edit" onPress={() => edit(r.id)} /> },
          ]}
        />
      )}
    </WebPage>
  );
}

/** The edit form keeps its phone implementation (validation, save and delete are closed to presentation changes) in a readable centred column. */
export function ContentEditWebScreen(): ReactNode {
  return (
    <View style={styles.editFrame}>
      <ContentEditScreen />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  kindCard: { flexBasis: 280, flexGrow: 1, borderWidth: 1, borderRadius: 24, padding: 24, gap: 6, minHeight: 120, justifyContent: 'center' },
  editFrame: { flex: 1, width: '100%', maxWidth: 820, alignSelf: 'center' },
});

