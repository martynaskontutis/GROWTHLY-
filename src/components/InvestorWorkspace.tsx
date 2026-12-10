import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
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
import { ThemeToggle } from '../lib/theme.tsx';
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

  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [selectedStartup, setSelectedStartup] = useState<StartupProfile | null>(null);
  const [introNote, setIntroNote] = useState('');
  const [sendingIntro, setSendingIntro] = useState(false);

  const [activeConnId, setActiveConnId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');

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
          `Hi ${target.ownerName.split(' ')[0]}, I’m interested in ${target.name}’s progress in ${target.targetMarketName}. Would love to connect.`,
        isDemoTarget: Boolean(target.isDemo),
      });
      setConnections((prev) => [conn, ...prev]);
      setIntroNote('');
      setSelectedStartup(null);
      if (conn.status === 'accepted') {
        setActiveConnId(conn.id);
        setTab('messages');
      } else {
        setNotice(`Intro request sent to ${target.name}.`);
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
      setNotice('Preferences saved.');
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
    { id: 'thesis', label: 'Thesis', icon: SlidersHorizontal },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-[var(--surface)] border-r border-[var(--border)] p-4 justify-between">
        <div className="space-y-6">
          <div className="px-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight">
                Growthly<span className="text-[var(--red)]">.</span>
              </p>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">Investor</p>
            </div>
            <ThemeToggle compact />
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
                    active
                      ? 'bg-[var(--red)] text-white font-bold'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-2)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 pt-4 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={onSwitchRole}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[var(--lime-text)] hover:bg-[var(--lime-tint)] flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            Builder view
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur border-b border-[var(--border)] px-4 py-3 flex items-center justify-between">
        <span className="font-bold text-base tracking-tight">
          Growthly<span className="text-[var(--red)]">.</span>
        </span>
        <div className="flex items-center gap-1.5">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={onSwitchRole}
            className="min-h-[38px] px-2.5 rounded-xl border border-[var(--lime-border)] text-[var(--lime-text)] text-xs font-bold cursor-pointer"
          >
            Builder
          </button>
        </div>
      </header>

      <main className="flex-1 lg:pl-60 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6">
          {notice && (
            <div className="rounded-xl bg-[var(--lime-tint)] border border-[var(--lime-border)] px-4 py-3 text-xs font-medium">
              {notice}
            </div>
          )}

          {(tab === 'discover' || tab === 'watchlist') && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold">
                    {tab === 'watchlist' ? 'Watchlist' : 'Discover startups'}
                  </h1>
                </div>

                {tab === 'discover' && (
                  <button
                    type="button"
                    disabled={matching}
                    onClick={handleRunAiMatch}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-hover)] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {matching ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    Match to thesis
                  </button>
                )}
              </div>

              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search startup, industry..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
                  />
                </div>
                <select
                  value={marketFilter}
                  onChange={(e) => setMarketFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-xs font-semibold"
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
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-xs font-semibold"
                >
                  <option value="all">All stages</option>
                  <option value="idea">Idea</option>
                  <option value="prototype">Prototype</option>
                  <option value="launched">Launched</option>
                </select>
              </div>

              {loading ? (
                <div className="py-12 text-center text-sm text-[var(--fg-muted)] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--red)]" /> Loading...
                </div>
              ) : visibleStartups.length === 0 ? (
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-8 text-center text-sm text-[var(--fg-muted)]">
                  No startups match your filter.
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
                        className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs text-[var(--fg-muted)]">
                                {m.flag} {m.name} · {s.industry} · {s.stage}
                                {s.isDemo ? ' · Demo Data' : ''}
                              </p>
                              <h3 className="text-base font-bold mt-0.5">{s.name}</h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleWatchlist(s.id)}
                              className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--fg-muted)] cursor-pointer"
                              aria-label="Toggle watchlist"
                            >
                              {saved ? (
                                <BookmarkCheck className="w-4 h-4 text-[var(--lime-text)]" />
                              ) : (
                                <Bookmark className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          <p className="text-xs text-[var(--fg-muted)] leading-relaxed line-clamp-3">
                            {s.ideaDescription}
                          </p>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--fg-muted)] pt-1 tabular-nums">
                            <span>
                              <strong className="text-[var(--lime-text)]">{s.customersWon}</strong>/{s.customerGoal} customers
                            </span>
                            <span>
                              <strong className="text-[var(--fg)]">{s.streakDays}d</strong> streak
                            </span>
                            <span>{s.budgetLabel}</span>
                          </div>

                          {aiMatch && (
                            <div className="p-3 rounded-xl bg-[var(--lime-tint)] border border-[var(--lime-border)] text-xs">
                              <p className="font-bold">{aiMatch.fitLabel}</p>
                              <p className="text-[var(--fg-muted)] mt-0.5">{aiMatch.matchReason}</p>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedStartup(s)}
                          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[var(--red)] hover:bg-[var(--red-hover)] text-white text-xs font-bold cursor-pointer"
                        >
                          Inspect & connect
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
              <h1 className="text-2xl font-bold">Messages</h1>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-3 space-y-2 max-h-[480px] overflow-y-auto">
                  {connections.length === 0 ? (
                    <p className="text-xs text-[var(--fg-muted)] p-4 text-center">
                      No messages yet.
                    </p>
                  ) : (
                    connections.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveConnId(c.id)}
                        className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                          activeConnId === c.id
                            ? 'border-[var(--red)] bg-[var(--red-tint)]'
                            : 'border-[var(--border)] hover:bg-[var(--surface-2)]'
                        }`}
                      >
                        <div className="flex justify-between gap-2">
                          <span className="text-sm font-bold truncate">
                            {c.toStartupName || c.toName}
                          </span>
                          <span className="text-[11px] text-[var(--fg-muted)] capitalize">
                            {c.status}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--fg-muted)] line-clamp-1 mt-0.5">
                          {c.message}
                        </p>
                      </button>
                    ))
                  )}
                </div>

                <div className="md:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 flex flex-col h-[480px]">
                  {!activeConnId ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-[var(--fg-muted)]">
                      Select a conversation.
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 overflow-y-auto py-2 space-y-2.5">
                        {messages.map((m) => (
                          <div
                            key={m.id}
                            className={`p-3 rounded-2xl text-sm max-w-[85%] ${
                              m.senderId === user.id
                                ? 'bg-[var(--red)] text-white ml-auto'
                                : 'bg-[var(--bg)] border border-[var(--border)] mr-auto'
                            }`}
                          >
                            <p className="text-[11px] opacity-75 mb-0.5">{m.senderName}</p>
                            <p>{m.text}</p>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleSendMessage} className="flex gap-2 pt-2 border-t border-[var(--border)]">
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="Message founder..."
                          className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
                        />
                        <button
                          type="submit"
                          disabled={!draft.trim()}
                          className="min-w-[42px] min-h-[42px] rounded-xl bg-[var(--red)] hover:bg-[var(--red-hover)] text-white flex items-center justify-center cursor-pointer"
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
              className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4 max-w-2xl"
            >
              <h1 className="text-xl font-bold">Investor thesis</h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                    Fund or angel name
                  </label>
                  <input
                    type="text"
                    value={thesis.fundName}
                    onChange={(e) => setThesis({ ...thesis, fundName: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                    Type
                  </label>
                  <select
                    value={thesis.investorType}
                    onChange={(e) =>
                      setThesis({
                        ...thesis,
                        investorType: e.target.value as InvestorProfile['investorType'],
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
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
                <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">
                  Industries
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
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-[var(--red)] border-[var(--red)] text-white'
                            : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)]'
                        }`}
                      >
                        {ind}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={thesis.bio}
                  onChange={(e) => setThesis({ ...thesis, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingThesis}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-hover)] text-white text-sm font-bold cursor-pointer"
              >
                {savingThesis ? 'Saving...' : 'Save thesis'}
              </button>
            </form>
          )}
        </div>
      </main>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface)] border-t border-[var(--border)] grid grid-cols-4 px-1 py-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[50px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                active ? 'bg-[var(--red)] text-white font-bold' : 'text-[var(--fg-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {selectedStartup && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[var(--bg)] text-[var(--fg)] border border-[var(--border)] rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--fg-muted)]">
                  {getMarketById(selectedStartup.targetMarketId).flag}{' '}
                  {selectedStartup.targetMarketName} · {selectedStartup.industry}
                </p>
                <h2 className="text-xl font-bold">{selectedStartup.name}</h2>
                <p className="text-xs text-[var(--fg-muted)]">{selectedStartup.ownerName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStartup(null)}
                className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-[var(--surface)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-[var(--fg-muted)]" />
              </button>
            </div>

            <p className="text-sm text-[var(--fg-muted)] leading-relaxed">
              {selectedStartup.ideaDescription}
            </p>

            <div className="grid grid-cols-3 gap-2 text-center bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3 tabular-nums">
              <div>
                <p className="text-lg font-bold text-[var(--lime-text)]">
                  {selectedStartup.customersWon}
                </p>
                <p className="text-[11px] text-[var(--fg-muted)]">Customers</p>
              </div>
              <div>
                <p className="text-lg font-bold">{selectedStartup.leadsContacted}</p>
                <p className="text-[11px] text-[var(--fg-muted)]">Contacted</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[var(--red-text)]">
                  {selectedStartup.streakDays}d
                </p>
                <p className="text-[11px] text-[var(--fg-muted)]">Streak</p>
              </div>
            </div>

            {selectedStartup.currentProgress && (
              <p className="text-xs text-[var(--fg-muted)]">
                <strong className="text-[var(--fg)]">Progress:</strong>{' '}
                {selectedStartup.currentProgress}
              </p>
            )}

            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              <label className="block text-xs font-semibold text-[var(--fg-muted)]">
                Intro note
              </label>
              <textarea
                rows={2}
                value={introNote}
                onChange={(e) => setIntroNote(e.target.value)}
                placeholder={`Hi ${selectedStartup.ownerName.split(' ')[0]}, I'd love to learn more about ${selectedStartup.name}...`}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] text-sm"
              />
              <button
                type="button"
                disabled={sendingIntro}
                onClick={() => handleRequestIntro(selectedStartup)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--red)] hover:bg-[var(--red-hover)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {sendingIntro ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageSquare className="w-4 h-4" />
                )}
                Connect & message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
