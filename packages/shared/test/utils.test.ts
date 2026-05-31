import { describe, it, expect } from 'vitest';
import {
  parseDate,
  formatDate,
  isDateInRange,
  getDatesBetween,
  createDateRange,
  expandRule,
  filterEntries,
  detectConflicts,
  generateUUID,
  createUUID,
} from '../src/index';
import type {
  CalendarEntry,
  ConflictRule,
  Holiday,
  RecurringRule,
  UUID,
} from '../src/index';

// ---- Factories -------------------------------------------------------------

function makeEntry(overrides: Partial<CalendarEntry> = {}): CalendarEntry {
  return {
    id: generateUUID(),
    title: 'Test',
    description: '',
    startDate: '2025-06-15',
    endDate: '2025-06-15',
    type: 'event',
    groups: [],
    createdAt: 0,
    updatedAt: 0,
    status: 'active',
    ...overrides,
  };
}

function makeRule(pattern: string, startDate: string, endDate?: string): RecurringRule {
  return {
    id: generateUUID(),
    type: 'yearly',
    pattern,
    startDate,
    endDate,
    exceptions: [],
    frequency: 1,
    createdAt: 0,
    updatedAt: 0,
  };
}

// ---- Date utils ------------------------------------------------------------

describe('date utils', () => {
  it('parseDate/formatDate round-trip in UTC', () => {
    expect(formatDate(parseDate('2025-06-15'))).toBe('2025-06-15');
  });

  it('parseDate produces UTC midnight (no local drift)', () => {
    const d = parseDate('2025-01-01');
    expect(d.getUTCHours()).toBe(0);
    expect(d.getUTCFullYear()).toBe(2025);
    expect(d.getUTCMonth()).toBe(0);
    expect(d.getUTCDate()).toBe(1);
  });

  it('isDateInRange is inclusive of both ends', () => {
    const range = createDateRange('2025-06-01', '2025-06-30');
    expect(isDateInRange(parseDate('2025-06-01'), range)).toBe(true);
    expect(isDateInRange(parseDate('2025-06-30'), range)).toBe(true);
    expect(isDateInRange(parseDate('2025-05-31'), range)).toBe(false);
    expect(isDateInRange(parseDate('2025-07-01'), range)).toBe(false);
  });

  it('getDatesBetween enumerates each day inclusively', () => {
    const dates = getDatesBetween('2025-06-01', '2025-06-03').map(formatDate);
    expect(dates).toEqual(['2025-06-01', '2025-06-02', '2025-06-03']);
  });
});

// ---- generateUUID ----------------------------------------------------------

describe('generateUUID', () => {
  it('produces RFC-4122-shaped v4 ids', () => {
    const id = generateUUID();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });

  it('is unique across many calls', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => generateUUID()));
    expect(ids.size).toBe(1000);
  });
});

// ---- expandRule ------------------------------------------------------------

describe('expandRule', () => {
  it('expands DAILY across the range', () => {
    const rule = makeRule('FREQ=DAILY', '2025-06-01', '2025-06-04');
    expect(expandRule(rule, 2025)).toEqual([
      '2025-06-01',
      '2025-06-02',
      '2025-06-03',
      '2025-06-04',
    ]);
  });

  it('expands WEEKLY on a specific weekday', () => {
    // 2025-06-02 is a Monday.
    const rule = makeRule('FREQ=WEEKLY;BYDAY=MO', '2025-06-01', '2025-06-30');
    expect(expandRule(rule, 2025)).toEqual([
      '2025-06-02',
      '2025-06-09',
      '2025-06-16',
      '2025-06-23',
      '2025-06-30',
    ]);
  });

  // Regression for audit #11: multi-year YEARLY expansion previously collapsed
  // to only the target year. It must now yield one occurrence per year.
  it('expands YEARLY across multiple years (regression #11)', () => {
    const rule = makeRule('FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=1', '2020-01-01');
    const dates = expandRule(rule, 2023);
    expect(dates).toEqual([
      '2020-01-01',
      '2021-01-01',
      '2022-01-01',
      '2023-01-01',
    ]);
  });

  it('honours exceptions', () => {
    const rule = makeRule('FREQ=DAILY', '2025-06-01', '2025-06-03');
    rule.exceptions = ['2025-06-02'];
    expect(expandRule(rule, 2025)).toEqual(['2025-06-01', '2025-06-03']);
  });
});

