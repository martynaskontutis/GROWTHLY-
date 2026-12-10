import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import investorHorizonImg from '../assets/images/investor_studio_horizon_1796896954552.jpg';
import { INDUSTRIES, getMarketById } from '../data/markets.ts';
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
import { isGuestEmail } from '../lib/localStore.ts';
import { ThemeToggle } from '../lib/theme.tsx';
import type {
  ChatMessage,
  ConnectionRequest,
  InvestorProfile,
  InvestorStartupMatch,
  StartupProfile,
  UserAccount,
} from '../types.ts';
import { AttachEmailModal } from './AttachEmailModal.tsx';
import { BrandMark } from './BrandMark.tsx';

type InvestorTab = 'discover' | 'watchlist' | 'messages' | 'profile';
type QuickFilter = 'all' | 'seed' | 'nordics' | 'baltics' | 'lithuania' | 'best_match';

interface Props {
  user: UserAccount;
  onUserUpdated: (user: UserAccount) => void;
  onWorkspaceRestored: (user: UserAccount) => void;
  onSwitchRole: () => void;
  onReturnHome: () => void;
}

function shortMarketLabel(marketId: string, fallbackName: string): string {
  if (marketId === 'scandinavia') return 'Nordics';
  if (marketId === 'dach') return 'DACH';
  if (marketId === 'uk') return 'UK';
  if (marketId === 'usa') return 'USA';
  return fallbackName;
}

function getStartupPlanStatus(s: StartupProfile): { label: string; overdue: boolean } {
  if (s.plan?.tasks?.length) {
    const pending = s.plan.tasks.filter((t) => t.status !== 'completed');
    const done = s.plan.tasks.filter((t) => t.status === 'completed');
    if (done.length === 0 && pending.length >= 2) {
      return { label: `${Math.min(3, pending.length)} tasks overdue`, overdue: true };
    }
    return { label: 'On plan', overdue: false };
  }
  if (s.streakDays <= 4 && s.customersWon < 25) {
    return { label: '2 tasks overdue', overdue: true };
  }
  return { label: 'On plan', overdue: false };
}

