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
  const [open, setOpen] = useState<Record<string, boolean>>({});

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
          <p className="text-xs font-semibold text-teal-700">
            {market.flag} {market.name} · {startup.industry}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
            Your game plan for {market.name}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Practical, zero-budget takeaways — tap any section below to read the deeper breakdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditInputs}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit idea
          </button>
          <button
            type="button"
            onClick={onChangeMarket}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            Switch country
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleRunAnalysis}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                {analysis ? 'Refresh analysis' : 'Run analysis'}
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!analysis ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">No analysis for {market.name} yet</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Click below and we’ll figure out who your easiest first customers are in {market.name}, plus a local SWOT, PESTEL, and real founder examples.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={handleRunAnalysis}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Generate Business Analysis
          </button>
        </div>
      ) : (
        <>
          {/* Summary + First Customer Segment (Always visible, crisp) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
            <div>
              <p className="text-xs font-semibold text-teal-700">Mentor take</p>
              <p className="text-base text-slate-900 font-medium leading-relaxed mt-1">
                {analysis.executiveSummary}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Who to talk to first: {analysis.earlyCustomerSegment.personaName}
                </h2>
              </div>
              <p className="text-sm text-slate-600">{analysis.earlyCustomerSegment.description}</p>
              <p className="text-sm text-slate-800 bg-teal-50/70 border border-teal-100 rounded-xl p-3">
                <strong>Why start here:</strong> {analysis.earlyCustomerSegment.whyStartHere}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3.5 rounded-xl bg-slate-50">
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">Find them online</p>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {analysis.earlyCustomerSegment.whereOnline.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50">
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">Find them offline</p>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {analysis.earlyCustomerSegment.whereOffline.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50">
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">Pricing tip</p>
                  <p className="text-xs text-slate-800 leading-relaxed">
                    {analysis.earlyCustomerSegment.pricingSuggestion}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Expandable deep-dive cards */}
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 px-5 sm:px-6 shadow-sm">
            <CollapsibleBlock
              title="SWOT breakdown"
              hint="Strengths, weaknesses, opportunities & threats"
              isOpen={Boolean(open.swot)}
              onToggle={() => toggle('swot')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: 'Strengths', items: analysis.swot.strengths, tone: 'bg-emerald-50/60' },
                  { label: 'Weaknesses', items: analysis.swot.weaknesses, tone: 'bg-amber-50/60' },
                  { label: 'Opportunities', items: analysis.swot.opportunities, tone: 'bg-teal-50/60' },
                  { label: 'Threats', items: analysis.swot.threats, tone: 'bg-rose-50/60' },
                ].map((box) => (
                  <div key={box.label} className={`p-3.5 rounded-xl ${box.tone}`}>
                    <p className="text-xs font-bold text-slate-900 mb-1.5">{box.label}</p>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {box.items.map((x, idx) => (
                        <li key={idx}>• {x}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </CollapsibleBlock>

            <CollapsibleBlock
              title="PESTEL check"
              hint="Local politics, economy, culture, tech & legal notes"
              isOpen={Boolean(open.pestel)}
              onToggle={() => toggle('pestel')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(analysis.pestel).map(([k, v]) => (
                  <div key={k} className="p-3 rounded-xl bg-slate-50">
                    <p className="font-bold text-slate-900 capitalize">{k}</p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">{v}</p>
                  </div>
                ))}
              </div>
            </CollapsibleBlock>

            <CollapsibleBlock
              title="Top risks & quick fixes"
              hint={`${analysis.mainRisks.length} things to watch`}
              isOpen={Boolean(open.risks)}
              onToggle={() => toggle('risks')}
            >
              <div className="space-y-2.5 text-xs">
                {analysis.mainRisks.map((r, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 space-y-1">
                    <p className="font-bold text-slate-900">{r.risk}</p>
                    <p className="text-teal-800">Fix: {r.mitigation}</p>
                  </div>
                ))}
              </div>
            </CollapsibleBlock>

            <CollapsibleBlock
              title="Real founder stories & sources"
              hint={`${analysis.caseStudies.length} examples · ${analysis.frameworksApplied.join(', ')}`}
              isOpen={Boolean(open.cases)}
              onToggle={() => toggle('cases')}
            >
              <div className="space-y-3">
                {analysis.caseStudies.map((cs, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-slate-50 text-xs space-y-1">
                    <p className="font-bold text-slate-900">
                      {cs.founderOrCompany}{' '}
                      <span className="font-normal text-slate-500">· {cs.market}</span>
                    </p>
                    <p className="text-slate-700">
                      <strong>What they did:</strong> {cs.tacticUsed}
                    </p>
                    <p className="text-slate-600">
                      <strong>Result:</strong> {cs.outcome}
                    </p>
                    <p className="text-teal-800 font-medium">
                      Takeaway for you: {cs.lessonForYou}
                    </p>
                  </div>
                ))}

                {analysis.sources.length > 0 && (
                  <div className="pt-2 space-y-1">
                    <p className="text-xs font-semibold text-slate-500">Sources</p>
                    {analysis.sources.map((s, i) => (
                      <a
                        key={i}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 text-xs text-teal-800 hover:underline py-0.5"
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
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              Go to my daily plan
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
        className="w-full min-h-[42px] flex items-center justify-between gap-3 text-left cursor-pointer group"
      >
        <div>
          <p className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition">
            {title}
          </p>
          <p className="text-xs text-slate-500">{hint}</p>
        </div>
        <span className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1 shrink-0">
          {isOpen ? 'Hide' : 'Show'}
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>
      {isOpen && <div className="pt-3">{children}</div>}
    </div>
  );
}
