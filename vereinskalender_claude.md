# VereinsKalender - Schedule Management System

> **Workspace info:** See [`c:\skripte\private\general stuff\general_stuff_claude.md`](../../private/general\ stuff/general_stuff_claude.md) for language, git, versioning, and licensing conventions.

## Overview

Cross-platform schedule management system for organization groups with complex scheduling rules, regional restrictions, and multi-user collaboration.

**Platform:** Mobile (React Native + Expo SDK 56). The web PSA was **removed
2026-05-31** — the project is Expo-only going forward (still recoverable from
git history). The Node server remains Phase-3 scaffolding.
**Status:** Expo app is the product; shared logic is unit-tested.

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
npm run mobile:dev   # Expo dev server
npm run server:dev   # localhost:3000 (optional)
npm test             # shared unit tests
```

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

1. **Complex Scheduling Rules** - Unified pattern system for:
   - Last Tue-Fri in last week of summer break
   - First Tue in month (with holiday skip)
   - 3rd Thu in month every 2 months
   - First Sat after summer break
   - 2nd possible Tue/Thu in month
   - First Thu after another meeting
   - Closest date to a target
   - etc.

2. **Duration/Hours** - Add `startTime`, `endTime` to events; display in calendar

3. **Group Tags** - Allow multiple groups per event with tag-based filtering

4. **PDF Export** - Export calendar with group filtering

### Phase 3 Integration (Priority 2)

- [ ] Wire real-time server into the Expo app (port the WebSocket client)
- [ ] Integrate mobile SyncManager
- [ ] Add authentication & authorization
- [ ] Input validation on server
- [ ] Webhook payload formatting

## Audit Status

Latest audit: [`reports/2026-05-31_audit-report.md`](reports/2026-05-31_audit-report.md)
(supersedes the older root `AUDIT_REPORT.md`). Findings addressed in the
2026-05-31 fix pass:

| Finding | Status | Notes |
|---------|--------|-------|
| Stale `shared/dist` (holidays missing) (#1) | ✅ Fixed | Rebuilt dist; fixed `holidays.ts` `easterOffset` type error. Always run `npm run shared:build` after editing `packages/shared/src`. |
| Recurrence save broken in App.tsx (#3) | ✅ Fixed | Maps form data to `CreateRuleRequest`, links `ruleId` back to the entry. |
| 71 web TypeScript errors (#4) | ✅ Fixed | 0 errors. Added `type-check` to web; web + server type-check clean. |
| Server endpoints unauth/SSRF (#5) | ✅ Fixed | API-key auth, rate limiting, SSRF webhook-URL validation, cron validation (`packages/server/src/security.ts`). |
| Webhook signature not HMAC (#6) | ✅ Fixed | HMAC-SHA256 with `WEBHOOK_SECRET` env secret. |
| Holiday conflict trigger hardcoded `true` (#10) | ✅ Fixed | Resolves the referenced holiday's dates; `detectConflicts` takes a `holidays` arg. |
| `expandRule` YEARLY year bug (#11) | ✅ Fixed | Uses `current.getUTCFullYear()` for the candidate year. |
| CalendarView timezone shift (#8) | ✅ Fixed | Parses ISO dates as local midnight. |
| `storage.saveToStorage` no error handling (#13) | ✅ Fixed | Catches quota/serialization errors and surfaces them. |
| Workspaces missing server (#9) | ✅ Fixed | `server` joined the workspace; **mobile excluded** (Expo/RN peer-dep conflict with hoisting — install via `npm --prefix packages/mobile install --legacy-peer-deps`). |

**Still needs manual decision:**

- **Dead code (#7):** `Dashboard`, `Analytics`, `RuleBuilder`, `GermanHolidayConfig`,
  `CollaborationIndicators`, and the `realtime.ts` client are not wired into `App.tsx`.
  Decide per-feature: integrate or remove. (Type errors in them are cleaned up so the
  type-check gate passes, but they remain disconnected.)
- **Mobile package:** excluded from the npm workspace; its type-check has pre-existing
  errors and needs its own install before it will pass.
- **Tests:** none exist yet.
- **`FEATURES_REQUIRED.md`** added at the project root (#2) — keep it current.

## Data Model

See VereinsKalender_PLANUNG.md for full schema. Core entities:

- **CalendarEntry** - Event with date range, groups, rules, status
- **Group** - Named group with colors, members, visibility
- **RecurringRule** - RRULE pattern with frequency, exceptions
- **Holiday** - Regional, with patterns and custom overrides
- **ConflictRule** - Trigger (holiday, date range, custom), block groups, severity

## Development Notes

- TypeScript strict mode enabled
- No tests yet (audit noted none exist)
- localStorage max ~5-10MB (fine for demo, needs DB for production)
- Single-file web build: `npm run web:build` → `dist/index.html` (1.03 MB)
- Mobile: test with Expo Go or build for App Store/Play Store

## Commands

```bash
npm run mobile:dev        # Expo dev server
npm run server:dev        # Server (optional, scaffolding)
npm run shared:build      # Build shared package -> dist
npm run type-check        # server + mobile TypeScript
npm test                  # shared unit tests (vitest)
npm run build:all         # shared + server
```

## Next Steps

1. ✅ Delete redundant docs (DONE)
2. ⏳ Implement complex scheduling rules
3. ⏳ Add duration/hours to events
4. ⏳ Add group tags for multi-group events
5. ⏳ Implement PDF export
6. ⏳ Fix critical audit issues

---

See AUDIT_REPORT.md for code quality issues and VereinsKalender_PLANUNG.md for full feature specifications.
