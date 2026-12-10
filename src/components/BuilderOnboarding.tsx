import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Sparkles,
  Upload,
  FileText,
} from 'lucide-react';
import builderHorizonImg from '../assets/images/builder_studio_horizon_1796896943349.jpg';
import {
  BUDGET_OPTIONS,
  FOUNDER_GOALS,
  INDUSTRIES,
  TARGET_MARKETS,
  getMarketById,
} from '../data/markets.ts';
import { aiApi, fileToDataUrl } from '../lib/api.ts';
import { saveStartupBrief, updateStartupMarketAndAi } from '../lib/firestoreService.ts';
import type { StartupProfile, UserAccount } from '../types.ts';

interface Props {
  user: UserAccount;
  existingStartup?: StartupProfile | null;
  onSaved: (startup: StartupProfile) => void;
  onCancel?: () => void;
}

const inputCls =
  'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--lime)] focus:outline-none text-sm';

export function BuilderOnboarding({ user, existingStartup, onSaved, onCancel }: Props) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [savingLabel, setSavingLabel] = useState('Saving...');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState(existingStartup?.name || '');
  const [ideaDescription, setIdeaDescription] = useState(existingStartup?.ideaDescription || '');
  const [offeringType, setOfferingType] = useState<'product' | 'service' | 'both'>(
    existingStartup?.offeringType || 'product'
  );
  const [targetAudience, setTargetAudience] = useState(existingStartup?.targetAudience || '');
  const [targetMarketId, setTargetMarketId] = useState(
    existingStartup?.targetMarketId || 'lithuania'
  );
  const [industry, setIndustry] = useState(existingStartup?.industry || INDUSTRIES[0]);

  const [founderCountry, setFounderCountry] = useState(existingStartup?.founderCountry || 'Lithuania');
  const [founderCity, setFounderCity] = useState(existingStartup?.founderCity || 'Vilnius');
  const [stage, setStage] = useState<'idea' | 'prototype' | 'launched'>(
    existingStartup?.stage || 'prototype'
  );
  const [budgetAmount, setBudgetAmount] = useState<number>(existingStartup?.budgetAmount ?? 0);
  const [budgetLabel, setBudgetLabel] = useState<string>(
    existingStartup?.budgetLabel || BUDGET_OPTIONS[0].label
  );
  const [teamSize, setTeamSize] = useState(existingStartup?.teamSize || 'Solo founder');
  const [teamSkills, setTeamSkills] = useState(existingStartup?.teamSkills || '');
  const [hoursPerDay, setHoursPerDay] = useState<number>(existingStartup?.hoursPerDay || 2);

  const [currentProgress, setCurrentProgress] = useState(existingStartup?.currentProgress || '');
  const [actionsTaken, setActionsTaken] = useState(existingStartup?.actionsTaken || '');
  const [challenges, setChallenges] = useState(existingStartup?.challenges || '');
  const [goals, setGoals] = useState<string[]>(
    existingStartup?.goals?.length ? existingStartup.goals : ['First 100 customers']
  );
  const [customerGoal, setCustomerGoal] = useState<number>(existingStartup?.customerGoal || 100);
  const [websiteUrl, setWebsiteUrl] = useState(existingStartup?.websiteUrl || '');
  const [pitchDeckUrl, setPitchDeckUrl] = useState(existingStartup?.pitchDeckUrl || '');
  const [pitchDeckName, setPitchDeckName] = useState(existingStartup?.pitchDeckName || '');

  function fillSampleIdea() {
    setName('KavaLoop');
    setIdeaDescription(
      'A zero-hardware reusable cup return club for independent local cafés. Commuters scan a QR sticker at checkout and drop the cup back at any partner café or office kitchen.'
    );
    setOfferingType('both');
    setTargetAudience('Independent specialty cafés and office commuters aged 22–38');
    setTargetMarketId('lithuania');
    setIndustry('Climate & Sustainability');
    setFounderCountry('Lithuania');
    setFounderCity('Vilnius');
    setStage('prototype');
    setBudgetAmount(0);
    setBudgetLabel('€0 (Zero budget)');
    setTeamSize('2 co-founders');
    setTeamSkills('Web app dev, café outreach, design');
    setHoursPerDay(3);
    setCurrentProgress('Built a simple QR web prototype and talked to 5 local cafés.');
    setActionsTaken('Walked into 5 cafés in Vilnius — 2 said yes if commuters actually use it.');
    setChallenges('Getting the first 100 commuters to try it without spending money on ads.');
    setGoals(['First 10 customers', 'First 100 customers', 'First paying revenue']);
    setCustomerGoal(100);
  }

  function toggleGoal(goal: string) {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const dataUrl = await fileToDataUrl(file);
      const uploaded = await aiApi.uploadFile(dataUrl, file.name);
      setPitchDeckUrl(uploaded.fileUrl);
      setPitchDeckName(uploaded.fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit() {
    if (!name.trim() || !ideaDescription.trim()) {
      setError('Give your project a name and a short description first.');
      setStep(1);
      return;
    }
    setSaving(true);
    setSavingLabel('Saving startup brief...');
    setError('');
    try {
      const selectedMarket = getMarketById(targetMarketId);
      let saved = await saveStartupBrief(
        user.id,
        user.name,
        {
          name: name.trim(),
          ideaDescription: ideaDescription.trim(),
          offeringType,
          targetAudience: targetAudience.trim() || 'Early adopters in our niche',
          targetMarketId: selectedMarket.id,
          targetMarketName: selectedMarket.name,
          industry,
          founderCountry: founderCountry.trim() || 'Lithuania',
          founderCity: founderCity.trim(),
          stage,
          budgetAmount,
          budgetLabel,
          currentProgress: currentProgress.trim(),
          actionsTaken: actionsTaken.trim(),
          challenges: challenges.trim(),
          goals: goals.length > 0 ? goals : ['First 100 customers'],
          customerGoal: Math.max(1, Number(customerGoal) || 100),
          teamSize: teamSize.trim() || 'Solo founder',
          teamSkills: teamSkills.trim(),
          hoursPerDay: Math.max(0.5, Number(hoursPerDay) || 2),
          websiteUrl: websiteUrl.trim() || undefined,
          pitchDeckUrl: pitchDeckUrl || undefined,
          pitchDeckName: pitchDeckName || undefined,
        },
        existingStartup
      );

      const needsInitialStrategy =
        !saved.plan ||
        !saved.businessAnalysis ||
        saved.plan.marketId !== selectedMarket.id;

      if (needsInitialStrategy) {
        setSavingLabel(`Evaluating SWOT & PESTEL for ${selectedMarket.name}...`);
        const { snapshot } = await aiApi.generateMarketSnapshot(saved, selectedMarket.id);
        const { analysis } = await aiApi.generateBusinessAnalysis(
          saved,
          selectedMarket.id,
          snapshot
        );
        setSavingLabel(`Building your 30-day €0 action plan...`);
        const { plan } = await aiApi.generatePlan(saved, selectedMarket.id, 30);
        saved = await updateStartupMarketAndAi(saved, {
          targetMarketId: selectedMarket.id,
          targetMarketName: selectedMarket.name,
          marketSnapshot: snapshot,
          businessAnalysis: analysis,
          plan,
        });
      }

      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your startup.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto py-3 sm:py-6 px-1">
      <div className="relative overflow-hidden rounded-[26px] border border-[var(--border)] bg-[#050505] text-white px-6 py-5 mb-6">
        <img
          src={builderHorizonImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050505]/92 via-[#050505]/68 to-[#050505]/30"
        />
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/70">
              + STEP 0{step} / 03
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
              {existingStartup ? 'Update your project' : 'Tell us what you’re building'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {!existingStartup && (
              <button
                type="button"
                onClick={fillSampleIdea}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-[#B1C85F]/60 bg-[#B1C85F]/15 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5 transition hover:bg-[#B1C85F]/25 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#B1C85F]" />
                Fill sample
              </button>
            )}
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-white/20 bg-white/10 backdrop-blur-md text-white/85 hover:text-white text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            className={`h-1.5 rounded-full transition cursor-pointer ${
              s <= step ? 'bg-[var(--lime)]' : 'bg-[var(--border)]'
            }`}
            aria-label={`Go to step ${s}`}
          />
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-[var(--red-tint)] border border-[var(--red-border)] px-4 py-3 text-sm text-[var(--red-text)]">
          {error}
        </div>
      )}

      <div className="surface-panel rounded-[24px] p-5 sm:p-6 space-y-5">
        {step === 1 && (
          <>
            <div>
              <label className="block text-sm font-semibold mb-1.5">Project name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., KavaLoop, StudyPulse"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">What does it do?</label>
              <textarea
                rows={3}
                value={ideaDescription}
                onChange={(e) => setIdeaDescription(e.target.value)}
                placeholder="2–3 plain sentences about the problem and solution."
                className={`${inputCls} min-h-[88px]`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1.5">Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['product', 'service', 'both'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setOfferingType(type)}
                      className={`min-h-[42px] rounded-xl border text-xs font-bold capitalize transition cursor-pointer ${
                        offeringType === type
                          ? 'bg-[var(--lime)] border-[var(--lime)] text-[#0A0A0A]'
                          : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">Industry</label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className={inputCls}
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1.5">Target audience</label>
                <input
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="e.g., Independent cafés, students"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">Target market</label>
                <select
                  value={targetMarketId}
                  onChange={(e) => setTargetMarketId(e.target.value)}
                  className={inputCls}
                >
                  {TARGET_MARKETS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.flag} {m.name} ({m.currencySymbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1.5">Your country</label>
                <input
                  type="text"
                  value={founderCountry}
                  onChange={(e) => setFounderCountry(e.target.value)}
                  placeholder="Lithuania"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5">City</label>
                <input
                  type="text"
                  value={founderCity}
                  onChange={(e) => setFounderCity(e.target.value)}
                  placeholder="Vilnius"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">Current stage</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'idea' as const, label: 'Idea' },
                  { id: 'prototype' as const, label: 'Prototype' },
                  { id: 'launched' as const, label: 'Launched' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStage(s.id)}
                    className={`min-h-[44px] px-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      stage === s.id
                        ? 'bg-[var(--lime)] border-[var(--lime)] text-[#0A0A0A]'
                        : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">Marketing budget</label>
              <div className="grid grid-cols-2 gap-2">
                {BUDGET_OPTIONS.map((b) => (
                  <button
                    key={b.label}
                    type="button"
                    onClick={() => {
                      setBudgetAmount(b.amount);
                      setBudgetLabel(b.label);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold text-left transition cursor-pointer ${
                      budgetLabel === b.label
                        ? 'bg-[var(--lime-tint)] border-[var(--lime)] text-[var(--fg)]'
                        : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1.5">Team size</label>
                <input
                  type="text"
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                  placeholder="Solo founder"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5">Hours per day</label>
                <input
                  type="number"
                  min={0.5}
                  max={16}
                  step={0.5}
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Number(e.target.value) || 1)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">Team skills (optional)</label>
              <input
                type="text"
                value={teamSkills}
                onChange={(e) => setTeamSkills(e.target.value)}
                placeholder="Coding, design, outreach..."
                className={inputCls}
              />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <label className="block text-sm font-semibold mb-1.5">Goals</label>
              <div className="flex flex-wrap gap-2">
                {FOUNDER_GOALS.map((g) => {
                  const active = goals.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleGoal(g)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-[var(--lime)] border-[var(--lime)] text-[#0A0A0A]'
                          : 'bg-[var(--bg)] border-[var(--border)] text-[var(--fg-muted)]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">Customer target</label>
              <input
                type="number"
                min={1}
                max={10000}
                value={customerGoal}
                onChange={(e) => setCustomerGoal(Number(e.target.value) || 100)}
                className={`${inputCls} !w-36 tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">What have you tried? (optional)</label>
              <textarea
                rows={2}
                value={actionsTaken}
                onChange={(e) => setActionsTaken(e.target.value)}
                placeholder="Talked to 5 people, built a landing page..."
                className={`${inputCls} min-h-[72px]`}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">Biggest blocker? (optional)</label>
              <textarea
                rows={2}
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                placeholder="Finding buyers outside my circle..."
                className={`${inputCls} min-h-[72px]`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-sm font-semibold mb-1.5">Website (optional)</label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">Pitch deck or file (optional)</label>
                <label className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-[var(--border-strong)] hover:border-[var(--lime)] text-xs font-medium text-[var(--fg-muted)] flex items-center justify-center gap-2 cursor-pointer transition">
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--lime)]" />
                      Uploading...
                    </>
                  ) : pitchDeckName ? (
                    <>
                      <FileText className="w-4 h-4 text-[var(--lime-text)]" />
                      <span className="truncate">{pitchDeckName}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Attach PDF or image
                    </>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </>
        )}

        <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--border)] hover:border-[var(--border-strong)] text-sm font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1 && (!name.trim() || !ideaDescription.trim())) {
                  setError('Add a name and short description first.');
                  return;
                }
                setError('');
                setStep((s) => s + 1);
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-sm font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-60 text-[#0A0A0A] text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {savingLabel}
                </>
              ) : (
                <>
                  {existingStartup ? 'Save changes' : 'Build SWOT, PESTEL & Plan'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
