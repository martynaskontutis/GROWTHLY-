import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  Compass,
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
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center gap-2 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
        Loading your workspace...
      </div>
    );
  }

  if (!startup || editingBrief) {
    return (
      <div className="min-h-screen bg-[#f8fafc] px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900">FirstHundred</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSwitchRole}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Switch to Investor
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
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
    { id: 'market', label: 'Country & Map', icon: MapPin },
    { id: 'analysis', label: 'Analysis', icon: FileSearch },
    { id: 'plan', label: 'Plan', icon: CalendarDays },
    { id: 'progress', label: 'Progress', icon: BarChart3 },
    { id: 'funding', label: 'Funding', icon: Landmark },
    { id: 'network', label: 'Partners & Chat', icon: Users },
  ];

  const mobileTabs: Array<{ id: BuilderTab; label: string; icon: typeof Sun }> = [
    { id: 'today', label: 'Today', icon: Sun },
    { id: 'market', label: 'Map', icon: MapPin },
    { id: 'plan', label: 'Plan', icon: CalendarDays },
    { id: 'funding', label: 'Funding', icon: Landmark },
    { id: 'network', label: 'Chat', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 p-4 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 truncate">{startup.name}</p>
              <p className="text-xs text-slate-500 truncate">
                {market.flag} {market.name}
              </p>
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
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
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
            Switch to Investor view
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

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">{startup.name}</p>
            <p className="text-[11px] text-slate-500 truncate">
              {market.flag} {market.name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab(tab === 'analysis' ? 'progress' : 'analysis')}
            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            {tab === 'analysis' ? 'Progress' : 'Analysis'}
          </button>
          <button
            type="button"
            onClick={onSwitchRole}
            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
            title="Switch to Investor view"
          >
            Investor
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6">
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

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 px-1 py-1">
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[50px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                active ? 'text-teal-700 bg-teal-50/70' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Task Slide-Over Drawer */}
      {selectedTask && (
        <TaskDrawer
          startup={startup}
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onStartupUpdated={(updated) => {
            setStartup(updated);
          }}
        />
      )}
    </div>
  );
}