export function InvestorWorkspace({
  user,
  onUserUpdated,
  onWorkspaceRestored,
  onSwitchRole,
  onReturnHome,
}: Props) {
  const [tab, setTab] = useState<InvestorTab>('discover');
  const [startups, setStartups] = useState<StartupProfile[]>([]);
  const [connections, setConnections] = useState<ConnectionRequest[]>([]);
  const [matches, setMatches] = useState<InvestorStartupMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);

  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [selectedStartup, setSelectedStartup] = useState<StartupProfile | null>(null);
  const [introNote, setIntroNote] = useState('');
  const [sendingIntro, setSendingIntro] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);

  const [activeConnId, setActiveConnId] = useState<string | null>(null);
  const [composeTargetId, setComposeTargetId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');

  const hasSavedEmail = !isGuestEmail(user.email);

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
        const first = myConns.find((c) => c.status === 'accepted') || myConns[0];
        if (first) {
          setActiveConnId(first.id);
        } else if (publicList.length > 0) {
          setComposeTargetId(publicList[0].id);
        }
      } catch {
        if (mounted) setNotice('Could not load all investor data. Showing available startups.');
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
  const connectedStartupIds = useMemo(
    () => new Set(connections.map((c) => c.toStartupId).filter(Boolean)),
    [connections]
  );

  const visibleStartups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = startups.filter((s) => {
      if (tab === 'watchlist' && !user.watchlistStartupIds.includes(s.id)) return false;
      if (quickFilter === 'seed' && s.stage !== 'launched') return false;
      if (
        quickFilter === 'nordics' &&
        !['scandinavia', 'sweden', 'norway', 'denmark', 'finland'].includes(s.targetMarketId)
      ) {
        return false;
      }
      if (
        quickFilter === 'baltics' &&
        !['baltics', 'lithuania', 'latvia', 'estonia'].includes(s.targetMarketId)
      ) {
        return false;
      }
      if (quickFilter === 'lithuania' && s.targetMarketId !== 'lithuania') return false;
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

    if (quickFilter === 'best_match' && matches.length > 0) {
      const rank = (label?: InvestorStartupMatch['fitLabel']) =>
        label === 'Strong match' ? 3 : label === 'Relevant' ? 2 : label === 'Early watch' ? 1 : 0;
      return [...list].sort((a, b) => {
        const rankA = rank(matchMap.get(a.id)?.fitLabel);
        const rankB = rank(matchMap.get(b.id)?.fitLabel);
        return rankB - rankA;
      });
    }
    return list;
  }, [startups, tab, user.watchlistStartupIds, quickFilter, search, matches, matchMap]);

  async function handleToggleWatchlist(startupId: string) {
    const exists = user.watchlistStartupIds.includes(startupId);
    const nextIds = exists
      ? user.watchlistStartupIds.filter((id) => id !== startupId)
      : [...user.watchlistStartupIds, startupId];
    try {
      const updated = await updateUserPreferences(user.id, user, {
        watchlistStartupIds: nextIds,
      });
      onUserUpdated(updated);
    } catch {
      setNotice('Could not update watchlist right now.');
    }
  }

  async function handleBestMatchFilter() {
    setQuickFilter('best_match');
    if (matches.length > 0 || matching) return;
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

  function scheduleDemoFounderReply(connId: string, founderName: string, startupName: string) {
    setTimeout(() => {
      const demoFounder: UserAccount = {
        id: `demo-founder-${connId}`,
        email: 'founder@growthly.local',
        name: `${founderName} (${startupName})`,
        role: 'builder',
        notificationsEnabled: false,
        notificationTime: '09:00',
        watchlistStartupIds: [],
        shortlistedFunderIds: [],
        createdAt: new Date().toISOString(),
      };
      sendConnectionMessage(
        connId,
        demoFounder,
        `Thanks for reaching out about ${startupName}! Happy to share our latest customer traction, SWOT/PESTEL validation, and metrics — feel free to ask anything here.`
      ).catch(() => {
        // Non-fatal
      });
    }, 650);
  }

  async function handleRequestIntro(target: StartupProfile, customText?: string) {
    setSendingIntro(true);
    setNotice('');
    try {
      const existing = connections.find((c) => c.toStartupId === target.id);
      if (existing) {
        setActiveConnId(existing.id);
        setComposeTargetId(null);
        setSelectedStartup(null);
        setTab('messages');
        if (customText?.trim()) {
          await sendConnectionMessage(existing.id, user, customText.trim());
        }
        return;
      }

      const openingMessage =
        customText?.trim() ||
        introNote.trim() ||
        `Hi ${target.ownerName.split(' ')[0]}, I’m interested in ${target.name}’s progress in ${target.targetMarketName}. Would love to connect.`;

      const conn = await createConnectionRequest({
        fromUser: user,
        toUserId: target.ownerId,
        toName: target.ownerName,
        toStartupId: target.id,
        toStartupName: target.name,
        type: 'investor_interest',
        message: openingMessage,
        isDemoTarget: Boolean(target.isDemo),
      });
      setConnections((prev) => [conn, ...prev]);
      setIntroNote('');
      setSelectedStartup(null);
      setActiveConnId(conn.id);
      setComposeTargetId(null);
      setTab('messages');
      if (target.isDemo && conn.status === 'accepted') {
        scheduleDemoFounderReply(conn.id, target.ownerName.split(' ')[0], target.name);
      }
    } catch {
      setNotice('Could not send interest right now. Please try again.');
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
      setNotice('Profile saved.');
    } catch {
      setNotice('Could not save profile right now.');
    } finally {
      setSavingThesis(false);
    }
  }

  const activeConn = connections.find((c) => c.id === activeConnId) || null;
  const unconnectedStartups = useMemo(
    () => startups.filter((s) => !connectedStartupIds.has(s.id)),
    [startups, connectedStartupIds]
  );
  const composeTarget = useMemo(() => {
    if (activeConn) return null;
    if (composeTargetId) {
      return startups.find((s) => s.id === composeTargetId) || startups[0] || null;
    }
    return unconnectedStartups[0] || startups[0] || null;
  }, [activeConn, composeTargetId, startups, unconnectedStartups]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;

    if (!activeConn && composeTarget) {
      setDraft('');
      await handleRequestIntro(composeTarget, text);
      return;
    }

    if (!activeConnId) return;
    setDraft('');
    try {
      await sendConnectionMessage(activeConnId, user, text);
    } catch {
      setDraft(text);
      setNotice('Could not send message. Please try again.');
    }
  }

  const navItems: Array<{ id: InvestorTab; label: string; icon: typeof TrendingUp }> = [
    { id: 'discover', label: 'Discover', icon: TrendingUp },
    { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const filterChips: Array<{ id: QuickFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'seed', label: 'Seed' },
    { id: 'nordics', label: 'Nordics' },
    { id: 'baltics', label: 'Baltics' },
    { id: 'best_match', label: 'Best match' },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 overflow-y-auto bg-[var(--bg)] border-r border-[var(--border)] px-4 py-6 justify-between">
        <div className="space-y-7">
          <div className="px-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onReturnHome}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <BrandMark tone="red" />
              <span className="text-base font-extrabold tracking-tight group-hover:text-[var(--red-text)] transition">
                Growthly
              </span>
            </button>
            <ThemeToggle compact />
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm text-left transition cursor-pointer ${
                    active
                      ? 'bg-[var(--surface-2)] text-[var(--fg)] font-semibold'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 pt-4 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={() => setShowEmailModal(true)}
            className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer ${
              hasSavedEmail
                ? 'bg-[var(--lime-tint)] border border-[var(--lime-border)] text-[var(--fg)]'
                : 'border border-[var(--border)] hover:border-[var(--lime)] text-[var(--fg)] hover:bg-[var(--surface)]'
            }`}
          >
            <Mail className="w-4 h-4 shrink-0 text-[var(--lime-text)]" />
            <span className="truncate">{hasSavedEmail ? user.email : 'Attach email'}</span>
          </button>

          <button
            type="button"
            onClick={onSwitchRole}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)] flex items-center gap-2.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            Switch to Builder
          </button>

          <button
            type="button"
            onClick={onReturnHome}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)] flex items-center gap-2.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Start screen
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur border-b border-[var(--border)] px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onReturnHome}
          className="flex items-center gap-2 cursor-pointer"
        >
          <BrandMark tone="red" size="sm" />
          <span className="font-extrabold text-sm tracking-tight">Growthly</span>
        </button>
        <div className="flex items-center gap-1.5">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={() => setShowEmailModal(true)}
            aria-label={hasSavedEmail ? 'Saved email' : 'Attach email'}
            className={`min-h-[36px] px-2.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
              hasSavedEmail
                ? 'border-[var(--lime-border)] bg-[var(--lime-tint)] text-[var(--fg)]'
                : 'border-[var(--border)] text-[var(--fg-muted)]'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-[var(--lime-text)]" />
            <span className="hidden sm:inline">{hasSavedEmail ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={onSwitchRole}
            className="min-h-[36px] px-3 rounded-full border border-[var(--border)] text-xs font-semibold cursor-pointer"
          >
            Builder
          </button>
        </div>
      </header>

      <main className="relative flex-1 lg:ml-60 pb-24 lg:pb-12 overflow-x-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-0 right-0 left-0 lg:left-60 h-64 overflow-hidden"
        >
          <div
            className="mx-auto -mt-36 w-[85%] max-w-3xl h-56 rounded-full blur-[90px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 5%, var(--red) 42%, var(--lime) 68%, transparent 95%)',
              opacity: 0.14,
            }}
          />
        </div>
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          {notice && (
            <div className="rounded-2xl bg-[var(--lime-tint)] border border-[var(--lime-border)] px-4 py-3 text-xs font-medium">
              {notice}
            </div>
          )}

          {(tab === 'discover' || tab === 'watchlist') && (
            <>
              {/* Minimalistic Studio-Lit Editorial Header Banner */}
              <section className="relative overflow-hidden rounded-[28px] border border-[var(--border)] bg-[#050505] text-white px-6 sm:px-8 py-6 sm:py-7">
                <img
                  src={investorHorizonImg}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-75"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050505]/92 via-[#050505]/60 to-[#050505]/25"
                />

                <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3 font-mono text-[11px] text-white/70 tracking-[0.14em] uppercase">
                      <span>+</span>
                      <span>INVESTOR · LIVE & DEMO TRACTION</span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                      {tab === 'watchlist' ? 'Watchlist' : 'Discover'}
                    </h1>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSearch((s) => !s)}
                    className="min-h-[38px] px-4 py-1.5 rounded-full border border-white/20 bg-white/10 backdrop-blur-md text-xs font-semibold text-white/85 hover:text-white hover:border-white/45 inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Search
                  </button>
                </div>
              </section>

              {/* Clean Filter Pills Row */}
              <div className="flex flex-wrap items-center gap-2">
                {filterChips.map((chip) => {
                  const active = quickFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() =>
                        chip.id === 'best_match'
                          ? handleBestMatchFilter()
                          : setQuickFilter(chip.id)
                      }
                      className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[var(--inv-bg)] text-[var(--inv-fg)]'
                          : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {chip.id === 'best_match' && matching && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {showSearch && (
                <div className="relative max-w-md">
                  <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by startup name or industry..."
                    className="w-full min-h-[42px] pl-10 pr-4 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] text-sm focus:border-[var(--lime)] focus:outline-none"
                  />
                </div>
              )}

              {loading ? (
                <div className="py-12 text-center text-sm text-[var(--fg-muted)] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--lime)]" /> Loading startups...
                </div>
              ) : visibleStartups.length === 0 ? (
                <div className="surface-panel rounded-[22px] p-8 text-center text-sm text-[var(--fg-muted)]">
                  {tab === 'watchlist'
                    ? 'No startups in your watchlist yet.'
                    : 'No startups match this filter.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {visibleStartups.map((s) => {
                    const m = getMarketById(s.targetMarketId);
                    const saved = user.watchlistStartupIds.includes(s.id);
                    const interested = connectedStartupIds.has(s.id);
                    const aiMatch = matchMap.get(s.id);
                    const status = getStartupPlanStatus(s);
                    const pct = Math.min(
                      100,
                      Math.round((s.customersWon / Math.max(1, s.customerGoal)) * 100)
                    );

                    return (
                      <div
                        key={s.id}
                        className="surface-panel rounded-[22px] p-5 flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] transition-all duration-200"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedStartup(s)}
                              className="text-left group cursor-pointer min-w-0"
                            >
                              <h3 className="text-base sm:text-lg font-extrabold tracking-tight group-hover:text-[var(--lime-text)] transition truncate">
                                {s.name}
                              </h3>
                            </button>
                            <span className="px-2.5 py-1 rounded-full border border-[var(--border)] text-[11px] font-medium text-[var(--fg-muted)] shrink-0 whitespace-nowrap">
                              {shortMarketLabel(m.id, m.name)}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-[var(--fg-muted)] line-clamp-1">
                            {s.ideaDescription}
                          </p>

                          <div className="w-full h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[var(--lime)] rounded-full"
                              style={{ width: `${Math.max(pct, s.customersWon > 0 ? 6 : 0)}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                            <span className="font-semibold">
                              {s.customersWon} / {s.customerGoal} customers
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                                status.overdue
                                  ? 'bg-[var(--red)] text-white'
                                  : 'bg-[var(--lime)] text-[#050505]'
                              }`}
                            >
                              {status.label}
                            </span>
                          </div>

                          {aiMatch && (
                            <p className="text-[11px] text-[var(--lime-text)] font-medium line-clamp-2 pt-0.5">
                              <Sparkles className="w-3 h-3 inline mr-1" />
                              {aiMatch.fitLabel}: {aiMatch.matchReason}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleWatchlist(s.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                              saved
                                ? 'border-[var(--lime)] bg-[var(--lime-tint)] text-[var(--lime-text)]'
                                : 'border-[var(--border-strong)] bg-transparent hover:bg-[var(--surface-2)] text-[var(--fg)]'
                            }`}
                          >
                            {saved ? 'Watchlisted' : 'Watchlist'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedStartup(s)}
                            className="min-h-[40px] px-3 py-2 rounded-xl bg-[var(--inv-bg)] hover:opacity-90 text-[var(--inv-fg)] text-xs font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            {interested ? 'Message' : 'Express interest'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'messages' && (
            <div className="space-y-4">
              <div>
                <p className="font-mono text-xs text-[var(--fg-muted)] tracking-tight uppercase">
                  + INVESTOR
                </p>
                <h1 className="text-3xl font-extrabold tracking-tight mt-1">Messages</h1>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5 surface-panel rounded-[22px] p-3.5 space-y-3 max-h-[520px] overflow-y-auto">
                  {connections.length > 0 && (
                    <div className="space-y-2">
                      <p className="px-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
                        Active threads
                      </p>
                      {connections.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setActiveConnId(c.id);
                            setComposeTargetId(null);
                          }}
                          className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                            activeConnId === c.id
                              ? 'border-[var(--lime)] bg-[var(--lime-tint)]'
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
                      ))}
                    </div>
                  )}

                  {unconnectedStartups.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="px-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
                        Start a conversation
                      </p>
                      {unconnectedStartups.map((s) => {
                        const selected = !activeConn && composeTarget?.id === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setActiveConnId(null);
                              setComposeTargetId(s.id);
                            }}
                            className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                              selected
                                ? 'border-[var(--lime)] bg-[var(--lime-tint)]'
                                : 'border-[var(--border)] hover:bg-[var(--surface-2)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{s.name}</p>
                              <p className="text-[11px] text-[var(--fg-muted)] truncate">
                                {s.ownerName} · {shortMarketLabel(s.targetMarketId, s.targetMarketName)}
                              </p>
                            </div>
                            <span className="shrink-0 w-7 h-7 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--lime-text)]">
                              <Plus className="w-3.5 h-3.5" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="md:col-span-7 surface-panel rounded-[22px] p-4 flex flex-col h-[520px]">
                  {activeConn ? (
                    <>
                      <div className="pb-3 border-b border-[var(--border)]">
                        <p className="text-sm font-bold">
                          {activeConn.toStartupName || activeConn.toName}
                        </p>
                        <p className="text-xs text-[var(--fg-muted)]">
                          {activeConn.toName} · {activeConn.status}
                        </p>
                      </div>

                      <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                        {messages.length === 0 ? (
                          <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg-muted)]">
                            {activeConn.message}
                          </div>
                        ) : (
                          messages.map((m) => (
                            <div
                              key={m.id}
                              className={`p-3 rounded-2xl text-sm max-w-[85%] ${
                                m.senderId === user.id
                                  ? 'bg-[var(--inv-bg)] text-[var(--inv-fg)] ml-auto'
                                  : 'bg-[var(--bg)] border border-[var(--border)] mr-auto'
                              }`}
                            >
                              <p className="text-[11px] opacity-70 mb-0.5">{m.senderName}</p>
                              <p>{m.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      <form
                        onSubmit={handleSendMessage}
                        className="flex gap-2 pt-3 border-t border-[var(--border)]"
                      >
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="Write a message to the founder..."
                          className="flex-1 min-h-[44px] px-4 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-sm focus:border-[var(--lime)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!draft.trim()}
                          className="min-w-[44px] min-h-[44px] px-4 rounded-full bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#050505] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                          aria-label="Send message"
                        >
                          <Send className="w-4 h-4" />
                          <span className="hidden sm:inline">Send</span>
                        </button>
                      </form>
                    </>
                  ) : composeTarget ? (
                    <>
                      <div className="pb-3 border-b border-[var(--border)]">
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--lime-text)]">
                          New founder message
                        </p>
                        <p className="text-sm font-bold mt-0.5">
                          {composeTarget.name} · {composeTarget.ownerName}
                        </p>
                        <p className="text-xs text-[var(--fg-muted)] line-clamp-1">
                          {composeTarget.ideaDescription}
                        </p>
                      </div>

                      <div className="flex-1 flex flex-col justify-center gap-3 py-4">
                        <p className="text-xs text-[var(--fg-muted)]">
                          Write directly to{' '}
                          <strong className="text-[var(--fg)]">{composeTarget.name}</strong> below,
                          or use a quick intro:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {[
                            `Hi ${composeTarget.ownerName.split(' ')[0]}, I’m tracking ${composeTarget.name} on Growthly — would love to hear about your recent customer traction.`,
                            `Hello! ${thesis.fundName} invests in ${composeTarget.industry} startups in ${composeTarget.targetMarketName}. Are you open to a quick 15-minute intro?`,
                          ].map((starter, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setDraft(starter)}
                              className="text-left text-xs px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--lime)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition cursor-pointer"
                            >
                              “{starter}”
                            </button>
                          ))}
                        </div>
                      </div>

                      <form
                        onSubmit={handleSendMessage}
                        className="flex gap-2 pt-3 border-t border-[var(--border)]"
                      >
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder={`Write a message to ${composeTarget.name}...`}
                          className="flex-1 min-h-[44px] px-4 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-sm focus:border-[var(--lime)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!draft.trim() || sendingIntro}
                          className="min-w-[44px] min-h-[44px] px-4 rounded-full bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#050505] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                          aria-label="Send message"
                        >
                          <Send className="w-4 h-4" />
                          <span className="hidden sm:inline">Send</span>
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-xs text-[var(--fg-muted)]">
                      No startups available to message yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-4 max-w-2xl">
              {/* Saved Email Card */}
              <div className="surface-panel rounded-[22px] p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Saved workspace email</h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                    {hasSavedEmail
                      ? `Linked to ${user.email} — your watchlist, thesis, and messages are saved.`
                      : 'Attach your email whenever you want to keep your watchlist and messages for next time.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmailModal(true)}
                  className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                    hasSavedEmail
                      ? 'border border-[var(--lime-border)] bg-[var(--lime-tint)] text-[var(--fg)]'
                      : 'bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#050505]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  {hasSavedEmail ? 'Manage email' : 'Attach email'}
                </button>
              </div>

              <form
                onSubmit={handleSaveThesis}
                className="surface-panel rounded-[22px] p-6 space-y-5"
              >
                <div>
                  <p className="font-mono text-xs text-[var(--fg-muted)] uppercase">+ INVESTOR PROFILE</p>
                  <h1 className="text-2xl font-extrabold tracking-tight mt-1">
                    Investment focus
                  </h1>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                      Fund or angel name
                    </label>
                    <input
                      type="text"
                      value={thesis.fundName}
                      onChange={(e) => setThesis({ ...thesis, fundName: e.target.value })}
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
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
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
                    >
                      {[
                        'Angel Investor',
                        'VC Fund',
                        'Accelerator',
                        'Incubator',
                        'Grant',
                        'Scout',
                      ].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-2">
                    Industries
                  </label>
                  <div className="flex flex-wrap gap-2">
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
                          className={`px-3.5 py-1.5 rounded-full border text-xs font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--inv-bg)] border-[var(--inv-bg)] text-[var(--inv-fg)]'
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
                    Thesis note
                  </label>
                  <textarea
                    rows={3}
                    value={thesis.bio}
                    onChange={(e) => setThesis({ ...thesis, bio: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingThesis}
                    className="min-h-[44px] px-6 py-2.5 rounded-full bg-[var(--inv-bg)] text-[var(--inv-fg)] text-sm font-bold cursor-pointer"
                  >
                    {savingThesis ? 'Saving...' : 'Save profile'}
                  </button>
                  <button
                    type="button"
                    onClick={onReturnHome}
                    className="lg:hidden text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    Start screen
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg)] border-t border-[var(--border)] grid grid-cols-4 px-2 py-2">
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] flex items-center justify-center rounded-xl text-xs cursor-pointer ${
                active ? 'text-[var(--fg)] font-bold' : 'text-[var(--fg-muted)] font-medium'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Startup Detail & Express Interest Modal */}
      {selectedStartup && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-panel bg-[var(--bg)] text-[var(--fg)] rounded-[24px] max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--fg-muted)]">
                  {shortMarketLabel(
                    selectedStartup.targetMarketId,
                    selectedStartup.targetMarketName
                  )}{' '}
                  · {selectedStartup.industry} · {selectedStartup.stage}
                </p>
                <h2 className="text-xl font-extrabold mt-0.5">{selectedStartup.name}</h2>
                <p className="text-xs text-[var(--fg-muted)]">{selectedStartup.ownerName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStartup(null)}
                className="min-w-[38px] min-h-[38px] rounded-full hover:bg-[var(--surface)] flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5 text-[var(--fg-muted)]" />
              </button>
            </div>

            <p className="text-sm text-[var(--fg-muted)] leading-relaxed">
              {selectedStartup.ideaDescription}
            </p>

            <div className="grid grid-cols-3 gap-2 text-center bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3 tabular-nums">
              <div>
                <p className="text-lg font-extrabold text-[var(--lime-text)]">
                  {selectedStartup.customersWon}
                </p>
                <p className="text-[11px] text-[var(--fg-muted)]">Customers</p>
              </div>
              <div>
                <p className="text-lg font-extrabold">{selectedStartup.leadsContacted}</p>
                <p className="text-[11px] text-[var(--fg-muted)]">Contacted</p>
              </div>
              <div>
                <p className="text-lg font-extrabold">{selectedStartup.streakDays}d</p>
                <p className="text-[11px] text-[var(--fg-muted)]">Streak</p>
              </div>
            </div>

            {selectedStartup.currentProgress && (
              <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                <strong className="text-[var(--fg)]">Traction proof:</strong>{' '}
                {selectedStartup.currentProgress}
              </p>
            )}

            <div className="space-y-2.5 pt-3 border-t border-[var(--border)]">
              <label className="block text-xs font-semibold text-[var(--fg-muted)]">
                Intro note
              </label>
              <textarea
                rows={2}
                value={introNote}
                onChange={(e) => setIntroNote(e.target.value)}
                placeholder={`Hi ${selectedStartup.ownerName.split(' ')[0]}, I'd love to learn more about ${selectedStartup.name}...`}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] text-sm focus:border-[var(--lime)] focus:outline-none"
              />
              <button
                type="button"
                disabled={sendingIntro}
                onClick={() => handleRequestIntro(selectedStartup)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-[var(--inv-bg)] hover:opacity-90 text-[var(--inv-fg)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {sendingIntro ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageSquare className="w-4 h-4" />
                )}
                Express interest & message
              </button>
            </div>
          </div>
        </div>
      )}

      {showEmailModal && (
        <AttachEmailModal
          user={user}
          onClose={() => setShowEmailModal(false)}
          onUserUpdated={onUserUpdated}
          onWorkspaceRestored={onWorkspaceRestored}
        />
      )}
    </div>
  );
}
