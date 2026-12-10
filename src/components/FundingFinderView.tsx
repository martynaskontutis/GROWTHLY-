import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { DEMO_FUNDERS } from '../data/demoData.ts';
import { getMarketById } from '../data/markets.ts';
import { aiApi } from '../lib/api.ts';
import { updateUserPreferences } from '../lib/firestoreService.ts';
import type { FunderMatch, StartupProfile, UserAccount } from '../types.ts';

interface Props {
  user: UserAccount;
  startup: StartupProfile;
  onUserUpdated: (user: UserAccount) => void;
}

export function FundingFinderView({ user, startup, onUserUpdated }: Props) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [onlyMyMarket, setOnlyMyMarket] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);

  const [matches, setMatches] = useState<FunderMatch[]>([]);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState('');

  const market = getMarketById(startup.targetMarketId);
  const matchMap = useMemo(() => new Map(matches.map((m) => [m.funderId, m])), [matches]);

  const filteredFunders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEMO_FUNDERS.filter((f) => {
      if (typeFilter !== 'All' && f.type !== typeFilter) return false;
      if (onlyMyMarket && !f.regions.includes(startup.targetMarketId) && !f.regions.includes('eu')) {
        return false;
      }
      if (onlySaved && !user.shortlistedFunderIds.includes(f.id)) return false;
      if (
        q &&
        !f.name.toLowerCase().includes(q) &&
        !f.focus.toLowerCase().includes(q) &&
        !f.location.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      const ma = matchMap.get(a.id)?.priorityRank ?? 999;
      const mb = matchMap.get(b.id)?.priorityRank ?? 999;
      return ma - mb;
    });
  }, [search, typeFilter, onlyMyMarket, onlySaved, startup.targetMarketId, user.shortlistedFunderIds, matchMap]);

  async function handleRunAiMatch() {
    setMatching(true);
    setError('');
    try {
      const { matches: ranked } = await aiApi.matchFunders(startup, DEMO_FUNDERS);
      setMatches(ranked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rank funders right now.');
    } finally {
      setMatching(false);
    }
  }

  async function handleToggleSave(funderId: string) {
    const exists = user.shortlistedFunderIds.includes(funderId);
    const nextIds = exists
      ? user.shortlistedFunderIds.filter((id) => id !== funderId)
      : [...user.shortlistedFunderIds, funderId];
    try {
      const updated = await updateUserPreferences(user.id, user, {
        shortlistedFunderIds: nextIds,
      });
      onUserUpdated(updated);
    } catch {
      // Ignore transient error
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-teal-700">
            {market.flag} {market.name} · Demo directory
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">Find grants, angels & funding</h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse early-stage grants, accelerators, and angels — or let AI rank the best matches for {startup.name}.
          </p>
        </div>

        <button
          type="button"
          disabled={matching}
          onClick={handleRunAiMatch}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          {matching ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Matching...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Rank best fits for me
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search grant, angel, city..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
        >
          {['All', 'Grant', 'Angel Investor', 'Accelerator', 'Incubator', 'VC Fund', 'Startup Competition'].map(
            (t) => (
              <option key={t} value={t}>
                {t}
              </option>
            )
          )}
        </select>

        <button
          type="button"
          onClick={() => setOnlyMyMarket((v) => !v)}
          className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
            onlyMyMarket
              ? 'bg-teal-50 border-teal-300 text-teal-900'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          {market.flag} {market.name} focus
        </button>

        <button
          type="button"
          onClick={() => setOnlySaved((v) => !v)}
          className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
            onlySaved
              ? 'bg-slate-900 border-slate-900 text-white'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          Saved ({user.shortlistedFunderIds.length})
        </button>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredFunders.map((f) => {
          const saved = user.shortlistedFunderIds.includes(f.id);
          const aiMatch = matchMap.get(f.id);
          return (
            <div
              key={f.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      {f.type} · {f.location} · Demo Data
                    </p>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{f.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSave(f.id)}
                    className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                    aria-label={saved ? 'Remove from shortlist' : 'Save funder'}
                  >
                    {saved ? (
                      <BookmarkCheck className="w-4 h-4 text-teal-700" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <p className="text-sm font-bold text-teal-800 tabular-nums">{f.amountLabel}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{f.focus}</p>
                <p className="text-xs text-slate-500">
                  <strong>Needs:</strong> {f.requirements}
                </p>

                {aiMatch && (
                  <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-100 text-xs space-y-0.5">
                    <p className="font-bold text-teal-900">{aiMatch.fitLabel}</p>
                    <p className="text-teal-800">{aiMatch.matchReason}</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-400">Stages: {f.stages.join(', ')}</span>
                <a
                  href={f.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
                >
                  Website <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
