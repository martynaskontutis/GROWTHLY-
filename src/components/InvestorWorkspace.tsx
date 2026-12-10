import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  Compass,
  Loader2,
  LogOut,
  MessageSquare,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { INDUSTRIES, TARGET_MARKETS, getMarketById } from '../data/markets.ts';
import { aiApi } from '../lib/api.ts';
import {
  createConnectionRequest,
  listMyConnections,
  listPublicStartups,
  sendConnectionMessage,
  subscribeToConnectionMessages,
  updateInvestorThesis,
  updateUserPreferences,
} from '../lib/firestoreService.ts';
import type {
  ChatMessage,
  ConnectionRequest,
  InvestorProfile,
  InvestorStartupMatch,
  StartupProfile,
  UserAccount,
} from '../types.ts';

type InvestorTab = 'discover' | 'watchlist' | 'messages' | 'thesis';

interface Props {
  user: UserAccount;
  onUserUpdated: (user: UserAccount) => void;
  onSwitchRole: () => void;
  onSignOut: () => void;
}

export function InvestorWorkspace({ user, onUserUpdated, onSwitchRole, onSignOut }: Props) {
  const [tab, setTab] = useState<InvestorTab>('discover');
  const [startups, setStartups] = useState<StartupProfile[]>([]);
  const [connections, setConnections] = useState<ConnectionRequest[]>([]);
  const [matches, setMatches] = useState<InvestorStartupMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [selectedStartup, setSelectedStartup] = useState<StartupProfile | null>(null);
  const [introNote, setIntroNote] = useState('');
  const [sendingIntro, setSendingIntro] = useState(false);

  // Messaging
  const [activeConnId, setActiveConnId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');

  // Thesis form
  const initialThesis: InvestorProfile = user.investorProfile || {
    fundName: `${user.name} Capital`,
    investorType: 'Angel Investor',
    preferredIndustries: ['B2B SaaS', 'Climate & Sustainability'],
    preferredStages: ['idea', 'prototype', 'launched'],
    preferredMarkets: ['lithuania', 'baltics', 'scandinavia', 'eu'],
    ticketSizeMin: 15000,
    ticketSizeMax: 150000,
    currency: 'EUR',
    bio: 'Backing scrappy founders proving organic customer demand with zero ad spend.',
    onboarded: true,
  };
  const [thesis, setThesis] = useState<InvestorProfile>(initialThesis);
  const [savingThesis, setSavingThesis] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const [publicList, myConns] = await Promise.all([
          listPublicStartups(),
          listMyConnections(user.id),
        ]);
        if (!mounted) return;
        setStartups(publicList);
        setConnections(myConns);
        const first = myConns.find((c) => c.status === 'accepted');
        if (first) setActiveConnId(first.id);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [user.id]);

  useEffect(() => {
    if (!activeConnId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToConnectionMessages(activeConnId, setMessages);
    return () => unsub();
  }, [activeConnId]);

  const matchMap = useMemo(() => new Map(matches.map((m) => [m.startupId, m])), [matches]);

  const visibleStartups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return startups.filter((s) => {
      if (tab === 'watchlist' && !user.watchlistStartupIds.includes(s.id)) return false;
      if (marketFilter !== 'all' && s.targetMarketId !== marketFilter) return false;
      if (stageFilter !== 'all' && s.stage !== stageFilter) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.ideaDescription.toLowerCase().includes(q) &&
        !s.industry.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [startups, tab, user.watchlistStartupIds, marketFilter, stageFilter, search]);

  async function handleToggleWatchlist(startupId: string) {
    const exists = user.watchlistStartupIds.includes(startupId);
    const nextIds = exists
      ? user.watchlistStartupIds.filter((id) => id !== startupId)
      : [...user.watchlistStartupIds, startupId];
    const updated = await updateUserPreferences(user.id, user, {
      watchlistStartupIds: nextIds,
    });
    onUserUpdated(updated);
  }

  async function handleRunAiMatch() {
    setMatching(true);
    setNotice('');
    try {
      const { matches: ranked } = await aiApi.matchStartupsForInvestor(thesis, startups);
      setMatches(ranked);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not run AI matching.');
    } finally {
      setMatching(false);
    }
  }

  async function handleRequestIntro(target: StartupProfile) {
    setSendingIntro(true);
    try {
      const conn = await createConnectionRequest({
        fromUser: user,
        toUserId: target.ownerId,
        toName: target.ownerName,
        toStartupId: target.id,
        toStartupName: target.name,
        type: 'investor_interest',
        message:
          introNote.trim() ||
          `Hi ${target.ownerName.split(' ')[0]}, I loved seeing ${target.name}’s progress in ${target.targetMarketName}. Would love to chat!`,
        isDemoTarget: Boolean(target.isDemo),
      });
      setConnections((prev) => [conn, ...prev]);
      setIntroNote('');
      setSelectedStartup(null);
      if (conn.status === 'accepted') {
        setActiveConnId(conn.id);
        setTab('messages');
      } else {
        setNotice(`Intro request sent to ${target.name}!`);
      }
    } finally {
      setSendingIntro(false);
    }
  }

  async function handleSaveThesis(e: React.FormEvent) {
    e.preventDefault();
    setSavingThesis(true);
    setNotice('');
    try {
      const updated = await updateInvestorThesis(user.id, user, { ...thesis, onboarded: true });
      onUserUpdated(updated);
      setNotice('Saved your investor preferences!');
    } finally {
      setSavingThesis(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConnId || !draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    await sendConnectionMessage(activeConnId, user, text);
  }

  const navItems: Array<{ id: InvestorTab; label: string; icon: typeof TrendingUp }> = [
    { id: 'discover', label: 'Discover', icon: TrendingUp },
    { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'thesis', label: 'My Thesis', icon: SlidersHorizontal },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 p-4 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 truncate">FirstHundred</p>
              <p className="text-xs text-slate-500 truncate">Investor view</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-2.5 transition cursor-pointer ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onSwitchRole}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 text-teal-700" />
            Switch to Builder view
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Log out ({user.name.split(' ')[0]})
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <Compass className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-slate-900">FirstHundred · Investor</span>
        </div>
        <button
          type="button"
          onClick={onSwitchRole}
          className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          Builder view
        </button>
      </header>

      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6">
          {notice && (
            <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-xs font-medium text-teal-900">
              {notice}
            </div>
          )}

          {(tab === 'discover' || tab === 'watchlist') && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    {tab === 'watchlist' ? 'Saved startups' : 'Discover early founders'}
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    See real customer-winning proof, target countries, and outreach velocity.
                  </p>
                </div>

                {tab === 'discover' && (
                  <button
                    type="button"
                    disabled={matching}
                    onClick={handleRunAiMatch}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {matching ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    Match to my thesis
                  </button>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search startup, problem, industry..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <select
                  value={marketFilter}
                  onChange={(e) => setMarketFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
                >
                  <option value="all">All countries</option>
                  {TARGET_MARKETS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.flag} {m.name}
                    </option>
                  ))}
                </select>
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
                >
                  <option value="all">All stages</option>
                  <option value="idea">Idea</option>
                  <option value="prototype">Prototype</option>
                  <option value="launched">Launched</option>
                </select>
              </div>

              {loading ? (
                <div className="py-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading startups...
                </div>
              ) : visibleStartups.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                  No startups match your current filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleStartups.map((s) => {
                    const m = getMarketById(s.targetMarketId);
                    const saved = user.watchlistStartupIds.includes(s.id);
                    const aiMatch = matchMap.get(s.id);
                    return (
                      <div
                        key={s.id}
                        className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs text-slate-500">
                                {m.flag} {m.name} · {s.industry} · {s.stage}
                                {s.isDemo ? ' · Demo Data' : ''}
                              </p>
                              <h3 className="text-base font-bold text-slate-900 mt-0.5">{s.name}</h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleWatchlist(s.id)}
                              className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
                              aria-label="Toggle watchlist"
                            >
                              {saved ? (
                                <BookmarkCheck className="w-4 h-4 text-teal-700" />
                              ) : (
                                <Bookmark className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {s.ideaDescription}
                          </p>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 pt-1 tabular-nums">
                            <span>
                              <strong className="text-slate-900">{s.customersWon}</strong>/{s.customerGoal} customers
                            </span>
                            <span>
                              <strong className="text-slate-900">{s.streakDays}d</strong> streak
                            </span>
                            <span>Budget: {s.budgetLabel}</span>
                          </div>

                          {aiMatch && (
                            <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-100 text-xs">
                              <p className="font-bold text-teal-900">{aiMatch.fitLabel}</p>
                              <p className="text-teal-800 mt-0.5">{aiMatch.matchReason}</p>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedStartup(s)}
                          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          Inspect traction & connect
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'messages' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-slate-900">Founder messages</h1>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5 bg-white border border-slate-200 rounded-2xl p-3 space-y-2 max-h-[480px] overflow-y-auto">
                  {connections.length === 0 ? (
                    <p className="text-xs text-slate-500 p-4 text-center">
                      No intros yet — open any startup in Discover to send a quick note.
                    </p>
                  ) : (
                    connections.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveConnId(c.id)}
                        className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                          activeConnId === c.id
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-100 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {c.toStartupName || c.toName}
                          </span>
                          <span className="text-[11px] text-slate-500 capitalize">{c.status}</span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{c.message}</p>
                      </button>
                    ))
                  )}
                </div>

                <div className="md:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col h-[480px]">
                  {!activeConnId ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
                      Select a founder thread on the left.
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 overflow-y-auto py-2 space-y-2.5">
                        {messages.map((m) => (
                          <div
                            key={m.id}
                            className={`p-3 rounded-2xl text-sm max-w-[85%] ${
                              m.senderId === user.id
                                ? 'bg-slate-900 text-white ml-auto'
                                : 'bg-slate-100 text-slate-800 mr-auto'
                            }`}
                          >
                            <p className="text-[11px] opacity-75 mb-0.5">{m.senderName}</p>
                            <p>{m.text}</p>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleSendMessage} className="flex gap-2 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="Message founder..."
                          className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={!draft.trim()}
                          className="min-w-[42px] min-h-[42px] rounded-xl bg-slate-900 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'thesis' && (
            <form
              onSubmit={handleSaveThesis}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 max-w-2xl shadow-sm"
            >
              <div>
                <h1 className="text-xl font-bold text-slate-900">Your investor preferences</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Used to match you with relevant startups.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fund or angel name
                  </label>
                  <input
                    type="text"
                    value={thesis.fundName}
                    onChange={(e) => setThesis({ ...thesis, fundName: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Investor type
                  </label>
                  <select
                    value={thesis.investorType}
                    onChange={(e) =>
                      setThesis({
                        ...thesis,
                        investorType: e.target.value as InvestorProfile['investorType'],
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {['Angel Investor', 'VC Fund', 'Accelerator', 'Incubator', 'Grant', 'Scout'].map(
                      (t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Industries you like
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {INDUSTRIES.slice(0, 8).map((ind) => {
                    const active = thesis.preferredIndustries.includes(ind);
                    return (
                      <button
                        key={ind}
                        type="button"
                        onClick={() =>
                          setThesis({
                            ...thesis,
                            preferredIndustries: active
                              ? thesis.preferredIndustries.filter((x) => x !== ind)
                              : [...thesis.preferredIndustries, ind],
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                          active
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {ind}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short bio
                </label>
                <textarea
                  rows={3}
                  value={thesis.bio}
                  onChange={(e) => setThesis({ ...thesis, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingThesis}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
              >
                {savingThesis ? 'Saving...' : 'Save preferences'}
              </button>
            </form>
          )}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 px-1 py-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[50px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                active ? 'text-slate-900 bg-slate-100' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Startup Detail Modal */}
      {selectedStartup && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-slate-500">
                  {getMarketById(selectedStartup.targetMarketId).flag}{' '}
                  {selectedStartup.targetMarketName} · {selectedStartup.industry}
                </p>
                <h2 className="text-xl font-bold text-slate-900">{selectedStartup.name}</h2>
                <p className="text-xs text-slate-500">Founder: {selectedStartup.ownerName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStartup(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {selectedStartup.ideaDescription}
            </p>

            <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-3 tabular-nums">
              <div>
                <p className="text-lg font-bold text-slate-900">{selectedStartup.customersWon}</p>
                <p className="text-[11px] text-slate-500">Customers</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">{selectedStartup.leadsContacted}</p>
                <p className="text-[11px] text-slate-500">Contacted</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">{selectedStartup.streakDays}d</p>
                <p className="text-[11px] text-slate-500">Streak</p>
              </div>
            </div>

            {selectedStartup.currentProgress && (
              <p className="text-xs text-slate-600">
                <strong>Progress:</strong> {selectedStartup.currentProgress}
              </p>
            )}

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700">
                Send a quick intro note
              </label>
              <textarea
                rows={2}
                value={introNote}
                onChange={(e) => setIntroNote(e.target.value)}
                placeholder={`Hi ${selectedStartup.ownerName.split(' ')[0]}, I'd love to learn more about ${selectedStartup.name}...`}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="button"
                disabled={sendingIntro}
                onClick={() => handleRequestIntro(selectedStartup)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {sendingIntro ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageSquare className="w-4 h-4" />
                )}
                Connect & message founder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
