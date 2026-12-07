import { Component, type ReactNode } from 'react';

import { ru } from '@/shared/i18n';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="page">
          <div className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </div>
          <button
            className="button"
            type="button"
            onClick={() => window.location.reload()}
          >
            {ru.admin.retry}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

