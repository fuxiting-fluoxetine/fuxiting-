import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { FirebaseProvider } from './FirebaseProvider';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  declare props: { children: React.ReactNode };
  state: { hasError: boolean; message: string } = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-pink-bg text-stone-700">
          <div className="max-w-md w-full bg-white rounded-3xl border-2 border-pink-medium p-6 text-center shadow-lg">
            <h2 className="text-lg font-bold text-pink-dark mb-2">Đã xảy ra sự cố hiển thị</h2>
            <p className="text-xs text-stone-500 mb-4 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-pink-dark text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-pink-deep"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <FirebaseProvider>
        <App />
      </FirebaseProvider>
    </ErrorBoundary>
  </StrictMode>,
);
