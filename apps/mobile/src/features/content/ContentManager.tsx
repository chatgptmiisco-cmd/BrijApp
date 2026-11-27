import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton, DestructiveButton } from '@/components/Buttons';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { StatusPill } from '@/components/StatusPill';
import { Toggle } from '@/components/Toggle';
import { useToast } from '@/components/Toast';
import { useContentList } from '@/core/content/content-service';
import { deleteContent, listContent, saveContent } from '@/core/content/content-sql';
import {
  CONTENT_KINDS,
  KIND_META,
  pickLocalized,
  type ContentIssue,
  type ContentKind,
  type ContentValue,
} from '@/core/content/content-types';
import { getDatabase } from '@/core/storage/database';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * DEVELOPER CONTENT MANAGER (development builds). Lets the owner add, edit and delete stories, places,
 * communities, events, NGOs and campaigns. The content is saved on THIS phone only: other people's phones
 * will not see it until a server and a review workflow exist. English-only on purpose (it is a tool).
 */

const ISSUE_TEXT: Record<ContentIssue['code'], string> = {
  REQUIRED: 'This is required.',
  BAD_NUMBER: 'Enter a number.',
  OUT_OF_RANGE: 'This number is out of range.',
  BAD_DATE: 'Enter a real date as YYYY-MM-DD.',
  MISSING_REF: 'Choose an existing item.',
  TOO_LONG: 'This is too long.',
};

function isKind(value: unknown): value is ContentKind {
  return typeof value === 'string' && (CONTENT_KINDS as readonly string[]).includes(value);
}

function useKindParam(): ContentKind {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return isKind(kind) ? kind : 'story';
}

export function ContentHomeScreen() {
  const router = useRouter();
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title="Content manager" back />
      <AppText color="textSecondary">
        Add your own stories, places, groups, events, NGOs and campaigns. They are saved on this phone only, and
        sample items are marked as sample until you edit them.
      </AppText>
      <ListGroup>
        {CONTENT_KINDS.map((k) => (
          <ListRow
            key={k}
            title={KIND_META[k].plural}
            onPress={() => router.push({ pathname: '/settings/content-list', params: { kind: k } } as never)}
          />
        ))}
      </ListGroup>
    </AppScreen>
  );
}

export function ContentListScreen() {
  const router = useRouter();
  const { language } = useTheme();
  const kind = useKindParam();
  const meta = KIND_META[kind];
  const { items, loaded } = useContentList(kind);
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={meta.plural} back />
      <PrimaryButton
        label={`Add ${meta.label.toLowerCase()}`}
        onPress={() => router.push({ pathname: '/settings/content-edit', params: { kind } } as never)}
      />
      {loaded && items.length === 0 ? <AppText color="textSecondary">Nothing here yet.</AppText> : null}
      <ListGroup>
        {items.map((item) => (
          <ListRow
            key={item.id}
            title={pickLocalized(item.data, meta.titleBase, language) || item.id}
            subtitle={item.sample ? 'Sample' : 'Added by you'}
            onPress={() =>
              router.push({ pathname: '/settings/content-edit', params: { kind, id: item.id } } as never)
            }
          />
        ))}
      </ListGroup>
    </AppScreen>
  );
}

