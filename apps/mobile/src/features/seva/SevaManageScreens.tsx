import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, FileText, ShieldCheck, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { GhostButton, PrimaryButton, SecondaryButton, DestructiveButton } from '@/components/Buttons';
import { FormInput } from '@/components/FormInput';
import { PlaceField } from './PlaceSearch';
import { OutlineButton, SevaHeader } from './seva-ui';
import { ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { EmptyState, ErrorState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { optionalModules } from '@/core/native/optional-modules';
import { useTheme } from '@/theme/ThemeProvider';
import {
  ADMIN_QUEUE_PAGE_SIZE, adminApplications, adminChanges, adminReports, amAdmin, documentLink, fetchOrg, myApplications, myOrgIds,
  resolveReport, reviewApplication, reviewChange, setOrgStatus, submitApplication, updateOrg, uploadDocument, uploadMedia,
  type AdminApplication, type AdminChange, type AdminReport, type MyApplication, type PickedFile, type Result,
} from './seva-api';
import {
  CATEGORY_IDS, diffForUpdate, draftPayload, EMPTY_DRAFT, HELP_OPTIONS, ORG_TYPES, phoneInput, toManageDraft, validateDraft,
  type HelpOption, type ManageDraft, type OrgDetail, type OrgType, type RegistrationDraft,
} from './seva-logic';

const path = (p: string, params?: Record<string, string>) => ({ pathname: p, params } as never);

function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, { backgroundColor: on ? colors.primary : colors.primarySoft }]}>
      <AppText variant="small" weight="semibold" color={on ? 'onPrimary' : 'textSecondary'} maxScale={1.3}>
        {label}
      </AppText>
    </PressableScale>
  );
}

function Label({ children, required }: { children: string; required?: boolean }) {
  return (
    <AppText variant="small" weight="semibold" color="textSecondary" accessibilityRole="header">
      {children}
      {required ? (
        <AppText variant="small" weight="semibold" color="error">
          {' *'}
        </AppText>
      ) : null}
    </AppText>
  );
}

const toggle = <T,>(list: readonly T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

async function pickImage(): Promise<PickedFile | null> {
  const P = optionalModules.imagePicker();
  if (!P) return null;
  const r = await P.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: false });
  const a = r.canceled ? null : r.assets[0];
  return a ? { uri: a.uri, name: a.fileName ?? 'image.jpg', mime: a.mimeType ?? 'image/jpeg' } : null;
}
async function pickDocument(): Promise<PickedFile | null> {
  const D = optionalModules.documentPicker();
  if (!D) return null;
  const r = await D.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true });
  const a = r.canceled ? null : r.assets[0];
  return a ? { uri: a.uri, name: a.name, mime: a.mimeType ?? 'application/pdf' } : null;
}

const reasonText = (t: (k: string) => string, r: Result<unknown> & { ok: false }) =>
  t(r.reason === 'signed-out' ? 'seva.signInNeeded' : r.reason === 'denied' ? 'seva.notAllowed' : 'seva.error');

/* ------------------------------------------------------------------ register / claim */

