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
          <p className="text-xs font-semibold text-teal-700">
            {market.flag} {market.name} · {startup.stage}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">{startup.name} — Progress</h1>
          <p className="text-sm text-slate-600 mt-1">
            Your traction log and what investors see on your startup profile.
          </p>
        </div>

        <button
          type="button"
          onClick={onEditInputs}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          Edit startup info
        </button>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Customers won', value: `${startup.customersWon} / ${startup.customerGoal}` },
          { label: 'People contacted', value: String(startup.leadsContacted) },
          { label: 'Replies received', value: String(startup.repliesReceived) },
          { label: 'Active streak', value: `${startup.streakDays} days`, icon: true },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm"
          >
            <p className="text-xs text-slate-500">{stat.label}</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1 flex items-center gap-1.5">
              {stat.icon && <Flame className="w-5 h-5 text-amber-600" />}
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Visibility controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Who can see your startup</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              When public, investors and partner founders can discover {startup.name} and message you.
            </p>
          </div>
          <button
            type="button"
            disabled={savingKey !== null}
            onClick={() => toggleSetting('isPublic')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              startup.publicSettings.isPublic
                ? 'bg-teal-700 text-white'
                : 'bg-slate-100 text-slate-700'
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          {(
            [
              { key: 'showMetrics', label: 'Show numbers' },
              { key: 'showEvidenceTimeline', label: 'Show proof log' },
              { key: 'showAnalysis', label: 'Show analysis' },
              { key: 'showBudget', label: 'Show budget' },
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
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                {active ? '✓ ' : ''}
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Proof & Evidence timeline */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Proof timeline ({completedTasks.length})
          </h2>
          {startup.channelsTested.length > 0 && (
            <span className="text-xs text-slate-500">
              Channels tried: {startup.channelsTested.join(' · ')}
            </span>
          )}
        </div>

        {completedTasks.length === 0 ? (
          <p className="text-sm text-slate-500">
            Finish your first daily task and log your numbers — your proof log will appear here automatically.
          </p>
        ) : (
          <div className="space-y-3">
            {completedTasks.map((t) => (
              <div key={t.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Day {t.dayNumber}: {t.title}
                  </p>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {t.evidence?.metrics.contacted || 0} contacted ·{' '}
                    {t.evidence?.metrics.replies || 0} replies ·{' '}
                    <strong className="text-teal-800">
                      +{t.evidence?.metrics.payingCustomers || 0} won
                    </strong>
                  </span>
                </div>
                {t.evidence?.notes && <p className="text-xs text-slate-700">{t.evidence.notes}</p>}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {t.evidence?.link && (
                    <a
                      href={t.evidence.link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-teal-700 font-medium inline-flex items-center gap-1 hover:underline"
                    >
                      Proof link <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {t.evidence?.fileUrl && (
                    <a
                      href={t.evidence.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-teal-700 font-medium inline-flex items-center gap-1 hover:underline"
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
