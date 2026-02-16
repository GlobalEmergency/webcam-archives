import { describe, it, expect } from 'vitest';
import { parseDateFromText } from '../infrastructure/GoogleVisionDateTimeDetector.js';

describe('parseDateFromText', () => {
  it('parses ISO date format (YYYY-MM-DD HH:MM:SS)', () => {
    const result = parseDateFromText('2024-01-15 14:30:45');
    expect(result).not.toBeNull();
    const date = new Date(result!);
    expect(date.getUTCFullYear()).toBe(2024);
    expect(date.getUTCMonth()).toBe(0);
    expect(date.getUTCDate()).toBe(15);
    expect(date.getUTCHours()).toBe(14);
    expect(date.getUTCMinutes()).toBe(30);
    expect(date.getUTCSeconds()).toBe(45);
  });

  it('parses European date format (DD/MM/YYYY)', () => {
    const result = parseDateFromText('15/01/2024 14:30:45');
    expect(result).not.toBeNull();
    const date = new Date(result!);
    expect(date.getUTCFullYear()).toBe(2024);
    expect(date.getUTCMonth()).toBe(0);
    expect(date.getUTCDate()).toBe(15);
  });

  it('handles 2-digit years by assuming 20xx', () => {
    const result = parseDateFromText('15/01/24 14:30');
    expect(result).not.toBeNull();
    const date = new Date(result!);
    expect(date.getUTCFullYear()).toBe(2024);
  });

  it('parses date without seconds', () => {
    const result = parseDateFromText('2024-01-15 14:30');
    expect(result).not.toBeNull();
    const date = new Date(result!);
    expect(date.getUTCHours()).toBe(14);
    expect(date.getUTCMinutes()).toBe(30);
    expect(date.getUTCSeconds()).toBe(0);
  });

  it('parses date with different separators', () => {
    expect(parseDateFromText('2024-01-15')).not.toBeNull();
    expect(parseDateFromText('2024/01/15')).not.toBeNull();
    expect(parseDateFromText('2024.01.15')).not.toBeNull();
  });

  it('handles dates with surrounding text', () => {
    const result = parseDateFromText('Captured on 2024-01-15 at 14:30:00 UTC');
    expect(result).not.toBeNull();
    const date = new Date(result!);
    expect(date.getUTCFullYear()).toBe(2024);
  });

  it('returns null for invalid date text', () => {
    expect(parseDateFromText('not a valid date')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseDateFromText('')).toBeNull();
  });

  it('returns null for null-ish input', () => {
    expect(parseDateFromText(null as unknown as string)).toBeNull();
  });

  it('respects timezone parameter', () => {
    // "14:30 in Madrid" = 13:30 UTC (in winter, CET = UTC+1)
    const result = parseDateFromText('2024-01-15 14:30:00', 'Europe/Madrid');
    expect(result).not.toBeNull();
    const date = new Date(result!);
    expect(date.getUTCHours()).toBe(13); // Madrid is UTC+1 in January
  });
});
