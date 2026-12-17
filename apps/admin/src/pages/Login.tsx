import { motion } from 'motion/react';
import { useState } from 'react';
import { Button, TextField } from '../ds/ui.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { configured } from '../lib/supabase.ts';

export function Login() {
  const { signIn } = useAuth();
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
    <div className="grid min-h-full place-items-center p-4" style={{ background: 'radial-gradient(60% 50% at 50% 0%, rgba(232,128,26,.14), transparent 70%)' }}>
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
  );
}
