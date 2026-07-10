// Test setup configuration
import { beforeAll, afterAll } from 'vitest';

// Global test setup
beforeAll(async () => {
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  
  // Mock console methods in test environment
  if (process.env.NODE_ENV === 'test') {
    global.console = {
      ...console,
      // Suppress console.log in tests unless explicitly needed
      log: process.env.VERBOSE_TESTS ? console.log : () => {},
      // Keep error and warn for debugging
      error: console.error,
      warn: console.warn,
    };
  }
});

afterAll(async () => {
  // Cleanup after all tests
  console.log('✅ All tests completed');
});

// Mock fetch for Edge Function tests
global.fetch = async (url: string, options?: RequestInit) => {
  // For actual integration tests, use real fetch
  // For unit tests, you can mock specific responses here
  return fetch(url, options);
};
