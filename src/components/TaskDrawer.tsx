import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { aiApi, fileToDataUrl } from '../lib/api.ts';
import { saveCompletedTaskAndAdaptation } from '../lib/firestoreService.ts';
import type {
  PlanAdaptation,
  PlanTask,
  StartupProfile,
  TaskAssistantMessage,
  TaskEvidence,
} from '../types.ts';

interface Props {
  startup: StartupProfile;
  task: PlanTask;
  onClose: () => void;
  onStartupUpdated: (startup: StartupProfile, adaptation?: PlanAdaptation) => void;
}

const fieldCls =
  'w-full min-h-[42px] px-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--lime)] focus:outline-none text-sm';

export function TaskDrawer({ startup, task, onClose, onStartupUpdated }: Props) {
  const [tab, setTab] = useState<'do' | 'log' | 'chat'>('do');

  // Step-by-step instructions open by default so founders can act immediately
  const [showSteps, setShowSteps] = useState(true);
  const [showWhere, setShowWhere] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [copied, setCopied] = useState(false);

  const [notes, setNotes] = useState(task.evidence?.notes || '');
  const [link, setLink] = useState(task.evidence?.link || '');
  const [fileUrl, setFileUrl] = useState(task.evidence?.fileUrl || '');
  const [fileName, setFileName] = useState(task.evidence?.fileName || '');
  const [contacted, setContacted] = useState(task.evidence?.metrics.contacted || 0);
  const [replies, setReplies] = useState(task.evidence?.metrics.replies || 0);
  const [signups, setSignups] = useState(task.evidence?.metrics.signups || 0);
  const [payingCustomers, setPayingCustomers] = useState(
    task.evidence?.metrics.payingCustomers || 0
  );
  const [whatWorked, setWhatWorked] = useState(task.evidence?.whatWorked || '');
  const [whatDidntWork, setWhatDidntWork] = useState(task.evidence?.whatDidntWork || '');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [chatHistory, setChatHistory] = useState<TaskAssistantMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(task.outreachScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = task.outreachScript;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore
      }
    }
  }

  async function handleEvidenceFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const dataUrl = await fileToDataUrl(file);
      const uploaded = await aiApi.uploadFile(dataUrl, file.name);
      setFileUrl(uploaded.fileUrl);
      setFileName(uploaded.fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleCompleteAndAdapt(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const evidence: TaskEvidence = {
        notes: notes.trim() || 'Completed task and logged quick notes.',
        link: link.trim() || undefined,
        fileUrl: fileUrl || undefined,
        fileName: fileName || undefined,
        metrics: {
          contacted: Math.max(0, Number(contacted) || 0),
          replies: Math.max(0, Number(replies) || 0),
          signups: Math.max(0, Number(signups) || 0),
          payingCustomers: Math.max(0, Number(payingCustomers) || 0),
        },
        whatWorked: whatWorked.trim(),
        whatDidntWork: whatDidntWork.trim(),
        submittedAt: new Date().toISOString(),
      };

      let adaptationResult;
      try {
        const res = await aiApi.adaptPlan(startup, task, evidence);
        adaptationResult = res.adaptation;
      } catch {
        adaptationResult = undefined;
      }

      const { startup: updatedStartup, adaptation } = await saveCompletedTaskAndAdaptation(
        startup,
        task.id,
        evidence,
        adaptationResult
      );
      onStartupUpdated(updatedStartup, adaptation);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your result.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAskMentor(customPrompt?: string) {
    const text = (customPrompt || question).trim();
    if (!text || asking) return;
    setAsking(true);
    setError('');
    const userMsg: TaskAssistantMessage = {
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatHistory, userMsg];
    setChatHistory(nextHistory);
    setQuestion('');

    try {
      const { reply } = await aiApi.askTaskAssistant(startup, task, text, nextHistory);
      setChatHistory([
        ...nextHistory,
        { role: 'assistant', text: reply, timestamp: new Date().toISOString() },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mentor could not reply right now.');
    } finally {
      setAsking(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[var(--bg)] text-[var(--fg)] border-l border-[var(--border)] h-full flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--lime-text)]">
              Day {task.dayNumber}
              {task.deadlineDate ? ` · Due ${task.deadlineDate}` : ''} · {task.channel} ·{' '}
              <Clock className="w-3 h-3 inline" /> {task.estimatedMinutes}m ·{' '}
              {task.estimatedCost || '€0'}
            </p>
            <h2 className="text-lg font-bold mt-0.5">{task.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-[var(--surface)] flex items-center justify-center text-[var(--fg-muted)] cursor-pointer"
            aria-label="Close task"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 border-b border-[var(--border)] flex gap-2">
          {[
            { id: 'do' as const, label: 'Guide' },
            { id: 'log' as const, label: task.status === 'completed' ? 'Proof' : 'Log Result' },
            { id: 'chat' as const, label: 'Mentor' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-[var(--lime)] text-[#0A0A0A]'
                  : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-[var(--red-tint)] border border-[var(--red-border)] px-3.5 py-2.5 text-xs text-[var(--red-text)]">
              {error}
            </div>
          )}

          {tab === 'do' && (
            <>
              <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
                <p className="text-sm leading-relaxed">{task.whyItMatters}</p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    <p className="text-[11px] text-[var(--fg-subtle)]">Deadline</p>
                    <p className="text-xs font-bold mt-0.5">
                      {task.deadlineDate ? `Due ${task.deadlineDate}` : `Day ${task.dayNumber}`}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--lime-tint)] border border-[var(--lime-border)]">
                    <p className="text-[11px] text-[var(--fg-muted)]">Strategy cost</p>
                    <p className="text-xs font-bold text-[var(--lime-text)] mt-0.5">
                      {task.estimatedCost || '€0 (Free strategy)'}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[var(--fg-muted)]">
                  <strong className="text-[var(--fg)]">Measurable success indicator:</strong>{' '}
                  {task.successMetric}
                </p>
                <p className="text-xs text-[var(--fg-muted)]">
                  <strong className="text-[var(--fg)]">Required proof:</strong>{' '}
                  {task.evidenceRequired}
                </p>
              </div>

              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl divide-y divide-[var(--border)] px-4">
                <div className="py-3">
                  <button
                    type="button"
                    onClick={() => setShowSteps((s) => !s)}
                    className="w-full min-h-[40px] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold">
                      Step-by-step instructions ({task.instructions.length})
                    </span>
                    <span className="text-xs font-semibold text-[var(--fg-muted)] inline-flex items-center gap-1">
                      {showSteps ? 'Hide' : 'Show'}
                      {showSteps ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {showSteps && (
                    <ol className="mt-2.5 space-y-2 text-sm text-[var(--fg-muted)] list-decimal pl-5">
                      {task.instructions.map((step, i) => (
                        <li key={i} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="py-3">
                  <button
                    type="button"
                    onClick={() => setShowWhere((s) => !s)}
                    className="w-full min-h-[40px] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold">
                      Where to look ({task.whereToLook.length})
                    </span>
                    <span className="text-xs font-semibold text-[var(--fg-muted)] inline-flex items-center gap-1">
                      {showWhere ? 'Hide' : 'Show'}
                      {showWhere ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {showWhere && (
                    <ul className="mt-2.5 space-y-1.5 text-sm text-[var(--fg-muted)] list-disc pl-5">
                      {task.whereToLook.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="py-3">
                  <button
                    type="button"
                    onClick={() => setShowScript((s) => !s)}
                    className="w-full min-h-[40px] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold">
                      Outreach script ({task.outreachLanguage})
                    </span>
                    <span className="text-xs font-semibold text-[var(--fg-muted)] inline-flex items-center gap-1">
                      {showScript ? 'Hide' : 'Show'}
                      {showScript ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {showScript && (
                    <div className="mt-2.5 space-y-2">
                      <pre className="whitespace-pre-wrap font-sans text-xs bg-[var(--bg)] border border-[var(--border)] rounded-xl p-3.5 leading-relaxed">
                        {task.outreachScript}
                      </pre>
                      <button
                        type="button"
                        onClick={handleCopyScript}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-[var(--lime-text)]" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab('log')}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {task.status === 'completed' ? 'Update proof' : 'Log result'}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('chat')}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[var(--lime-text)]" />
                  Mentor
                </button>
              </div>
            </>
          )}

          {tab === 'log' && (
            <form onSubmit={handleCompleteAndAdapt} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Contacted', val: contacted, set: setContacted },
                  { label: 'Replies', val: replies, set: setReplies },
                  { label: 'Signups', val: signups, set: setSignups },
                  { label: 'Customers won', val: payingCustomers, set: setPayingCustomers },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                      {f.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={f.val}
                      onChange={(e) => f.set(Number(e.target.value) || 0)}
                      className={`${fieldCls} tabular-nums`}
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                  What happened
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Quick summary..."
                  className={`${fieldCls} py-2 min-h-[72px]`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                    Worked
                  </label>
                  <input
                    type="text"
                    value={whatWorked}
                    onChange={(e) => setWhatWorked(e.target.value)}
                    placeholder="What got replies..."
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                    Didn’t work
                  </label>
                  <input
                    type="text"
                    value={whatDidntWork}
                    onChange={(e) => setWhatDidntWork(e.target.value)}
                    placeholder="What fell flat..."
                    className={fieldCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                    Proof link (optional)
                  </label>
                  <input
                    type="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://..."
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1">
                    File (optional)
                  </label>
                  <label className="w-full min-h-[42px] px-3 rounded-xl border border-dashed border-[var(--border-strong)] hover:border-[var(--lime)] text-xs text-[var(--fg-muted)] flex items-center justify-center gap-2 cursor-pointer">
                    {uploading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--lime)]" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span className="truncate">{fileName || 'Upload proof'}</span>
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv"
                      onChange={handleEvidenceFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-60 text-[#0A0A0A] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving & adapting...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Save & adapt plan
                  </>
                )}
              </button>
            </form>
          )}

          {tab === 'chat' && (
            <div className="flex flex-col h-full space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Make this script shorter',
                  'Give me an easier first step',
                  'What if nobody replies?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleAskMentor(q)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--lime)] text-xs transition cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-[200px] space-y-2.5">
                {chatHistory.length === 0 ? (
                  <p className="text-xs text-[var(--fg-muted)] pt-4 text-center">
                    Ask anything about today’s task.
                  </p>
                ) : (
                  chatHistory.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[var(--lime)] text-[#0A0A0A] font-medium ml-8'
                          : 'bg-[var(--surface)] border border-[var(--border)] mr-6'
                      }`}
                    >
                      {m.text}
                    </div>
                  ))
                )}
                {asking && (
                  <div className="p-3 rounded-2xl bg-[var(--surface)] text-xs text-[var(--fg-muted)] inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--lime)]" />
                    Thinking...
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskMentor();
                }}
                className="flex gap-2 pt-2 border-t border-[var(--border)]"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask your mentor..."
                  className={fieldCls}
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-50 text-[#0A0A0A] flex items-center justify-center cursor-pointer"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
