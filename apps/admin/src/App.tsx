import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Shell } from './components/Shell.tsx';
import { ErrorState, Skeleton, ToastProvider } from './ds/ui.tsx';
import { useMe } from './hooks/queries.ts';
import { ThemeProvider } from './hooks/useTheme.tsx';
import { RangeProvider } from './hooks/range.tsx';
import { AuthProvider, useAuth } from './hooks/useAuth.tsx';
import { ApiError } from './lib/api.ts';
import { Login } from './pages/Login.tsx';
import { NoAccess } from './pages/NoAccess.tsx';

const page = <T extends Record<string, React.ComponentType>>(load: () => Promise<T>, name: keyof T) => lazy(async () => ({ default: (await load())[name] as React.ComponentType }));
const CommandCentre = page(() => import('./pages/CommandCentre.tsx'), 'CommandCentre');
const Users = page(() => import('./pages/Users.tsx'), 'Users');
const Analytics = page(() => import('./pages/Analytics.tsx'), 'Analytics');
const Retention = page(() => import('./pages/Analytics.tsx'), 'RetentionPage');
const Funnels = page(() => import('./pages/Analytics.tsx'), 'FunnelsPage');
const Coverage = page(() => import('./pages/Analytics.tsx'), 'CoveragePage');
const Places = page(() => import('./pages/Places.tsx'), 'Places');
const Shravan = page(() => import('./pages/ContentOps.tsx'), 'Shravan');
const Bhakti = page(() => import('./pages/ContentOps.tsx'), 'Bhakti');
const Content = page(() => import('./pages/ContentOps.tsx'), 'ContentOverview');
const Jaap = page(() => import('./pages/Modules.tsx'), 'Jaap');
const Sankalp = page(() => import('./pages/Modules.tsx'), 'Sankalp');
const Bhajan = page(() => import('./pages/Modules.tsx'), 'Bhajan');
const Seva = page(() => import('./pages/Modules.tsx'), 'Seva');
const Parivar = page(() => import('./pages/Modules.tsx'), 'Parivar');
const Passport = page(() => import('./pages/Modules.tsx'), 'Passport');
const Moderation = page(() => import('./pages/Moderation.tsx'), 'Moderation');
const Notifications = page(() => import('./pages/Notifications.tsx'), 'Notifications');
const Health = page(() => import('./pages/Operate.tsx'), 'Health');
const Team = page(() => import('./pages/Operate.tsx'), 'Team');
const Audit = page(() => import('./pages/Operate.tsx'), 'Audit');
const Flags = page(() => import('./pages/Operate.tsx'), 'Flags');
const Settings = page(() => import('./pages/Operate.tsx'), 'Settings');
const AppIconStudio = page(() => import('./pages/AppIconStudio.tsx'), 'AppIconStudio');

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } } });

function Gate() {
  const { session, loading } = useAuth();
  const me = useMe();
  if (loading) return <div className="grid h-full place-items-center"><Skeleton className="h-10 w-48" /></div>;
  if (!session) return <Login />;
  if (me.isPending) return <div className="grid h-full place-items-center"><Skeleton className="h-10 w-48" /></div>;
  if (me.isError) return me.error instanceof ApiError && me.error.kind === 'forbidden' ? <NoAccess /> : <div className="p-8"><ErrorState error={me.error} onRetry={() => void me.refetch()} /></div>;
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-8 w-64" /></div>}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<CommandCentre />} />
          <Route path="users" element={<Users />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="analytics/retention" element={<Retention />} />
          <Route path="analytics/funnels" element={<Funnels />} />
          <Route path="analytics/coverage" element={<Coverage />} />
          <Route path="places" element={<Places />} />
          <Route path="shravan" element={<Shravan />} />
          <Route path="bhakti" element={<Bhakti />} />
          <Route path="content" element={<Content />} />
          <Route path="jaap" element={<Jaap />} />
          <Route path="sankalp" element={<Sankalp />} />
          <Route path="bhajan" element={<Bhajan />} />
          <Route path="seva" element={<Seva />} />
          <Route path="parivar" element={<Parivar />} />
          <Route path="passport" element={<Passport />} />
          <Route path="moderation" element={<Moderation />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="health" element={<Health />} />
          <Route path="team" element={<Team />} />
          <Route path="audit" element={<Audit />} />
          <Route path="flags" element={<Flags />} />
          <Route path="settings" element={<Settings />} />
          <Route path="app-icons" element={<AppIconStudio />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <ThemeProvider>
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ToastProvider>
          <RangeProvider>
            <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
              <Gate />
            </BrowserRouter>
          </RangeProvider>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
    </ThemeProvider>
  );
}
