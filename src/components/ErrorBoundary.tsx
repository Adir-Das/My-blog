import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'অপ্রত্যাশিত ত্রুটি ঘটেছে।',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FBF9F5] dark:bg-[#11100F] px-6 py-12">
          <div className="max-w-lg w-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] p-8 rounded-lg space-y-5">
            <div className="flex items-center gap-3 text-[#991B1B] dark:text-[#F87171]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-xl font-bold font-editorial">পোর্টাল লোড করতে সমস্যা হয়েছে</h2>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              সার্ভার বা ডাটাবেস সংযোগে একটি অপ্রত্যাশিত ত্রুটি দেখা দিয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।
            </p>
            <div className="text-xs font-mono-num bg-stone-100 dark:bg-stone-900 p-3 rounded border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 break-all max-h-32 overflow-auto">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] rounded-md hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              আবার চেষ্টা করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
