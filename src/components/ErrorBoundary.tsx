import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown): void {
    // Keep error visible in console for troubleshooting without crashing silently
    console.error('[Ultra Report ErrorBoundary]', error);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetDraftAndReload = () => {
    try {
      window.localStorage.removeItem('sonodesk_bd_active_draft_v1');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-4">
          <div className="flex items-center gap-2.5 text-rose-700">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <h1 className="font-display text-base font-bold">
              Ultra Report encountered an unexpected error
            </h1>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your saved patient archive and clinic settings are safely stored offline. Reload the app to continue.
          </p>
          {this.state.errorMessage && (
            <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700 break-words">
              {this.state.errorMessage}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload App
            </button>
            <button
              type="button"
              onClick={this.handleResetDraftAndReload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Current Draft &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
