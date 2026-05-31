# FEATURES_REQUIRED.md — VereinsKalender

> Critical user paths that **must work** in the web MVP. Audits and integration
> checks validate against this list. Update it when a flow is added, removed, or
> changes shape.

Scope: the single-user **web** app (`packages/web`) backed by `localStorage`.
Mobile and server are scaffolding (Phase 3) and are not covered here yet.

## Must-work flows

| # | Flow | Entry point | Expected result |
|---|------|-------------|-----------------|
| 1 | **Create event** | Calendar tab → "+ Neuer Eintrag" → fill title + ≥1 group → Speichern | Entry persists to localStorage and appears on the calendar on the correct day (local time). |
| 2 | **Create recurring event** | EventForm → check "Wiederkehrend" → pick a pattern | A `RecurringRule` is created with the correct `type`/`pattern`, and the entry's `ruleId` links back to it. |
| 3 | **Assign event to group(s)** | EventForm → select one or more groups | Entry stores the selected group UUIDs; group badges render in the calendar detail view. |
| 4 | **Manage groups** | Gruppen tab → add / edit / delete | Groups persist; deleting a group removes its id from existing entries. |
| 5 | **Filter calendar** | Calendar sidebar → date range + group filters | Calendar shows only entries matching the active filters. |
| 6 | **Manage holidays** | Feiertage tab → add / delete; regional (DE/AT/CH) | Holidays persist and are available to conflict detection. |
| 7 | **Conflict rules** | Konfliktregeln tab → add / delete soft/hard rules | Rules persist; holiday-trigger rules only match entries that actually fall on the referenced holiday's date(s). |
| 8 | **Export ICS** | Export dialog → iCalendar | Produces an RFC 5545 file containing the (filtered) entries. |
| 9 | **Export CSV** | Export dialog → CSV | Produces a CSV of the (filtered) entries. |
| 10 | **Persistence across reload** | Reload the page | All entries, groups, holidays, and conflict rules are restored from localStorage. |

## Known non-goals (current MVP)

- Multi-user / real-time sync (server scaffolding only — `realtime.ts` is unwired).
- Dashboard / Analytics / RuleBuilder / GermanHolidayConfig components exist but
  are **not** wired into `App.tsx` (see audit #7 — decide per-feature: integrate or remove).
- Authentication / authorization.
- PDF export (planned).

## Validation notes

- Web type-check must pass: `npm run -w packages/web type-check`.
- Web build must succeed: `npm run web:build`.
- The shared package must be rebuilt after any change under `packages/shared/src`:
  `npm run shared:build` (consumers import the built `dist`).
