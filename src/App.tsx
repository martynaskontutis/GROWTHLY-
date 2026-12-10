import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { BuilderWorkspace } from './components/BuilderWorkspace.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { InvestorWorkspace } from './components/InvestorWorkspace.tsx';
import { RoleAuthScreen } from './components/RoleAuthScreen.tsx';
import { auth, testFirestoreConnection } from './lib/firebase.ts';
import { getOrCreateUserProfile, switchUserAccountType } from './lib/firestoreService.ts';
import {
  enterLocalSession,
  getLocalSessionUser,
  isLocalId,
  leaveToHomeScreen,
} from './lib/localStore.ts';
import { ThemeProvider } from './lib/theme.tsx';
import type { UserAccount, UserRole } from './types.ts';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        const localUser = getLocalSessionUser();
        setUser(localUser);
        setAuthReady(true);
        return;
      }

      try {
        setError('');
        const currentLocal = getLocalSessionUser();
        const profile = await getOrCreateUserProfile(fbUser, currentLocal?.role);
        setUser(profile);
      } catch (err) {
        console.error('Failed loading cloud profile:', err);
        const existingLocal = getLocalSessionUser();
        setUser(existingLocal || enterLocalSession('builder'));
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  function handleChooseRole(role: UserRole) {
    setError('');
    const localProfile = enterLocalSession(role);
    setUser(localProfile);
  }

  async function handleSwitchRole() {
    if (!user) return;
    try {
      setError('');
      const nextRole: UserRole = user.role === 'builder' ? 'investor' : 'builder';
      const updated = await switchUserAccountType(user.id, nextRole, user);
      setUser(updated);
    } catch (err) {
      console.error('Failed switching role:', err);
      setError('Could not switch workspace right now. Please try again.');
    }
  }

  async function handleReturnHome() {
    try {
      leaveToHomeScreen();
      if (user && !isLocalId(user.id)) {
        await signOut(auth);
      }
      setUser(null);
    } catch (err) {
      console.error('Failed returning home:', err);
      setUser(null);
    }
  }

  function handleWorkspaceRestored(restoredUser: UserAccount) {
    setUser(restoredUser);
    setWorkspaceVersion((v) => v + 1);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg-muted)] flex items-center justify-center gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--lime)]" />
        Opening Growthly...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center p-6">
        <div className="surface-panel max-w-sm w-full rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm text-[var(--red-text)]">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              window.location.reload();
            }}
            className="min-h-[42px] px-5 py-2 rounded-full bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#050505] text-sm font-bold cursor-pointer"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return <RoleAuthScreen onChooseRole={handleChooseRole} />;
  }

  if (user.role === 'investor') {
    return (
      <InvestorWorkspace
        key={`investor-${user.id}-${workspaceVersion}`}
        user={user}
        onUserUpdated={setUser}
        onWorkspaceRestored={handleWorkspaceRestored}
        onSwitchRole={handleSwitchRole}
        onReturnHome={handleReturnHome}
      />
    );
  }

  return (
    <BuilderWorkspace
      key={`builder-${user.id}-${workspaceVersion}`}
      user={user}
      onUserUpdated={setUser}
      onWorkspaceRestored={handleWorkspaceRestored}
      onSwitchRole={handleSwitchRole}
      onReturnHome={handleReturnHome}
    />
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