export function ContentEditScreen() {
  const router = useRouter();
  const toast = useToast();
  const { language } = useTheme();
  const kind = useKindParam();
  const { id: editingId } = useLocalSearchParams<{ id?: string }>();
  const meta = KIND_META[kind];
  const [values, setValues] = useState<Record<string, ContentValue>>({});
  const [issues, setIssues] = useState<ContentIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [refs, setRefs] = useState<Partial<Record<ContentKind, { id: string; title: string }[]>>>({});
  const [isSample, setIsSample] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { db } = await getDatabase();
      const loadedRefs: Partial<Record<ContentKind, { id: string; title: string }[]>> = {};
      for (const f of meta.fields) {
        if (f.type === 'ref' && f.ref && !loadedRefs[f.ref]) {
          const rows = await listContent(db, f.ref);
          loadedRefs[f.ref] = rows.map((r) => ({ id: r.id, title: pickLocalized(r.data, KIND_META[f.ref!].titleBase, language) || r.id }));
        }
      }
      if (cancelled) return;
      setRefs(loadedRefs);
      if (editingId) {
        const rows = await listContent(db, kind);
        const found = rows.find((r) => r.id === editingId);
        if (found && !cancelled) {
          setValues({ ...found.data });
          setIsSample(found.sample);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind, editingId, meta.fields, language]);

  const set = (key: string, value: ContentValue) => setValues((v) => ({ ...v, [key]: value }));
  const errorFor = (key: string) => {
    const i = issues.find((x) => x.field === key);
    return i ? ISSUE_TEXT[i.code] : undefined;
  };

  const save = async () => {
    setBusy(true);
    try {
      const { db } = await getDatabase();
      const result = await saveContent(db, { id: editingId ?? `${kind}-${randomUUID()}`, kind, data: values }, new Date().toISOString());
      if (!result.ok) {
        setIssues(result.issues);
        toast.show('Please fix the highlighted fields.', 'error');
        return;
      }
      toast.show('Saved.', 'success');
      router.back();
    } catch {
      toast.show('Could not save. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    if (!editingId) return;
    const { db } = await getDatabase();
    await deleteContent(db, editingId);
    router.back();
  };

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={`${editingId ? 'Edit' : 'Add'} ${meta.label.toLowerCase()}`} back />
      {isSample ? <StatusPill label="Sample item. Saving makes it yours." tone="warning" /> : null}
      <View style={styles.form}>
        {meta.fields.map((f) => {
          if (f.type === 'bool') {
            return (
              <View key={f.key} style={styles.toggleRow}>
                <View style={styles.grow}>
                  <AppText weight="semibold">{f.label}</AppText>
                  {f.hint ? (
                    <AppText variant="caption" color="textSecondary">
                      {f.hint}
                    </AppText>
                  ) : null}
                </View>
                <Toggle value={values[f.key] === true} onValueChange={(v) => set(f.key, v)} accessibilityLabel={f.label} />
              </View>
            );
          }
          if (f.type === 'ref' && f.ref) {
            const options = refs[f.ref] ?? [];
            return (
              <View key={f.key} style={styles.refBox}>
                <AppText variant="small" weight="semibold">
                  {f.label}
                </AppText>
                {options.length === 0 ? (
                  <AppText variant="small" color="textSecondary">
                    No {KIND_META[f.ref].plural.toLowerCase()} yet. Add one first.
                  </AppText>
                ) : (
                  options.map((o) =>
                    values[f.key] === o.id ? (
                      <PrimaryButton key={o.id} label={o.title} onPress={() => set(f.key, null)} />
                    ) : (
                      <SecondaryButton key={o.id} label={o.title} onPress={() => set(f.key, o.id)} />
                    ),
                  )
                )}
                {errorFor(f.key) ? (
                  <AppText variant="small" color="error">
                    {errorFor(f.key)}
                  </AppText>
                ) : null}
              </View>
            );
          }
          return (
            <FormInput
              key={f.key}
              label={f.label}
              value={values[f.key] === undefined || values[f.key] === null ? '' : String(values[f.key])}
              onChangeText={(text) => set(f.key, text)}
              error={errorFor(f.key)}
              multiline={f.type === 'multiline'}
              keyboardType={f.type === 'number' ? 'numbers-and-punctuation' : undefined}
            />
          );
        })}
        <PrimaryButton label="Save" loading={busy} onPress={() => void save()} />
        {editingId ? <DestructiveButton label="Delete" onPress={() => setConfirmDelete(true)} /> : null}
      </View>
      <ConfirmationDialog
        visible={confirmDelete}
        title="Delete this item?"
        message="Items that depend on it (for example a community's events) are deleted too."
        destructive
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  refBox: { gap: spacing.sm },
});
