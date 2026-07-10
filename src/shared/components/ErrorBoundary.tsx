import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { logger } from '@/lib/logger';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * Check if an error is a chunk/module loading error
 * These happen when the app is redeployed and old cached chunks are stale
 */
function isChunkLoadError(error: Error): boolean {
  const message = error.message || '';
  const name = error.name || '';
  return (
    message.includes('Loading chunk') ||
    message.includes('Loading CSS chunk') ||
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('Importing a module script failed') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('Unable to preload CSS') ||
    name === 'ChunkLoadError' ||
    message.includes('is not a valid JavaScript MIME type') ||
    message.includes('Unexpected token') // often from receiving HTML instead of JS
  );
}

/**
 * Force reload the page, bypassing cache
 * Uses a sessionStorage flag to prevent infinite reload loops
 */
function forceReload() {
  const RELOAD_KEY = 'zuxop_chunk_reload';
  const lastReload = sessionStorage.getItem(RELOAD_KEY);
  const now = Date.now();
  
  // Don't reload if we already reloaded within the last 10 seconds
  if (lastReload && now - parseInt(lastReload, 10) < 10000) {
    logger.warn('[ErrorBoundary] Skipping auto-reload to prevent loop');
    return false;
  }
  
  sessionStorage.setItem(RELOAD_KEY, now.toString());
  logger.log('[ErrorBoundary] Auto-reloading due to chunk load error');
  window.location.reload();
  return true;
}

/**
 * Error Boundary component to catch and handle React errors gracefully
 * Prevents white screen of death
 * Auto-recovers from chunk loading errors (common after redeployment)
 */
class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error('[ErrorBoundary] Caught error:', error, errorInfo);
    logger.error('[ErrorBoundary] Error stack:', error?.stack);
    this.setState({ errorInfo });
    
    // Auto-recover from chunk loading errors
    if (isChunkLoadError(error)) {
      logger.log('[ErrorBoundary] Detected chunk load error, attempting auto-recovery...');
      forceReload();
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isChunkError = this.state.error && isChunkLoadError(this.state.error);

      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
          <div className="max-w-md w-full text-center">
            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">
              Oops! Terjadi Kesalahan
            </h1>
            <p className="text-muted-foreground mb-6">
              {isChunkError
                ? 'Aplikasi telah diperbarui. Halaman akan dimuat ulang secara otomatis...'
                : 'Halaman gagal dimuat. Silakan coba refresh atau kembali ke beranda.'}
            </p>
            {/* Show error details for debugging */}
            {this.state.error && (
              <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-left">
                <p className="text-xs text-red-600 dark:text-red-400 font-mono break-all">
                  <strong>Error:</strong> {this.state.error.message}
                </p>
                {this.state.error.stack && (
                  <details className="mt-2">
                    <summary className="text-xs text-red-500 cursor-pointer">Stack trace</summary>
                    <pre className="text-xs text-red-400 mt-2 overflow-auto max-h-40">
                      {this.state.error.stack}
                    </pre>
                  </details>
                )}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={this.handleRetry}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh Halaman
              </button>
              <button
                onClick={this.handleGoHome}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-secondary text-secondary-foreground font-semibold hover:bg-secondary/80 transition-colors"
              >
                <Home className="w-4 h-4" />
                Ke Beranda
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
