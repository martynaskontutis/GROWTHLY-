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

export function TaskDrawer({ startup, task, onClose, onStartupUpdated }: Props) {
  const [tab, setTab] = useState<'do' | 'log' | 'chat'>('do');

  // Long instructions hidden until pressed!
  const [showSteps, setShowSteps] = useState(false);
  const [showWhere, setShowWhere] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [copied, setCopied] = useState(false);

  // Evidence form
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

  // Built-in AI Mentor chat
  const [chatHistory, setChatHistory] = useState<TaskAssistantMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(task.outreachScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some frames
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

      // Ask server AI to adapt upcoming tasks based on real results
      let adaptationResult;
      try {
        const res = await aiApi.adaptPlan(startup, task, evidence);
        adaptationResult = res.adaptation;
      } catch {
        // Still allow saving completed task even if AI adaptation times out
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
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl">
        {/* Top bar */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-teal-700">
              Day {task.dayNumber} · {task.channel} · <Clock className="w-3 h-3 inline" />{' '}
              {task.estimatedMinutes}m · {task.estimatedCost}
            </p>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">{task.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
            aria-label="Close task"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simple 3-tab switcher */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 flex gap-2">
          {[
            { id: 'do' as const, label: 'Overview & Guide' },
            { id: 'log' as const, label: task.status === 'completed' ? 'Logged Proof' : 'Log Result' },
            { id: 'chat' as const, label: 'Ask Mentor' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {tab === 'do' && (
            <>
              <div className="p-4 rounded-2xl bg-slate-50 space-y-2">
                <p className="text-sm text-slate-800 leading-relaxed">{task.whyItMatters}</p>
                <p className="text-xs text-slate-600">
                  <strong>Goal:</strong> {task.successMetric}
                </p>
                <p className="text-xs text-slate-500">
                  <strong>Quick proof:</strong> {task.evidenceRequired}
                </p>
              </div>

              {/* Long instructions ONLY show when pressed */}
              <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 px-4">
                <div className="py-3">
                  <button
                    type="button"
                    onClick={() => setShowSteps((s) => !s)}
                    className="w-full min-h-[40px] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-slate-900">
                      Step-by-step instructions ({task.instructions.length} steps)
                    </span>
                    <span className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1">
                      {showSteps ? 'Hide' : 'Show'}
                      {showSteps ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>
                  {showSteps && (
                    <ol className="mt-2.5 space-y-2 text-sm text-slate-700 list-decimal pl-5">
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
                    <span className="text-sm font-semibold text-slate-900">
                      Where to look ({task.whereToLook.length} places)
                    </span>
                    <span className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1">
                      {showWhere ? 'Hide' : 'Show'}
                      {showWhere ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>
                  {showWhere && (
                    <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700 list-disc pl-5">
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
                    <span className="text-sm font-semibold text-slate-900">
                      Ready-to-send message ({task.outreachLanguage})
                    </span>
                    <span className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1">
                      {showScript ? 'Hide' : 'Show'}
                      {showScript ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>
                  {showScript && (
                    <div className="mt-2.5 space-y-2">
                      <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-3.5 leading-relaxed">
                        {task.outreachScript}
                      </pre>
                      <button
                        type="button"
                        onClick={handleCopyScript}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied!' : 'Copy message'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab('log')}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {task.status === 'completed' ? 'View / update proof' : 'I did it — log result'}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('chat')}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-teal-700" />
                  Help me
                </button>
              </div>
            </>
          )}

          {tab === 'log' && (
            <form onSubmit={handleCompleteAndAdapt} className="space-y-4">
              <p className="text-xs text-slate-600">
                Drop your real numbers (even 0 replies helps!) — the AI will tweak your next days to match what’s actually working.
              </p>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'People contacted', val: contacted, set: setContacted },
                  { label: 'Replies received', val: replies, set: setReplies },
                  { label: 'Signups / trials', val: signups, set: setSignups },
                  { label: 'Customers won', val: payingCustomers, set: setPayingCustomers },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={f.val}
                      onChange={(e) => f.set(Number(e.target.value) || 0)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quick summary of what happened
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Messaged 12 café owners on Instagram, 4 replied asking about cup washing"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    What worked?
                  </label>
                  <input
                    type="text"
                    value={whatWorked}
                    onChange={(e) => setWhatWorked(e.target.value)}
                    placeholder="Short local voice notes..."
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    What flopped?
                  </label>
                  <input
                    type="text"
                    value={whatDidntWork}
                    onChange={(e) => setWhatDidntWork(e.target.value)}
                    placeholder="Cold emails got ignored..."
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Proof link (optional)
                  </label>
                  <input
                    type="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Screenshot or file (optional)
                  </label>
                  <label className="w-full min-h-[42px] px-3 rounded-xl border border-dashed border-slate-300 hover:border-teal-600 text-xs text-slate-600 flex items-center justify-center gap-2 cursor-pointer">
                    {uploading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
                    ) : (
                      <Upload className="w-4 h-4 text-slate-400" />
                    )}
                    <span className="truncate">{fileName || 'Upload screenshot'}</span>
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
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving & adapting next days...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Save result & adapt my plan
                  </>
                )}
              </button>
            </form>
          )}

          {tab === 'chat' && (
            <div className="flex flex-col h-full space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Make this outreach shorter and more casual',
                  'I feel nervous messaging strangers — give me an easier way',
                  'What if nobody replies?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleAskMentor(q)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-xs text-slate-700 hover:text-teal-900 transition cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-[200px] space-y-2.5">
                {chatHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 pt-4 text-center">
                    Ask anything about today’s task — your mentor knows your idea and target country.
                  </p>
                ) : (
                  chatHistory.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-teal-700 text-white ml-8'
                          : 'bg-slate-100 text-slate-800 mr-6'
                      }`}
                    >
                      {m.text}
                    </div>
                  ))
                )}
                {asking && (
                  <div className="p-3 rounded-2xl bg-slate-100 text-xs text-slate-500 inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Thinking...
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskMentor();
                }}
                className="flex gap-2 pt-2 border-t border-slate-100"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask your startup mentor..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white flex items-center justify-center cursor-pointer"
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
