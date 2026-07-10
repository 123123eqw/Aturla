// Integration Tests for Payment Flow
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Test configuration
const TEST_SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://cwuyvdujjyflquoksqww.supabase.co';
const TEST_SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || '';

describe('Payment Flow Integration Tests', () => {
  let supabase: SupabaseClient;
  let testOrderId: string;
  let testUserId: string;

  beforeEach(async () => {
    supabase = createClient(TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY);

    // Create test user
    const { data: userData, error: userError } = await supabase.auth.signUp({
      email: `test-${Date.now()}@example.com`,
      password: crypto.randomUUID().replace(/-/g, '').slice(0, 24) + 'Aa1!',
    });

    if (userError) throw userError;
    testUserId = userData.user?.id || '';

    // Create test order
    const { data: orderData, error: orderError } = await supabase
      .from('orders')
      .insert({
        user_id: testUserId,
        invoice_code: `TEST-${Date.now()}`,
        total_amount: 10000,
        status: 'pending',
        expiry: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes
        items: [{ name: 'Test Product', price: 10000, quantity: 1 }],
      })
      .select()
      .single();

    if (orderError) throw orderError;
    testOrderId = orderData.id;
  });

  afterEach(async () => {
    // Cleanup test data
    await supabase.from('orders').delete().eq('id', testOrderId);
    await supabase.auth.admin.deleteUser(testUserId);
  });

  describe('Order Creation', () => {
    it('should create order with pending status', async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', testOrderId)
        .single();

      expect(error).toBeNull();
      expect(data).toBeTruthy();
      expect(data.status).toBe('pending');
      expect(data.invoice_code).toBeTruthy();
      expect(data.total_amount).toBe(10000);
    });

    it('should have valid expiry time', async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('expiry')
        .eq('id', testOrderId)
        .single();

      expect(error).toBeNull();
      const expiryTime = new Date(data.expiry);
      const now = new Date();
      const diffMinutes = (expiryTime.getTime() - now.getTime()) / (1000 * 60);

      expect(diffMinutes).toBeGreaterThan(25); // Should be around 30 minutes
      expect(diffMinutes).toBeLessThan(35);
    });
  });

  describe('Payment Confirmation via Edge Function', () => {
    it('should confirm payment via Edge Function', async () => {
      const response = await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            order_id: testOrderId,
            invoice_code: `TEST-${testOrderId.slice(-8)}`,
          }),
        }
      );

      expect(response.ok).toBe(true);

      const result = await response.json();
      expect(result.success).toBe(true);
      expect(result.order.status).toBe('awaiting_confirmation');
    });

    it('should reject invalid order_id', async () => {
      const response = await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            order_id: 'invalid-order-id',
            invoice_code: 'TEST-123',
          }),
        }
      );

      expect(response.ok).toBe(false);

      const result = await response.json();
      expect(result.error).toBeTruthy();
    });

    it('should reject mismatched invoice_code', async () => {
      const { data: order } = await supabase
        .from('orders')
        .select('invoice_code')
        .eq('id', testOrderId)
        .single();

      const response = await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            order_id: testOrderId,
            invoice_code: 'WRONG-CODE',
          }),
        }
      );

      expect(response.ok).toBe(false);
    });
  });

  describe('Order Status Transitions', () => {
    it('should transition from pending to awaiting_confirmation', async () => {
      // Confirm payment
      const confirmResponse = await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            order_id: testOrderId,
            invoice_code: `TEST-${testOrderId.slice(-8)}`,
          }),
        }
      );

      expect(confirmResponse.ok).toBe(true);

      // Check status
      const { data: orderData, error } = await supabase
        .from('orders')
        .select('status')
        .eq('id', testOrderId)
        .single();

      expect(error).toBeNull();
      expect(orderData.status).toBe('awaiting_confirmation');
    });

    it('should not allow confirmation of non-pending orders', async () => {
      // First confirm payment
      await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            order_id: testOrderId,
            invoice_code: `TEST-${testOrderId.slice(-8)}`,
          }),
        }
      );

      // Try to confirm again
      const secondResponse = await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            order_id: testOrderId,
            invoice_code: `TEST-${testOrderId.slice(-8)}`,
          }),
        }
      );

      expect(secondResponse.ok).toBe(false);

      const result = await secondResponse.json();
      expect(result.error).toContain('already processed');
    });
  });

  describe('Timer Functionality', () => {
    it('should calculate correct time remaining', async () => {
      // This would be tested in the frontend component
      // For integration test, we verify the expiry time is set correctly
      const { data, error } = await supabase
        .from('orders')
        .select('expiry, status')
        .eq('id', testOrderId)
        .single();

      expect(error).toBeNull();
      expect(data.status).toBe('pending');

      const expiryTime = new Date(data.expiry);
      const now = new Date();
      const timeRemaining = expiryTime.getTime() - now.getTime();

      expect(timeRemaining).toBeGreaterThan(0);
      expect(timeRemaining).toBeLessThan(31 * 60 * 1000); // Less than 31 minutes
    });
  });

  describe('Error Handling', () => {
    it('should handle missing required fields', async () => {
      const response = await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            order_id: testOrderId,
            // Missing invoice_code
          }),
        }
      );

      expect(response.ok).toBe(false);

      const result = await response.json();
      expect(result.error).toContain('Missing');
    });

    it('should handle invalid JSON', async () => {
      const response = await fetch(
        `${TEST_SUPABASE_URL}/functions/v1/confirm-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${TEST_SUPABASE_ANON_KEY}`,
          },
          body: 'invalid-json',
        }
      );

      expect(response.ok).toBe(false);
    });
  });
});
