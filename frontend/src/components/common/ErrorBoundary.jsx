import React from "react";
import { AlertTriangle, RotateCcw, RefreshCw } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[M3.learn ErrorBoundary]", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (typeof this.props.onReset === "function") {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || "Terjadi kesalahan tidak terduga pada komponen ini.";

      return (
        <div className="flex-1 flex items-center justify-center p-6 min-h-[360px]">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-white dark:bg-[#0d1527] p-6 shadow-xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                {this.props.fallbackTitle || "Ups! Bagian ini mengalami gangguan"}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Komponen gagal dirender. Data belajar dan progress Anda tetap tersimpan dengan aman.
              </p>
            </div>

            <div className="rounded-xl bg-rose-500/5 border border-rose-500/20 px-3 py-2 text-left">
              <code className="text-[11px] font-mono text-rose-600 dark:text-rose-400 break-words">
                {errorMessage}
              </code>
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#04AA6D] hover:bg-[#03945f] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Coba Muat Ulang</span>
              </button>
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Refresh Halaman</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
