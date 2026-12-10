import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Check, Cloud, Loader2, Mail, RotateCcw, X } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase.ts';
import {
  attachEmailToLocalSession,
  isGuestEmail,
  isLocalId,
  restoreLocalSessionByEmail,
} from '../lib/localStore.ts';
import type { UserAccount } from '../types.ts';

interface Props {
  user: UserAccount;
  onClose: () => void;
  onUserUpdated: (user: UserAccount) => void;
  onWorkspaceRestored: (user: UserAccount) => void;
}

export function AttachEmailModal({
  user,
  onClose,
  onUserUpdated,
  onWorkspaceRestored,
}: Props) {
  const alreadyHasEmail = !isGuestEmail(user.email);
  const [mode, setMode] = useState<'attach' | 'restore'>('attach');
  const [email, setEmail] = useState(alreadyHasEmail ? user.email : '');
  const [name, setName] = useState(
    user.name === 'Guest Founder' || user.name === 'Guest Investor' ? '' : user.name
  );
  const [restoreEmail, setRestoreEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [syncingGoogle, setSyncingGoogle] = useState(false);

  function handleAttachSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    try {
      const updated = attachEmailToLocalSession(email, name);
      onUserUpdated(updated);
      setStatusMessage(
        `Saved under ${updated.email}. Your plans, research, and progress will stay linked to this email.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please enter a valid email address.');
    }
  }

  function handleRestoreSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    try {
      const result = restoreLocalSessionByEmail(restoreEmail);
      if (!result.found || !result.user) {
        setError(
          'No saved workspace found for that email on this browser yet. Switch to Attach email to save your current progress.'
        );
        return;
      }
      onWorkspaceRestored(result.user);
      setStatusMessage(`Restored workspace for ${result.user.email}.`);
      setTimeout(() => onClose(), 650);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please enter a valid email address.');
    }
  }

  async function handleOptionalGoogleSync() {
    setError('');
    setStatusMessage('');
    setSyncingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setStatusMessage('Connected to cloud sync.');
      setTimeout(() => onClose(), 500);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setSyncingGoogle(false);
        return;
      }
      setError(
        'Cloud sync is unavailable on this domain right now — attaching your email above keeps everything saved locally.'
      );
    } finally {
      setSyncingGoogle(false);
    }
  }

  const isCloudAccount = !isLocalId(user.id);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="surface-panel rounded-[26px] max-w-md w-full p-6 space-y-5 bg-[var(--bg)] text-[var(--fg)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--fg-muted)]">
              Workspace access
            </p>
            <h2 className="text-xl font-extrabold tracking-tight mt-1">
              {alreadyHasEmail ? 'Saved workspace email' : 'Attach your email'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-[var(--surface-2)] flex items-center justify-center text-[var(--fg-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 2-tab switch */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[var(--surface)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => {
              setMode('attach');
              setError('');
              setStatusMessage('');
            }}
            className={`min-h-[36px] rounded-full text-xs font-bold transition cursor-pointer ${
              mode === 'attach'
                ? 'bg-[var(--inv-bg)] text-[var(--inv-fg)]'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Save with email
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('restore');
              setError('');
              setStatusMessage('');
            }}
            className={`min-h-[36px] rounded-full text-xs font-bold transition cursor-pointer ${
              mode === 'restore'
                ? 'bg-[var(--inv-bg)] text-[var(--inv-fg)]'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Restore saved
          </button>
        </div>

        {alreadyHasEmail && mode === 'attach' && (
          <div className="rounded-2xl bg-[var(--lime-tint)] border border-[var(--lime-border)] px-4 py-3 flex items-center gap-2.5 text-xs">
            <span className="w-2 h-2 rounded-full bg-[var(--lime)] shrink-0" />
            <span className="truncate">
              Currently linked to <strong>{user.email}</strong>
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-[var(--red-tint)] border border-[var(--red-border)] px-4 py-3 text-xs text-[var(--red-text)] leading-relaxed">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-2xl bg-[var(--lime-tint)] border border-[var(--lime-border)] px-4 py-3 text-xs flex items-start gap-2 leading-relaxed">
            <Check className="w-4 h-4 text-[var(--lime-text)] shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        {mode === 'attach' ? (
          <form onSubmit={handleAttachSubmit} className="space-y-3.5">
            <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
              Keep your startup brief, market snapshot, SWOT/PESTEL, 30-day plan, proof log, and
              connections ready for your next visit.
            </p>

            <div>
              <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-sm focus:border-[var(--lime)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">
                Your name (optional)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-sm focus:border-[var(--lime)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#050505] text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              {alreadyHasEmail ? 'Update saved email' : 'Attach email & save'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRestoreSubmit} className="space-y-3.5">
            <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
              Enter the email you previously attached to load your saved startup constructions,
              plans, and investor activity.
            </p>

            <div>
              <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">
                Saved email address
              </label>
              <input
                type="email"
                required
                value={restoreEmail}
                onChange={(e) => setRestoreEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-sm focus:border-[var(--lime)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[var(--inv-bg)] hover:opacity-90 text-[var(--inv-fg)] text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Restore workspace
            </button>
          </form>
        )}

        {!isCloudAccount && (
          <div className="pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              disabled={syncingGoogle}
              onClick={handleOptionalGoogleSync}
              className="w-full min-h-[40px] px-4 py-2 rounded-full border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {syncingGoogle ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              Optional: sync across devices with Google
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
