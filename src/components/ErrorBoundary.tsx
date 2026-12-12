import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    let friendly = 'Something went wrong while syncing your Dragon Flap data.';
    if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
      friendly = 'Account permissions could not be verified. Please sign in again or reload.';
    } else if (raw.includes('Quota exceeded')) {
      friendly = 'Cloud database daily free quota was reached. Solo & Team Code multiplayer still work!';
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: unknown) {
    console.error('Dragon Flap ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#161522] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#1E1D30] border-2 border-[#3E3A63] p-6 text-center space-y-4 shadow-2xl">
            <h1 className="font-display text-2xl font-bold text-[#FBBF24]">
              Oops! Dragon Hit a Cloud Wall
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-xl bg-[#FF6B2C] hover:bg-[#FF7B42] text-white font-display font-bold text-base cursor-pointer"
            >
              Reload Dragon Flap
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
