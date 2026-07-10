/**
 * Production-safe logger utility
 * All logs are stripped in production builds
 */

const isDev = import.meta.env.DEV;

export const logger = {
  log: (...args: any[]) => {
    if (isDev) {
      console.log(...args);
    }
  },
  warn: (...args: any[]) => {
    if (isDev) {
      console.warn(...args);
    }
  },
  error: (...args: any[]) => {
    // Always log errors, but in production you might want to send to Sentry
    console.error(...args);
  },
  info: (...args: any[]) => {
    if (isDev) {
      console.info(...args);
    }
  },
  debug: (...args: any[]) => {
    if (isDev) {
      console.debug(...args);
    }
  },
};

// For backward compatibility during migration
export const safeLog = logger.log;
export const safeWarn = logger.warn;
export const safeError = logger.error;

/**
 * Production-safe console wrapper — use this instead of raw console.log/warn/error.
 * In production builds `logger.log` / `logger.warn` / `logger.debug` are no-ops.
 *
 * Usage:
 *   import { logger } from '@/lib/logger'
 *   logger.log('[Component] Mounted:', data)      // stripped in prod
 *   logger.error('[Component] Fatal error:', err)  // always logged
 */
export const log = logger.log.bind(logger);
export const warn = logger.warn.bind(logger);
export const error = logger.error.bind(logger);
export const info = logger.info.bind(logger);
export const debug = logger.debug.bind(logger);