export function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { claim } = useLocalSearchParams<{ claim?: string }>();
  const [claimOrg, setClaimOrg] = useState<OrgDetail | null>(null);
  const [d, setD] = useState<RegistrationDraft>(EMPTY_DRAFT);
  const [docs, setDocs] = useState<{ name: string; path: string }[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [apps, setApps] = useState<MyApplication[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const [admin, setAdmin] = useState(false);
  const set = <K extends keyof RegistrationDraft>(k: K, v: RegistrationDraft[K]) => setD((p) => ({ ...p, [k]: v }));
  const errors = validateDraft(d);

  useEffect(() => {
    if (claim) void fetchOrg(claim).then((r) => r.ok && setClaimOrg(r.data));
    void myApplications().then((r) => r.ok && setApps(r.data));
    void myOrgIds().then((r) => r.ok && setMine(r.data));
    void amAdmin().then(setAdmin);
  }, [claim]);

  const addDoc = async () => {
    setMsg(null);
    if (!optionalModules.documentPicker()) return setMsg(t('seva.needsUpdate'));
    const f = await pickDocument();
    if (!f) return;
    setBusy(true);
    const r = await uploadDocument(f);
    setBusy(false);
    if (r.ok) setDocs((p) => [...p, { name: f.name, path: r.data }]);
    else setMsg(reasonText(t, r));
  };
  const addImage = async (kind: 'logo' | 'photo') => {
    setMsg(null);
    if (!optionalModules.imagePicker()) return setMsg(t('seva.needsUpdate'));
    const f = await pickImage();
    if (!f) return;
    setBusy(true);
    const r = await uploadMedia(f);
    setBusy(false);
    if (!r.ok) return setMsg(reasonText(t, r));
    if (kind === 'logo') set('logoUrl', r.data);
    else set('photos', [...d.photos, r.data].slice(0, 6));
  };

  const submit = async () => {
    setMsg(null);
    if (claim) {
      if (docs.length === 0) return setMsg(t('seva.docsNeeded'));
    } else {
      setShowErrors(true);
      if (Object.keys(errors).length > 0) return setMsg(t('seva.fixErrors'));
      if (docs.length === 0) return setMsg(t('seva.docsNeeded'));
    }
    setBusy(true);
    const r = await submitApplication(claim ? 'claim' : 'register', claim ?? null, claim ? {} : draftPayload(d), docs.map((x) => x.path), d.note);
    setBusy(false);
    if (r.ok) setSent(true);
    else setMsg(reasonText(t, r));
  };

  if (sent) {
    return (
      <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
        <SevaHeader title={t('seva.registerTitle')} />
        <EmptyState icon={ShieldCheck} title={t('seva.sentTitle')} body={t('seva.sentBody')} action={{ label: t('seva.done'), onPress: () => router.back(), primary: true }} />
      </AppScreen>
    );
  }

  const err = (k: keyof typeof errors, key: string) => (showErrors && errors[k] ? t(key) : undefined);
  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <SevaHeader title={claim ? t('seva.claim') : t('seva.registerTitle')} />

      {!claim && (mine.length > 0 || apps.length > 0 || admin) ? (
        <View style={styles.stack}>
          {mine.map((id) => (
            <ListRow key={id} icon={ShieldCheck} title={t('seva.manage')} subtitle={t('seva.manageSub')} onPress={() => router.push(path('/seva/manage', { id }))} />
          ))}
          {apps.map((a) => (
            <ListRow key={a.id} title={a.name || t(a.kind === 'claim' ? 'seva.claim' : 'seva.registerTitle')} subtitle={t(`seva.appStatus.${a.status}`)} />
          ))}
          {admin ? <ListRow icon={ShieldCheck} title={t('seva.adminTitle')} onPress={() => router.push(path('/seva/admin'))} /> : null}
        </View>
      ) : null}

      <AppText color="textSecondary">{claim ? t('seva.claimIntro', { name: claimOrg?.name ?? '' }) : t('seva.registerIntro')}</AppText>
      <AppText variant="small" color="textSecondary">
        <AppText variant="small" weight="semibold" color="error">
          {'* '}
        </AppText>
        {t('seva.requiredNote')}
      </AppText>

      {!claim ? (
        <>
          <FormInput label={t('seva.f.name')} required value={d.name} onChangeText={(v) => set('name', v)} maxLength={200} error={err('name', 'seva.e.name')} />
          <FormInput label={t('seva.f.description')} required value={d.description} onChangeText={(v) => set('description', v)} multiline maxLength={2000} error={err('description', 'seva.e.description')} />
          <PlaceField
            mode="state" label={t('seva.f.state')} value={d.state} onChangeText={(v) => set('state', v)}
            onPlace={() => undefined}
          />
          <PlaceField
            mode="district" label={t('seva.f.district')} value={d.district} onChangeText={(v) => set('district', v)} context={d.state}
            onPlace={(p) => setD((x) => ({ ...x, state: x.state || p.state }))}
          />
          <PlaceField
            mode="city" required label={t('seva.f.city')} value={d.city} onChangeText={(v) => set('city', v)} context={[d.district, d.state].filter(Boolean).join(' ')} error={err('city', 'seva.e.city')}
            onPlace={(p) => setD((x) => ({ ...x, state: p.state || x.state, district: p.district || x.district, pincode: p.pincode || x.pincode }))}
          />
          <PlaceField
            mode="address" label={t('seva.f.address')} value={d.address} onChangeText={(v) => set('address', v)} multiline context={d.city}
            onPlace={(p) => setD((x) => ({ ...x, state: p.state || x.state, district: p.district || x.district, city: p.city || x.city, pincode: p.pincode || x.pincode }))}
          />
          <FormInput label={t('seva.f.pincode')} value={d.pincode} onChangeText={(v) => set('pincode', v)} keyboardType="number-pad" maxLength={10} />
          <AppText variant="caption" color="textSecondary">
            {t('seva.contactOneOf')}
          </AppText>
          <FormInput label={t('seva.f.phone')} required value={d.phone} onChangeText={(v) => set('phone', phoneInput(v))} keyboardType="number-pad" maxLength={10} error={err('phone', 'seva.e.phone')} />
          <FormInput label={t('seva.f.whatsapp')} value={d.whatsapp} onChangeText={(v) => set('whatsapp', phoneInput(v))} keyboardType="number-pad" maxLength={10} error={err('whatsapp', 'seva.e.phone')} />
          <FormInput label={t('seva.f.email')} required value={d.email} onChangeText={(v) => set('email', v)} keyboardType="email-address" error={err('email', 'seva.e.email')} />
          <FormInput label={t('seva.f.website')} required value={d.website} onChangeText={(v) => set('website', v)} keyboardType="url" error={err('website', 'seva.e.website')} />
          {showErrors && errors.contact ? <AppText variant="small" color="error">{t('seva.e.contact')}</AppText> : null}
          <FormInput label={t('seva.f.regNumber')} required value={d.regNumber} onChangeText={(v) => set('regNumber', v)} error={err('regNumber', 'seva.e.regNumber')} />

          <AppText variant="body" display weight="bold" color="heading" accessibilityRole="header">
            {t('seva.moreAbout')}
          </AppText>
          <Label>{t('seva.f.type')}</Label>
          <View style={styles.wrap}>
            {ORG_TYPES.map((o) => (
              <Pill key={o} label={t(`seva.type.${o}`)} on={d.orgType === o} onPress={() => set('orgType', o as OrgType)} />
            ))}
          </View>
          <Label required>{t('seva.f.categories')}</Label>
          <View style={styles.wrap}>
            {CATEGORY_IDS.map((c) => (
              <Pill key={c} label={t(`seva.cat.${c}`)} on={d.categories.includes(c)} onPress={() => set('categories', toggle(d.categories, c))} />
            ))}
          </View>
          {showErrors && errors.categories ? <AppText variant="small" color="error">{t('seva.e.categories')}</AppText> : null}
          <FormInput label={t('seva.f.services')} value={d.services} onChangeText={(v) => set('services', v)} multiline />
          <FormInput label={t('seva.f.activities')} value={d.activities} onChangeText={(v) => set('activities', v)} multiline />
          <FormInput label={t('seva.f.requirements')} value={d.requirements} onChangeText={(v) => set('requirements', v)} multiline />
          <Label>{t('seva.f.helpOptions')}</Label>
          <View style={styles.wrap}>
            {HELP_OPTIONS.map((h) => (
              <Pill key={h} label={t(`seva.helpChip.${h}`)} on={d.helpOptions.includes(h)} onPress={() => set('helpOptions', toggle<HelpOption>(d.helpOptions, h))} />
            ))}
          </View>
          <FormInput label={t('seva.f.regAuthority')} value={d.regAuthority} onChangeText={(v) => set('regAuthority', v)} />
          <Label>{t('seva.f.logoPhotos')}</Label>
          <View style={styles.wrap}>
            <SecondaryButton label={d.logoUrl ? t('seva.logoAdded') : t('seva.addLogo')} icon={<Camera size={18} />} onPress={() => void addImage('logo')} disabled={busy} />
            <SecondaryButton label={t('seva.addPhoto', { n: d.photos.length })} icon={<Camera size={18} />} onPress={() => void addImage('photo')} disabled={busy || d.photos.length >= 6} />
          </View>
        </>
      ) : null}

      <Label required>{t('seva.f.documents')}</Label>
      <AppText variant="caption" color="textSecondary">
        {t('seva.docsPrivate')}
      </AppText>
      {docs.map((x) => (
        <ListRow key={x.path} icon={FileText} title={x.name} trailing={<Trash2 size={18} color="#999" />} onPress={() => setDocs((p) => p.filter((y) => y.path !== x.path))} />
      ))}
      <SecondaryButton label={t('seva.addDocument')} icon={<FileText size={18} />} onPress={() => void addDoc()} disabled={busy || docs.length >= 5} />
      <FormInput label={t('seva.f.note')} value={d.note} onChangeText={(v) => set('note', v)} multiline maxLength={1000} />

      {msg ? (
        <AppText color="error" accessibilityLiveRegion="polite">
          {msg}
        </AppText>
      ) : null}
      <PrimaryButton label={t('seva.submit')} loading={busy} onPress={() => void submit()} />
      <AppText variant="caption" color="textSecondary">
        {t('seva.reviewNote')}
      </AppText>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ manage */

export function ManageScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [org, setOrg] = useState<OrgDetail | null | undefined>(undefined);
  const [d, setD] = useState<ManageDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    void fetchOrg(id).then((r) => {
      if (!r.ok) return setFailed(true);
      setOrg(r.data);
      if (r.data) setD(toManageDraft(r.data));
    });
  }, [id]);
  useEffect(load, [load]);
  const retry = () => {
    setFailed(false);
    load();
  };

  const set = <K extends keyof ManageDraft>(k: K, v: ManageDraft[K]) => setD((p) => (p ? { ...p, [k]: v } : p));
  const addImage = async (kind: 'logo' | 'photo') => {
    if (!optionalModules.imagePicker()) return setMsg({ text: t('seva.needsUpdate'), ok: false });
    const f = await pickImage();
    if (!f || !d) return;
    setBusy(true);
    const r = await uploadMedia(f);
    setBusy(false);
    if (!r.ok) return setMsg({ text: reasonText(t, r), ok: false });
    if (kind === 'logo') set('logoUrl', r.data);
    else set('photos', [...d.photos, r.data].slice(0, 6));
  };
  const save = async () => {
    if (!org || !d || !id) return;
    const patch = diffForUpdate(org, d);
    if (Object.keys(patch).length === 0) return setMsg({ text: t('seva.nothingChanged'), ok: true });
    setBusy(true);
    const r = await updateOrg(id, patch);
    setBusy(false);
    if (!r.ok) return setMsg({ text: reasonText(t, r), ok: false });
    setMsg({ text: t(r.data === 'saved' ? 'seva.saved' : r.data === 'review' ? 'seva.savedReview' : 'seva.savedPartReview'), ok: true });
    load();
  };

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <SevaHeader title={t('seva.manage')} />
      {failed ? (
        <ErrorState title={t('seva.error')} body={t('seva.errorHint')} onRetry={retry} />
      ) : org === null || !id ? (
        <EmptyState icon={ShieldCheck} title={t('seva.notFound')} body="" />
      ) : org === undefined || !d ? (
        <SkeletonLoader height={200} borderRadius={radius.xl} />
      ) : (
        <>
          <AppText variant="title" display color="heading">
            {org.name}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t('seva.manageHint')}
          </AppText>
          <FormInput label={t('seva.f.description')} value={d.description} onChangeText={(v) => set('description', v)} multiline maxLength={4000} />
          <FormInput label={t('seva.f.mission')} value={d.mission} onChangeText={(v) => set('mission', v)} multiline maxLength={2000} />
          <Label>{t('seva.f.categories')}</Label>
          <View style={styles.wrap}>
            {CATEGORY_IDS.map((c) => (
              <Pill key={c} label={t(`seva.cat.${c}`)} on={d.categories.includes(c)} onPress={() => set('categories', toggle(d.categories, c))} />
            ))}
          </View>
          <FormInput label={t('seva.f.services')} value={d.services} onChangeText={(v) => set('services', v)} multiline />
          <FormInput label={t('seva.f.activities')} value={d.activities} onChangeText={(v) => set('activities', v)} multiline />
          <FormInput label={t('seva.f.requirements')} value={d.requirements} onChangeText={(v) => set('requirements', v)} multiline maxLength={2000} />
          <Label>{t('seva.f.helpOptions')}</Label>
          <View style={styles.wrap}>
            {HELP_OPTIONS.map((h) => (
              <Pill key={h} label={t(`seva.help.${h}`)} on={d.helpOptions.includes(h)} onPress={() => set('helpOptions', toggle<HelpOption>(d.helpOptions, h))} />
            ))}
          </View>
          <FormInput label={t('seva.f.helpNote')} value={d.helpNote} onChangeText={(v) => set('helpNote', v)} multiline maxLength={1000} />
          <PlaceField mode="address" label={t('seva.f.address')} value={d.address} onChangeText={(v) => set('address', v)} multiline onPlace={() => undefined} />
          <FormInput label={t('seva.f.hours')} value={d.hours} onChangeText={(v) => set('hours', v)} />
          <AppText variant="caption" color="textSecondary">
            {t('seva.contactReview')}
          </AppText>
          <FormInput label={t('seva.f.phone')} value={d.phone} onChangeText={(v) => set('phone', phoneInput(v))} keyboardType="number-pad" maxLength={10} />
          <FormInput label={t('seva.f.whatsapp')} value={d.whatsapp} onChangeText={(v) => set('whatsapp', phoneInput(v))} keyboardType="number-pad" maxLength={10} />
          <FormInput label={t('seva.f.email')} value={d.email} onChangeText={(v) => set('email', v)} keyboardType="email-address" />
          <FormInput label={t('seva.f.website')} value={d.website} onChangeText={(v) => set('website', v)} keyboardType="url" />
          <Label>{t('seva.f.logoPhotos')}</Label>
          <View style={styles.wrap}>
            <SecondaryButton label={d.logoUrl ? t('seva.changeLogo') : t('seva.addLogo')} icon={<Camera size={18} />} onPress={() => void addImage('logo')} disabled={busy} />
            <SecondaryButton label={t('seva.addPhoto', { n: d.photos.length })} icon={<Camera size={18} />} onPress={() => void addImage('photo')} disabled={busy || d.photos.length >= 6} />
            {d.photos.length > 0 ? <GhostButton label={t('seva.removeLastPhoto')} onPress={() => set('photos', d.photos.slice(0, -1))} /> : null}
          </View>
          {msg ? (
            <AppText color={msg.ok ? 'success' : 'error'} accessibilityLiveRegion="polite">
              {msg.text}
            </AppText>
          ) : null}
          <PrimaryButton label={t('seva.save')} loading={busy} onPress={() => void save()} />
        </>
      )}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ admin review */

