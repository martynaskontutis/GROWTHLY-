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
          `FirstHundred · ${startup.name}`,
          upNextTasks[0]
            ? `Today’s focus: ${upNextTasks[0].title}`
            : 'Daily reminders are now on!'
        );
        setNotifMsg('Daily reminders turned on!');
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
      {/* Friendly Greeting & Quick Action */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-teal-700 flex items-center gap-1.5">
            <span>{market.flag}</span>
            <span>{market.name}</span>
            <span className="text-slate-400">· {startup.budgetLabel}</span>
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
            Hey {user.name.split(' ')[0]}, ready for today’s step?
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleNotifications}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              user.notificationsEnabled
                ? 'bg-teal-50 border-teal-200 text-teal-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {user.notificationsEnabled ? (
              <Bell className="w-3.5 h-3.5" />
            ) : (
              <BellOff className="w-3.5 h-3.5" />
            )}
            {user.notificationsEnabled ? 'Reminders on' : 'Remind me'}
          </button>

          <button
            type="button"
            onClick={onGoToMarket}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-teal-700" />
            Change country
          </button>
        </div>
      </div>

      {notifMsg && <p className="text-xs text-teal-700 font-medium">{notifMsg}</p>}

      {/* Compact Progress Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-500">Customers won so far</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums mt-0.5">
              {startup.customersWon}{' '}
              <span className="text-base font-medium text-slate-400">
                / {startup.customerGoal}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
              <Flame className="w-4 h-4" />
              {startup.streakDays}d streak
            </span>
            <span>
              <strong className="text-slate-900">{completedTasks.length}</strong>/{tasks.length} tasks
            </span>
            <span>
              <strong className="text-slate-900">{startup.leadsContacted}</strong> contacted
            </span>
          </div>
        </div>

        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-teal-700 rounded-full transition-all duration-500"
            style={{ width: `${Math.max(goalPct, startup.customersWon > 0 ? 4 : 0)}%` }}
          />
        </div>
      </div>

      {/* Why Your Plan Changed (compact until pressed) */}
      {latestAdaptation && (
        <div className="bg-teal-50/70 border border-teal-200 rounded-2xl p-4">
          <button
            type="button"
            onClick={() => setShowAdaptation((s) => !s)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-teal-700 shrink-0" />
              <p className="text-sm font-semibold text-teal-950">
                Your plan adapted after “{latestAdaptation.triggerTaskTitle}”
              </p>
            </div>
            <span className="text-xs font-semibold text-teal-800 inline-flex items-center gap-1 shrink-0">
              {showAdaptation ? 'Hide' : 'See why'}
              {showAdaptation ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>
          {showAdaptation && (
            <div className="mt-3 pt-3 border-t border-teal-200/70 text-xs text-teal-950 space-y-1.5">
              <p>{latestAdaptation.explanation}</p>
              {latestAdaptation.changesSummary.map((c, i) => (
                <p key={i} className="text-teal-800">
                  • {c}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* No plan yet state */}
      {!startup.plan ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Let’s pick your country first</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Choose where you want to win your first customers on the map and we’ll create your personalized daily tasks right away.
          </p>
          <button
            type="button"
            onClick={onGoToMarket}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
          >
            Pick a country on the map
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Up next</h2>
            <button
              type="button"
              onClick={onGoToPlan}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              See all {tasks.length} days
            </button>
          </div>

          {upNextTasks.length === 0 ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-emerald-700 mx-auto" />
              <p className="text-base font-bold text-emerald-950">You finished every task in this sprint!</p>
              <p className="text-xs text-emerald-800">
                Ready for the next wave or a new country? Generate a fresh sprint anytime.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {upNextTasks.map((task, idx) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onOpenTask(task)}
                  className={`w-full text-left bg-white border rounded-2xl p-4 sm:p-5 transition cursor-pointer flex items-center justify-between gap-4 ${
                    idx === 0
                      ? 'border-teal-600/60 shadow-sm hover:border-teal-700'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-bold text-teal-700">Day {task.dayNumber}</span>
                      <span>· {task.channel}</span>
                      <span className="inline-flex items-center gap-1">
                        · <Clock className="w-3 h-3" /> {task.estimatedMinutes}m
                      </span>
                      <span>· {task.estimatedCost}</span>
                    </div>
                    <p className="text-base font-bold text-slate-900">{task.title}</p>
                    <p className="text-xs text-slate-600 line-clamp-2">{task.whyItMatters}</p>
                    {task.adaptedNote && (
                      <p className="text-xs font-medium text-teal-700 pt-0.5">
                        Adapted: {task.adaptedNote}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 flex items-center gap-1 text-xs font-semibold text-teal-700">
                    <span className="hidden sm:inline">{idx === 0 ? 'Start' : 'Open'}</span>
                    <ChevronRight className="w-5 h-5" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Recently Completed */}
          {completedTasks.length > 0 && (
            <div className="pt-3 space-y-2">
              <p className="text-xs font-semibold text-slate-500">
                Done ({completedTasks.length})
              </p>
              <div className="space-y-2">
                {completedTasks.slice(-3).reverse().map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onOpenTask(task)}
                    className="w-full text-left bg-slate-50 hover:bg-slate-100/80 border border-slate-200/70 rounded-xl px-4 py-3 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-sm text-slate-700 truncate">
                        Day {task.dayNumber}: {task.title}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums shrink-0">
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
