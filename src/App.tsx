import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { BuilderWorkspace } from './components/BuilderWorkspace.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { InvestorWorkspace } from './components/InvestorWorkspace.tsx';
import { RoleAuthScreen } from './components/RoleAuthScreen.tsx';
import { auth, testFirestoreConnection } from './lib/firebase.ts';
import { getOrCreateUserProfile, switchUserAccountType } from './lib/firestoreService.ts';
import type { UserAccount, UserRole } from './types.ts';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [error, setError] = useState('');
  const pendingRoleRef = useRef<UserRole | undefined>(undefined);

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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center gap-2 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
        Opening FirstHundred...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold cursor-pointer"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <RoleAuthScreen
        onRoleChosenBeforeAuth={(role) => {
          pendingRoleRef.current = role;
        }}
      />
    );
  }

  if (user.role === 'investor') {
    return (
      <InvestorWorkspace
        user={user}
        onUserUpdated={setUser}
        onSwitchRole={handleSwitchRole}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <BuilderWorkspace
      user={user}
      onUserUpdated={setUser}
      onSwitchRole={handleSwitchRole}
      onSignOut={handleSignOut}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
