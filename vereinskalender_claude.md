# vereinskalender_claude.md — VereinsKalender

> **Workspace conventions (authoritative):** [`c:\skripte\private\general stuff\general_stuff_claude.md`](../../private/general%20stuff/general_stuff_claude.md)
> — language, git, versioning, the **pinned Expo SDK 54 dependency baseline**, and
> Metro start rules. This is the canonical project doc (named `{project}_claude.md`
> per the workspace naming convention); `CLAUDE.md` is just a pointer to this file.

## Overview

Schedule management system for organization groups with complex scheduling
rules, regional restrictions, and (planned) multi-user collaboration.

**Platform:** Mobile (React Native + Expo **SDK 54**). The web PSA was **removed
2026-05-31** — the project is Expo-only going forward (recoverable from git
history). The Node server remains Phase-3 scaffolding.
**Status:** Expo app is the product; shared logic is unit-tested (vitest).

## Project Structure

```
packages/
├── shared/       # Types, utilities, algorithms (unit-tested with vitest)
├── mobile/       # React Native + Expo app (the product)
└── server/       # WebSocket + webhooks (Phase-3 scaffolding)
```

> `mobile` is intentionally **not** an npm workspace: its Expo/RN peer deps
> conflict with root hoisting. Install it separately with
> `npm --prefix packages/mobile install --legacy-peer-deps`.

## Project Directory

