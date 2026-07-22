import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches a render crash and shows something useful instead of a blank page.
 *
 * Error boundaries have to be class components. React has no hook equivalent,
 * because the lifecycle involved (`getDerivedStateFromError`) has no hook API.
 * This is the one place in the console where a class is the correct answer
 * rather than a leftover.
 *
 * The boundary sits above the router, so a crash on one screen does not take
 * the shell with it and the operator keeps a way out.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // A real deployment would send this to an error reporter. Logging is the
    // honest stand in; swallowing it silently would be worse.
    console.error('Unhandled error in the rights console', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="state state--error" role="alert" style={{ minHeight: '100vh' }}>
        <p className="eyebrow">Rights operations console</p>
        <p className="state__title">This screen stopped responding</p>
        <p className="state__body">
          Nothing you were working on has been sent. Reload the screen to carry on. If
          it keeps happening, the details below will help whoever looks into it.
        </p>
        <p className="state__code">{error.message}</p>
        <div className="toolbar">
          <button type="button" className="btn btn--primary" onClick={this.handleReset}>
            Reload the screen
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => window.location.assign('/')}
          >
            Go to the overview
          </button>
        </div>
      </div>
    );
  }
}
