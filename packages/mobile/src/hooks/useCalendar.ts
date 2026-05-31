import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDatabase,
  CalendarEntry,
  ConflictRule,
  CreateEntryRequest,
  CreateGroupRequest,
  CreateHolidayRequest,
  CreateRuleRequest,
  FilterOptions,
  Group,
  Holiday,
  RecurringRule,
  UUID,
  detectConflicts,
  filterEntries,
  generateUUID,
} from '@vereinskalender/shared';
import { emptyDatabase, loadDatabase, saveDatabase } from '../storage/calendarStore';

/**
 * Async, AsyncStorage-backed calendar data layer for the Expo app.
 * Mirrors the (now removed) web `useCalendar` API, but mutators are async
 * because persistence is async on React Native.
 */
export function useCalendar() {
  const [db, setDb] = useState<CalendarDatabase>(() => emptyDatabase());
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setDb(await loadDatabase());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Apply a change to the database, persist it, and update state.
  const commit = useCallback(
    async (mutate: (current: CalendarDatabase) => CalendarDatabase) => {
      const next = mutate(db);
      await saveDatabase(next);
      setDb(next);
      return next;
    },
    [db]
  );

  // ---- Entries -------------------------------------------------------------

  const addEntry = useCallback(
    async (entry: CreateEntryRequest): Promise<CalendarEntry> => {
      const newEntry: CalendarEntry = {
        id: generateUUID(),
        ...entry,
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await commit((c) => ({ ...c, entries: [...c.entries, newEntry] }));
      return newEntry;
    },
    [commit]
  );

  const updateEntry = useCallback(
    async (entry: CalendarEntry) => {
      const updated = { ...entry, updatedAt: Date.now() };
      await commit((c) => ({
        ...c,
        entries: c.entries.map((e) => (e.id === entry.id ? updated : e)),
      }));
    },
    [commit]
  );

  const deleteEntry = useCallback(
    async (id: UUID) => {
      await commit((c) => ({ ...c, entries: c.entries.filter((e) => e.id !== id) }));
    },
    [commit]
  );

  // ---- Groups --------------------------------------------------------------

  const addGroup = useCallback(
    async (group: CreateGroupRequest): Promise<Group> => {
      const newGroup: Group = {
        id: generateUUID(),
        ...group,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await commit((c) => ({ ...c, groups: [...c.groups, newGroup] }));
      return newGroup;
    },
    [commit]
  );

  const updateGroup = useCallback(
    async (group: Group) => {
      const updated = { ...group, updatedAt: Date.now() };
      await commit((c) => ({
        ...c,
        groups: c.groups.map((g) => (g.id === group.id ? updated : g)),
      }));
    },
    [commit]
  );

  const deleteGroup = useCallback(
    async (id: UUID) => {
      await commit((c) => ({
        ...c,
        groups: c.groups.filter((g) => g.id !== id),
        entries: c.entries.map((e) => ({
          ...e,
          groups: e.groups.filter((g) => g !== id),
        })),
      }));
    },
    [commit]
  );

  // ---- Rules ---------------------------------------------------------------

  const addRule = useCallback(
    async (rule: CreateRuleRequest): Promise<RecurringRule> => {
      const newRule: RecurringRule = {
        id: generateUUID(),
        ...rule,
        exceptions: rule.exceptions ?? [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await commit((c) => ({ ...c, rules: [...c.rules, newRule] }));
      return newRule;
    },
    [commit]
  );

  // ---- Holidays ------------------------------------------------------------

  const addHoliday = useCallback(
    async (holiday: CreateHolidayRequest): Promise<Holiday> => {
      const newHoliday: Holiday = {
        id: generateUUID(),
        ...holiday,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await commit((c) => ({ ...c, holidays: [...c.holidays, newHoliday] }));
      return newHoliday;
    },
    [commit]
  );

  const deleteHoliday = useCallback(
    async (id: UUID) => {
      await commit((c) => ({ ...c, holidays: c.holidays.filter((h) => h.id !== id) }));
    },
    [commit]
  );

  // ---- Conflict rules ------------------------------------------------------

  const addConflictRule = useCallback(
    async (rule: ConflictRule): Promise<ConflictRule> => {
      await commit((c) => ({ ...c, conflicts: [...c.conflicts, rule] }));
      return rule;
    },
    [commit]
  );

  const deleteConflictRule = useCallback(
    async (id: UUID) => {
      await commit((c) => ({ ...c, conflicts: c.conflicts.filter((r) => r.id !== id) }));
    },
    [commit]
  );

  // ---- Derived helpers -----------------------------------------------------

  const filterCalendar = useCallback(
    (options: FilterOptions): CalendarEntry[] => filterEntries(db.entries, options),
    [db.entries]
  );

  const getGroupName = useCallback(
    (id: UUID): string => db.groups.find((g) => g.id === id)?.name ?? 'Unbekannt',
    [db.groups]
  );

  const getGroupColor = useCallback(
    (id: UUID): string => db.groups.find((g) => g.id === id)?.color ?? '#ccc',
    [db.groups]
  );

  const checkConflicts = useCallback(
    (entry: CalendarEntry) => {
      const relevant = db.conflicts.filter(
        (c) =>
          !entry.region || c.regions.includes(entry.region) || c.regions.length === 0
      );
      return detectConflicts(entry, relevant, db.holidays);
    },
    [db.conflicts, db.holidays]
  );

  return {
    loading,
    entries: db.entries,
    groups: db.groups,
    rules: db.rules,
    holidays: db.holidays,
    conflicts: db.conflicts,
    refresh,
    addEntry,
    updateEntry,
    deleteEntry,
    addGroup,
    updateGroup,
    deleteGroup,
    addRule,
    addHoliday,
    deleteHoliday,
    addConflictRule,
    deleteConflictRule,
    filterCalendar,
    getGroupName,
    getGroupColor,
    checkConflicts,
  };
}
