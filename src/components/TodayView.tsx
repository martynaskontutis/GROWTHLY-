import { useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  Mail,
  MapPin,
} from 'lucide-react';
import builderHorizonImg from '../assets/images/builder_studio_horizon_1796896943349.jpg';
import { getMarketById } from '../data/markets.ts';
import { requestBrowserNotificationPermission, triggerTestNotification } from '../lib/api.ts';
import { updateUserPreferences } from '../lib/firestoreService.ts';
import { isGuestEmail } from '../lib/localStore.ts';
import type { PlanTask, StartupProfile, UserAccount } from '../types.ts';

interface Props {
  user: UserAccount;
  startup: StartupProfile;
  onUserUpdated: (user: UserAccount) => void;
  onOpenTask: (task: PlanTask) => void;
  onGoToMarket: () => void;
  onGoToPlan: () => void;
  onGoToAnalysis?: () => void;
  onOpenAttachEmail: () => void;
}

export function TodayView({
  user,
  startup,
  onUserUpdated,
  onOpenTask,
  onGoToMarket,
  onGoToPlan,
  onGoToAnalysis,
  onOpenAttachEmail,
}: Props) {
  const [notifMsg, setNotifMsg] = useState('');

  const market = getMarketById(startup.targetMarketId);
  const tasks = startup.plan?.tasks || [];
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const pendingTasks = tasks.filter((t) => t.status !== 'completed');

  const recentDone = completedTasks.slice(-2);
  const nextPending = pendingTasks.slice(0, Math.max(2, 4 - recentDone.length));
  const todayTasks = [...recentDone, ...nextPending].slice(0, 4);
  const todayDoneCount = todayTasks.filter((t) => t.status === 'completed').length;

  const totalDays = startup.plan?.durationDays || 30;
  const currentDay = Math.min(totalDays, Math.max(1, completedTasks.length + 1));

  const nextMilestone =
    startup.customersWon < 10
      ? 10
      : startup.customersWon < 25
      ? 25
      : startup.customersWon < 50
      ? 50
      : startup.customerGoal;

  const goalPct = Math.min(
    100,
    Math.round((startup.customersWon / Math.max(1, startup.customerGoal)) * 100)
  );

  const channelsTestedCount = Math.max(
    startup.channelsTested.length,
    new Set(completedTasks.map((t) => t.channel).filter(Boolean)).size
  );
  const workingChannelsCount = new Set(
    completedTasks
      .filter(
        (t) =>
          (t.evidence?.metrics.replies || 0) > 0 ||
          (t.evidence?.metrics.payingCustomers || 0) > 0 ||
          (t.evidence?.metrics.signups || 0) > 0
      )
      .map((t) => t.channel)
  ).size;

  const latestAdaptation = startup.plan?.adaptationHistory?.[0];
  const tasksWithProof = completedTasks.filter(
    (t) => Boolean(t.evidence?.notes) || Boolean(t.evidence?.fileUrl)
  ).length;
  const isGuest = isGuestEmail(user.email);

  async function handleToggleNotifications() {
    setNotifMsg('');
    const nextEnabled = !user.notificationsEnabled;
    if (nextEnabled) {
      const granted = await requestBrowserNotificationPermission();
      if (granted) {
        triggerTestNotification(
          `Growthly · ${startup.name}`,
          nextPending[0]
            ? `Today’s focus: ${nextPending[0].title}`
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
      {/* Minimalistic Studio-Lit Editorial Header Banner (Talgh / Aurion / Only Do It inspired) */}
      <section className="relative overflow-hidden rounded-[28px] border border-[var(--border)] bg-[#050505] text-white px-6 sm:px-8 py-6 sm:py-7">
        <img
          src={builderHorizonImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050505]/92 via-[#050505]/65 to-[#050505]/30"
        />

        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3 font-mono text-[11px] text-white/70 tracking-[0.14em] uppercase">
              <span>+</span>
              <span>
                DAY {String(currentDay).padStart(2, '0')} / {totalDays} · {market.name}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Today’s tasks
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold inline-flex items-center gap-2 tabular-nums text-white">
              <span className="w-2 h-2 rounded-full bg-[#B1C85F] shrink-0" aria-hidden="true" />
              <span>{startup.streakDays}-day streak</span>
            </div>

            <button
              type="button"
              onClick={handleToggleNotifications}
              title={user.notificationsEnabled ? 'Reminders on' : 'Turn on daily reminders'}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer backdrop-blur-md ${
                user.notificationsEnabled
                  ? 'bg-[#B1C85F]/20 border-[#B1C85F]/60 text-white'
                  : 'bg-white/10 border-white/15 text-white/80 hover:border-white/40 hover:text-white'
              }`}
            >
              {user.notificationsEnabled ? (
                <Bell className="w-3.5 h-3.5 text-[#B1C85F]" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {user.notificationsEnabled ? 'Reminders on' : 'Remind me'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {notifMsg && <p className="text-xs text-[var(--lime-text)] font-medium">{notifMsg}</p>}

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="surface-panel rounded-[22px] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
            <span>Customers won</span>
            <span className="font-mono text-[11px] tabular-nums">Next: {nextMilestone}</span>
          </div>
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-4xl font-extrabold text-[var(--lime-text)]">
              {startup.customersWon}
            </span>
            <span className="text-lg font-medium text-[var(--fg-muted)]">
              / {startup.customerGoal}
            </span>
          </div>
          <div className="w-full h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--lime)] rounded-full transition-all duration-500"
              style={{ width: `${Math.max(goalPct, startup.customersWon > 0 ? 5 : 0)}%` }}
            />
          </div>
        </div>

        <div className="surface-panel rounded-[22px] p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Tasks done today</span>
            <span className="font-mono text-[10px] text-[var(--fg-subtle)]">02</span>
          </div>
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-4xl font-extrabold">{todayDoneCount}</span>
            <span className="text-lg font-medium text-[var(--fg-muted)]">
              / {todayTasks.length || 4}
            </span>
          </div>
          <p className="text-xs text-[var(--fg-subtle)] tabular-nums">
            {completedTasks.length} of {tasks.length} sprint tasks completed
          </p>
        </div>

        <div className="surface-panel rounded-[22px] p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Channels tested</span>
            <span className="font-mono text-[10px] text-[var(--fg-subtle)]">03</span>
          </div>
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-4xl font-extrabold">{channelsTestedCount}</span>
            <span className="text-base font-medium text-[var(--fg-muted)]">
              · {workingChannelsCount} working
            </span>
          </div>
          <p className="text-xs text-[var(--fg-subtle)] tabular-nums">
            {startup.leadsContacted} leads contacted · {startup.repliesReceived} replies
          </p>
        </div>
      </div>

      {/* Empty Plan State OR Tasks + Why Plan Changed Split */}
      {!startup.plan ? (
        <div className="surface-panel rounded-[24px] p-8 text-center space-y-4">
          <h2 className="text-xl font-bold">Choose your target market first</h2>
          <p className="text-sm text-[var(--fg-muted)] max-w-md mx-auto">
            Pick a country or region to generate your market snapshot and daily €0 customer plan.
          </p>
          <button
            type="button"
            onClick={onGoToMarket}
            className="min-h-[44px] px-6 py-2.5 rounded-full bg-[var(--inv-bg)] text-[var(--inv-fg)] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            Open market snapshot
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Color-coded Task List */}
          <div className="lg:col-span-8 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-lg font-bold">Tasks</h2>
                <span className="text-xs text-[var(--fg-muted)] tabular-nums">
                  {todayDoneCount} of {todayTasks.length} done
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--fg-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--lime)]" aria-hidden="true" />
                  Done
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--red)]" aria-hidden="true" />
                  Unfinished
                </span>
                {onGoToAnalysis && (
                  <button
                    type="button"
                    onClick={onGoToAnalysis}
                    className="text-xs font-semibold text-[var(--fg)] hover:text-[var(--lime-text)] underline underline-offset-4 cursor-pointer"
                  >
                    SWOT & PESTEL
                  </button>
                )}
                <button
                  type="button"
                  onClick={onGoToPlan}
                  className="text-xs font-semibold text-[var(--fg)] hover:text-[var(--lime-text)] underline underline-offset-4 cursor-pointer"
                >
                  All {tasks.length} days
                </button>
              </div>
            </div>

            {todayTasks.length === 0 ? (
              <div className="bg-[var(--lime-tint)] border border-[var(--lime)] rounded-[22px] p-6 text-center space-y-2">
                <p className="text-base font-bold">All tasks completed</p>
                <p className="text-xs text-[var(--fg-muted)]">
                  Generate a fresh sprint or test a new market anytime.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayTasks.map((task) => {
                  const isDone = task.status === 'completed';
                  const won = task.evidence?.metrics.payingCustomers || 0;
                  const replies = task.evidence?.metrics.replies || 0;
                  const contacted = task.evidence?.metrics.contacted || 0;

                  const doneSummary =
                    won > 0
                      ? `${won} customer${won > 1 ? 's' : ''} won · evidence added`
                      : replies > 0
                      ? `${replies} repl${replies > 1 ? 'ies' : 'y'} · evidence added`
                      : contacted > 0
                      ? `${contacted} contacted · evidence added`
                      : 'Evidence added';

                  return (
                    <div
                      key={task.id}
                      onClick={() => onOpenTask(task)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenTask(task);
                        }
                      }}
                      className={`w-full rounded-[22px] p-4 sm:px-5 sm:py-4 border transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isDone
                          ? 'bg-[var(--lime-tint)] border-[var(--lime)] hover:brightness-105'
                          : 'bg-[var(--red-tint)] border-[var(--red)] hover:brightness-105'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {isDone ? (
                          <span className="w-9 h-9 rounded-full bg-[var(--lime)] text-[#0A0A0A] flex items-center justify-center shrink-0">
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </span>
                        ) : (
                          <span className="w-9 h-9 rounded-full bg-[var(--red)] text-white flex items-center justify-center shrink-0">
                            <AlertCircle className="w-5 h-5 stroke-[2.2]" />
                          </span>
                        )}

                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm sm:text-base font-bold truncate">
                            {task.title}
                          </p>
                          <p className="text-xs text-[var(--fg-muted)] truncate">
                            {isDone
                              ? doneSummary
                              : `Day ${task.dayNumber}${task.deadlineDate ? ` · Due ${task.deadlineDate}` : ''} · ${task.estimatedMinutes} min · ${task.estimatedCost || '€0'}`}
                          </p>
                          {!isDone && task.successMetric && (
                            <p className="text-[11px] text-[var(--fg-subtle)] truncate">
                              KPI: {task.successMetric}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {!isDone && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTask(task);
                            }}
                            className="min-h-[36px] px-4 py-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg)]/80 hover:bg-[var(--surface-2)] text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                          >
                            Upload evidence
                          </button>
                        )}
                        <span
                          className={`min-h-[32px] px-3.5 py-1 rounded-full text-xs font-bold inline-flex items-center justify-center whitespace-nowrap ${
                            isDone
                              ? 'bg-[var(--lime)] text-[#0A0A0A]'
                              : 'bg-[var(--red)] text-white'
                          }`}
                        >
                          {isDone ? 'Done' : 'To do'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Why Your Plan Changed + Quiet Optional Save */}
          <div className="lg:col-span-4 space-y-4">
            <aside className="surface-panel rounded-[22px] p-5 space-y-4">
              <h3 className="text-base font-bold">Why your plan changed</h3>
              {latestAdaptation ? (
                <div className="space-y-2.5 text-sm text-[var(--fg-muted)] leading-relaxed">
                  <p>{latestAdaptation.explanation}</p>
                  {latestAdaptation.changesSummary.slice(0, 2).map((change, idx) => (
                    <p key={idx} className="text-xs text-[var(--fg-subtle)]">
                      • {change}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--fg-muted)] leading-relaxed">
                  Complete a task and upload real evidence. Growthly will automatically double down
                  on channels getting replies and move weaker ones later in the week.
                </p>
              )}

              <div className="pt-3 border-t border-[var(--border)] space-y-2">
                <p className="text-xs font-semibold text-[var(--fg-muted)]">Evidence uploaded</p>
                <div className="space-y-1.5 text-xs">
                  <p className="flex items-center gap-2 font-medium tabular-nums">
                    <span
                      className="w-2 h-2 rounded-full bg-[var(--lime)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {tasksWithProof} of {tasks.length} tasks have proof
                    </span>
                  </p>
                  <p className="flex items-center gap-2 font-medium tabular-nums">
                    <span
                      className="w-2 h-2 rounded-full bg-[var(--red)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {pendingTasks.length} task{pendingTasks.length === 1 ? '' : 's'} still need
                      proof
                    </span>
                  </p>
                </div>
              </div>
            </aside>

            {isGuest && (
              <div className="surface-panel rounded-[22px] p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold">Keep your plan for next time</p>
                  <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                    Attach your email whenever you’re ready.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAttachEmail}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-full border border-[var(--lime-border)] bg-[var(--lime-tint)] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                  Attach
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
