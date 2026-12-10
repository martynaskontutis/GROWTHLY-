import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'Something unexpected happened.';
    try {
      const parsed = JSON.parse(message);
      if (parsed?.error) {
        message = parsed.error.includes('Missing or insufficient permissions')
          ? 'Your session needs a quick refresh to sync with the database.'
          : parsed.error;
      }
    } catch {
      // Plain string error
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 text-center space-y-4">
            <div className="w-11 h-11 rounded-full bg-[var(--red-tint)] text-[var(--red)] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Hit a quick snag</h2>
              <p className="text-sm text-[var(--fg-muted)] mt-1">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Growthly
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