function Payload({ data }: { data: Record<string, unknown> }) {
  return (
    <View style={styles.stack}>
      {Object.entries(data).map(([k, v]) => (
        <AppText key={k} variant="small" selectable>
          {`${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`}
        </AppText>
      ))}
    </View>
  );
}

type QueueKind = 'applications' | 'changes' | 'reports';
const QUEUE_LOADERS = { applications: adminApplications, changes: adminChanges, reports: adminReports } as const;

/** One queue section's paging state: more of its own kind loads independently of the other two. */
function useQueueSection<T>(kind: QueueKind, onDenied: () => void, onFailed: () => void) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const ticket = useRef(0);

  const run = useCallback(
    (offset: number) => {
      const mine = ++ticket.current;
      if (offset > 0) setLoadingMore(true);
      void QUEUE_LOADERS[kind](offset).then((r) => {
        if (mine !== ticket.current) return;
        setLoading(false);
        setLoadingMore(false);
        if (!r.ok) {
          if (r.reason === 'denied' || r.reason === 'signed-out') onDenied();
          else onFailed();
          return;
        }
        const page = r.data as T[];
        setItems((prev) => (offset === 0 ? page : [...prev, ...page]));
        setDone(page.length < ADMIN_QUEUE_PAGE_SIZE);
      });
    },
    [kind, onDenied, onFailed],
  );

  const reload = useCallback(() => {
    setItems([]);
    setDone(false);
    setLoading(true);
    run(0);
  }, [run]);
  const loadMore = useCallback(() => {
    if (!loadingMore && !done) run(items.length);
  }, [run, loadingMore, done, items.length]);

  return { items, loading, done, loadingMore, reload, loadMore };
}

