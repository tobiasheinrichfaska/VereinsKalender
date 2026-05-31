import { describe, it, expect } from 'vitest';
import {
  calculateEasterDate,
  getEasterDependentHolidays,
  getHolidaysForRegion,
  holidayConfigToHoliday,
  formatDate,
} from '../src/index';

describe('calculateEasterDate', () => {
  // Known Easter Sundays (Gregorian).
  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
  ])('computes Easter Sunday for %i', (year, expected) => {
    expect(formatDate(calculateEasterDate(year))).toBe(expected);
  });
});

describe('getEasterDependentHolidays', () => {
  it('derives Good Friday (-2) and Easter Monday (+1) from Easter', () => {
    const h = getEasterDependentHolidays(2025);
    expect(formatDate(h.goodFriday)).toBe('2025-04-18');
    expect(formatDate(h.easterSunday)).toBe('2025-04-20');
    expect(formatDate(h.easterMonday)).toBe('2025-04-21');
  });

  it('derives Ascension (+39) and Whit Monday (+50)', () => {
    const h = getEasterDependentHolidays(2025);
    expect(formatDate(h.ascensionDay)).toBe('2025-05-29');
    expect(formatDate(h.whitMonday)).toBe('2025-06-09');
  });
});

describe('getHolidaysForRegion', () => {
  it('returns nationwide holidays for any region', () => {
    const ids = getHolidaysForRegion('DE').map((h) => h.id);
    expect(ids).toContain('neujahrstag');
  });

  it('includes region-specific holidays only for applicable regions', () => {
    // Allerheiligen applies to BY but not BE.
    expect(getHolidaysForRegion('BY').map((h) => h.id)).toContain('allerheiligen');
    expect(getHolidaysForRegion('BE').map((h) => h.id)).not.toContain('allerheiligen');
  });

  it('filters out everything for an unknown region', () => {
    expect(getHolidaysForRegion('XX')).toHaveLength(0);
  });
});

describe('holidayConfigToHoliday', () => {
  it('maps a fixed config to a fixed Holiday with region + pattern', () => {
    const config = getHolidaysForRegion('DE').find((h) => h.id === 'neujahrstag')!;
    const holiday = holidayConfigToHoliday(config, 'DE');
    expect(holiday.region).toBe('DE');
    expect(holiday.type).toBe('fixed');
    expect(holiday.pattern).toBe(config.pattern);
    expect(holiday.name).toBe(config.nameDE);
  });

  it('maps a region-specific config to a regional Holiday', () => {
    const config = getHolidaysForRegion('BY').find((h) => h.id === 'allerheiligen')!;
    const holiday = holidayConfigToHoliday(config, 'BY');
    expect(holiday.type).toBe('regional');
  });
});
