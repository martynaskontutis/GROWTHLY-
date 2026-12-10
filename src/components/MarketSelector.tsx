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
  { days: 7, label: '7d' },
  { days: 14, label: '14d' },
  { days: 30, label: '30d' },
  { days: 90, label: '90d' },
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
      setBuildingStep(`Researching ${market.name}...`);
      const { snapshot } = await aiApi.generateMarketSnapshot(current, market.id);
      current = await updateStartupMarketAndAi(current, {
        targetMarketId: market.id,
        targetMarketName: market.name,
        marketSnapshot: snapshot,
      });
      onStartupUpdated(current);

      setBuildingStep(`Writing SWOT & PESTEL for ${market.name}...`);
      const { analysis } = await aiApi.generateBusinessAnalysis(current, market.id, snapshot);
      current = await updateStartupMarketAndAi(current, {
        businessAnalysis: analysis,
      });
      onStartupUpdated(current);

      setBuildingStep(`Building ${effectiveDays}-day plan...`);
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
          : 'Could not generate market plan. Please try again.'
      );
    }
  }

  const snapshotMatchesSelected =
    startup.marketSnapshot && startup.marketSnapshot.marketId === selectedId;
  const planMatchesSelected = startup.plan && startup.plan.marketId === selectedId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Target market</h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1">
            Pick a country or region on the map.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingSuggest || Boolean(buildingStep)}
          onClick={handleAiSuggest}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--lime)] text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
        >
          {loadingSuggest ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[var(--lime)]" />
              Comparing...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[var(--lime-text)]" />
              Let AI suggest
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-[var(--red-tint)] border border-[var(--red-border)] px-4 py-3 text-sm text-[var(--red-text)]">
          {error}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="bg-[var(--surface)] border border-[var(--lime-border)] rounded-2xl p-4 sm:p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--lime-text)]">
            AI Suggestions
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
                      ? 'border-[var(--lime)] bg-[var(--lime-tint)]'
                      : 'border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--bg)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">
                      {m.flag} {s.marketName}
                    </span>
                    {s.recommended && (
                      <span className="text-[11px] font-bold text-[var(--lime-text)]">Top</span>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-2">
          <RealMarketMap
            selectedMarketId={selectedId}
            onSelectMarket={handleSelectMarket}
          />
          <p className="text-xs text-[var(--fg-muted)] flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[var(--lime-text)]" />
            Click any pin or pick from the list.
          </p>
        </div>

        <div className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 flex flex-col gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search country or region..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--lime)] focus:outline-none text-sm"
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
                      ? 'bg-[var(--lime)] text-[#0A0A0A] font-bold'
                      : 'hover:bg-[var(--surface-2)] text-[var(--fg)]'
                  }`}
                >
                  <span className="text-sm flex items-center gap-2 truncate">
                    <span>{m.flag}</span>
                    <span className="truncate">{m.name}</span>
                  </span>
                  <span
                    className={`text-xs shrink-0 ${
                      active ? 'text-[#0A0A0A]/70' : 'text-[var(--fg-subtle)]'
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

      {/* Plan length + primary CTA */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--fg-muted)]">
            Plan length · {selectedMarket.flag} {selectedMarket.name}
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
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  !customDays && durationDays === d.days
                    ? 'bg-[var(--inv-bg)] border-[var(--inv-bg)] text-[var(--inv-fg)]'
                    : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--border-strong)]'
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
              className="w-20 min-h-[38px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus:border-[var(--lime)] focus:outline-none text-xs tabular-nums"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={Boolean(buildingStep)}
          onClick={handleBuildFullMarketPackage}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-60 text-[#0A0A0A] text-sm font-bold inline-flex items-center justify-center gap-2 transition shrink-0 cursor-pointer"
        >
          {buildingStep ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Working...
            </>
          ) : planMatchesSelected ? (
            <>
              <RefreshCw className="w-4 h-4" />
              Regenerate
            </>
          ) : (
            <>
              Build plan for {selectedMarket.name}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>

      {buildingStep && (
        <div className="rounded-2xl bg-[var(--lime-tint)] border border-[var(--lime-border)] p-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-[var(--lime-text)] animate-spin shrink-0" />
          <p className="text-sm font-semibold">{buildingStep}</p>
        </div>
      )}

      {snapshotMatchesSelected && planMatchesSelected && !buildingStep && (
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--lime-border)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[var(--lime-text)] shrink-0" />
            <p className="text-sm font-medium">
              <strong>{selectedMarket.name}</strong> snapshot, analysis, and {startup.plan?.durationDays}-day plan ready.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGoToAnalysis}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-xs font-semibold cursor-pointer"
            >
              Analysis
            </button>
            <button
              type="button"
              onClick={onGoToToday}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--lime)] text-[#0A0A0A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              Start Day 1
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MARKET SNAPSHOT */}
      {startup.marketSnapshot && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] pb-4">
            <div>
              <p className="text-xs font-semibold text-[var(--fg-muted)]">
                Market Snapshot · {startup.marketSnapshot.currencySymbol} {startup.marketSnapshot.currency}
              </p>
              <h2 className="text-xl font-bold mt-0.5">
                {getMarketById(startup.marketSnapshot.marketId).flag} {startup.marketSnapshot.marketName}
              </h2>
            </div>
            <span className="text-xs text-[var(--fg-muted)]">
              Competition: <strong className="text-[var(--fg)]">{startup.marketSnapshot.competition.level}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-1.5">
              <p className="text-xs text-[var(--fg-muted)]">Market size</p>
              <p className="text-base font-bold">
                {startup.marketSnapshot.estimatedMarketSize.figure}
              </p>
              <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                {startup.marketSnapshot.estimatedMarketSize.summary}
              </p>
              <p className="text-[11px] text-[var(--fg-subtle)] pt-1">
                {startup.marketSnapshot.estimatedMarketSize.source} · {startup.marketSnapshot.estimatedMarketSize.sourceDate}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-1.5">
              <p className="text-xs text-[var(--fg-muted)]">Pricing & spending</p>
              <p className="text-base font-bold">
                {startup.marketSnapshot.purchasingPowerAndPricing.typicalPriceLevels}
              </p>
              <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                {startup.marketSnapshot.purchasingPowerAndPricing.summary}
              </p>
              <p className="text-[11px] text-[var(--fg-subtle)] pt-1">
                {startup.marketSnapshot.purchasingPowerAndPricing.source} · {startup.marketSnapshot.purchasingPowerAndPricing.sourceDate}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-1.5">
              <p className="text-xs text-[var(--fg-muted)]">Buyer behavior</p>
              <p className="text-sm font-bold">
                {startup.marketSnapshot.customerBehavior.willingnessToPay}
              </p>
              <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                {startup.marketSnapshot.customerBehavior.summary}
              </p>
            </div>
          </div>

          {startup.marketSnapshot.topChannelsAndPlatforms.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold">Top channels</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {startup.marketSnapshot.topChannelsAndPlatforms.map((ch, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                    <p className="text-sm font-semibold">
                      {ch.name} <span className="text-xs font-normal text-[var(--fg-muted)]">· {ch.category}</span>
                    </p>
                    <p className="text-xs text-[var(--fg-muted)] mt-0.5">{ch.usageNote}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
            <ExpandableRow
              title="Local competitors"
              subtitle={`${startup.marketSnapshot.competition.localCompetitors.length} found`}
              open={Boolean(openSections.comp)}
              onToggle={() => toggleSection('comp')}
            >
              <p className="text-sm text-[var(--fg-muted)] mb-3">
                {startup.marketSnapshot.competition.summary}
              </p>
              <div className="space-y-2">
                {startup.marketSnapshot.competition.localCompetitors.map((c, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs space-y-1">
                    <p className="font-bold">{c.name}</p>
                    <p className="text-[var(--fg-muted)]">{c.positioning}</p>
                    <p className="text-[var(--lime-text)] font-medium">Gap: {c.weakness}</p>
                  </div>
                ))}
              </div>
            </ExpandableRow>

            <ExpandableRow
              title="Language & outreach norms"
              subtitle={startup.marketSnapshot.languageAndCulture.primaryLanguages.join(', ')}
              open={Boolean(openSections.culture)}
              onToggle={() => toggleSection('culture')}
            >
              <p className="text-sm text-[var(--fg-muted)] mb-2">
                {startup.marketSnapshot.languageAndCulture.outreachNorms}
              </p>
              <ul className="space-y-1.5 text-xs text-[var(--fg-muted)] list-disc pl-4">
                {startup.marketSnapshot.languageAndCulture.businessCultureTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </ExpandableRow>

            <ExpandableRow
              title="Regulations & timing"
              subtitle={`${startup.marketSnapshot.regulations.length} rules`}
              open={Boolean(openSections.regs)}
              onToggle={() => toggleSection('regs')}
            >
              <div className="space-y-3 text-xs">
                {startup.marketSnapshot.regulations.map((r, i) => (
                  <div key={i} className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <p className="font-bold">{r.title}</p>
                    <p className="text-[var(--fg-muted)] mt-0.5">{r.summary}</p>
                    <p className="mt-1">{r.impactOnStartup}</p>
                  </div>
                ))}
                <div className="p-3 rounded-xl bg-[var(--red-tint)] border border-[var(--red-border)] space-y-1">
                  <p className="font-bold">Seasonality & events</p>
                  <p>Peak: {startup.marketSnapshot.seasonalityAndEvents.peakPeriods}</p>
                  <p className="text-[var(--fg-muted)]">
                    Holidays: {startup.marketSnapshot.seasonalityAndEvents.localHolidays}
                  </p>
                </div>
              </div>
            </ExpandableRow>

            {startup.marketSnapshot.sources.length > 0 && (
              <ExpandableRow
                title="Web sources"
                subtitle={`${startup.marketSnapshot.sources.length}`}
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
        className="w-full min-h-[40px] flex items-center justify-between gap-3 text-left cursor-pointer"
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
