import { Component, type ErrorInfo, type ReactNode } from "react";
import { strings } from "@/strings";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** The panel's heading: what failed. Defaults to the generic title. */
  title?: string;
  /** Reset key — when this changes, the boundary clears its caught error. */
  resetKey?: unknown;
  /**
   * When given, the panel also offers "Reload the page". The route boundary
   * passes it: React.lazy keeps a page file's load failure, so Try again
   * cannot fetch the file and only a reload can.
   */
  onReload?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches render errors below it and shows a panel with a Retry in their
 * place. Boundaries sit around the routes (App.tsx, so the menu still
 * works), the command palette, the toasts (App.tsx), and the games grid,
 * versions drawer and copy window (LibraryPage.tsx).
 *
 * Reset semantics: when `resetKey` changes (e.g. user navigates to a new
 * route, opens a different drawer), the boundary forgets the prior error
 * and retries rendering. There's also a manual "Try again" button.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidUpdate(prev: ErrorBoundaryProps) {
    if (prev.resetKey !== this.props.resetKey && this.state.error !== null) {
      this.setState({ error: null });
    }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary caught", error, info.componentStack);
  }

  retry = () => this.setState({ error: null });

  override render() {
    const { error } = this.state;
    if (error) {
      return (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 rounded border border-destructive/40 bg-destructive/10 p-4 text-sm"
        >
          <p className="font-semibold">
            {this.props.title ?? strings.errors.genericTitle}
          </p>
          <p className="text-xs text-muted-foreground">{error.message}</p>
          <button
            type="button"
            onClick={this.retry}
            className="rounded border bg-background px-3 py-1 text-xs hover:bg-muted"
          >
            {strings.common.retry}
          </button>
          {this.props.onReload && (
            <button
              type="button"
              onClick={this.props.onReload}
              className="rounded border bg-background px-3 py-1 text-xs hover:bg-muted"
            >
              {strings.common.reloadPage}
            </button>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}
