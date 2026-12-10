import { useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Flame,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { getMarketById } from '../data/markets.ts';
import { requestBrowserNotificationPermission, triggerTestNotification } from '../lib/api.ts';
import { updateUserPreferences } from '../lib/firestoreService.ts';
import type { PlanTask, StartupProfile, UserAccount } from '../types.ts';

interface Props {
  user: UserAccount;
  startup: StartupProfile;
  onUserUpdated: (user: UserAccount) => void;
  onOpenTask: (task: PlanTask) => void;
  onGoToMarket: () => void;
  onGoToPlan: () => void;
}

export function TodayView({
  user,
  startup,
  onUserUpdated,
  onOpenTask,
  onGoToMarket,
  onGoToPlan,
}: Props) {
  const [showAdaptation, setShowAdaptation] = useState(false);
  const [notifMsg, setNotifMsg] = useState('');

  const market = getMarketById(startup.targetMarketId);
  const tasks = startup.plan?.tasks || [];
  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const upNextTasks = pendingTasks.slice(0, 3);
  const latestAdaptation = startup.plan?.adaptationHistory?.[0];

  const goalPct = Math.min(
    100,
    Math.round((startup.customersWon / Math.max(1, startup.customerGoal)) * 100)
  );

  async function handleToggleNotifications() {
    setNotifMsg('');
    const nextEnabled = !user.notificationsEnabled;
    if (nextEnabled) {
      const granted = await requestBrowserNotificationPermission();
      if (granted) {
        triggerTestNotification(
          `Growthly · ${startup.name}`,
          upNextTasks[0]
            ? `Today’s focus: ${upNextTasks[0].title}`
            : 'Daily reminders are now on.'
        );
        setNotifMsg('Daily reminders turned on.');
      } else {
        setNotifMsg('Saved in app (browser notifications are blocked in this tab).');
      }
    }
    try {
      const updated = await updateUserPreferences(user.id, user, {
        notificationsEnabled: nextEnabled,
      });
      onUserUpdated(updated);
    } catch {
      // Ignore transient preference error
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[var(--fg-muted)] flex items-center gap-1.5">
            <span>{market.flag}</span>
            <span>{market.name}</span>
            <span>· {startup.budgetLabel}</span>
          </p>
          <h1 className="text-2xl font-bold mt-0.5">
            Today, {user.name.split(' ')[0]}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleNotifications}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              user.notificationsEnabled
                ? 'bg-[var(--lime-tint)] border-[var(--lime-border)] text-[var(--fg)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--border-strong)]'
            }`}
          >
            {user.notificationsEnabled ? (
              <Bell className="w-3.5 h-3.5 text-[var(--lime-text)]" />
            ) : (
              <BellOff className="w-3.5 h-3.5" />
            )}
            {user.notificationsEnabled ? 'Reminders on' : 'Remind me'}
          </button>

          <button
            type="button"
            onClick={onGoToMarket}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[var(--lime-text)]" />
            Market
          </button>
        </div>
      </div>

      {notifMsg && <p className="text-xs text-[var(--lime-text)] font-medium">{notifMsg}</p>}

      {/* Progress */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs text-[var(--fg-muted)]">Customers won</p>
            <p className="text-3xl font-bold tabular-nums mt-0.5">
              {startup.customersWon}{' '}
              <span className="text-base font-medium text-[var(--fg-subtle)]">
                / {startup.customerGoal}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[var(--fg-muted)] tabular-nums">
            <span className="inline-flex items-center gap-1 font-bold text-[var(--red-text)]">
              <Flame className="w-4 h-4" />
              {startup.streakDays}d
            </span>
            <span>
              <strong className="text-[var(--fg)]">{completedTasks.length}</strong>/{tasks.length} done
            </span>
            <span>
              <strong className="text-[var(--fg)]">{startup.leadsContacted}</strong> contacted
            </span>
          </div>
        </div>

        <div className="w-full h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--lime)] rounded-full transition-all duration-500"
            style={{ width: `${Math.max(goalPct, startup.customersWon > 0 ? 4 : 0)}%` }}
          />
        </div>
      </div>

      {latestAdaptation && (
        <div className="bg-[var(--lime-tint)] border border-[var(--lime-border)] rounded-2xl p-4">
          <button
            type="button"
            onClick={() => setShowAdaptation((s) => !s)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--lime-text)] shrink-0" />
              <p className="text-sm font-semibold">
                Plan adapted after “{latestAdaptation.triggerTaskTitle}”
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--fg-muted)] inline-flex items-center gap-1 shrink-0">
              {showAdaptation ? 'Hide' : 'Why'}
              {showAdaptation ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>
          {showAdaptation && (
            <div className="mt-3 pt-3 border-t border-[var(--lime-border)] text-xs space-y-1.5">
              <p>{latestAdaptation.explanation}</p>
              {latestAdaptation.changesSummary.map((c, i) => (
                <p key={i} className="text-[var(--fg-muted)]">
                  • {c}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {!startup.plan ? (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-lg font-bold">Pick your target country first</h2>
          <p className="text-sm text-[var(--fg-muted)] max-w-md mx-auto">
            Choose a market on the map to generate your daily tasks.
          </p>
          <button
            type="button"
            onClick={onGoToMarket}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-sm font-bold cursor-pointer"
          >
            Open map
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Up next</h2>
            <button
              type="button"
              onClick={onGoToPlan}
              className="text-xs font-semibold text-[var(--lime-text)] hover:underline cursor-pointer"
            >
              All {tasks.length} days
            </button>
          </div>

          {upNextTasks.length === 0 ? (
            <div className="bg-[var(--lime-tint)] border border-[var(--lime-border)] rounded-2xl p-6 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-[var(--lime-text)] mx-auto" />
              <p className="text-base font-bold">Sprint complete</p>
              <p className="text-xs text-[var(--fg-muted)]">
                Generate a fresh sprint or try a new country anytime.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {upNextTasks.map((task, idx) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onOpenTask(task)}
                  className={`w-full text-left bg-[var(--surface)] border rounded-2xl p-4 sm:p-5 transition cursor-pointer flex items-center justify-between gap-4 ${
                    idx === 0
                      ? 'border-[var(--lime)] hover:bg-[var(--surface-2)]'
                      : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fg-muted)]">
                      <span className="font-bold text-[var(--lime-text)]">Day {task.dayNumber}</span>
                      <span>· {task.channel}</span>
                      <span className="inline-flex items-center gap-1">
                        · <Clock className="w-3 h-3" /> {task.estimatedMinutes}m
                      </span>
                      <span>· {task.estimatedCost}</span>
                    </div>
                    <p className="text-base font-bold">{task.title}</p>
                    <p className="text-xs text-[var(--fg-muted)] line-clamp-2">
                      {task.whyItMatters}
                    </p>
                    {task.adaptedNote && (
                      <p className="text-xs font-semibold text-[var(--lime-text)] pt-0.5">
                        Adapted: {task.adaptedNote}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-5 h-5 text-[var(--fg-muted)] shrink-0" />
                </button>
              ))}
            </div>
          )}

          {completedTasks.length > 0 && (
            <div className="pt-3 space-y-2">
              <p className="text-xs font-semibold text-[var(--fg-subtle)]">
                Done ({completedTasks.length})
              </p>
              <div className="space-y-2">
                {completedTasks.slice(-3).reverse().map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onOpenTask(task)}
                    className="w-full text-left bg-[var(--surface)] hover:bg-[var(--surface-2)] border border-[var(--border)] rounded-xl px-4 py-3 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[var(--lime-text)] shrink-0" />
                      <span className="text-sm text-[var(--fg-muted)] truncate">
                        Day {task.dayNumber}: {task.title}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--fg-muted)] tabular-nums shrink-0">
                      +{task.evidence?.metrics.payingCustomers || 0} won
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
