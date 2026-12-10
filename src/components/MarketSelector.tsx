import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { TARGET_MARKETS, getMarketById } from '../data/markets.ts';
import { aiApi } from '../lib/api.ts';
import { updateStartupMarketAndAi } from '../lib/firestoreService.ts';
import type { MarketSuggestion, StartupProfile } from '../types.ts';
import { StaticMarketMap } from './StaticMarketMap.tsx';

interface Props {
  startup: StartupProfile;
  onStartupUpdated: (startup: StartupProfile) => void;
  onGoToToday: () => void;
  onGoToAnalysis: () => void;
  onGoToPlan?: () => void;
}

const FEATURED_MARKET_IDS = ['lithuania', 'baltics', 'scandinavia', 'dach', 'uk', 'usa'];

const PLAN_DURATIONS = [
  { days: 7, label: '7-day' },
  { days: 14, label: '14-day' },
  { days: 30, label: '30-day' },
  { days: 90, label: '90-day' },
];

// Concise baseline previews shown before live AI web-grounded research is generated
const QUICK_PREVIEWS: Record<
  string,
  {
    purchasingPower: string;
    competition: string;
    topChannels: string;
    language: string;
    rules: string;
    seasonality: string;
  }
> = {
  lithuania: {
    purchasingPower: 'Medium. Price-sensitive buyers',
    competition: 'Moderate. Tight local networks',
    topChannels: 'Instagram, Facebook groups, LinkedIn',
    language: 'Lithuanian first, English works',
    rules: 'GDPR applies. Register early',
    seasonality: 'Peaks in autumn & Black Friday',
  },
  baltics: {
    purchasingPower: 'Medium-high. Value-focused digital buyers',
    competition: 'Moderate. Fast regional adopters',
    topChannels: 'Facebook groups, LinkedIn, Instagram',
    language: 'Local language + strong English',
    rules: 'EU GDPR & consumer protection',
    seasonality: 'Quiet July; strong Sept–Nov',
  },
  scandinavia: {
    purchasingPower: 'High. Willing to pay for trust',
    competition: 'High. Mature local rivals',
    topChannels: 'LinkedIn, local Slack, Instagram',
    language: 'English works well; local wins trust',
    rules: 'Strict GDPR & consumer rules',
    seasonality: 'July holiday dip; strong Q1 & Q4',
  },
  dach: {
    purchasingPower: 'High. Quality & proof driven',
    competition: 'High. Established incumbents',
    topChannels: 'LinkedIn, Xing, niche forums',
    language: 'German strongly preferred',
    rules: 'Strict GDPR, Impressum required',
    seasonality: 'August lull; peaks Q4',
  },
  uk: {
    purchasingPower: 'High. Fast online decisions',
    competition: 'Very high. Crowded categories',
    topChannels: 'WhatsApp groups, LinkedIn, TikTok',
    language: 'English (direct, concise tone)',
    rules: 'UK GDPR & ASA ad standards',
    seasonality: 'Peaks Jan, Sept & Black Friday',
  },
  usa: {
    purchasingPower: 'Very high. Fast buyer velocity',
    competition: 'Very high. High noise floor',
    topChannels: 'Reddit, LinkedIn, X, cold email',
    language: 'English (outcome-first pitch)',
    rules: 'State privacy laws & CAN-SPAM',
    seasonality: 'Peaks Q1 & Q4 holiday season',
  },
};

