import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  FileSearch,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  Sun,
  Users,
} from 'lucide-react';
import { getMarketById } from '../data/markets.ts';
import { getMyStartup } from '../lib/firestoreService.ts';
import { isGuestEmail } from '../lib/localStore.ts';
import { ThemeToggle } from '../lib/theme.tsx';
import type { PlanTask, StartupProfile, UserAccount } from '../types.ts';
import { AttachEmailModal } from './AttachEmailModal.tsx';
import { BrandMark } from './BrandMark.tsx';
import { BuilderOnboarding } from './BuilderOnboarding.tsx';
import { BusinessAnalysisView } from './BusinessAnalysisView.tsx';
import { FundingFinderView } from './FundingFinderView.tsx';
import { MarketSelector } from './MarketSelector.tsx';
import { NetworkView } from './NetworkView.tsx';
import { PlanView } from './PlanView.tsx';
import { ProgressProfileView } from './ProgressProfileView.tsx';
import { TaskDrawer } from './TaskDrawer.tsx';
import { TodayView } from './TodayView.tsx';

type BuilderTab = 'today' | 'plan' | 'market' | 'analysis' | 'funding' | 'network' | 'progress';

interface Props {
  user: UserAccount;
  onUserUpdated: (user: UserAccount) => void;
  onWorkspaceRestored: (user: UserAccount) => void;
  onSwitchRole: () => void;
  onReturnHome: () => void;
}

