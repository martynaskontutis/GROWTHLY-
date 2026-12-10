import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Compass, Loader2, Rocket, TrendingUp } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase.ts';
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
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      {/* Simple top bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">FirstHundred</span>
            <p className="text-xs text-slate-500">First 100 customers with €0</p>
          </div>
        </div>
        <span className="text-xs text-slate-500 hidden sm:inline">
          Pick your side to jump right in
        </span>
      </header>

      {/* Main content: opens straight into two clean sections — Builder and Investor */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-10 flex flex-col justify-center">
        <div className="max-w-2xl mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
            How are you jumping in today?
          </h1>
          <p className="text-base text-slate-600 mt-2">
            Choose <strong className="text-slate-900">Builder</strong> to get a real country-by-country plan for your first 100 customers, or <strong className="text-slate-900">Investor</strong> to spot founders proving real traction.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* BUILDER SECTION */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-teal-600/60 transition shadow-sm">
            <div className="h-44 sm:h-52 relative bg-slate-100 overflow-hidden">
              <img
                src="/src/assets/images/builder_studio_hero_1796889645459.jpg"
                alt="Founder working on early customer plan"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-slate-900/15 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center gap-2 text-white">
                <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center">
                  <Rocket className="w-4 h-4" />
                </div>
                <span className="text-xl font-bold tracking-tight">Builder (Founder)</span>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-base font-semibold text-slate-900">
                  Turn your idea into your first 100 customers — even on a €0 budget.
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pick any country on the map, get real local market research, follow bite-sized daily tasks that adapt to your results, and find grants, angels, and co-builders.
                </p>
                <p className="text-xs text-slate-500 pt-1">
                  Real map & local data · Daily adaptive plan · Funding & partner match
                </p>
              </div>

              <button
                type="button"
                disabled={loadingRole !== null}
                onClick={() => handleGoogleSignIn('builder')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition cursor-pointer"
              >
                {loadingRole === 'builder' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Opening your Builder workspace...
                  </>
                ) : (
                  <>
                    Continue with Google as Builder
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </section>

          {/* INVESTOR SECTION */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-slate-900/40 transition shadow-sm">
            <div className="h-44 sm:h-52 relative bg-slate-100 overflow-hidden">
              <img
                src="/src/assets/images/investor_briefing_hero_1796889645125.jpg"
                alt="Investor reviewing early startup traction"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-slate-900/15 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center gap-2 text-white">
                <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <span className="text-xl font-bold tracking-tight">Investor</span>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-base font-semibold text-slate-900">
                  Discover scrappy founders with real proof, not just slide decks.
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Filter startups by country, stage, and traction, inspect logged customer-winning evidence, save favorites to your watchlist, and message founders directly.
                </p>
                <p className="text-xs text-slate-500 pt-1">
                  Real traction logs · Market & stage filters · Direct founder chat
                </p>
              </div>

              <button
                type="button"
                disabled={loadingRole !== null}
                onClick={() => handleGoogleSignIn('investor')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition cursor-pointer"
              >
                {loadingRole === 'investor' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Opening your Investor workspace...
                  </>
                ) : (
                  <>
                    Continue with Google as Investor
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </section>
        </div>

        <p className="text-xs text-slate-400 mt-6 text-center">
          You can switch between Builder and Investor anytime inside the app.
        </p>
      </main>
    </div>
  );
}
