import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ScrollText, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Hero } from '../components/Brand.tsx';
import { cx } from '../ds/ui.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { useTheme } from '../hooks/useTheme.tsx';
import { configured } from '../lib/supabase.ts';
import { THEMES, themeById } from '../lib/themes.ts';

function Field({ label, icon, trailing, children }: { label: string; icon: ReactNode; trailing?: ReactNode; children: (id: string, cls: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-[var(--text)]/85">{label}</label>
      <div className="group relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] transition-colors group-focus-within:text-saffron-600">{icon}</span>
        {children(id, 'h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--panel)] pl-11 pr-11 text-[14px] text-[var(--text)] outline-none transition placeholder:text-[var(--muted)]/60 hover:border-saffron-300 focus:border-saffron-400 focus:ring-4 focus:ring-saffron-400/15')}
        {trailing ? <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</span> : null}
      </div>
    </div>
  );
}

export function Login() {
  const { signIn } = useAuth();
  const { theme, setTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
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

      <div className="relative isolate flex min-h-full flex-col overflow-hidden px-6 py-8 sm:px-12">
        <div aria-hidden className="absolute inset-0 -z-10" style={{ background: 'radial-gradient(70% 45% at 80% 0%, color-mix(in srgb, var(--color-saffron-300) 26%, transparent), transparent 70%), radial-gradient(60% 40% at 0% 100%, color-mix(in srgb, var(--color-saffron-200) 22%, transparent), transparent 70%)' }} />
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-72 bg-cover bg-bottom opacity-[.22] mix-blend-multiply [mask-image:linear-gradient(to_top,black,transparent)] dark:opacity-[.12] dark:mix-blend-screen" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}art/arch-sm.webp)` }} />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-[11px] bg-gradient-to-br from-saffron-400 to-saffron-600 shadow-[0_8px_18px_-8px_var(--color-saffron-600)] ring-1 ring-white/25"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-6 rounded-md" /></span>
            <span className="text-[14px] font-semibold tracking-[-0.01em]">Brij Command Centre</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--panel)]/70 px-3 py-1 text-[11px] font-medium text-[var(--muted)] backdrop-blur"><Lock className="size-3" />Administrators only</span>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-saffron-600">Radhe Radhe</p>
            <h1 className="mt-2 text-[32px] font-semibold leading-[1.1] tracking-tight">Welcome back</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--muted)]">Sign in to look after the app, its stories and the people it serves.</p>

            {!configured ? <p role="alert" className="mt-5 flex gap-2 rounded-xl bg-warn/10 p-3 text-[13px] text-warn"><TriangleAlert className="mt-0.5 size-4 shrink-0" />This build has no Supabase URL or key (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY).</p> : null}

            <form onSubmit={(e) => void submit(e)} className="mt-7 space-y-4" noValidate>
              <Field label="Email" icon={<Mail className="size-[18px]" />}>
                {(id, cls) => <input id={id} type="email" inputMode="email" autoComplete="username" autoFocus required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={cls} />}
              </Field>
              <Field label="Password" icon={<KeyRound className="size-[18px]" />} trailing={<button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="grid size-9 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-black/[.05] hover:text-[var(--text)] dark:hover:bg-white/[.07]">{show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}</button>}>
                {(id, cls) => <input id={id} type={show ? 'text' : 'password'} autoComplete="current-password" required placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} onBlur={() => setCaps(false)} className={cls} />}
              </Field>
              <AnimatePresence initial={false}>
                {caps ? <motion.p key="caps" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-1.5 overflow-hidden text-[12px] text-warn"><TriangleAlert className="size-3.5" />Caps Lock is on</motion.p> : null}
                {error ? <motion.p key="err" role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-bad/25 bg-bad/10 px-3.5 py-2.5 text-[13px] text-bad">{error}</motion.p> : null}
              </AnimatePresence>
              <button type="submit" disabled={!configured || busy || !email || !password} className={cx('group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-b from-saffron-400 to-saffron-600 text-[14px] font-semibold text-[var(--accent-ink)] shadow-[0_10px_24px_-10px_var(--color-saffron-600)] transition', 'hover:brightness-105 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none')}>
                <span aria-hidden className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                {busy ? <><Loader2 className="size-4 animate-spin" />Signing in…</> : <>Sign in<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>}
              </button>
            </form>

            <ul className="mt-7 grid gap-2.5 text-[12px] text-[var(--muted)]">
              <li className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-saffron-600" /><span>Signing in does not grant access. Every screen checks your admin role on the server.</span></li>
              <li className="flex items-start gap-2.5"><ScrollText className="mt-0.5 size-4 shrink-0 text-saffron-600" /><span>Every change and every sensitive view is written to the audit trail.</span></li>
            </ul>
          </motion.div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-[11px] text-[var(--muted)]">Mera Braj · Admin</p>
          <div role="radiogroup" aria-label="Theme" className="flex items-center gap-1.5">
            {THEMES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} aria-label={t.name} title={t.name} onClick={() => setTheme(t.id)} className={cx('grid size-6 place-items-center rounded-full ring-offset-2 ring-offset-[var(--bg)] transition', theme === t.id ? 'ring-2 ring-saffron-400' : 'hover:scale-110')}>
                <span className="size-4 rounded-full border border-black/10" style={{ background: `linear-gradient(135deg, ${t.swatch[0]} 48%, ${t.swatch[2]} 52%)` }} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
