import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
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
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight">
          Growthly<span className="text-[var(--lime)]">.</span>
        </span>
        <ThemeToggle />
      </header>

      {/* Center: Only Two Buttons */}
      <main className="w-full max-w-md mx-auto flex flex-col items-center justify-center gap-6 my-auto py-12">
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => handleGoogleSignIn('builder')}
            className="min-h-[64px] px-8 py-4 rounded-2xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-60 text-[#0A0A0A] text-base font-bold tracking-tight flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {loadingRole === 'builder' ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              'Builder'
            )}
          </button>

          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => handleGoogleSignIn('investor')}
            className="min-h-[64px] px-8 py-4 rounded-2xl bg-[var(--red)] hover:bg-[var(--red-hover)] disabled:opacity-60 text-white text-base font-bold tracking-tight flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {loadingRole === 'investor' ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              'Investor'
            )}
          </button>
        </div>

        {error && (
          <p className="text-xs text-[var(--red-text)] text-center">{error}</p>
        )}
      </main>

      {/* Short Description at the Bottom */}
      <footer className="w-full max-w-xl mx-auto text-center pb-2">
        <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
          Growthly helps new founders win their first 100 customers with €0 and connects verified traction with early investors.
        </p>
      </footer>
    </div>
  );
}
