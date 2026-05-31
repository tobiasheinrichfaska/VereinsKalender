# VereinsKalender — Comprehensive Audit Report

**Date:** 2026-05-31
**Auditor:** Claude (Opus) via `/audit` skill
**Scope:** `c:\skripte\public\VereinsKalender` (packages: shared, web, mobile, server)

---

## Pre-flight Check Results

| Check | Result | Notes |
|-------|--------|-------|
| `FEATURES_REQUIRED.md` present | **FAIL** | Not found at root or `/docs`. Cannot validate critical user paths. |
| Web build (`vite build`) | **PASS** | Builds 1.08 MB single-file bundle in ~5.7s (1429 modules). esbuild does not type-check. |
| Web type-check (`tsc --noEmit`) | **FAIL** | **71 errors.** Strict mode is effectively unenforced; build does not gate on types. |
| `npm run type-check` (root) | **FAIL** | Script calls `-w packages/web/mobile/server type-check`, but none define that script. |
| Lint | **N/A** | No lint config / script present in any package. |
| Tests | **N/A** | No test suite exists (confirmed; CLAUDE.md acknowledges this). |
| Shared `dist` freshness | **FAIL** | `dist` is stale — missing the entire `holidays` module (see Critical #1). |

---

## Findings

| # | Category | Severity | Finding | Location | Suggestion |
|---|----------|----------|---------|----------|------------|
| 1 | Runtime / Build | **Critical** | `shared/dist` is stale: `index.d.ts`/`index.js` re-export only `types` + `utils`, NOT `holidays`. Source `index.ts` exports all three. Every consumer importing `GERMAN_HOLIDAYS`, `getHolidaysForRegion`, `RegionCode`, `calculateEasterDate`, `GermanHolidayConfig`, etc. resolves to nothing. | `packages/shared/dist/index.d.ts`, `packages/shared/src/index.ts:3` | Run `npm run shared:build` to regenerate dist; add a prebuild/CI step so dist can never drift from src. |
| 2 | Features | **Critical** | No `FEATURES_REQUIRED.md` — critical user paths are undefined, so integration cannot be validated. | project root | Create `FEATURES_REQUIRED.md` listing must-work flows (create event, assign group, filter, export ICS/CSV, manage holidays/conflicts). |
| 3 | Code Quality / Logic | **High** | `handleCreateEvent` calls `calendar.addRule({ name, rrule, startDate, endDate, createdAt })`, but `CreateRuleRequest` expects `{ type, pattern, frequency, ... }`. `name`/`rrule` are silently dropped; `type`/`pattern`/`frequency` are undefined. Recurring events are created with a malformed rule and never linked back to the entry (`ruleId` never set). Recurrence UI is effectively dead. | `packages/web/src/App.tsx:48-58` | Map form data to `CreateRuleRequest` shape (`pattern: data.recurrencePattern`, `type`, `frequency: 1`), capture returned `rule.id`, then `updateEntry` to set `ruleId`. |
| 4 | Code Quality | **High** | 71 TypeScript errors under strict mode, including real type mismatches: `FilterSidebar` assigns `string[]` to `UUID[]`; `Dashboard` imports non-existent `UserPresence` from shared; `GermanHolidayConfig` name collision (imported type shadowed by component const) + many implicit-`any`. | `tsc --noEmit` output; `FilterSidebar.tsx:31`, `Dashboard.tsx:2`, `GermanHolidayConfig.tsx` | Add `type-check` scripts; fix mismatches; resolve the stale-dist root cause (#1) which causes the bulk of `GermanHolidayConfig`/`Dashboard` errors. |
| 5 | Security | **High** | Server `/jobs/schedule` and `/webhooks/register` accept arbitrary request body with no auth, no input validation. `register(url, ...)` allows any URL → SSRF (webhooks fire `axios.post` to attacker-controlled hosts). No rate limiting. | `packages/server/src/index.ts:36-58`, `webhooks/manager.ts:45` | Add auth middleware, validate/allowlist webhook URLs (block internal/metadata IPs), validate cron strings, add rate limiting. Acknowledged as Phase 3 in CLAUDE.md but currently exposed. |
| 6 | Security | **Medium** | Webhook signature uses a plain SHA-256 hash of the payload, not an HMAC with a secret. Receivers cannot verify authenticity. | `packages/server/src/webhooks/manager.ts:364-368` | Use `crypto.createHmac('sha256', secret)`; load secret from env. |
| 7 | Dead Code | **Medium** | `RuleBuilder`, `Analytics`, `Dashboard`, `CollaborationIndicators`, `GermanHolidayConfig` components are never imported by `App.tsx`. `hooks.checkConflicts`, `realtime.ts` client, and the conflict-detection pipeline are also unwired. Substantial dead surface ships in the bundle. | `packages/web/src/components/*`, `hooks.ts:167`, `realtime.ts` | Either wire these into the UI or remove them. Unwired conflict detection means the documented "Conflict Rules" feature has no runtime effect. |
| 8 | Logic / Runtime | **Medium** | Timezone inconsistency: `CalendarView` builds events with `new Date(entry.startDate)` (parses ISO date as **UTC** midnight), while react-big-calendar renders in **local** time. In negative-UTC offsets, events shift to the previous day. Rest of codebase uses shared `parseDate`. | `packages/web/src/components/CalendarView.tsx:70-76` | Use shared `parseDate` or construct dates in local time consistently. |
| 9 | Consistency | **Medium** | `package.json` `workspaces` lists only `packages/web` + `packages/shared`, but scripts and the repo reference `packages/mobile` and `packages/server`. Those packages are outside the workspace graph (won't install/hoist via root). | `package.json:6-9, 14-22` | Add `packages/mobile` and `packages/server` to `workspaces`, or document why they're excluded. |
| 10 | Logic | **Medium** | `detectConflicts`: `holiday` trigger is hardcoded `ruleMatches = true` (comment: "simplified"). Any holiday-type conflict rule matches every entry in the region/group regardless of date. | `packages/shared/src/utils.ts:472-477` | Resolve the referenced holiday's dates and compare against the entry date. |
| 11 | Logic | **Low** | `expandRule` YEARLY branch ignores the `year` loop variable correctness: it always uses the outer `year` param for the candidate (`Date.UTC(year, ...)`) inside a `while (current.getUTCFullYear() <= year)` loop, so multi-year yearly expansion only ever produces the target year. | `packages/shared/src/utils.ts:165-183` | Use `current.getUTCFullYear()` for the candidate year. |
| 12 | Documentation | **Low** | `CLAUDE.md` "Critical Fixes Needed" table is stale: ConflictRuleManager now uses `generateUUID()` and saves correctly; those items are fixed, while the real current bugs (#1, #3, #4) are undocumented. References `AUDIT_REPORT.md` (an older root file). | `vereinskalender_claude.md:78-89` | Refresh the table from this report; the root `CLAUDE.md` and `vereinskalender_claude.md` duplicate content — consolidate. |
| 13 | Error Handling | **Low** | `storage.saveToStorage` does not catch quota-exceeded / serialization errors; a full localStorage throws and loses the user action silently from the UI's perspective. | `packages/web/src/storage.ts:40-43` | Wrap in try/catch; surface a user-facing error on `QuotaExceededError`. |
| 14 | Code Quality | **Low** | Numerous unused imports/vars (`UUID`, `parseDate`, `React`, `startOfMonth`, etc.) flagged by `tsc`. | multiple `packages/web/src/**` | Clean up; enable `noUnusedLocals` enforcement in CI. |

---

## Summary

### Findings by severity
- **Critical:** 2 (stale shared dist; missing FEATURES_REQUIRED.md)
- **High:** 3 (broken recurrence save; 71 type errors; unauthenticated/unvalidated server endpoints)
- **Medium:** 5
- **Low:** 4
- **Total:** 14

### Top 3 Critical/High fixes
1. **Rebuild `shared/dist`** (#1) — one command (`npm run shared:build`) unblocks the holidays module and eliminates a large share of the 71 type errors. Add a guard so dist cannot drift.
2. **Fix recurrence save in `App.tsx`** (#3) — map to `CreateRuleRequest`, link `ruleId` back to the entry. The recurring-event feature is currently non-functional.
3. **Lock down the server** (#5) — add auth + input/URL validation before any deployment; current `/webhooks/register` is an SSRF vector and `/jobs/schedule` is unauthenticated.

### Top 2 architectural improvements
1. **Wire or remove the dead feature set** (#7): conflict detection, realtime client, Dashboard/Analytics, RuleBuilder, GermanHolidayConfig all exist but are disconnected from `App.tsx`. Decide per-feature: integrate or delete. Documented features ("Conflict Rules") that have no runtime effect are misleading.
2. **Enforce type safety in the pipeline**: Vite/esbuild skips type-checking, so 71 errors ship invisibly. Add `tsc --noEmit` as a build/CI gate and per-package `type-check` scripts (root script already assumes they exist).

### Quick wins (high impact, low effort)
- `npm run shared:build` (fixes #1 + many #4 errors).
- Remove unused imports flagged by `tsc` (#14).
- Add `packages/mobile`/`packages/server` to `workspaces` or document exclusion (#9).
- Refresh the stale "Critical Fixes" table in `vereinskalender_claude.md` (#12).

### Pre-flight status recap
- Build: PASS (web) · Type-check: **FAIL (71)** · Lint: N/A · Tests: N/A · Shared dist: **STALE**
