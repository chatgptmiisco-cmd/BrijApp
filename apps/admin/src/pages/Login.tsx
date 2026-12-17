import { motion } from 'motion/react';
import { KeyRound, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../components/ui.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { configured } from '../lib/supabase.ts';

export function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setError(await signIn(email, password));
    setBusy(false);
  }

  return (
    <div className="relative grid min-h-full place-items-center overflow-hidden bg-maroon-900 p-4">
      <motion.div aria-hidden className="absolute -left-32 -top-32 size-[28rem] rounded-full bg-gold-400/20 blur-3xl" animate={{ x: [0, 40, 0], y: [0, 30, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div aria-hidden className="absolute -bottom-40 -right-24 size-[32rem] rounded-full bg-maroon-500/30 blur-3xl" animate={{ x: [0, -30, 0], y: [0, -40, 0] }} transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.form onSubmit={submit} initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }} className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-white/95 p-8 shadow-2xl backdrop-blur dark:bg-ink-900/95">
        <img src="/favicon.svg" alt="" className="mx-auto size-14 rounded-2xl shadow" />
        <h1 className="mt-4 text-center font-display text-2xl font-semibold text-maroon-800 dark:text-gold-300">Mera Braj Admin</h1>
        <p className="mt-1 text-center text-sm text-ink-500">Sign in with your admin account.</p>
        {!configured ? <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are not set (see .env.example).</p> : null}
        <label className="mt-6 block text-sm font-medium">Email
          <span className="mt-1 flex items-center gap-2 rounded-xl border border-ink-200 px-3 focus-within:border-maroon-500 dark:border-white/15">
            <Mail className="size-4 text-ink-400" aria-hidden />
            <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-11 w-full bg-transparent outline-none" />
          </span>
        </label>
        <label className="mt-4 block text-sm font-medium">Password
          <span className="mt-1 flex items-center gap-2 rounded-xl border border-ink-200 px-3 focus-within:border-maroon-500 dark:border-white/15">
            <KeyRound className="size-4 text-ink-400" aria-hidden />
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="min-h-11 w-full bg-transparent outline-none" />
          </span>
        </label>
        {error ? <p role="alert" className="mt-3 text-sm text-red-600">{error}</p> : null}
        <Button type="submit" busy={busy} disabled={!configured} className="mt-6 w-full">Sign in</Button>
      </motion.form>
    </div>
  );
}
