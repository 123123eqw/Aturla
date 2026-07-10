// Error tracking and monitoring utilities
// This file re-exports from the split modules for backward compatibility.
// New code should import directly from:
//   import { monitoring } from '@/lib/monitoring-service'
//   import { ErrorBoundary } from '@/components/ErrorBoundary'

import { supabase } from '@/lib/supabase';

export { type ErrorLog, MonitoringService, monitoring } from './monitoring-service';
export { ErrorBoundary } from '@/components/ErrorBoundary';