export function MarketSelector({
  startup,
  onStartupUpdated,
  onGoToToday,
  onGoToAnalysis,
  onGoToPlan,
}: Props) {
  const [selectedId, setSelectedId] = useState(startup.targetMarketId || 'lithuania');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllMarkets, setShowAllMarkets] = useState(false);
  const [showMap, setShowMap] = useState(true);
  const [durationDays, setDurationDays] = useState(startup.plan?.durationDays || 30);

  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [suggestions, setSuggestions] = useState<MarketSuggestion[]>(
    startup.marketSuggestions || []
  );

  const [buildingStep, setBuildingStep] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const toggleSection = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const selectedMarket = getMarketById(selectedId);

  const featuredMarkets = useMemo(() => {
    const base = FEATURED_MARKET_IDS.map((id) => getMarketById(id));
    if (!FEATURED_MARKET_IDS.includes(selectedId)) {
      return [selectedMarket, ...base.slice(0, 5)];
    }
    return base;
  }, [selectedId, selectedMarket]);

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

  const snapshotMatchesSelected =
    Boolean(startup.marketSnapshot) && startup.marketSnapshot?.marketId === selectedId;
  const planMatchesSelected = Boolean(startup.plan) && startup.plan?.marketId === selectedId;

  // Build the 6 crisp snapshot cards (live AI data when generated, clean baseline otherwise)
  const fallbackPreview = QUICK_PREVIEWS[selectedId] || {
    purchasingPower: `${selectedMarket.currency} market · click Build plan for live data`,
    competition: 'Run AI snapshot to map local competitors',
    topChannels: 'LinkedIn, local groups, direct outreach',
    language: selectedMarket.languages.join(', '),
    rules: 'Check local business & privacy rules',
    seasonality: 'Run AI snapshot for local peak dates',
  };

  const snap = snapshotMatchesSelected ? startup.marketSnapshot! : null;

  const snapshotCards = [
    {
      label: 'Purchasing power',
      value: snap
        ? `${snap.purchasingPowerAndPricing.typicalPriceLevels}`
        : fallbackPreview.purchasingPower,
      detail: snap
        ? `${snap.purchasingPowerAndPricing.source} · ${snap.purchasingPowerAndPricing.sourceDate}`
        : undefined,
    },
    {
      label: 'Competition',
      value: snap
        ? `${snap.competition.level}. ${snap.competition.localCompetitors.length} local rivals mapped`
        : fallbackPreview.competition,
      detail: snap ? snap.competition.summary : undefined,
    },
    {
      label: 'Top channels',
      value: snap
        ? snap.topChannelsAndPlatforms
            .slice(0, 3)
            .map((c) => c.name)
            .join(', ')
        : fallbackPreview.topChannels,
      detail: snap?.topChannelsAndPlatforms[0]?.usageNote,
    },
    {
      label: 'Language',
      value: snap
        ? snap.languageAndCulture.primaryLanguages.join(', ')
        : fallbackPreview.language,
      detail: snap ? snap.languageAndCulture.outreachNorms : undefined,
    },
    {
      label: 'Rules',
      value: snap
        ? snap.regulations[0]?.title || 'Local compliance mapped'
        : fallbackPreview.rules,
      detail: snap ? snap.regulations[0]?.summary : undefined,
    },
    {
      label: 'Seasonality',
      value: snap ? snap.seasonalityAndEvents.peakPeriods : fallbackPreview.seasonality,
      detail: snap ? snap.seasonalityAndEvents.localHolidays : undefined,
    },
  ];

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
      setBuildingStep(`Researching ${market.name} market profile...`);
      const { snapshot } = await aiApi.generateMarketSnapshot(current, market.id);
      current = await updateStartupMarketAndAi(current, {
        targetMarketId: market.id,
        targetMarketName: market.name,
        marketSnapshot: snapshot,
      });
      onStartupUpdated(current);

      setBuildingStep(`Evaluating ${startup.name} with SWOT & PESTEL for ${market.name}...`);
      const { analysis } = await aiApi.generateBusinessAnalysis(current, market.id, snapshot);
      current = await updateStartupMarketAndAi(current, {
        businessAnalysis: analysis,
      });
      onStartupUpdated(current);

      setBuildingStep(`Building your ${durationDays}-day €0 execution plan...`);
      const { plan } = await aiApi.generatePlan(current, market.id, durationDays);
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
          : 'Could not generate market plan. Please try again.'
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row — Matching Reference */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs sm:text-sm text-[var(--fg-muted)]">
            Target market · {startup.name}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
            Market snapshot
          </h1>
        </div>

        <button
          type="button"
          disabled={loadingSuggest || Boolean(buildingStep)}
          onClick={handleAiSuggest}
          className="min-h-[42px] px-5 py-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--lime)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
        >
          {loadingSuggest ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[var(--lime)]" />
              Comparing markets...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[var(--lime-text)]" />
              Not sure? Let AI suggest
            </>
          )}
        </button>
      </div>

      {/* Horizontal Market Selector Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {featuredMarkets.map((m) => {
          const active = m.id === selectedId;
          const shortName =
            m.id === 'scandinavia'
              ? 'Nordics'
              : m.id === 'dach'
              ? 'DACH'
              : m.id === 'uk'
              ? 'UK'
              : m.id === 'usa'
              ? 'USA'
              : m.name;

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectMarket(m.id)}
              className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--inv-bg)] text-[var(--inv-fg)]'
                  : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)]'
              }`}
            >
              {shortName}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowAllMarkets((s) => !s)}
          className="min-h-[40px] px-4 py-1.5 rounded-full border border-[var(--border)] text-xs sm:text-sm font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          {showAllMarkets ? 'Close list' : 'More markets'}
        </button>
      </div>

      {/* Expandable Full 16-Market Searchable Picker */}
      {showAllMarkets && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any country or region..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--lime)] focus:outline-none text-sm"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-52 overflow-y-auto">
            {filteredMarkets.map((m) => {
              const active = m.id === selectedId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    handleSelectMarket(m.id);
                    setShowAllMarkets(false);
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between gap-1.5 transition cursor-pointer ${
                    active
                      ? 'bg-[var(--inv-bg)] text-[var(--inv-fg)] font-bold'
                      : 'bg-[var(--bg)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  <span className="truncate">
                    {m.flag} {m.name}
                  </span>
                  <span className="opacity-70 shrink-0">{m.currencySymbol}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-[var(--red-tint)] border border-[var(--red)] px-4 py-3 text-sm text-[var(--red-text)]">
          {error}
        </div>
      )}

      {/* AI Market Suggestions */}
      {suggestions.length > 0 && (
        <div className="bg-[var(--surface)] border border-[var(--lime-border)] rounded-2xl p-4 sm:p-5 space-y-3">
          <p className="text-xs font-bold text-[var(--lime-text)]">
            AI recommended markets for {startup.name}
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
                  className={`text-left p-4 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'border-[var(--lime)] bg-[var(--lime-tint)]'
                      : 'border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--bg)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm">
                      {m.flag} {s.marketName}
                    </span>
                    {s.recommended && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--lime)] text-[#0A0A0A]">
                        Best fit
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--fg-muted)] mt-1.5 leading-relaxed">
                    {s.fitSummary}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 6-Card Market Snapshot Grid (2x3 mobile, 3x2 desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {snapshotCards.map((card, idx) => (
          <div
            key={card.label}
            className="surface-panel rounded-[22px] p-4 sm:p-5 flex flex-col justify-between gap-2 min-h-[120px] transition hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[var(--fg-muted)]">{card.label}</p>
              <span className="font-mono text-[10px] text-[var(--fg-subtle)] tabular-nums">
                0{idx + 1}
              </span>
            </div>
            <p className="text-sm sm:text-base font-bold leading-snug">{card.value}</p>
            {card.detail && (
              <p className="text-[11px] text-[var(--fg-subtle)] line-clamp-2">{card.detail}</p>
            )}
          </div>
        ))}
      </div>

      {/* Building Progress Banner */}
      {buildingStep && (
        <div className="rounded-2xl bg-[var(--lime-tint)] border border-[var(--lime)] p-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-[var(--lime-text)] animate-spin shrink-0" />
          <p className="text-sm font-semibold">{buildingStep}</p>
        </div>
      )}

      {/* Ready Callout */}
      {snapshotMatchesSelected && planMatchesSelected && !buildingStep && (
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--lime)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[var(--lime-text)] shrink-0" />
            <p className="text-sm font-medium">
              <strong>{selectedMarket.name}</strong> snapshot, SWOT/PESTEL, and{' '}
              {startup.plan?.durationDays}-day plan ready.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGoToAnalysis}
              className="min-h-[38px] px-4 py-1.5 rounded-full border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-semibold cursor-pointer"
            >
              View SWOT & PESTEL
            </button>
            {onGoToPlan && (
              <button
                type="button"
                onClick={onGoToPlan}
                className="min-h-[38px] px-4 py-1.5 rounded-full border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-semibold cursor-pointer"
              >
                Full plan ({startup.plan?.tasks.length})
              </button>
            )}
            <button
              type="button"
              onClick={onGoToToday}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-[var(--lime)] text-[#0A0A0A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Start Day 1
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Action Bar — Matching Reference */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="space-y-2">
          <p className="text-xs text-[var(--fg-subtle)]">
            {snap
              ? `Strategic market profile ready for ${snap.marketName} (${snap.sources.length} reference sources).`
              : `Baseline preview for ${selectedMarket.name}. Build your plan to generate SWOT, PESTEL & €0 tasks.`}
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[var(--fg-muted)] mr-1">Length:</span>
            {PLAN_DURATIONS.map((d) => (
              <button
                key={d.days}
                type="button"
                onClick={() => setDurationDays(d.days)}
                className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                  durationDays === d.days
                    ? 'bg-[var(--lime)] text-[#0A0A0A] font-bold'
                    : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={Boolean(buildingStep)}
          onClick={handleBuildFullMarketPackage}
          className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-full bg-[var(--inv-bg)] hover:opacity-90 disabled:opacity-50 text-[var(--inv-fg)] text-sm font-bold inline-flex items-center justify-center gap-2 transition shrink-0 cursor-pointer"
        >
          {buildingStep ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Building...
            </>
          ) : planMatchesSelected ? (
            `Rebuild ${durationDays}-day plan`
          ) : (
            `Build my ${durationDays}-day plan`
          )}
        </button>
      </div>

      {/* Country & Region Visual Map Section (No external API required) */}
      <div className="surface-panel rounded-[22px] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMap((s) => !s)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-[var(--surface-2)] transition"
        >
          <span className="text-sm font-bold inline-flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[var(--lime-text)]" />
            {selectedMarket.flag} {selectedMarket.name} market map
          </span>
          <span className="text-xs text-[var(--fg-muted)] inline-flex items-center gap-1">
            {showMap ? 'Hide map' : 'Show map'}
            {showMap ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>
        {showMap && (
          <div className="px-4 pb-4">
            <StaticMarketMap
              selectedMarketId={selectedId}
              onSelectMarket={handleSelectMarket}
            />
          </div>
        )}
      </div>

      {/* Deep Details (Show Only When Pressed) */}
      {snap && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl px-5 divide-y divide-[var(--border)]">
          <ExpandableRow
            title="Market size & buyer behavior"
            subtitle={snap.estimatedMarketSize.figure}
            open={Boolean(openSections.size)}
            onToggle={() => toggleSection('size')}
          >
            <div className="space-y-2 text-xs text-[var(--fg-muted)]">
              <p>
                <strong className="text-[var(--fg)]">Estimated size:</strong>{' '}
                {snap.estimatedMarketSize.figure} — {snap.estimatedMarketSize.summary} (
                {snap.estimatedMarketSize.source}, {snap.estimatedMarketSize.sourceDate})
              </p>
              <p>
                <strong className="text-[var(--fg)]">Willingness to pay:</strong>{' '}
                {snap.customerBehavior.willingnessToPay}. {snap.customerBehavior.summary}
              </p>
            </div>
          </ExpandableRow>

          <ExpandableRow
            title="Local competitors"
            subtitle={`${snap.competition.localCompetitors.length} found`}
            open={Boolean(openSections.comp)}
            onToggle={() => toggleSection('comp')}
          >
            <div className="space-y-2">
              {snap.competition.localCompetitors.map((c, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs space-y-1"
                >
                  <p className="font-bold">{c.name}</p>
                  <p className="text-[var(--fg-muted)]">{c.positioning}</p>
                  <p className="text-[var(--lime-text)] font-medium">Gap: {c.weakness}</p>
                </div>
              ))}
            </div>
          </ExpandableRow>

          <ExpandableRow
            title="Regulations & culture tips"
            subtitle={`${snap.regulations.length} rules`}
            open={Boolean(openSections.regs)}
            onToggle={() => toggleSection('regs')}
          >
            <div className="space-y-2.5 text-xs">
              {snap.regulations.map((r, i) => (
                <div key={i} className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                  <p className="font-bold">{r.title}</p>
                  <p className="text-[var(--fg-muted)] mt-0.5">{r.summary}</p>
                </div>
              ))}
              {snap.languageAndCulture.businessCultureTips.length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-[var(--fg-muted)] pt-1">
                  {snap.languageAndCulture.businessCultureTips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>
          </ExpandableRow>

          {snap.sources.length > 0 && (
            <ExpandableRow
              title="Cited web sources"
              subtitle={`${snap.sources.length}`}
              open={Boolean(openSections.sources)}
              onToggle={() => toggleSection('sources')}
            >
              <div className="space-y-1.5">
                {snap.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 text-xs text-[var(--lime-text)] hover:underline py-1"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ))}
              </div>
            </ExpandableRow>
          )}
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
    <div className="py-3.5">
      <button
        type="button"
        onClick={onToggle}
        className="w-full min-h-[38px] flex items-center justify-between gap-3 text-left cursor-pointer"
      >
        <div>
          <span className="text-sm font-semibold">{title}</span>
          {subtitle && <span className="text-xs text-[var(--fg-subtle)] ml-2">· {subtitle}</span>}
        </div>
        <span className="text-xs font-semibold text-[var(--fg-muted)] inline-flex items-center gap-1 shrink-0">
          {open ? 'Hide' : 'Show'}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>
      {open && <div className="pt-3">{children}</div>}
    </div>
  );
}
