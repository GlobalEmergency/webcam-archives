import { describe, it, expect } from 'vitest';
import { parseDateFromText } from '../../../lib/imageProcessor.js';

describe('imageProcessor', () => {
  describe('parseDateFromText', () => {
    it('parses ISO date format (YYYY-MM-DD)', () => {
      const text = '2024-01-15 14:30:45';
      const result = parseDateFromText(text);

      expect(result).toBeInstanceOf(Date);
      expect(result?.getUTCFullYear()).toBe(2024);
      expect(result?.getUTCMonth()).toBe(0); // January (0-indexed)
      expect(result?.getUTCDate()).toBe(15);
    });

    it('parses European date format (DD/MM/YYYY)', () => {
      const text = '15/01/2024 14:30:45';
      const result = parseDateFromText(text);

      expect(result).toBeInstanceOf(Date);
      expect(result?.getUTCFullYear()).toBe(2024);
      expect(result?.getUTCMonth()).toBe(0);
      expect(result?.getUTCDate()).toBe(15);
    });

    it('parses date with time', () => {
      const text = '2024-01-15 14:30:45';
      const result = parseDateFromText(text);

      expect(result?.getUTCHours()).toBe(14);
      expect(result?.getUTCMinutes()).toBe(30);
      expect(result?.getUTCSeconds()).toBe(45);
    });

    it('parses date without seconds', () => {
      const text = '2024-01-15 14:30';
      const result = parseDateFromText(text);

      expect(result?.getUTCHours()).toBe(14);
      expect(result?.getUTCMinutes()).toBe(30);
      expect(result?.getUTCSeconds()).toBe(0);
    });

    it('handles 2-digit years by assuming 20xx', () => {
      const text = '15/01/24 14:30';
      const result = parseDateFromText(text);

      expect(result?.getUTCFullYear()).toBe(2024);
    });

    it('returns null for invalid date text', () => {
      const text = 'not a valid date';
      const result = parseDateFromText(text);

      expect(result).toBeNull();
    });

    it('returns null for empty string', () => {
      const result = parseDateFromText('');

      expect(result).toBeNull();
    });

    it('returns null for null input', () => {
      const result = parseDateFromText(null as any);

      expect(result).toBeNull();
    });

    it('parses date with different separators', () => {
      const text1 = '2024-01-15';
      const text2 = '2024/01/15';
      const text3 = '2024.01.15';

      expect(parseDateFromText(text1)).toBeInstanceOf(Date);
      expect(parseDateFromText(text2)).toBeInstanceOf(Date);
      expect(parseDateFromText(text3)).toBeInstanceOf(Date);
    });

    it('handles dates with surrounding text', () => {
      const text = 'Captured on 2024-01-15 at 14:30:00 UTC';
      const result = parseDateFromText(text);

      expect(result).toBeInstanceOf(Date);
      expect(result?.getUTCFullYear()).toBe(2024);
      expect(result?.getUTCMonth()).toBe(0);
      expect(result?.getUTCDate()).toBe(15);
    });
  });
});
