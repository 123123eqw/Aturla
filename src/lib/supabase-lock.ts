/**
 * Supabase Lock Handler
 * Prevents lock contention when multiple requests access auth token simultaneously
 */

import { supabase } from './supabase';

// Track pending auth requests to prevent duplicates
let pendingSessionPromise: Promise<any> | null = null;
let pendingUserPromise: Promise<any> | null = null;

// Cache session and user data briefly to reduce requests
let cachedSession: { data: any; timestamp: number } | null = null;
let cachedUser: { data: any; timestamp: number } | null = null;
const CACHE_TTL = 1000; // 1 second cache

/**
 * Get session with caching and deduplication
 * Prevents multiple concurrent getSession() calls
 */
export async function getSessionWithLock() {
  const now = Date.now();
  
  // Return cached session if fresh
  if (cachedSession && (now - cachedSession.timestamp) < CACHE_TTL) {
    return cachedSession.data;
  }
  
  // Return existing promise if one is in flight
  if (pendingSessionPromise) {
    return pendingSessionPromise;
  }
  
  // Create new promise
  pendingSessionPromise = (async () => {
    try {
      const result = await supabase.auth.getSession();
      cachedSession = { data: result, timestamp: Date.now() };
      return result;
    } catch (error) {
      // Handle lock errors gracefully - check for specific lock error messages
      const isLockError = error instanceof Error && (
        error.message?.includes('Lock') ||
        error.message?.includes('was released because another request stole it')
      );
      if (isLockError) {
        console.warn('Auth lock error in getSession, retrying...');
        // Wait a bit and retry once
        await new Promise(resolve => setTimeout(resolve, 150));
        const result = await supabase.auth.getSession();
        cachedSession = { data: result, timestamp: Date.now() };
        return result;
      }
      throw error;
    } finally {
      pendingSessionPromise = null;
    }
  })();
  
  return pendingSessionPromise;
}

/**
 * Get user with caching and deduplication
 * Prevents multiple concurrent getUser() calls
 */
export async function getUserWithLock() {
  const now = Date.now();
  
  // Return cached user if fresh
  if (cachedUser && (now - cachedUser.timestamp) < CACHE_TTL) {
    return cachedUser.data;
  }
  
  // Return existing promise if one is in flight
  if (pendingUserPromise) {
    return pendingUserPromise;
  }
  
  // Create new promise
  pendingUserPromise = (async () => {
    try {
      const result = await supabase.auth.getUser();
      cachedUser = { data: result, timestamp: Date.now() };
      return result;
    } catch (error) {
      // Handle lock errors gracefully - check for specific lock error messages
      const isLockError = error instanceof Error && (
        error.message?.includes('Lock') ||
        error.message?.includes('was released because another request stole it')
      );
      if (isLockError) {
        console.warn('Auth lock error in getUser, retrying...');
        // Wait a bit and retry once
        await new Promise(resolve => setTimeout(resolve, 150));
        const result = await supabase.auth.getUser();
        cachedUser = { data: result, timestamp: Date.now() };
        return result;
      }
      throw error;
    } finally {
      pendingUserPromise = null;
    }
  })();
  
  return pendingUserPromise;
}

/**
 * Clear auth cache (useful after login/logout)
 */
export function clearAuthCache() {
  cachedSession = null;
  cachedUser = null;
  pendingSessionPromise = null;
  pendingUserPromise = null;
}

/**
 * Execute Supabase query with lock error handling
 * Accepts any function that returns a thenable (Promise-like) value
 */
export async function withLockRetry<T>(
  operation: () => any,
  maxRetries: number = 3,
  baseDelay: number = 100
): Promise<T> {
  let lastError: any;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      // Execute the operation and await its result
      const result = await operation();
      return result as T;
    } catch (error) {
      lastError = error;
      
      // Check if it's a lock error
      const isLockError = error instanceof Error && 
        (error.message?.includes('Lock') || 
         error.message?.includes('was released because another request stole it'));
      
      if (!isLockError) {
        throw error; // Not a lock error, rethrow immediately
      }
      
      // Exponential backoff for lock errors
      if (attempt < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, attempt);
        console.warn(`Supabase lock error, retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries})...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
}
