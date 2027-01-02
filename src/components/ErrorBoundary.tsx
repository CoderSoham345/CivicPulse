import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset: () => void;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps> {
  state = { hasError: false, resetFailed: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  resetAndReload = () => {
    try {
      this.props.onReset();
    } catch {
      this.setState({ resetFailed: true });
      return;
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="min-h-screen grid place-items-center bg-slate-950 p-4 text-slate-100">
        <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl sm:p-8">
          <p className="text-sm font-bold text-cyan-400">CivicPulse</p>
          <div role="alert">
            <h1 className="mt-3 text-2xl font-bold">The dashboard couldn’t load</h1>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Try reloading first. Resetting deletes saved reports on this device
              and restores the default data.
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-3 text-sm font-semibold sm:flex-row">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-cyan-400 px-4 py-3 text-slate-950 hover:bg-cyan-300"
            >
              Reload App
            </button>
            <button
              type="button"
              onClick={this.resetAndReload}
              className="rounded-lg border border-slate-700 px-4 py-3 text-rose-300 hover:bg-slate-800"
            >
              Reset Local Data &amp; Reload
            </button>
          </div>
          {this.state.resetFailed && (
            <p role="alert" className="mt-4 text-sm text-rose-300">
              Couldn’t reset local data. Check your browser’s storage permissions and try again.
            </p>
          )}
        </section>
      </main>
    );
  }
}