| File/Folder | Purpose |
|---|---|
| `packages/shared/src/index.ts` | Barrel export (types + utils + holidays) |
| `packages/shared/src/types.ts` | Core data models (CalendarEntry, Group, RecurringRule, Holiday, ConflictRule, requests) |
| `packages/shared/src/utils.ts` | Date utils, RRULE/SMART `expandRule`, `filterEntries`, `detectConflicts`, `generateUUID` |
| `packages/shared/src/holidays.ts` | German holidays config, Easter calc, `getGermanHolidayDate`, region helpers |
| `packages/shared/test/` | vitest suites (utils + holidays, incl. #10/#11 regressions) |
| `packages/mobile/index.js` | Expo entry — `registerRootComponent(App)` |
| `packages/mobile/src/App.tsx` | Navigation shell (bottom tabs + nested stacks) |
| `packages/mobile/src/hooks/useCalendar.ts` | Async AsyncStorage-backed data layer (entries/groups/rules/holidays/conflicts + CRUD) |
| `packages/mobile/src/hooks/useLocalStorage.ts` | Low-level AsyncStorage get/set wrapper |
| `packages/mobile/src/storage/calendarStore.ts` | Load/save the CalendarDatabase to AsyncStorage |
| `packages/mobile/src/screens/DashboardScreen.tsx` | Übersicht: stats, upcoming, analytics (ported from web) |
| `packages/mobile/src/screens/CalendarScreen.tsx` | Per-month event list |
| `packages/mobile/src/screens/EventDetailScreen.tsx` | Create/edit/delete event |
| `packages/mobile/src/screens/GroupsScreen.tsx` | Group management |
| `packages/mobile/src/screens/GermanHolidaysScreen.tsx` | German regional holidays → add to calendar (ported) |
| `packages/mobile/src/screens/RuleBuilderScreen.tsx` | Smart nth-weekday recurrence builder (ported) |
| `packages/mobile/src/screens/SettingsScreen.tsx` | Settings + link to RuleBuilder |
| `packages/mobile/src/sync/SyncManager.ts` | Sync scaffolding (placeholder) |
| `packages/mobile/src/notifications/NotificationManager.ts` | expo-notifications wrapper |
| `packages/server/src/index.ts` | Express + WS entry; webhook/job endpoints (auth, rate limit) |
| `packages/server/src/security.ts` | API-key auth, rate limiting, SSRF webhook-URL validation |
| `packages/server/src/{realtime,webhooks,jobs}/` | Realtime server, webhook manager, job scheduler |

## Stack & dependency baseline

Pinned to the workspace **Expo SDK 54** baseline (see
[`general_stuff_claude.md` § Pinned Dependency Baseline](../../private/general%20stuff/general_stuff_claude.md)
and `arbeitszeitplaner-versions.md`). Stay on SDK 54 until Expo Go supports SDK 56.

- `expo` ~54.0.0 · `react` 19.1.0 · `react-native` 0.81.5
- `@react-navigation/*` ^7.0.0 · `react-native-safe-area-context` ~5.6.0 · `react-native-screens` ~4.16.0
- `react-native-gesture-handler` ~2.28.0 · `@react-native-async-storage/async-storage` 2.2.0 · `expo-notifications` ~0.32.x
- Storage: AsyncStorage via the `useCalendar` data layer
- Server: Express.js, WebSockets, node-cron (scaffolding)

## Quick Start

```bash
npm install                                              # shared + server (workspaces)
npm --prefix packages/mobile install --legacy-peer-deps  # mobile (separate; SDK 54)
npm run mobile:dev   # Expo dev server (port 8083)
npm run server:dev   # localhost:3000 (optional)
npm test             # shared unit tests
```

## Development Ports

| Service | Port | Command | Status |
|---|---|---|---|
| Expo Metro | **8083** | `npm run mobile:dev` (root) or `cd packages/mobile && npm start` | Active |
| Server (Express) | 3000 | `npm run server:dev` | Scaffolding |

> Project Expo ports: Arbeitszeitplaner 8081, TKD-Coach 8082, **VereinsKalender 8083**.
> The `mobile` `start` script pins `--port 8083 --clear`, kills any stale listener
> first (`kill-port`), and bakes the SDK-54 Node type-stripping workaround
> (`NODE_OPTIONS=--no-experimental-strip-types` via `cross-env`) — mandatory per
> the workspace Metro start rules.

### Connecting from a physical device (Expo Go SDK 54)

Use the **full machine IP** and the `exp://` protocol — never `localhost`:

```
exp://YOUR_MACHINE_IP:8083      # e.g. exp://10.11.100.239:8083
```

Find the IP with `ipconfig` (Windows). The phone must be on the same network.

## Current Features (Expo app)

Screens, all backed by the async `useCalendar` data layer (AsyncStorage):

✅ **Übersicht (Dashboard)** — quick stats, upcoming events, events-by-type, top groups, monthly timeline (ported from web Dashboard + Analytics)  
✅ **Kalender** — per-month event list; create / edit / delete events  
✅ **Gruppen** — create, manage, assign colors and members  
✅ **Feiertage** — German regional holidays (all 16 Länder + Bund) with computed dates; add to calendar  
✅ **Wiederholungsregeln** — smart nth-weekday-in-months builder with live date preview (Settings → Planung)  
✅ **Conflict detection** — holiday/dateRange triggers in shared logic  

Not yet ported from web: ICS/CSV/PDF export, month-grid calendar view, realtime client.

## Planned Work

1. **Complex Scheduling Rules** — unified pattern system (last Tue-Fri of summer
   break, first Tue in month with holiday skip, 3rd Thu every 2 months, etc.)
2. **Duration/Hours** — add `startTime`/`endTime` to events; display in calendar
3. **Group Tags** — multiple groups per event with tag-based filtering
4. **Export** — re-port ICS/CSV (and PDF) to the Expo app

### Phase 3 (Priority 2)

- [ ] Wire real-time server into the Expo app (port the WebSocket client)
- [ ] Integrate mobile SyncManager · auth · server input validation · webhook payloads

## Audit Status

Latest audit: [`reports/2026-05-31_audit-report.md`](reports/2026-05-31_audit-report.md)
(supersedes the old root `AUDIT_REPORT.md`). All 14 findings from the 2026-05-31
pass were addressed (stale shared dist #1, recurrence save #3, type errors #4,
server auth/SSRF #5, webhook HMAC #6, holiday-conflict resolution #10, YEARLY
expansion #11, timezone #8, storage error handling #13, workspaces #9). Regression
tests cover #10 and #11.

Web→Expo migration (2026-05-31): Dashboard, Analytics, GermanHolidayConfig and
RuleBuilder ported to Expo screens; `packages/web` deleted. The realtime client
was **not** ported (server-dependent; mobile has a `SyncManager` placeholder).

## Data Model

See [`VereinsKalender_PLANUNG.md`](VereinsKalender_PLANUNG.md) for the full schema. Core entities:

- **CalendarEntry** — event with date range, groups, rules, status
- **Group** — named group with colors, members, visibility
- **RecurringRule** — RRULE / SMART pattern with frequency, exceptions
- **Holiday** — regional, with patterns and custom overrides
- **ConflictRule** — trigger (holiday, date range, custom), blocked groups, severity

## Development Notes

- TypeScript strict mode across packages; shared logic unit-tested (`npm test`).
- Mobile persists to **AsyncStorage** via `useCalendar` / `calendarStore`.
- After editing `packages/shared/src`, rebuild: `npm run shared:build`
  (consumers import the built `dist`).
- Mobile dependency versions are governed by the workspace SDK-54 baseline — do
  **not** bump Expo/RN independently; update `arbeitszeitplaner-versions.md` first.

## Commands

```bash
npm run mobile:dev        # Expo dev server (port 8083, kills stale port first)
npm run server:dev        # Server (optional, scaffolding)
npm run shared:build      # Build shared package -> dist
npm run type-check        # server + mobile TypeScript
npm test                  # shared unit tests (vitest)
npm run build:all         # shared + server
```

*Last updated: 2026-05-31*
