import React from "react";

interface State {
  hasError: boolean;
}

/** Last-resort fallback so a render error shows a message instead of a blank page. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error("Unhandled render error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="status-panel" role="alert">
        <h2>Something came unpinned.</h2>
        <p>An unexpected error occurred. Reloading the page usually fixes it.</p>
        <button type="button" className="primary-btn" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
