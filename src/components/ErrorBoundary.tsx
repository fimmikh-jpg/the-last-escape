import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Game error boundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#090b10] p-6 text-center text-[#ece9e2]">
          <h1 className="font-display text-3xl text-[#e6a94b]">
            The Mansion Reset
          </h1>
          <p className="mt-3 max-w-md text-sm text-[#969ba6]">
            Something unexpected interrupted rendering. Your saved offline progress
            remains safe in local storage.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 rounded-md bg-[#9b2226] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#b72c31]"
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
