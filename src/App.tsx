import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { BuilderWorkspace } from './components/BuilderWorkspace.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { InvestorWorkspace } from './components/InvestorWorkspace.tsx';
import { RoleAuthScreen } from './components/RoleAuthScreen.tsx';
import { auth, testFirestoreConnection } from './lib/firebase.ts';
import { getOrCreateUserProfile, switchUserAccountType } from './lib/firestoreService.ts';
import { ThemeProvider } from './lib/theme.tsx';
import type { UserAccount, UserRole } from './types.ts';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [error, setError] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const pendingRoleRef = useRef<UserRole | undefined>(undefined);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      try {
        setError('');
        const profile = await getOrCreateUserProfile(fbUser, pendingRoleRef.current);
        pendingRoleRef.current = undefined;
        setUser(profile);
      } catch (err) {
        console.error('Failed loading profile:', err);
        setError('Could not load your profile. Please try signing in again.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  async function handleSwitchRole() {
    if (!user) return;
    const nextRole: UserRole = user.role === 'builder' ? 'investor' : 'builder';
    const updated = await switchUserAccountType(user.id, nextRole, user);
    setUser(updated);
  }

  async function handleSignOut() {
    await signOut(auth);
    setUser(null);
  }

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-[var(--red)] text-white px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-white"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <>
        {quotaBanner}
        <div className="min-h-screen bg-[var(--bg)] text-[var(--fg-muted)] flex items-center justify-center gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--lime)]" />
          Opening Growthly...
        </div>
      </>
    );
  }

  if (error) {
    return (
      <>
        {quotaBanner}
        <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 text-center space-y-4">
            <p className="text-sm text-[var(--red-text)]">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-sm font-bold cursor-pointer"
            >
              Try again
            </button>
          </div>
        </div>
      </>
    );
  }

  if (!user) {
    return (
      <>
        {quotaBanner}
        <RoleAuthScreen
          onRoleChosenBeforeAuth={(role) => {
            pendingRoleRef.current = role;
          }}
        />
      </>
    );
  }

  if (user.role === 'investor') {
    return (
      <>
        {quotaBanner}
        <InvestorWorkspace
          user={user}
          onUserUpdated={setUser}
          onSwitchRole={handleSwitchRole}
          onSignOut={handleSignOut}
        />
      </>
    );
  }

  return (
    <>
      {quotaBanner}
      <BuilderWorkspace
        user={user}
        onUserUpdated={setUser}
        onSwitchRole={handleSwitchRole}
        onSignOut={handleSignOut}
      />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <AppShell />
      </ErrorBoundary>
    </ThemeProvider>
  );
}
