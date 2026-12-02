import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMessage =
      error instanceof Error
        ? error.message || 'An unexpected error occurred.'
        : typeof error === 'string' && error.trim().length > 0
        ? error
        : 'An unexpected error occurred.';
    let parsedMessage = rawMessage;

    try {
      const parsed = JSON.parse(rawMessage);
      if (parsed && typeof parsed.error === 'string') {
        parsedMessage = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
      }
    } catch {
      // Not JSON-formatted database error payload
    }

    const lower = parsedMessage.toLowerCase();
    return {
      hasError: true,
      errorMessage: parsedMessage,
      isQuotaError: lower.includes('quota exceeded'),
      isPermissionError:
        lower.includes('missing or insufficient permissions') ||
        lower.includes('permission_denied'),
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('easywrite ErrorBoundary caught error:', error, errorInfo);
  }

  handleRecover = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
      isPermissionError: false,
    });
  };

  handleReload = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
      isPermissionError: false,
    });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex items-center justify-center p-6">
          <div className="max-w-md w-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {this.state.isQuotaError
                    ? 'Cloud Database Quota Reached'
                    : this.state.isPermissionError
                    ? 'Database Access Issue'
                    : 'Something went wrong'}
                </h2>
                <p className="text-xs text-neutral-500">
                  Your saved projects remain safe in Cloudflare D1.
                </p>
              </div>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed bg-neutral-50 dark:bg-neutral-800/60 p-3 rounded-lg border border-neutral-200/70 dark:border-neutral-700/70 break-words">
              {this.state.isQuotaError
                ? 'Cloudflare D1 database quota has been reached. Please check your Cloudflare D1 dashboard or try again later.'
                : this.state.errorMessage}
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Workspace</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
