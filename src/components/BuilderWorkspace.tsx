import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  FileSearch,
  Landmark,
  Loader2,
  LogOut,
  MapPin,
  Sun,
  Users,
} from 'lucide-react';
import { getMarketById } from '../data/markets.ts';
import { getMyStartup } from '../lib/firestoreService.ts';
import { ThemeToggle } from '../lib/theme.tsx';
import type { PlanTask, StartupProfile, UserAccount } from '../types.ts';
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
  onSwitchRole: () => void;
  onSignOut: () => void;
}

export function BuilderWorkspace({ user, onUserUpdated, onSwitchRole, onSignOut }: Props) {
  const [startup, setStartup] = useState<StartupProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingBrief, setEditingBrief] = useState(false);
  const [tab, setTab] = useState<BuilderTab>('today');
  const [selectedTask, setSelectedTask] = useState<PlanTask | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const mine = await getMyStartup(user.id);
        if (!mounted) return;
        setStartup(mine);
        if (mine && !mine.plan) {
          setTab('market');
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

  if (!startup || editingBrief) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] px-4 py-5">
        <div className="max-w-2xl mx-auto flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[var(--lime)] text-[#0A0A0A] flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
            </span>
            <span className="text-lg font-extrabold tracking-tight">Growthly</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={onSwitchRole}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-semibold cursor-pointer"
            >
              Investor
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              Log out
            </button>
          </div>
        </div>
        <BuilderOnboarding
          user={user}
          existingStartup={startup}
          onSaved={(saved) => {
            setStartup(saved);
            setEditingBrief(false);
            if (!saved.plan) setTab('market');
          }}
          onCancel={startup ? () => setEditingBrief(false) : undefined}
        />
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
      {/* Desktop Sidebar — Clean Reference Style */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-[var(--bg)] border-r border-[var(--border)] px-4 py-6 justify-between">
        <div className="space-y-7">
          <div className="px-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[var(--lime)] text-[#0A0A0A] flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-extrabold tracking-tight leading-none">Growthly</p>
                <p className="text-[11px] text-[var(--fg-muted)] truncate mt-1">
                  {startup.name}
                </p>
              </div>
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

        <div className="space-y-1 pt-4 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={onSwitchRole}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)] flex items-center gap-2.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            Switch to Investor
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface)] flex items-center gap-2.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur border-b border-[var(--border)] px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[var(--lime)] text-[#0A0A0A] flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight leading-none">Growthly</p>
            <p className="text-[11px] text-[var(--fg-muted)] truncate mt-0.5">
              {startup.name} · {market.name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <ThemeToggle compact />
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

      <main className="flex-1 lg:pl-60 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {tab === 'today' && (
            <TodayView
              user={user}
              startup={startup}
              onUserUpdated={onUserUpdated}
              onOpenTask={setSelectedTask}
              onGoToMarket={() => setTab('market')}
              onGoToPlan={() => setTab('plan')}
            />
          )}

          {tab === 'market' && (
            <MarketSelector
              startup={startup}
              onStartupUpdated={setStartup}
              onGoToToday={() => setTab('today')}
              onGoToAnalysis={() => setTab('analysis')}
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
              startup={startup}
              onStartupUpdated={setStartup}
              onEditInputs={() => setEditingBrief(true)}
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
    </div>
  );
}
