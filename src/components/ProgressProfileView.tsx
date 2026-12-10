import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, ExternalLink, FileText, Flame, Edit3 } from 'lucide-react';
import { getMarketById } from '../data/markets.ts';
import { updateStartupVisibility } from '../lib/firestoreService.ts';
import type { PublicProfileSettings, StartupProfile } from '../types.ts';

interface Props {
  startup: StartupProfile;
  onStartupUpdated: (startup: StartupProfile) => void;
  onEditInputs: () => void;
}

export function ProgressProfileView({ startup, onStartupUpdated, onEditInputs }: Props) {
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const market = getMarketById(startup.targetMarketId);
  const completedTasks = (startup.plan?.tasks || []).filter((t) => t.status === 'completed');

  async function toggleSetting(key: keyof PublicProfileSettings) {
    setSavingKey(key);
    try {
      const next: PublicProfileSettings = {
        ...startup.publicSettings,
        [key]: !startup.publicSettings[key],
      };
      const updated = await updateStartupVisibility(startup, next);
      onStartupUpdated(updated);
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[var(--fg-muted)]">
            {market.flag} {market.name} · {startup.stage}
          </p>
          <h1 className="text-2xl font-bold mt-0.5">{startup.name}</h1>
        </div>

        <button
          type="button"
          onClick={onEditInputs}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          Edit info
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Customers', value: `${startup.customersWon} / ${startup.customerGoal}` },
          { label: 'Contacted', value: String(startup.leadsContacted) },
          { label: 'Replies', value: String(startup.repliesReceived) },
          { label: 'Streak', value: `${startup.streakDays}d`, icon: true },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4"
          >
            <p className="text-xs text-[var(--fg-muted)]">{stat.label}</p>
            <p className="text-2xl font-bold tabular-nums mt-1 flex items-center gap-1.5">
              {stat.icon && <Flame className="w-5 h-5 text-[var(--red-text)]" />}
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">Profile visibility</h2>
            <p className="text-xs text-[var(--fg-muted)] mt-0.5">
              Control what investors and partners can see.
            </p>
          </div>
          <button
            type="button"
            disabled={savingKey !== null}
            onClick={() => toggleSetting('isPublic')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              startup.publicSettings.isPublic
                ? 'bg-[var(--lime)] text-[#0A0A0A]'
                : 'bg-[var(--surface-2)] text-[var(--fg-muted)]'
            }`}
          >
            {startup.publicSettings.isPublic ? (
              <>
                <Eye className="w-4 h-4" /> Public
              </>
            ) : (
              <>
                <EyeOff className="w-4 h-4" /> Private
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border)]">
          {(
            [
              { key: 'showMetrics', label: 'Numbers' },
              { key: 'showEvidenceTimeline', label: 'Proof log' },
              { key: 'showAnalysis', label: 'Analysis' },
              { key: 'showBudget', label: 'Budget' },
            ] as const
          ).map((item) => {
            const active = startup.publicSettings[item.key];
            return (
              <button
                key={item.key}
                type="button"
                disabled={savingKey !== null}
                onClick={() => toggleSetting(item.key)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[var(--lime-tint)] border-[var(--lime-border)] text-[var(--fg)]'
                    : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-subtle)]'
                }`}
              >
                {active ? '✓ ' : ''}
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Proof log ({completedTasks.length})</h2>
          {startup.channelsTested.length > 0 && (
            <span className="text-xs text-[var(--fg-muted)]">
              {startup.channelsTested.join(' · ')}
            </span>
          )}
        </div>

        {completedTasks.length === 0 ? (
          <p className="text-sm text-[var(--fg-muted)]">
            Completed tasks and uploaded proof will appear here.
          </p>
        ) : (
          <div className="space-y-3">
            {completedTasks.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[var(--lime-text)]" />
                    Day {t.dayNumber}: {t.title}
                  </p>
                  <span className="text-xs text-[var(--fg-muted)] tabular-nums">
                    {t.evidence?.metrics.contacted || 0} contacted ·{' '}
                    {t.evidence?.metrics.replies || 0} replies ·{' '}
                    <strong className="text-[var(--lime-text)]">
                      +{t.evidence?.metrics.payingCustomers || 0} won
                    </strong>
                  </span>
                </div>
                {t.evidence?.notes && (
                  <p className="text-xs text-[var(--fg-muted)]">{t.evidence.notes}</p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {t.evidence?.link && (
                    <a
                      href={t.evidence.link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-[var(--lime-text)] font-medium inline-flex items-center gap-1 hover:underline"
                    >
                      Proof link <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {t.evidence?.fileUrl && (
                    <a
                      href={t.evidence.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-[var(--lime-text)] font-medium inline-flex items-center gap-1 hover:underline"
                    >
                      <FileText className="w-3 h-3" />
                      {t.evidence.fileName || 'Attached proof'}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
