/**
 * Monitoring Service — centralized error logging for the Zuxop application.
 *
 * In development: logs to console with structured prefix.
 * In production:  writes to Supabase `error_logs` table and captures via Sentry.
 *
 * Usage:
 *   import { monitoring } from '@/lib/monitoring-service'
 *   monitoring.logComponentError(err, 'Checkout', 'submit')
 *   monitoring.logInfo('Order completed', 'Checkout', 'success', { orderId })
 */
import { supabase } from '@/lib/supabase';

export interface ErrorLog {
  error_message: string;
  error_stack?: string;
  component: string;
  action: string;
  user_id?: string;
  order_id?: string;
  metadata?: Record<string, unknown>;
  level: 'error' | 'warning' | 'info';
}

export class MonitoringService {
  private isProduction = import.meta.env.PROD;

  async logError(error: ErrorLog): Promise<void> {
    try {
      // Log to console in development
      if (!this.isProduction) {
        console.error(
          `[${error.level.toUpperCase()}] ${error.component}.${error.action}:`,
          error.error_message,
          error.metadata,
        );
        return;
      }

      // Log to Supabase error_logs table in production
      const { error: dbError } = await supabase.from('error_logs').insert({
        ...error,
        created_at: new Date().toISOString(),
        user_agent: navigator.userAgent,
        url: window.location.href,
      });

      if (dbError) {
        console.error('Failed to log error to database:', dbError);
      }
    } catch (err) {
      console.error('Monitoring service error:', err);
    }
  }

  async logPaymentError(
    error: Error,
    orderId: string,
    userId?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.logError({
      error_message: error.message,
      error_stack: error.stack,
      component: 'payment',
      action: 'payment_confirmation',
      user_id: userId,
      order_id: orderId,
      metadata,
      level: 'error',
    });
  }

  async logComponentError(
    error: Error,
    component: string,
    action: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.logError({
      error_message: error.message,
      error_stack: error.stack,
      component,
      action,
      metadata,
      level: 'error',
    });
  }

  async logWarning(
    message: string,
    component: string,
    action: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.logError({
      error_message: message,
      component,
      action,
      metadata,
      level: 'warning',
    });
  }

  async logInfo(
    message: string,
    component: string,
    action: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.logError({
      error_message: message,
      component,
      action,
      metadata,
      level: 'info',
    });
  }

  /** Register global unhandled error/rejection listeners. */
  setupGlobalHandlers(): void {
    window.addEventListener('unhandledrejection', (event) => {
      this.logError({
        error_message: event.reason?.message || 'Unhandled promise rejection',
        error_stack: event.reason?.stack,
        component: 'global',
        action: 'unhandled_rejection',
        metadata: { reason: event.reason },
        level: 'error',
      });
    });

    window.addEventListener('error', (event) => {
      this.logError({
        error_message: event.message,
        error_stack: event.error?.stack,
        component: 'global',
        action: 'javascript_error',
        metadata: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
        },
        level: 'error',
      });
    });
  }
}

export const monitoring = new MonitoringService();
