import { describe, it, expect } from 'vitest';
import { schemas } from '../../../lib/middleware.js';

describe('middleware schemas', () => {
  describe('addWebcam schema', () => {
    it('validates valid webcam data', () => {
      const validData = {
        name: 'Test Webcam',
        url: 'https://example.com/webcam.jpg',
        refreshRate: 900,
      };

      const result = schemas.addWebcam.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('accepts optional refreshRate', () => {
      const validData = {
        name: 'Test Webcam',
        url: 'https://example.com/webcam.jpg',
      };

      const result = schemas.addWebcam.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('rejects empty name', () => {
      const invalidData = {
        name: '',
        url: 'https://example.com/webcam.jpg',
      };

      const result = schemas.addWebcam.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('rejects invalid URL', () => {
      const invalidData = {
        name: 'Test Webcam',
        url: 'not-a-valid-url',
      };

      const result = schemas.addWebcam.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('rejects name longer than 255 characters', () => {
      const invalidData = {
        name: 'a'.repeat(256),
        url: 'https://example.com/webcam.jpg',
      };

      const result = schemas.addWebcam.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('rejects URL longer than 2048 characters', () => {
      const invalidData = {
        name: 'Test',
        url: 'https://example.com/' + 'a'.repeat(2048),
      };

      const result = schemas.addWebcam.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('rejects refreshRate below minimum', () => {
      const invalidData = {
        name: 'Test Webcam',
        url: 'https://example.com/webcam.jpg',
        refreshRate: 30, // Below 60
      };

      const result = schemas.addWebcam.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('rejects refreshRate above maximum', () => {
      const invalidData = {
        name: 'Test Webcam',
        url: 'https://example.com/webcam.jpg',
        refreshRate: 90000, // Above 86400
      };

      const result = schemas.addWebcam.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('webcamId schema', () => {
    it('validates valid UUID', () => {
      const validId = '123e4567-e89b-12d3-a456-426614174000';
      const result = schemas.webcamId.safeParse(validId);
      expect(result.success).toBe(true);
    });

    it('accepts non-UUID string (supports CUID)', () => {
      const cuid = 'not-a-uuid';
      const result = schemas.webcamId.safeParse(cuid);
      expect(result.success).toBe(true);
    });

    it('rejects empty string', () => {
      const result = schemas.webcamId.safeParse('');
      expect(result.success).toBe(false);
    });
  });

  describe('pagination schema', () => {
    it('validates valid pagination params', () => {
      const validParams = {
        limit: '50',
        offset: '0',
      };

      const result = schemas.pagination.safeParse(validParams);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.limit).toBe(50);
        expect(result.data.offset).toBe(0);
      }
    });

    it('uses defaults when params are missing', () => {
      const result = schemas.pagination.safeParse({});
      expect(result.success).toBe(true);
    });

    it('rejects limit above 500', () => {
      const invalidParams = {
        limit: '501',
      };

      const result = schemas.pagination.safeParse(invalidParams);
      expect(result.success).toBe(false);
    });

    it('rejects negative offset', () => {
      const invalidParams = {
        offset: '-1',
      };

      const result = schemas.pagination.safeParse(invalidParams);
      expect(result.success).toBe(false);
    });

    it('rejects non-numeric limit', () => {
      const invalidParams = {
        limit: 'abc',
      };

      const result = schemas.pagination.safeParse(invalidParams);
      expect(result.success).toBe(false);
    });
  });
});