export function BuilderWorkspace({
  user,
  onUserUpdated,
  onWorkspaceRestored,
  onSwitchRole,
  onReturnHome,
}: Props) {
  const [startup, setStartup] = useState<StartupProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editingBrief, setEditingBrief] = useState(false);
  const [tab, setTab] = useState<BuilderTab>('today');
  const [selectedTask, setSelectedTask] = useState<PlanTask | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);

  const hasSavedEmail = !isGuestEmail(user.email);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const mine = await getMyStartup(user.id);
        if (!mounted) return;
        setStartup(mine);
        if (mine && !mine.plan) {
          setTab('market');
        }
      } catch (err) {
        if (mounted) {
          setLoadError(
            err instanceof Error
              ? 'Could not load your workspace. Please try again.'
              : 'Could not load workspace.'
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [user.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg-muted)] flex items-center justify-center gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--lime)]" />
        Loading...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center p-6">
        <div className="surface-panel max-w-sm w-full rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm text-[var(--red-text)]">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[42px] px-5 py-2 rounded-full bg-[var(--inv-bg)] text-[var(--inv-fg)] text-sm font-bold cursor-pointer"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }

  if (!startup || editingBrief) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] px-4 sm:px-8 py-5">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3 pb-4">
          <button
            type="button"
            onClick={onReturnHome}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <BrandMark tone="lime" />
            <span className="text-lg font-extrabold tracking-tight group-hover:text-[var(--lime-text)] transition">
              Growthly
            </span>
          </button>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setShowEmailModal(true)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                hasSavedEmail
                  ? 'border-[var(--lime-border)] bg-[var(--lime-tint)] text-[var(--fg)]'
                  : 'border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Mail className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span className="hidden sm:inline">
                {hasSavedEmail ? user.email : 'Attach email'}
              </span>
            </button>
            <button
              type="button"
              onClick={onSwitchRole}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-semibold cursor-pointer"
            >
              Investor
            </button>
          </div>
        </div>
        <BuilderOnboarding
          user={user}
          existingStartup={startup}
          onSaved={(saved) => {
            setStartup(saved);
            setEditingBrief(false);
            setTab(saved.plan ? 'today' : 'market');
          }}
          onCancel={startup ? () => setEditingBrief(false) : undefined}
        />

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

  const market = getMarketById(startup.targetMarketId);

  const navItems: Array<{ id: BuilderTab; label: string; icon: typeof Sun }> = [
    { id: 'today', label: 'Today', icon: Sun },
    { id: 'plan', label: 'Plan', icon: CalendarDays },
    { id: 'market', label: 'Market', icon: MapPin },
    { id: 'progress', label: 'Progress', icon: BarChart3 },
    { id: 'funding', label: 'Funding', icon: Landmark },
    { id: 'network', label: 'Network', icon: Users },
    { id: 'analysis', label: 'Analysis', icon: FileSearch },
  ];

  const mobileTabs: Array<{ id: BuilderTab; label: string; icon: typeof Sun }> = [
    { id: 'today', label: 'Today', icon: Sun },
    { id: 'plan', label: 'Plan', icon: CalendarDays },
    { id: 'market', label: 'Market', icon: MapPin },
    { id: 'funding', label: 'Funding', icon: Landmark },
    { id: 'network', label: 'Network', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar — Clean Minimalistic Architectural Framing */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 overflow-y-auto bg-[var(--bg)] border-r border-[var(--border)] px-4 py-6 justify-between">
        <div className="space-y-7">
          <div className="px-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onReturnHome}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
            >
              <BrandMark tone="lime" />
              <div className="min-w-0">
                <p className="text-base font-extrabold tracking-tight leading-none group-hover:text-[var(--lime-text)] transition">
                  Growthly
                </p>
                <p className="text-[11px] text-[var(--fg-muted)] truncate mt-1">
                  {startup.name}
                </p>
              </div>
            </button>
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
                  onClick={() => {
                    setSelectedTask(null);
                    setTab(item.id);
                  }}
                  className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm flex items-center gap-3 transition cursor-pointer ${
                    active
                      ? 'bg-[var(--surface-2)] text-[var(--fg)] font-semibold'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--lime-text)]' : ''}`} />
                  <span>{item.label}</span>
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
            Switch to Investor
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
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur border-b border-[var(--border)] px-4 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onReturnHome}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <BrandMark tone="lime" size="sm" />
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight leading-none">Growthly</p>
            <p className="text-[11px] text-[var(--fg-muted)] truncate mt-0.5">
              {startup.name} · {market.name}
            </p>
          </div>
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
            onClick={() => setTab(tab === 'progress' ? 'analysis' : 'progress')}
            className="min-h-[36px] px-3 rounded-full border border-[var(--border)] text-xs font-semibold cursor-pointer"
          >
            {tab === 'progress' ? 'Analysis' : 'Progress'}
          </button>
          <button
            type="button"
            onClick={onSwitchRole}
            className="min-h-[36px] px-3 rounded-full border border-[var(--border)] text-xs font-semibold cursor-pointer"
          >
            Investor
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
              background: 'radial-gradient(ellipse at center, var(--lime) 0%, transparent 72%)',
              opacity: 0.14,
            }}
          />
        </div>
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {tab === 'today' && (
            <TodayView
              user={user}
              startup={startup}
              onUserUpdated={onUserUpdated}
              onOpenTask={setSelectedTask}
              onGoToMarket={() => setTab('market')}
              onGoToPlan={() => setTab('plan')}
              onGoToAnalysis={() => setTab('analysis')}
              onOpenAttachEmail={() => setShowEmailModal(true)}
            />
          )}

          {tab === 'market' && (
            <MarketSelector
              startup={startup}
              onStartupUpdated={setStartup}
              onGoToToday={() => setTab('today')}
              onGoToAnalysis={() => setTab('analysis')}
              onGoToPlan={() => setTab('plan')}
            />
          )}

          {tab === 'analysis' && (
            <BusinessAnalysisView
              startup={startup}
              onStartupUpdated={setStartup}
              onEditInputs={() => setEditingBrief(true)}
              onChangeMarket={() => setTab('market')}
              onGoToPlan={() => setTab('plan')}
            />
          )}

          {tab === 'plan' && (
            <PlanView
              startup={startup}
              onStartupUpdated={setStartup}
              onOpenTask={setSelectedTask}
              onGoToMarket={() => setTab('market')}
            />
          )}

          {tab === 'progress' && (
            <ProgressProfileView
              user={user}
              startup={startup}
              onStartupUpdated={setStartup}
              onEditInputs={() => setEditingBrief(true)}
              onOpenAttachEmail={() => setShowEmailModal(true)}
            />
          )}

          {tab === 'funding' && (
            <FundingFinderView
              user={user}
              startup={startup}
              onUserUpdated={onUserUpdated}
            />
          )}

          {tab === 'network' && <NetworkView user={user} startup={startup} />}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg)] border-t border-[var(--border)] grid grid-cols-5 px-2 py-1.5">
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] cursor-pointer ${
                active ? 'text-[var(--fg)] font-bold' : 'text-[var(--fg-muted)] font-medium'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[var(--lime-text)]' : ''}`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {selectedTask && (
        <TaskDrawer
          startup={startup}
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onStartupUpdated={(updated) => setStartup(updated)}
        />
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
