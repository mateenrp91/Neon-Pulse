import React from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error handled smoothly via fallback UI without crashing the page
  }

  render() {
    if (this.state.hasError) {
      const isFa =
        typeof document !== 'undefined'
          ? document.documentElement.lang !== 'en'
          : true;
      return (
        <div
          dir={isFa ? 'rtl' : 'ltr'}
          className="min-h-screen w-full bg-slate-950 text-white flex items-center justify-center p-6"
        >
          <div className="game-panel max-w-md w-full p-6 text-center space-y-4 border-cyan-500/50">
            <h1 className="font-display text-xl font-black text-cyan-300">
              {isFa ? 'نئون پالس · بازیابی ایمن' : 'NEON PULSE · Safe Recovery'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isFa
                ? 'خطای غیرمنتظره‌ای باعث توقف موقت این بخش شد. تمام پیشرفت و امتیازهای ذخیره‌شده شما محفوظ است.'
                : 'An unexpected hiccup interrupted the stage. Your saved progress is intact.'}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-display text-sm font-black"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isFa ? 'بازگشت ایمن به بازی' : 'Resume Safely'}</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
