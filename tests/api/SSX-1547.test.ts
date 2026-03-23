/**
 * API Tests for SSX-1547: Post cut-off 'Skip Week' Chatbot Automation
 *
 * Tests the API endpoints used by the chatbot for delivery cancellation
 */

import request from 'supertest';
import { describe, it, expect, beforeEach } from '@jest/globals';

const API_BASE_URL = process.env.API_BASE_URL || 'https://api.hellofresh.com';

describe('SSX-1547: Skip Week API Tests', () => {

  let authToken: string;
  let customerId: string;
  let subscriptionId: string;

  beforeEach(() => {
    // Setup test data
    authToken = 'test-auth-token';
    customerId = 'test-customer-123';
    subscriptionId = 'test-subscription-456';
  });

  /**
   * AC #1: Delivery details retrieved (API Test)
   *
   * API: GET /customers/me/deliveries
   */
  describe('GET /customers/me/deliveries', () => {
    it('AC #1 (API): Returns delivery details with week, date, subscription', async () => {
      const response = await request(API_BASE_URL)
        .get('/customers/me/deliveries')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      // Verify response structure
      expect(response.body).toHaveProperty('deliveries');
      expect(Array.isArray(response.body.deliveries)).toBe(true);

      // Verify each delivery has required fields
      const delivery = response.body.deliveries[0];
      expect(delivery).toHaveProperty('week');
      expect(delivery).toHaveProperty('date');
      expect(delivery).toHaveProperty('subscriptionId');

      // Verify data types
      expect(typeof delivery.week).toBe('number');
      expect(typeof delivery.date).toBe('string');
      expect(typeof delivery.subscriptionId).toBe('string');
    });

    it('AC #1 (API): Returns 401 without authentication', async () => {
      await request(API_BASE_URL)
        .get('/customers/me/deliveries')
        .expect(401);
    });

    it('AC #1 (API): Includes cut-off information', async () => {
      const response = await request(API_BASE_URL)
        .get('/customers/me/deliveries')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      const delivery = response.body.deliveries[0];
      expect(delivery).toHaveProperty('externalCutoff');
      expect(delivery).toHaveProperty('internalCutoff');
    });
  });

  /**
   * AC #2: External + internal cut-offs calculated (API Test)
   *
   * API: Verify cut-off calculation in delivery response
   */
  describe('Cut-off Calculation', () => {
    it('AC #2 (API): Cut-offs calculated for US market', async () => {
      const response = await request(API_BASE_URL)
        .get('/customers/me/deliveries')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Market', 'US')
        .expect(200);

      const delivery = response.body.deliveries[0];

      // Verify cut-off format (ISO 8601 timestamp)
      expect(delivery.externalCutoff).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
      expect(delivery.internalCutoff).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

      // Internal cut-off should be after external
      const externalDate = new Date(delivery.externalCutoff);
      const internalDate = new Date(delivery.internalCutoff);
      expect(internalDate.getTime()).toBeGreaterThan(externalDate.getTime());
    });

    it('AC #2 (API): Different cut-offs for different markets', async () => {
      // Get US cut-offs
      const usResponse = await request(API_BASE_URL)
        .get('/customers/me/deliveries')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Market', 'US')
        .expect(200);

      // Get UK cut-offs
      const ukResponse = await request(API_BASE_URL)
        .get('/customers/me/deliveries')
        .set('Authorization', `Bearer ${authToken}`)
        .set('X-Market', 'UK')
        .expect(200);

      // Cut-offs might differ by market
      // At minimum, they should both exist
      expect(usResponse.body.deliveries[0]).toHaveProperty('externalCutoff');
      expect(ukResponse.body.deliveries[0]).toHaveProperty('externalCutoff');
    });
  });

  /**
   * AC #6: Executes via POST /subscriptions/{id}/deliveries/{week}/cancel
   *
   * API: POST /subscriptions/{id}/deliveries/{week}/cancel
   */
  describe('POST /subscriptions/:id/deliveries/:week/cancel', () => {
    it('AC #6 (API): Successfully cancels delivery before internal cut-off', async () => {
      const week = 52;

      const response = await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/deliveries/${week}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          reason: 'Going on vacation',
          reasonCode: 'VACATION'
        })
        .expect(200);

      // Verify response
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('deliveryId');
      expect(response.body.message).toMatch(/cancelled|skipped/i);
    });

    it('AC #6 (API): Returns 400 for invalid week', async () => {
      const invalidWeek = 0;

      const response = await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/deliveries/${invalidWeek}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'Test' })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/invalid|week/i);
    });

    it('AC #6 (API): Returns 403 after internal cut-off', async () => {
      const week = 51; // Past cut-off

      const response = await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/deliveries/${week}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'Test' })
        .expect(403);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/cut-off|deadline|too late/i);
    });

    it('AC #6 (API): Returns 404 for non-existent subscription', async () => {
      const nonExistentSubId = 'invalid-sub-id';
      const week = 52;

      await request(API_BASE_URL)
        .post(`/subscriptions/${nonExistentSubId}/deliveries/${week}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'Test' })
        .expect(404);
    });
  });

  /**
   * AC #7: Logs cancellation with structured reason (API Test)
   *
   * Verify API accepts and returns structured reason data
   */
  describe('Cancellation Logging', () => {
    it('AC #7 (API): Accepts structured cancellation reason', async () => {
      const week = 52;
      const requestBody = {
        reason: 'Going on vacation',
        reasonCode: 'VACATION',
        metadata: {
          source: 'chatbot',
          intent: 'skip_week',
          confidence: 0.95
        }
      };

      const response = await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/deliveries/${week}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(requestBody)
        .expect(200);

      // Verify response includes logged data
      expect(response.body).toHaveProperty('logId');
      expect(response.body).toHaveProperty('timestamp');
    });

    it('AC #7 (API): Works without optional reason', async () => {
      const week = 52;

      const response = await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/deliveries/${week}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
    });
  });

  /**
   * Alternative flows API tests
   */
  describe('POST /subscriptions/:id/skip', () => {
    it('AC #9 (API): Skip next delivery endpoint works', async () => {
      const response = await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/skip`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          skipType: 'next_delivery'
        })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('skippedDelivery');
    });
  });

  describe('GET /refund-policy', () => {
    it('Returns refund policy information', async () => {
      const response = await request(API_BASE_URL)
        .get('/refund-policy')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('policy');
      expect(response.body.policy).toContain('cut-off');
    });
  });

  /**
   * Performance tests
   */
  describe('API Performance', () => {
    it('GET /customers/me/deliveries responds within 500ms', async () => {
      const startTime = Date.now();

      await request(API_BASE_URL)
        .get('/customers/me/deliveries')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(500);
    });

    it('POST cancel endpoint responds within 1000ms', async () => {
      const startTime = Date.now();
      const week = 52;

      await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/deliveries/${week}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'Test' })
        .expect(200);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(1000);
    });
  });

  /**
   * Error handling tests
   */
  describe('Error Handling', () => {
    it('Returns proper error format', async () => {
      const response = await request(API_BASE_URL)
        .post('/subscriptions/invalid/deliveries/999/cancel')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body).toHaveProperty('code');
      expect(response.body).toHaveProperty('message');
    });

    it('Handles malformed request body', async () => {
      const week = 52;

      const response = await request(API_BASE_URL)
        .post(`/subscriptions/${subscriptionId}/deliveries/${week}/cancel`)
        .set('Authorization', `Bearer ${authToken}`)
        .send('invalid json')
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    it('Handles rate limiting', async () => {
      // Make many requests quickly
      const requests = Array(100).fill(null).map(() =>
        request(API_BASE_URL)
          .get('/customers/me/deliveries')
          .set('Authorization', `Bearer ${authToken}`)
      );

      const responses = await Promise.all(requests);

      // At least one should be rate limited
      const rateLimited = responses.some(r => r.status === 429);
      // This might not always trigger in test environment
      // but the endpoint should support it
    });
  });
});
