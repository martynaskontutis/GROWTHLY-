import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Loader2,
  RefreshCw,
  ArrowRight,
  Users,
} from 'lucide-react';
import { getMarketById } from '../data/markets.ts';
import { aiApi } from '../lib/api.ts';
import { updateStartupMarketAndAi } from '../lib/firestoreService.ts';
import type { StartupProfile } from '../types.ts';

interface Props {
  startup: StartupProfile;
  onStartupUpdated: (startup: StartupProfile) => void;
  onEditInputs: () => void;
  onChangeMarket: () => void;
  onGoToPlan: () => void;
}

export function BusinessAnalysisView({
  startup,
  onStartupUpdated,
  onEditInputs,
  onChangeMarket,
  onGoToPlan,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({ swot: true, pestel: true });

  const toggle = (key: string) => setOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  const market = getMarketById(startup.targetMarketId);
  const analysis = startup.businessAnalysis;

  async function handleRunAnalysis() {
    setLoading(true);
    setError('');
    try {
      const { analysis: next } = await aiApi.generateBusinessAnalysis(
        startup,
        startup.targetMarketId,
        startup.marketSnapshot
      );
      const updated = await updateStartupMarketAndAi(startup, { businessAnalysis: next });
      onStartupUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run business analysis.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-[var(--fg-muted)] tracking-tight uppercase">
            + {market.name} · {startup.industry}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1">Business analysis</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditInputs}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={onChangeMarket}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold cursor-pointer"
          >
            Switch country
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleRunAnalysis}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-60 text-[#0A0A0A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                {analysis ? 'Refresh' : 'Generate'}
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[var(--red-tint)] border border-[var(--red-border)] px-4 py-3 text-sm text-[var(--red-text)]">
          {error}
        </div>
      )}

      {!analysis ? (
        <div className="surface-panel rounded-[22px] p-8 text-center space-y-4">
          <h2 className="text-lg font-bold">No analysis for {market.name} yet</h2>
          <p className="text-sm text-[var(--fg-muted)] max-w-md mx-auto">
            Evaluate {startup.name} with SWOT and PESTEL strategic frameworks for {market.name}.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={handleRunAnalysis}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Generate SWOT & PESTEL
          </button>
        </div>
      ) : (
        <>
          <div className="surface-panel rounded-[22px] p-5 sm:p-6 space-y-4">
            <p className="text-base font-medium leading-relaxed">{analysis.executiveSummary}</p>

            <div className="pt-4 border-t border-[var(--border)] space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--lime-text)]" />
                <h2 className="text-base font-bold">
                  First segment: {analysis.earlyCustomerSegment.personaName}
                </h2>
              </div>
              <p className="text-sm text-[var(--fg-muted)]">
                {analysis.earlyCustomerSegment.description}
              </p>
              <p className="text-sm bg-[var(--lime-tint)] border border-[var(--lime-border)] rounded-xl p-3">
                <strong>Why here:</strong> {analysis.earlyCustomerSegment.whyStartHere}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                  <p className="text-xs font-semibold text-[var(--fg-muted)] mb-1.5">Online</p>
                  <ul className="space-y-1 text-xs">
                    {analysis.earlyCustomerSegment.whereOnline.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                  <p className="text-xs font-semibold text-[var(--fg-muted)] mb-1.5">Offline</p>
                  <ul className="space-y-1 text-xs">
                    {analysis.earlyCustomerSegment.whereOffline.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                  <p className="text-xs font-semibold text-[var(--fg-muted)] mb-1.5">Pricing</p>
                  <p className="text-xs leading-relaxed">
                    {analysis.earlyCustomerSegment.pricingSuggestion}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="surface-panel rounded-[22px] divide-y divide-[var(--border)] px-5 sm:px-6">
            <CollapsibleBlock
              title="SWOT"
              hint="Strengths, weaknesses, opportunities, threats"
              isOpen={Boolean(open.swot)}
              onToggle={() => toggle('swot')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: 'Strengths', items: analysis.swot.strengths, cls: 'bg-[var(--lime-tint)] border-[var(--lime-border)]' },
                  { label: 'Weaknesses', items: analysis.swot.weaknesses, cls: 'bg-[var(--red-tint)] border-[var(--red-border)]' },
                  { label: 'Opportunities', items: analysis.swot.opportunities, cls: 'bg-[var(--lime-tint)] border-[var(--lime-border)]' },
                  { label: 'Threats', items: analysis.swot.threats, cls: 'bg-[var(--red-tint)] border-[var(--red-border)]' },
                ].map((box) => (
                  <div key={box.label} className={`p-3.5 rounded-xl border ${box.cls}`}>
                    <p className="text-xs font-bold mb-1.5">{box.label}</p>
                    <ul className="space-y-1 text-xs text-[var(--fg-muted)]">
                      {box.items.map((x, idx) => (
                        <li key={idx}>• {x}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </CollapsibleBlock>

            <CollapsibleBlock
              title="PESTEL"
              hint="Political, economic, social, tech, environmental, legal"
              isOpen={Boolean(open.pestel)}
              onToggle={() => toggle('pestel')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(analysis.pestel).map(([k, v]) => (
                  <div key={k} className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <p className="font-bold capitalize">{k}</p>
                    <p className="text-[var(--fg-muted)] mt-0.5 leading-relaxed">{v}</p>
                  </div>
                ))}
              </div>
            </CollapsibleBlock>

            <CollapsibleBlock
              title="Risks & fixes"
              hint={`${analysis.mainRisks.length} items`}
              isOpen={Boolean(open.risks)}
              onToggle={() => toggle('risks')}
            >
              <div className="space-y-2.5 text-xs">
                {analysis.mainRisks.map((r, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-1">
                    <p className="font-bold text-[var(--red-text)]">{r.risk}</p>
                    <p className="text-[var(--fg-muted)]">Fix: {r.mitigation}</p>
                  </div>
                ))}
              </div>
            </CollapsibleBlock>

            <CollapsibleBlock
              title="Founder case studies & sources"
              hint={`${analysis.caseStudies.length} examples`}
              isOpen={Boolean(open.cases)}
              onToggle={() => toggle('cases')}
            >
              <div className="space-y-3">
                {analysis.caseStudies.map((cs, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs space-y-1">
                    <p className="font-bold">
                      {cs.founderOrCompany}{' '}
                      <span className="font-normal text-[var(--fg-muted)]">· {cs.market}</span>
                    </p>
                    <p className="text-[var(--fg-muted)]">{cs.tacticUsed}</p>
                    <p>{cs.outcome}</p>
                    <p className="text-[var(--lime-text)] font-medium">{cs.lessonForYou}</p>
                  </div>
                ))}

                {analysis.sources.length > 0 && (
                  <div className="pt-2 space-y-1">
                    {analysis.sources.map((s, i) => (
                      <a
                        key={i}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 text-xs text-[var(--lime-text)] hover:underline py-0.5"
                      >
                        <span className="truncate">{s.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </CollapsibleBlock>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onGoToPlan}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              Open daily plan
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function CollapsibleBlock({
  title,
  hint,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  hint: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="py-4">
      <button
        type="button"
        onClick={onToggle}
        className="w-full min-h-[42px] flex items-center justify-between gap-3 text-left cursor-pointer"
      >
        <div>
          <p className="text-sm font-bold">{title}</p>
          <p className="text-xs text-[var(--fg-muted)]">{hint}</p>
        </div>
        <span className="text-xs font-semibold text-[var(--fg-muted)] inline-flex items-center gap-1 shrink-0">
          {isOpen ? 'Hide' : 'Show'}
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>
      {isOpen && <div className="pt-3">{children}</div>}
    </div>
  );
}
