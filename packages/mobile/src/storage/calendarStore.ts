import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CalendarDatabase } from '@vereinskalender/shared';

// Single AsyncStorage key holding the whole calendar database. Kept as
// 'calendarData' for continuity with the existing mobile screens.
export const STORAGE_KEY = 'calendarData';

export function emptyDatabase(): CalendarDatabase {
  return {
    entries: [],
    groups: [],
    rules: [],
    holidays: [],
    conflicts: [],
    lastUpdated: Date.now(),
  };
}

/**
 * Load the calendar database from AsyncStorage, tolerating partial/legacy
 * shapes (older screens wrote objects without every collection).
 */
export async function loadDatabase(): Promise<CalendarDatabase> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return emptyDatabase();
    }
    const parsed = JSON.parse(raw) as Partial<CalendarDatabase>;
    return {
      entries: parsed.entries ?? [],
      groups: parsed.groups ?? [],
      rules: parsed.rules ?? [],
      holidays: parsed.holidays ?? [],
      conflicts: parsed.conflicts ?? [],
      lastUpdated: parsed.lastUpdated ?? Date.now(),
    };
  } catch (error) {
    console.error('Failed to load calendar database:', error);
    return emptyDatabase();
  }
}

/**
 * Persist the calendar database. Throws on failure so callers/UI can react
 * instead of silently losing the user's action.
 */
export async function saveDatabase(db: CalendarDatabase): Promise<void> {
  const next: CalendarDatabase = { ...db, lastUpdated: Date.now() };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}
