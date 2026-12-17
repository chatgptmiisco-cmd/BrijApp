import { motion } from 'motion/react';
import { useState } from 'react';
import { Button, TextField } from '../ds/ui.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { Hero } from '../components/Brand.tsx';
import { useTheme } from '../hooks/useTheme.tsx';
import { configured } from '../lib/supabase.ts';
import { themeById } from '../lib/themes.ts';

export function Login() {
  const { signIn } = useAuth();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(await signIn(email, password));
    setBusy(false);
  }
  return (
    <div className="grid h-full overflow-y-auto lg:grid-cols-[1.15fr_1fr]">
      <div className="hidden p-4 lg:block">
        <Hero img={themeById(theme).hero} tall className="h-full min-h-[560px]">
          <div className="flex h-full min-h-[560px] flex-col justify-end p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/75">Mera Braj</p>
            <h2 className="mt-2 max-w-md text-4xl font-semibold leading-tight tracking-tight text-white">Seva, yatra and bhakti, looked after with care.</h2>
            <p className="mt-3 max-w-sm text-[13px] text-white/80">The Brij Command Centre is for the people who keep the app and its stories honest.</p>
          </div>
        </Hero>
      </div>
      <div className="grid place-items-center p-4">
        <motion.form onSubmit={(e) => void submit(e)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="panel w-full max-w-sm space-y-4 p-7">
          <div className="flex items-center gap-3"><img src="/favicon.svg" alt="" className="size-10 rounded-xl" /><div><h1 className="text-lg font-semibold leading-tight">Brij Command Centre</h1><p className="text-xs text-[var(--muted)]">Administrators only</p></div></div>
          {!configured ? <p role="alert" className="rounded-lg bg-warn/10 p-3 text-[13px] text-warn">This build has no Supabase URL or key (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY).</p> : null}
          <TextField label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          {error ? <p role="alert" className="text-[13px] text-bad">{error}</p> : null}
          <Button type="submit" variant="primary" busy={busy} disabled={!configured} className="w-full">Sign in</Button>
          <p className="text-[11px] leading-relaxed text-[var(--muted)]">Signing in does not grant access. Every screen asks the server for your admin role, and every change is written to the audit trail.</p>
        </motion.form>
      </div>
    </div>
  );
}
