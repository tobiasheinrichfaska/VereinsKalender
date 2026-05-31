# FEATURES_REQUIRED.md — VereinsKalender

> Critical user paths that **must work** in the Expo app. Audits and integration
> checks validate against this list. Update it when a flow is added, removed, or
> changes shape.

Scope: the **Expo / React Native** app (`packages/mobile`), backed by
AsyncStorage via the `useCalendar` data layer. The web PSA was removed
(2026-05-31) — the project is Expo-only going forward. The `server` package
remains Phase-3 scaffolding and is not covered here.

## Must-work flows

| # | Flow | Where | Expected result |
|---|------|-------|-----------------|
| 1 | **Create event** | Kalender tab → "+" → fill title + dates → Speichern | Entry persists to AsyncStorage and appears under its month in the calendar list. |
| 2 | **Edit / delete event** | Kalender → tap an event → edit fields or Löschen | Changes persist; deleted events disappear. |
| 3 | **Manage groups** | Gruppen tab → add / edit / delete | Groups persist; deleting a group removes its id from existing entries. |
| 4 | **Dashboard overview** | Übersicht tab | Shows quick stats, upcoming events, events-by-type, top groups, and the monthly timeline derived from stored data; refreshes on focus. |
| 5 | **Add German holidays** | Feiertage tab → pick a region → tap a holiday / "Alle übernehmen" | Selected holidays persist into the calendar's holidays with correct computed dates (incl. Easter-relative and Buß- und Bettag). |
| 6 | **Build a recurrence rule** | Einstellungen → Planung → "Wiederholungsregeln erstellen" | Configure nth-weekday-in-months (+ skip holidays); live preview of the year's dates; saving persists a RecurringRule. |
| 7 | **Persistence across restart** | Relaunch the app | Entries, groups, holidays, and rules are restored from AsyncStorage. |
| 8 | **Conflict detection** | (logic) `useCalendar.checkConflicts` | Holiday-trigger conflict rules only match entries that fall on the referenced holiday's date(s). |

## Known non-goals (current state)

- Multi-user / real-time sync. The `server` package and the mobile `SyncManager`
  are scaffolding; the web realtime client was **not** ported (no live backend).
- Authentication / authorization.
- A full month-grid calendar view (the calendar is currently a per-month list).
- ICS/CSV/PDF export (was web-only; not yet ported to Expo).

## Validation

- Shared logic is unit-tested: `npm test` (vitest, in `packages/shared`).
- Type-check the app + server: `npm run type-check`.
- Mobile installs independently (Expo/RN peer deps):
  `npm --prefix packages/mobile install --legacy-peer-deps`.
- Rebuild shared after any change under `packages/shared/src`
  (`npm run shared:build`) — consumers import the built `dist`.
