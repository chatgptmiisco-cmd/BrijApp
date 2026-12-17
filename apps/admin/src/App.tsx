import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Shell } from './components/Shell.tsx';
import { Skeleton } from './components/ui.tsx';
import { AuthProvider, useAuth } from './hooks/useAuth.tsx';
import { Audit } from './pages/Audit.tsx';
import { Content } from './pages/Content.tsx';
import { Flags } from './pages/Flags.tsx';
import { Installs } from './pages/Installs.tsx';
import { Login } from './pages/Login.tsx';
import { Overview } from './pages/Overview.tsx';
import { Studio } from './pages/Studio.tsx';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } } });

function Gate() {
  const { session, loading } = useAuth();
  if (loading) return <div className="grid h-full place-items-center"><Skeleton className="h-10 w-48" /></div>;
  if (!session) return <Login />;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Overview />} />
        <Route path="installs" element={<Installs />} />
        <Route path="studio" element={<Studio />} />
        <Route path="content" element={<Content />} />
        <Route path="flags" element={<Flags />} />
        <Route path="audit" element={<Audit />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <BrowserRouter>
          <Gate />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
