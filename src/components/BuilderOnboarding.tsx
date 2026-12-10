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
import { BUDGET_OPTIONS, FOUNDER_GOALS, INDUSTRIES } from '../data/markets.ts';
import { aiApi, fileToDataUrl } from '../lib/api.ts';
import { saveStartupBrief } from '../lib/firestoreService.ts';
import type { StartupProfile, UserAccount } from '../types.ts';

interface Props {
  user: UserAccount;
  existingStartup?: StartupProfile | null;
  onSaved: (startup: StartupProfile) => void;
  onCancel?: () => void;
}

export function BuilderOnboarding({ user, existingStartup, onSaved, onCancel }: Props) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState(existingStartup?.name || '');
  const [ideaDescription, setIdeaDescription] = useState(existingStartup?.ideaDescription || '');
  const [offeringType, setOfferingType] = useState<'product' | 'service' | 'both'>(
    existingStartup?.offeringType || 'product'
  );
  const [targetAudience, setTargetAudience] = useState(existingStartup?.targetAudience || '');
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
    setError('');
    try {
      const saved = await saveStartupBrief(
        user.id,
        user.name,
        {
          name: name.trim(),
          ideaDescription: ideaDescription.trim(),
          offeringType,
          targetAudience: targetAudience.trim() || 'Early adopters in our niche',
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
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your startup.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto py-4 sm:py-8 px-1">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <p className="text-xs font-medium text-teal-700">Step {step} of 3</p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
            {existingStartup ? 'Update your project info' : 'Tell us what you’re building'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Keep it casual — rough notes are totally fine.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!existingStartup && (
            <button
              type="button"
              onClick={fillSampleIdea}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-teal-800 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Fill sample idea
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Step bar */}
      <div className="grid grid-cols-3 gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            className={`h-1.5 rounded-full transition cursor-pointer ${
              s <= step ? 'bg-teal-700' : 'bg-slate-200'
            }`}
            aria-label={`Go to step ${s}`}
          />
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
        {step === 1 && (
          <>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                What’s your startup or project called?
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., KavaLoop, StudyPulse, QuickInvoice"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                What does it do? (2–3 plain sentences)
              </label>
              <textarea
                rows={3}
                value={ideaDescription}
                onChange={(e) => setIdeaDescription(e.target.value)}
                placeholder="What problem does it solve and how does it work?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Is it a product or a service?
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['product', 'service', 'both'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setOfferingType(type)}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold capitalize transition cursor-pointer ${
                        offeringType === type
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Industry
                </label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm bg-white"
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Who do you think will buy or use it?
              </label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g., Independent cafés, university students, small Shopify owners"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
              />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Where are you based? (Country)
                </label>
                <input
                  type="text"
                  value={founderCountry}
                  onChange={(e) => setFounderCountry(e.target.value)}
                  placeholder="e.g., Lithuania"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  value={founderCity}
                  onChange={(e) => setFounderCity(e.target.value)}
                  placeholder="e.g., Vilnius"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                What stage are you at right now?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'idea' as const, label: 'Just an idea' },
                  { id: 'prototype' as const, label: 'Prototype / MVP' },
                  { id: 'launched' as const, label: 'Live / launched' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStage(s.id)}
                    className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      stage === s.id
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Marketing budget (default is €0 — totally fine!)
              </label>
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
                        ? 'bg-teal-50 border-teal-700 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Team size
                </label>
                <input
                  type="text"
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                  placeholder="Solo founder, 2 co-founders..."
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Time you can put in per day (hours)
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={16}
                  step={0.5}
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Number(e.target.value) || 1)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Main skills on your team (optional)
              </label>
              <input
                type="text"
                value={teamSkills}
                onChange={(e) => setTeamSkills(e.target.value)}
                placeholder="e.g., Coding, design, TikTok videos, cold outreach"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
              />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                What are you aiming for first?
              </label>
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
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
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
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Customer target number
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                value={customerGoal}
                onChange={(e) => setCustomerGoal(Number(e.target.value) || 100)}
                className="w-36 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                What have you tried so far? (optional)
              </label>
              <textarea
                rows={2}
                value={actionsTaken}
                onChange={(e) => setActionsTaken(e.target.value)}
                placeholder="e.g., Talked to 5 friends, built a landing page, posted in a group..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                What’s feeling stuck right now? (optional)
              </label>
              <textarea
                rows={2}
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                placeholder="e.g., Not sure where to find people outside my friends, afraid of cold messaging"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Website or link (optional)
                </label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Pitch deck or file (optional)
                </label>
                <label className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-slate-300 hover:border-teal-600 text-xs font-medium text-slate-600 flex items-center justify-center gap-2 cursor-pointer transition">
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
                      Uploading...
                    </>
                  ) : pitchDeckName ? (
                    <>
                      <FileText className="w-4 h-4 text-teal-700" />
                      <span className="truncate">{pitchDeckName}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-slate-400" />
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

        {/* Footer buttons */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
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
                  setError('Add a name and short description so we can tailor your plan.');
                  return;
                }
                setError('');
                setStep((s) => s + 1);
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  Save & Pick Country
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
