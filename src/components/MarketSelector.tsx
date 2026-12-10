import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { TARGET_MARKETS, getMarketById } from '../data/markets.ts';
import { aiApi } from '../lib/api.ts';
import { updateStartupMarketAndAi } from '../lib/firestoreService.ts';
import type { MarketSuggestion, StartupProfile } from '../types.ts';
import { RealMarketMap } from './RealMarketMap.tsx';

interface Props {
  startup: StartupProfile;
  onStartupUpdated: (startup: StartupProfile) => void;
  onGoToToday: () => void;
  onGoToAnalysis: () => void;
}

const PLAN_DURATIONS = [
  { days: 7, label: '7 days' },
  { days: 14, label: '14 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

export function MarketSelector({
  startup,
  onStartupUpdated,
  onGoToToday,
  onGoToAnalysis,
}: Props) {
  const [selectedId, setSelectedId] = useState(startup.targetMarketId || 'lithuania');
  const [searchQuery, setSearchQuery] = useState('');
  const [durationDays, setDurationDays] = useState(startup.plan?.durationDays || 14);
  const [customDays, setCustomDays] = useState('');

  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [suggestions, setSuggestions] = useState<MarketSuggestion[]>(
    startup.marketSuggestions || []
  );

  const [buildingStep, setBuildingStep] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Collapsible sections inside Market Snapshot (long details hidden until pressed)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const toggleSection = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const selectedMarket = getMarketById(selectedId);

  const filteredMarkets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return TARGET_MARKETS;
    return TARGET_MARKETS.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.regionGroup.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const effectiveDays = customDays
    ? Math.min(180, Math.max(3, Number(customDays) || 14))
    : durationDays;

  async function handleSelectMarket(marketId: string) {
    setSelectedId(marketId);
    setError('');
    if (marketId !== startup.targetMarketId) {
      const m = getMarketById(marketId);
      try {
        const updated = await updateStartupMarketAndAi(startup, {
          targetMarketId: m.id,
          targetMarketName: m.name,
        });
        onStartupUpdated(updated);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update market.');
      }
    }
  }

  async function handleAiSuggest() {
    setLoadingSuggest(true);
    setError('');
    try {
      const { suggestions: aiSuggestions } = await aiApi.suggestMarkets(startup);
      setSuggestions(aiSuggestions);
      const updated = await updateStartupMarketAndAi(startup, {
        marketSuggestions: aiSuggestions,
      });
      onStartupUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch market suggestions.');
    } finally {
      setLoadingSuggest(false);
    }
  }

  async function handleBuildFullMarketPackage() {
    const market = getMarketById(selectedId);
    setError('');
    let current = startup;

    try {
      // 1. Save selected market
      setBuildingStep(`Researching ${market.name} market data...`);
      const { snapshot } = await aiApi.generateMarketSnapshot(current, market.id);
      current = await updateStartupMarketAndAi(current, {
        targetMarketId: market.id,
        targetMarketName: market.name,
        marketSnapshot: snapshot,
      });
      onStartupUpdated(current);

      // 2. Generate business analysis
      setBuildingStep(`Writing SWOT, PESTEL & first-customer guide for ${market.name}...`);
      const { analysis } = await aiApi.generateBusinessAnalysis(current, market.id, snapshot);
      current = await updateStartupMarketAndAi(current, {
        businessAnalysis: analysis,
      });
      onStartupUpdated(current);

      // 3. Generate adaptive execution plan
      setBuildingStep(`Building your ${effectiveDays}-day zero-budget action plan...`);
      const { plan } = await aiApi.generatePlan(current, market.id, effectiveDays);
      current = await updateStartupMarketAndAi(current, {
        plan,
      });
      onStartupUpdated(current);

      setBuildingStep(null);
    } catch (err) {
      setBuildingStep(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while generating your market plan. Try again.'
      );
    }
  }

  const snapshotMatchesSelected =
    startup.marketSnapshot && startup.marketSnapshot.marketId === selectedId;
  const planMatchesSelected = startup.plan && startup.plan.marketId === selectedId;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Where do you want to launch?</h1>
          <p className="text-sm text-slate-600 mt-1">
            Tap a country or region on the map — we’ll tailor your research, local scripts, and daily tasks to it.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingSuggest || Boolean(buildingStep)}
          onClick={handleAiSuggest}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100/80 text-teal-900 text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
        >
          {loadingSuggest ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Comparing markets...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-teal-700" />
              Not sure? Let AI suggest
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* AI Market Suggestions */}
      {suggestions.length > 0 && (
        <div className="bg-white border border-teal-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
          <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-700" />
            AI picks for {startup.name}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {suggestions.map((s) => {
              const m = getMarketById(s.marketId);
              const isSelected = selectedId === s.marketId;
              return (
                <button
                  key={s.marketId}
                  type="button"
                  onClick={() => handleSelectMarket(s.marketId)}
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50/60'
                      : 'border-slate-200 hover:border-teal-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {m.flag} {s.marketName}
                    </span>
                    {s.recommended && (
                      <span className="text-[11px] font-bold text-teal-700">Top pick</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{s.fitSummary}</p>
                  {s.reasons?.[0] && (
                    <p className="text-xs text-slate-500 mt-1.5">• {s.reasons[0]}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Real Interactive Map + Country Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <RealMarketMap
            selectedMarketId={selectedId}
            onSelectMarket={handleSelectMarket}
          />
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-teal-700" />
            Click any pin on the map or pick from the list to fly straight there.
          </p>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search country or region..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
            {filteredMarkets.map((m) => {
              const active = m.id === selectedId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMarket(m.id)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  <span className="text-sm font-medium flex items-center gap-2 truncate">
                    <span>{m.flag}</span>
                    <span className="truncate">{m.name}</span>
                  </span>
                  <span
                    className={`text-xs shrink-0 ${
                      active ? 'text-teal-100' : 'text-slate-400'
                    }`}
                  >
                    {m.type === 'region' ? 'Region' : m.currency}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Plan length + single primary generate action */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-2">
          <p className="text-sm font-bold text-slate-900">
            How long should your {selectedMarket.flag} {selectedMarket.name} plan be?
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {PLAN_DURATIONS.map((d) => (
              <button
                key={d.days}
                type="button"
                onClick={() => {
                  setDurationDays(d.days);
                  setCustomDays('');
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  !customDays && durationDays === d.days
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {d.label}
              </button>
            ))}
            <input
              type="number"
              min={3}
              max={180}
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
              placeholder="Custom"
              className="w-20 min-h-[38px] px-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-xs tabular-nums"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={Boolean(buildingStep)}
          onClick={handleBuildFullMarketPackage}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition shrink-0 cursor-pointer"
        >
          {buildingStep ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Working...
            </>
          ) : planMatchesSelected ? (
            <>
              <RefreshCw className="w-4 h-4" />
              Regenerate for {selectedMarket.name}
            </>
          ) : (
            <>
              Research & Build Plan for {selectedMarket.name}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>

      {/* Live Generation Progress */}
      {buildingStep && (
        <div className="rounded-2xl bg-teal-50 border border-teal-200 p-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-teal-700 animate-spin shrink-0" />
          <div>
            <p className="text-sm font-semibold text-teal-950">{buildingStep}</p>
            <p className="text-xs text-teal-800 mt-0.5">
              Pulling real web sources, writing your local strategy, and scheduling daily tasks...
            </p>
          </div>
        </div>
      )}

      {/* Ready banner if generated */}
      {snapshotMatchesSelected && planMatchesSelected && !buildingStep && (
        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <p className="text-sm font-medium text-emerald-950">
              Your <strong>{selectedMarket.name}</strong> snapshot, SWOT/PESTEL, and {startup.plan?.durationDays}-day plan are ready!
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGoToAnalysis}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-semibold cursor-pointer"
            >
              Read Analysis
            </button>
            <button
              type="button"
              onClick={onGoToToday}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              Start Day 1
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MARKET SNAPSHOT CARD (with clean expandable details) */}
      {startup.marketSnapshot && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold text-teal-700">
                Market Snapshot · {startup.marketSnapshot.currencySymbol} {startup.marketSnapshot.currency}
              </p>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                {getMarketById(startup.marketSnapshot.marketId).flag} {startup.marketSnapshot.marketName}
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Competition: <strong className="text-slate-800">{startup.marketSnapshot.competition.level}</strong>
            </span>
          </div>

          {/* 3 quick scannable cards always visible */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
              <p className="text-xs font-semibold text-slate-500">Market size</p>
              <p className="text-base font-bold text-slate-900">
                {startup.marketSnapshot.estimatedMarketSize.figure}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {startup.marketSnapshot.estimatedMarketSize.summary}
              </p>
              <p className="text-[11px] text-slate-400 pt-1">
                {startup.marketSnapshot.estimatedMarketSize.source} · {startup.marketSnapshot.estimatedMarketSize.sourceDate}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
              <p className="text-xs font-semibold text-slate-500">Typical pricing & spending</p>
              <p className="text-base font-bold text-slate-900">
                {startup.marketSnapshot.purchasingPowerAndPricing.typicalPriceLevels}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {startup.marketSnapshot.purchasingPowerAndPricing.summary}
              </p>
              <p className="text-[11px] text-slate-400 pt-1">
                {startup.marketSnapshot.purchasingPowerAndPricing.source} · {startup.marketSnapshot.purchasingPowerAndPricing.sourceDate}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
              <p className="text-xs font-semibold text-slate-500">How buyers behave</p>
              <p className="text-sm font-semibold text-slate-900">
                {startup.marketSnapshot.customerBehavior.willingnessToPay}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {startup.marketSnapshot.customerBehavior.summary}
              </p>
            </div>
          </div>

          {/* Where people hang out (short, always helpful) */}
          {startup.marketSnapshot.topChannelsAndPlatforms.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-slate-900">Best places to find buyers here</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {startup.marketSnapshot.topChannelsAndPlatforms.map((ch, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-slate-100 bg-slate-50/60">
                    <p className="text-sm font-semibold text-slate-900">
                      {ch.name} <span className="text-xs font-normal text-slate-500">· {ch.category}</span>
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{ch.usageNote}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Expandable deep-dive sections (hidden until pressed) */}
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            <ExpandableRow
              title="Local competitors"
              subtitle={`${startup.marketSnapshot.competition.localCompetitors.length} players found`}
              open={Boolean(openSections.comp)}
              onToggle={() => toggleSection('comp')}
            >
              <p className="text-sm text-slate-600 mb-3">{startup.marketSnapshot.competition.summary}</p>
              <div className="space-y-2">
                {startup.marketSnapshot.competition.localCompetitors.map((c, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 text-xs space-y-1">
                    <p className="font-bold text-slate-900">{c.name}</p>
                    <p className="text-slate-600">{c.positioning}</p>
                    <p className="text-teal-800">Gap you can use: {c.weakness}</p>
                  </div>
                ))}
              </div>
            </ExpandableRow>

            <ExpandableRow
              title="Language & how to approach people"
              subtitle={startup.marketSnapshot.languageAndCulture.primaryLanguages.join(', ')}
              open={Boolean(openSections.culture)}
              onToggle={() => toggleSection('culture')}
            >
              <p className="text-sm text-slate-700 mb-2">
                {startup.marketSnapshot.languageAndCulture.outreachNorms}
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {startup.marketSnapshot.languageAndCulture.businessCultureTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </ExpandableRow>

            <ExpandableRow
              title="Rules, GDPR & local events"
              subtitle={`${startup.marketSnapshot.regulations.length} rules · Seasonality`}
              open={Boolean(openSections.regs)}
              onToggle={() => toggleSection('regs')}
            >
              <div className="space-y-3 text-xs">
                {startup.marketSnapshot.regulations.map((r, i) => (
                  <div key={i} className="p-3 rounded-xl bg-slate-50">
                    <p className="font-bold text-slate-900">{r.title}</p>
                    <p className="text-slate-600 mt-0.5">{r.summary}</p>
                    <p className="text-slate-800 mt-1">What it means for you: {r.impactOnStartup}</p>
                  </div>
                ))}
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100 space-y-1">
                  <p className="font-bold text-slate-900">Timing & local events</p>
                  <p className="text-slate-700">Best periods: {startup.marketSnapshot.seasonalityAndEvents.peakPeriods}</p>
                  <p className="text-slate-600">Watch holidays: {startup.marketSnapshot.seasonalityAndEvents.localHolidays}</p>
                  {startup.marketSnapshot.seasonalityAndEvents.upcomingEventsOrCommunities.length > 0 && (
                    <p className="text-slate-700">
                      Communities: {startup.marketSnapshot.seasonalityAndEvents.upcomingEventsOrCommunities.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </ExpandableRow>

            {startup.marketSnapshot.sources.length > 0 && (
              <ExpandableRow
                title="Web sources used"
                subtitle={`${startup.marketSnapshot.sources.length} sources`}
                open={Boolean(openSections.sources)}
                onToggle={() => toggleSection('sources')}
              >
                <div className="space-y-1.5">
                  {startup.marketSnapshot.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 text-xs text-teal-800 hover:underline py-1"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </ExpandableRow>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ExpandableRow({
  title,
  subtitle,
  open,
  onToggle,
  children,
}: {
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="py-3">
      <button
        type="button"
        onClick={onToggle}
        className="w-full min-h-[40px] flex items-center justify-between gap-3 text-left cursor-pointer group"
      >
        <div>
          <span className="text-sm font-semibold text-slate-900 group-hover:text-teal-700 transition">
            {title}
          </span>
          {subtitle && <span className="text-xs text-slate-400 ml-2">· {subtitle}</span>}
        </div>
        <span className="text-xs font-medium text-teal-700 inline-flex items-center gap-1 shrink-0">
          {open ? 'Hide' : 'Show'}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>
      {open && <div className="pt-3">{children}</div>}
    </div>
  );
}
