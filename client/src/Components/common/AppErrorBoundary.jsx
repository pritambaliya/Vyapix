import React from 'react';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error) {
    const msg = String(error?.message || '');
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      /loading chunk|failed to fetch dynamically imported module|importing a module script failed/i.test(
        msg
      );
    return { hasError: true, isChunkError };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Application Error Boundary caught:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, isChunkError: false });
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 text-slate-900 dark:bg-[#121212] dark:text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg dark:border-[#2e2e2e] dark:bg-[#1a1a1a] sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <span className="text-xl font-bold">V</span>
          </div>
          <h1 className="text-lg font-bold tracking-tight">
            {this.state.isChunkError ? 'Update Available' : 'Something went wrong'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {this.state.isChunkError
              ? 'A newer version of Vyapix was deployed. Reload the page to load the latest view.'
              : 'An unexpected error occurred while rendering this page. Your session and data remain safe.'}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-orange-700"
            >
              Reload Page
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#334155] dark:bg-[#242424] dark:text-slate-200 dark:hover:bg-[#2e2e2e]"
            >
              Go to Homepage
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default AppErrorBoundary;
