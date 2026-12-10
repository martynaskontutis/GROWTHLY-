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
          <p className="text-xs font-semibold text-teal-700">
            {market.flag} {market.name} · {startup.budgetLabel}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
            Your step-by-step roadmap
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tap any day to open the guide, copy the local message script, or log your results.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToMarket}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
        >
          Switch country
        </button>
      </div>

      {/* Plan length selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">Sprint length:</span>
          {[7, 14, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDurationDays(d);
                setCustomDays('');
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                !customDays && durationDays === d
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {d} days
            </button>
          ))}
          <input
            type="number"
            min={3}
            max={180}
            value={customDays}
            onChange={(e) => setCustomDays(e.target.value)}
            placeholder="Custom"
            className="w-20 min-h-[36px] px-2.5 rounded-xl border border-slate-200 text-xs tabular-nums"
          />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGeneratePlan}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Building...
            </>
          ) : (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              {plan ? 'Rebuild plan' : 'Generate plan'}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!plan ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <p className="text-base font-bold text-slate-900">Ready when you are</p>
          <p className="text-sm text-slate-600">
            Pick a sprint length above and hit “Generate plan” for {market.name}.
          </p>
        </div>
      ) : (
        <>
          {/* Milestones */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {plan.milestones.map((m, idx) => {
              const reached = startup.customersWon >= m.targetCustomers;
              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border ${
                    reached
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-500">Day {m.targetDay}</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{m.label}</p>
                  <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                    {m.targetCustomers} customers
                  </p>
                </div>
              );
            })}
          </div>

          {/* Task list */}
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
                      ? 'bg-slate-50 border-slate-200/80'
                      : 'bg-white border-slate-200 hover:border-teal-600/60'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="pt-0.5 shrink-0">
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border-2 border-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-bold text-teal-700">Day {task.dayNumber}</span>
                        <span>· {task.milestone}</span>
                        <span>· {task.channel}</span>
                        <span className="inline-flex items-center gap-1">
                          · <Clock className="w-3 h-3" /> {task.estimatedMinutes}m
                        </span>
                      </div>
                      <p
                        className={`text-sm font-bold mt-0.5 ${
                          done ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.adaptedNote && (
                        <p className="text-xs text-teal-700 font-medium mt-0.5">
                          Adapted: {task.adaptedNote}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
