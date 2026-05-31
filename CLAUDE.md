# CLAUDE.md — VereinsKalender

> **Workspace info:** See [`c:\skripte\private\general stuff\CLAUDE.md`](../../private/general%20stuff/CLAUDE.md) for language, git, versioning, and licensing conventions.
>
> This is the **canonical** project doc (modern Anthropic `CLAUDE.md` convention).
> The old [`vereinskalender_claude.md`](vereinskalender_claude.md) is a stub kept
> only so the workspace project-table index keeps resolving.

## Overview

Schedule management system for organization groups with complex scheduling
rules, regional restrictions, and (planned) multi-user collaboration.

**Platform:** Mobile (React Native + Expo SDK 56). The web PSA was **removed
2026-05-31** — the project is Expo-only going forward (still recoverable from
git history). The Node server remains Phase-3 scaffolding.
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

## Stack

- **Mobile:** React Native 0.81, Expo SDK 56, React Navigation
- **Server:** Express.js, WebSockets, node-cron (scaffolding)
- **Storage:** AsyncStorage via the `useCalendar` data layer
- **Shared:** TypeScript types + date/RRULE/holiday/conflict logic

## Quick Start

```bash
npm install                                              # shared + server (workspaces)
npm --prefix packages/mobile install --legacy-peer-deps  # mobile (separate)
npm run mobile:dev   # Expo dev server (port 8083)
npm run server:dev   # localhost:3000 (optional)
npm test             # shared unit tests
```

## Development Ports

| Service | Port | Command | Status |
|---|---|---|---|
| Expo Metro | **8083** | `npm run mobile:dev` (root) or `cd packages/mobile && npm start` | Active |
| Server (Express) | 3000 | `npm run server:dev` | Scaffolding |

> Project Expo ports are standardized: Arbeitszeitplaner 8081, TKD-Coach 8082,
> **VereinsKalender 8083**. The `mobile` `start` script pins `--port 8083`, kills
> any stale listener first (`kill-port`), and bakes the Node-24 type-stripping
> workaround (`NODE_OPTIONS=--no-experimental-strip-types` via `cross-env`).

### Connecting from a physical device (Expo Go)

Always use the **full machine IP** and the `exp://` protocol — never `localhost`:

```
exp://YOUR_MACHINE_IP:8083      # e.g. exp://192.168.1.100:8083
```

Find the IP with `ipconfig` (Windows). The phone must be on the same network.

## Current Features (Expo app)

Screens, all backed by the async `useCalendar` data layer (AsyncStorage):

✅ **Übersicht (Dashboard)** - Quick stats, upcoming events, events-by-type, top groups, monthly timeline (ported from web Dashboard + Analytics)  
✅ **Kalender** - Per-month event list; create / edit / delete events  
✅ **Gruppen** - Create, manage, assign colors and members  
✅ **Feiertage** - German regional holidays (all 16 Länder + Bund) with computed dates; add to calendar  
✅ **Wiederholungsregeln** - Smart nth-weekday-in-months builder with live date preview (Settings → Planung)  
✅ **Conflict detection** - holiday/dateRange triggers in shared logic  

Not yet ported from web: ICS/CSV/PDF export, month-grid calendar view, realtime client.

## Planned Work

### Immediate (Priority 1)

1. **Complex Scheduling Rules** — unified pattern system (last Tue-Fri of summer
   break, first Tue in month with holiday skip, 3rd Thu every 2 months, etc.)
2. **Duration/Hours** — add `startTime`/`endTime` to events; display in calendar
3. **Group Tags** — multiple groups per event with tag-based filtering
4. **Export** — re-port ICS/CSV (and PDF) to the Expo app

### Phase 3 Integration (Priority 2)

- [ ] Wire real-time server into the Expo app (port the WebSocket client)
- [ ] Integrate mobile SyncManager
- [ ] Add authentication & authorization
- [ ] Input validation on server
- [ ] Webhook payload formatting

## Audit Status

Latest audit: [`reports/2026-05-31_audit-report.md`](reports/2026-05-31_audit-report.md)
(supersedes the older root `AUDIT_REPORT.md`). All 14 findings from the 2026-05-31
pass were addressed:

| Finding | Status | Notes |
|---------|--------|-------|
| Stale `shared/dist` (holidays missing) (#1) | ✅ Fixed | Rebuilt dist; fixed `holidays.ts` `easterOffset` type error. Always run `npm run shared:build` after editing `packages/shared/src`. |
| Recurrence save broken (#3) | ✅ Fixed | Was web App.tsx; logic carried into the Expo RuleBuilder + useCalendar. |
| 71 web TypeScript errors (#4) | ✅ Fixed | 0 errors before web removal; server + mobile type-check clean. |
| Server endpoints unauth/SSRF (#5) | ✅ Fixed | API-key auth, rate limiting, SSRF webhook-URL validation, cron validation (`packages/server/src/security.ts`). |
| Webhook signature not HMAC (#6) | ✅ Fixed | HMAC-SHA256 with `WEBHOOK_SECRET` env secret. |
| Holiday conflict trigger hardcoded `true` (#10) | ✅ Fixed | Resolves the holiday's dates; `detectConflicts` takes a `holidays` arg. |
| `expandRule` YEARLY year bug (#11) | ✅ Fixed | Uses `current.getUTCFullYear()` for the candidate year. |
| CalendarView timezone shift (#8) | ✅ Fixed | (web) parsed ISO dates as local midnight before removal. |
| `storage.saveToStorage` no error handling (#13) | ✅ Fixed | Catches quota/serialization errors; mirrored in mobile `calendarStore`. |
| Workspaces missing server (#9) | ✅ Fixed | `server` joined the workspace; mobile excluded (peer-dep conflict). |

Web→Expo migration (2026-05-31): Dashboard, Analytics, GermanHolidayConfig and
RuleBuilder ported to Expo screens; `packages/web` deleted. The realtime client
was **not** ported (server-dependent; mobile has a `SyncManager` placeholder).

## Data Model

See [`VereinsKalender_PLANUNG.md`](VereinsKalender_PLANUNG.md) for the full schema. Core entities:

- **CalendarEntry** - Event with date range, groups, rules, status
- **Group** - Named group with colors, members, visibility
- **RecurringRule** - RRULE / SMART pattern with frequency, exceptions
- **Holiday** - Regional, with patterns and custom overrides
- **ConflictRule** - Trigger (holiday, date range, custom), blocked groups, severity

## Development Notes

- TypeScript strict mode enabled across packages.
- Shared logic is unit-tested with vitest (`npm test`); regression tests cover
  the holiday-conflict (#10) and YEARLY-expansion (#11) fixes.
- Mobile persists to **AsyncStorage** via `useCalendar` / `calendarStore`.
- After editing `packages/shared/src`, rebuild: `npm run shared:build`
  (consumers import the built `dist`).
- Mobile: test with Expo Go (SDK 56) or build for the App/Play Store.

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