// ---- filterEntries ---------------------------------------------------------

describe('filterEntries', () => {
  const g1 = generateUUID();
  const g2 = generateUUID();
  const entries: CalendarEntry[] = [
    makeEntry({ startDate: '2025-06-10', endDate: '2025-06-10', groups: [g1], type: 'event' }),
    makeEntry({ startDate: '2025-07-10', endDate: '2025-07-10', groups: [g2], type: 'holiday' }),
  ];

  it('filters by date range overlap', () => {
    const result = filterEntries(entries, {
      dateRange: createDateRange('2025-06-01', '2025-06-30'),
    });
    expect(result).toHaveLength(1);
    expect(result[0].startDate).toBe('2025-06-10');
  });

  it('filters by group', () => {
    const result = filterEntries(entries, { groups: [g2] });
    expect(result).toHaveLength(1);
    expect(result[0].groups).toContain(g2);
  });

  it('filters by type', () => {
    const result = filterEntries(entries, { types: ['holiday'] });
    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('holiday');
  });
});

// ---- detectConflicts -------------------------------------------------------

describe('detectConflicts', () => {
  const blockedGroup = generateUUID();

  function holidayRule(holidayId: UUID): ConflictRule {
    return {
      id: generateUUID(),
      name: 'No events on New Year',
      triggerType: 'holiday',
      condition: { holidayId },
      regions: ['DE'],
      blockedGroups: [blockedGroup],
      severity: 'hard',
      createdAt: 0,
      updatedAt: 0,
    };
  }

  const newYear: Holiday = {
    id: createUUID('holiday-newyear'),
    name: 'Neujahr',
    region: 'DE',
    type: 'fixed',
    pattern: 'FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=1',
    createdAt: 0,
    updatedAt: 0,
  };

  it('matches a dateRange trigger when the entry falls inside', () => {
    const rule: ConflictRule = {
      id: generateUUID(),
      name: 'Blackout',
      triggerType: 'dateRange',
      condition: { startDate: '2025-06-01', endDate: '2025-06-30' },
      regions: ['DE'],
      blockedGroups: [blockedGroup],
      severity: 'soft',
      createdAt: 0,
      updatedAt: 0,
    };
    const entry = makeEntry({ startDate: '2025-06-15', region: 'DE', groups: [blockedGroup] });
    expect(detectConflicts(entry, [rule]).conflicts).toHaveLength(1);
  });

  // Regression for audit #10: a holiday trigger must only match entries that
  // actually fall on the referenced holiday's date, not every entry.
  it('matches a holiday trigger ONLY on the holiday date (regression #10)', () => {
    const rule = holidayRule(newYear.id);

    const onHoliday = makeEntry({
      startDate: '2025-01-01',
      endDate: '2025-01-01',
      region: 'DE',
      groups: [blockedGroup],
    });
    const offHoliday = makeEntry({
      startDate: '2025-06-15',
      endDate: '2025-06-15',
      region: 'DE',
      groups: [blockedGroup],
    });

    expect(detectConflicts(onHoliday, [rule], [newYear]).conflicts).toHaveLength(1);
    expect(detectConflicts(offHoliday, [rule], [newYear]).conflicts).toHaveLength(0);
  });

  it('does not match when groups do not overlap', () => {
    const rule = holidayRule(newYear.id);
    const entry = makeEntry({
      startDate: '2025-01-01',
      endDate: '2025-01-01',
      region: 'DE',
      groups: [generateUUID()],
    });
    expect(detectConflicts(entry, [rule], [newYear]).conflicts).toHaveLength(0);
  });
});