export function AdminScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [denied, setDenied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const onDenied = useCallback(() => setDenied(true), []);
  const onFailed = useCallback(() => setFailed(true), []);

  const applicationsSection = useQueueSection<AdminApplication>('applications', onDenied, onFailed);
  const changesSection = useQueueSection<AdminChange>('changes', onDenied, onFailed);
  const reportsSection = useQueueSection<AdminReport>('reports', onDenied, onFailed);
  const q = { applications: applicationsSection.items, changes: changesSection.items, reports: reportsSection.items };
  const loaded = useRef(false);

  const load = useCallback(() => {
    applicationsSection.reload();
    changesSection.reload();
    reportsSection.reload();
  }, [applicationsSection, changesSection, reportsSection]);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const retry = () => {
    setFailed(false);
    load();
  };

  const act = async (p: Promise<Result<true>>) => {
    setMsg(null);
    const r = await p;
    if (!r.ok) return setMsg(reasonText(t, r));
    load();
  };
  const openDoc = async (p: string) => {
    const r = await documentLink(p);
    if (r.ok) void Linking.openURL(r.data).catch(() => undefined);
    else setMsg(reasonText(t, r));
  };

  if (denied) {
    return (
      <AppScreen edges={['top', 'bottom']} stickyFirst>
        <SevaHeader title={t('seva.adminTitle')} />
        <EmptyState icon={ShieldCheck} title={t('seva.notAllowed')} body="" />
      </AppScreen>
    );
  }
  const initialLoading = applicationsSection.loading || changesSection.loading || reportsSection.loading;
  return (
    <AppScreen edges={['top', 'bottom']} gap={14} onRefresh={load} stickyFirst>
      <SevaHeader title={t('seva.adminTitle')} />
      {failed ? <ErrorState title={t('seva.error')} body={t('seva.errorHint')} onRetry={retry} /> : null}
      {initialLoading && !failed ? <SkeletonLoader height={160} borderRadius={radius.xl} /> : null}
      {msg ? <AppText color="error">{msg}</AppText> : null}
      {!initialLoading ? (
        <>
          <AppText variant="subtitle" display accessibilityRole="header">{`${t('seva.adminApplications')} (${q.applications.length})`}</AppText>
          {q.applications.length === 0 ? <AppText color="textSecondary">{t('seva.adminNone')}</AppText> : null}
          {q.applications.map((a) => (
            <View key={a.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <StatusPill label={t(a.kind === 'claim' ? 'seva.claim' : 'seva.registerTitle')} tone="primary" />
              {a.orgName ? <AppText weight="semibold">{a.orgName}</AppText> : null}
              <Payload data={a.payload} />
              {a.note ? <AppText variant="small">{a.note}</AppText> : null}
              {a.documents.map((p) => (
                <ListRow key={p} icon={FileText} title={p.split('/').pop() ?? p} onPress={() => void openDoc(p)} />
              ))}
              <View style={styles.wrap}>
                <PrimaryButton label={t('seva.approve')} onPress={() => void act(reviewApplication(a.id, true, ''))} />
                <DestructiveButton label={t('seva.reject')} onPress={() => void act(reviewApplication(a.id, false, ''))} />
              </View>
            </View>
          ))}
          {!applicationsSection.done ? <OutlineButton label={t('seva.showMore')} ring="primary" onPress={applicationsSection.loadMore} /> : null}

          <AppText variant="subtitle" display accessibilityRole="header">{`${t('seva.adminChanges')} (${q.changes.length})`}</AppText>
          {q.changes.map((c) => (
            <View key={c.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <AppText variant="caption" color="textSecondary" selectable>{c.orgId}</AppText>
              <Payload data={c.patch} />
              <View style={styles.wrap}>
                <PrimaryButton label={t('seva.approve')} onPress={() => void act(reviewChange(c.id, true))} />
                <DestructiveButton label={t('seva.reject')} onPress={() => void act(reviewChange(c.id, false))} />
              </View>
            </View>
          ))}
          {!changesSection.done ? <OutlineButton label={t('seva.showMore')} ring="primary" onPress={changesSection.loadMore} /> : null}

          <AppText variant="subtitle" display accessibilityRole="header">{`${t('seva.adminReports')} (${q.reports.length})`}</AppText>
          {q.reports.map((r) => (
            <View key={r.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <AppText weight="semibold">{t(`seva.reason.${r.reason}`, { defaultValue: r.reason })}</AppText>
              <AppText variant="caption" color="textSecondary" selectable>{r.orgId}</AppText>
              {r.note ? <AppText variant="small">{r.note}</AppText> : null}
              <View style={styles.wrap}>
                <SecondaryButton label={t('seva.suspend')} onPress={() => void act(setOrgStatus(r.orgId, 'suspended'))} />
                <SecondaryButton label={t('seva.resolve')} onPress={() => void act(resolveReport(r.id, 'resolved'))} />
                <GhostButton label={t('seva.dismiss')} onPress={() => void act(resolveReport(r.id, 'dismissed'))} />
              </View>
            </View>
          ))}
          {!reportsSection.done ? <OutlineButton label={t('seva.showMore')} ring="primary" onPress={reportsSection.loadMore} /> : null}
        </>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: { minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill, justifyContent: 'center' },
  card: { borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm, borderWidth: StyleSheet.hairlineWidth },
});
