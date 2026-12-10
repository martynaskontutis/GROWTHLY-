import { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { getMarketById } from '../data/markets.ts';
import { aiApi } from '../lib/api.ts';
import { updateStartupMarketAndAi } from '../lib/firestoreService.ts';
import type { PlanTask, StartupProfile } from '../types.ts';

interface Props {
  startup: StartupProfile;
  onStartupUpdated: (startup: StartupProfile) => void;
  onOpenTask: (task: PlanTask) => void;
  onGoToMarket: () => void;
}

export function PlanView({ startup, onStartupUpdated, onOpenTask, onGoToMarket }: Props) {
  const [durationDays, setDurationDays] = useState(startup.plan?.durationDays || 14);
  const [customDays, setCustomDays] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const market = getMarketById(startup.targetMarketId);
  const plan = startup.plan;

  async function handleGeneratePlan() {
    const days = customDays
      ? Math.min(180, Math.max(3, Number(customDays) || 14))
      : durationDays;
    setLoading(true);
    setError('');
    try {
      const { plan: nextPlan } = await aiApi.generatePlan(startup, startup.targetMarketId, days);
      const updated = await updateStartupMarketAndAi(startup, { plan: nextPlan });
      onStartupUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build plan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[var(--fg-muted)]">
            {market.flag} {market.name} · {startup.budgetLabel}
          </p>
          <h1 className="text-2xl font-bold mt-0.5">Execution plan</h1>
        </div>

        <button
          type="button"
          onClick={onGoToMarket}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold cursor-pointer"
        >
          Switch country
        </button>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[7, 14, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDurationDays(d);
                setCustomDays('');
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                !customDays && durationDays === d
                  ? 'bg-[var(--inv-bg)] border-[var(--inv-bg)] text-[var(--inv-fg)]'
                  : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)]'
              }`}
            >
              {d}d
            </button>
          ))}
          <input
            type="number"
            min={3}
            max={180}
            value={customDays}
            onChange={(e) => setCustomDays(e.target.value)}
            placeholder="Custom"
            className="w-20 min-h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] text-xs tabular-nums"
          />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGeneratePlan}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-60 text-[#0A0A0A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Building...
            </>
          ) : (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              {plan ? 'Rebuild' : 'Generate'}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-[var(--red-tint)] border border-[var(--red-border)] px-4 py-3 text-sm text-[var(--red-text)]">
          {error}
        </div>
      )}

      {!plan ? (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-8 text-center space-y-2">
          <p className="text-base font-bold">No plan yet</p>
          <p className="text-sm text-[var(--fg-muted)]">
            Choose a duration above and press Generate.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {plan.milestones.map((m, idx) => {
              const reached = startup.customersWon >= m.targetCustomers;
              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border ${
                    reached
                      ? 'bg-[var(--lime-tint)] border-[var(--lime-border)]'
                      : 'bg-[var(--surface)] border-[var(--border)]'
                  }`}
                >
                  <p className="text-xs text-[var(--fg-muted)]">Day {m.targetDay}</p>
                  <p className="text-sm font-bold mt-0.5">{m.label}</p>
                  <p className="text-xs text-[var(--fg-muted)] tabular-nums mt-0.5">
                    {m.targetCustomers} customers
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {plan.tasks.map((task) => {
              const done = task.status === 'completed';
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onOpenTask(task)}
                  className={`w-full text-left rounded-2xl border p-4 transition cursor-pointer flex items-center justify-between gap-3 ${
                    done
                      ? 'bg-[var(--bg)] border-[var(--border)] opacity-70'
                      : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--lime)]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="pt-0.5 shrink-0">
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-[var(--lime-text)]" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border-2 border-[var(--border-strong)]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--fg-muted)]">
                        <span className="font-bold text-[var(--lime-text)]">Day {task.dayNumber}</span>
                        <span>· {task.channel}</span>
                        <span className="inline-flex items-center gap-1">
                          · <Clock className="w-3 h-3" /> {task.estimatedMinutes}m
                        </span>
                      </div>
                      <p className={`text-sm font-bold mt-0.5 ${done ? 'line-through' : ''}`}>
                        {task.title}
                      </p>
                      {task.adaptedNote && (
                        <p className="text-xs text-[var(--lime-text)] font-medium mt-0.5">
                          Adapted: {task.adaptedNote}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[var(--fg-muted)] shrink-0" />
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
