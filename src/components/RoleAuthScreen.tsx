import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, ArrowUpRight, Loader2, Rocket, TrendingUp } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase.ts';
import { ThemeToggle } from '../lib/theme.tsx';
import type { UserRole } from '../types.ts';

interface Props {
  onRoleChosenBeforeAuth: (role: UserRole) => void;
}

export function RoleAuthScreen({ onRoleChosenBeforeAuth }: Props) {
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);
  const [error, setError] = useState('');

  async function handleGoogleSignIn(role: UserRole) {
    setError('');
    setLoadingRole(role);
    onRoleChosenBeforeAuth(role);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg.replace('Firebase: ', ''));
      }
      setLoadingRole(null);
    }
  }

  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col justify-between overflow-hidden">
      {/* Subtle lime organic corner accents inspired by reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 -left-28 w-80 h-80 sm:w-[420px] sm:h-[420px] rounded-full opacity-25 blur-3xl"
        style={{
          background: 'radial-gradient(circle, var(--lime) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 -right-32 w-80 h-80 sm:w-[420px] sm:h-[420px] rounded-full opacity-20 blur-3xl"
        style={{
          background: 'radial-gradient(circle, var(--lime) 0%, transparent 70%)',
        }}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-6 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <ArrowUpRight className="w-6 h-6 text-[var(--lime)] stroke-[2.5]" />
          <span className="text-xl font-extrabold tracking-tight">Growthly</span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle compact />
          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => handleGoogleSignIn('builder')}
            className="min-h-[40px] px-5 py-2 rounded-full border border-[var(--border-strong)] hover:border-[var(--fg)] text-sm font-medium transition cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            Log in
          </button>
        </div>
      </header>

      {/* Center: Headline + Two Clean Choice Cards */}
      <main className="relative z-10 w-full max-w-3xl mx-auto px-6 sm:px-10 py-10 flex flex-col items-center text-center my-auto">
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
          Grow further.
          <br />
          With{' '}
          <span className="relative inline-block text-[var(--lime)]">
            Growthly.
            <svg
              aria-hidden="true"
              viewBox="0 0 260 18"
              fill="none"
              className="w-full h-3 sm:h-4 -mt-1"
              preserveAspectRatio="none"
            >
              <path
                d="M4 13C74 4 176 3 256 14"
                stroke="var(--lime)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </h1>

        <p className="mt-4 text-sm sm:text-lg text-[var(--fg-muted)] max-w-md">
          Your AI-powered startup growth partner.
        </p>

        {/* Two Primary Choice Buttons */}
        <div className="mt-10 sm:mt-12 w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 text-left">
          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => handleGoogleSignIn('builder')}
            className="group relative bg-[var(--surface)] hover:bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--lime)] rounded-3xl p-7 sm:p-8 flex flex-col justify-between min-h-[210px] sm:min-h-[235px] transition duration-200 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--lime)]"
          >
            <div>
              <Rocket className="w-9 h-9 text-[var(--fg)] stroke-[1.6]" />
              <h2 className="mt-5 text-2xl sm:text-3xl font-extrabold tracking-tight">
                Builder
              </h2>
              <p className="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed max-w-[200px]">
                Get a personalised market entry plan.
              </p>
            </div>

            <div className="flex justify-end mt-4">
              <span className="w-11 h-11 rounded-full bg-[var(--lime)] group-hover:bg-[var(--lime-hover)] text-[#0A0A0A] flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                {loadingRole === 'builder' ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ArrowRight className="w-5 h-5 stroke-[2.2]" />
                )}
              </span>
            </div>
          </button>

          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => handleGoogleSignIn('investor')}
            className="group relative bg-[var(--surface)] hover:bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--lime)] rounded-3xl p-7 sm:p-8 flex flex-col justify-between min-h-[210px] sm:min-h-[235px] transition duration-200 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--lime)]"
          >
            <div>
              <TrendingUp className="w-9 h-9 text-[var(--fg)] stroke-[1.6]" />
              <h2 className="mt-5 text-2xl sm:text-3xl font-extrabold tracking-tight">
                Investor
              </h2>
              <p className="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed max-w-[200px]">
                Discover promising startups.
              </p>
            </div>

            <div className="flex justify-end mt-4">
              <span className="w-11 h-11 rounded-full bg-[var(--lime)] group-hover:bg-[var(--lime-hover)] text-[#0A0A0A] flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                {loadingRole === 'investor' ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ArrowRight className="w-5 h-5 stroke-[2.2]" />
                )}
              </span>
            </div>
          </button>
        </div>

        {error && (
          <p className="mt-5 text-xs font-medium text-[var(--red-text)] text-center max-w-md">
            {error}
          </p>
        )}
      </main>

      {/* Quiet Bottom Description */}
      <footer className="relative z-10 w-full max-w-xl mx-auto px-6 pb-6 sm:pb-8 text-center">
        <p className="text-xs sm:text-sm text-[var(--fg-subtle)] leading-relaxed">
          Win your first 100 customers with €0 and connect verified traction with early investors.
        </p>
      </footer>
    </div>
  );
}
