# VereinsKalender — Schedule Management System

> **Workspace info:** See [`c:\skripte\private\general stuff\CLAUDE.md`](../../private/general%20stuff/CLAUDE.md) for language, git, versioning, and licensing conventions.
>
> **Canonical project doc:** [`vereinskalender_claude.md`](vereinskalender_claude.md).
> This root file is a short pointer to avoid the duplication the audit flagged (#12);
> keep detailed docs in the canonical file.

## Overview

Schedule management for organization groups: events, groups, German regional
holidays, recurring/complex rules, and conflict detection.

**Platform:** React Native + Expo SDK 56 (`packages/mobile`). The web PSA was
removed 2026-05-31 — the project is **Expo-only** (recoverable from git history).
`packages/shared` holds the unit-tested core logic; `packages/server` is Phase-3
scaffolding.

## Structure

```
packages/
├── shared/   # types + date/RRULE/holiday/conflict logic (vitest)
├── mobile/   # Expo app — the product
└── server/   # Express/WS/webhooks — scaffolding
```

`mobile` is **not** an npm workspace (Expo/RN peer-dep conflict with hoisting).

## Quick Start

```bash
npm install                                              # shared + server
npm --prefix packages/mobile install --legacy-peer-deps  # mobile
npm run mobile:dev    # Expo dev server
npm test              # shared unit tests
npm run type-check    # server + mobile
```

## Status & history

- Audit: [`reports/2026-05-31_audit-report.md`](reports/2026-05-31_audit-report.md)
  (supersedes the old root `AUDIT_REPORT.md`). All 14 findings addressed in the
  2026-05-31 fix pass.
- Web→Expo migration (2026-05-31): Dashboard, Analytics, GermanHolidayConfig, and
  RuleBuilder ported to Expo screens; web package deleted. Realtime client not
  ported (server-dependent).
- Must-work flows: [`FEATURES_REQUIRED.md`](FEATURES_REQUIRED.md).
- Data model / feature specs: [`VereinsKalender_PLANUNG.md`](VereinsKalender_PLANUNG.md).

See [`vereinskalender_claude.md`](vereinskalender_claude.md) for features, stack,
commands, planned work, and the detailed audit status.
