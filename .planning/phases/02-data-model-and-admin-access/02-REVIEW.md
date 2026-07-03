---
phase: 02-data-model-and-admin-access
reviewed: 2026-07-03T04:04:36Z
depth: standard
files_reviewed: 30
files_reviewed_list:
  - .env.example
  - package.json
  - playwright.config.ts
  - prisma.config.ts
  - prisma/migrations/20260703020348_init_content_admin/migration.sql
  - prisma/migrations/20260703025714_admin_login_attempts/migration.sql
  - prisma/migrations/migration_lock.toml
  - prisma/schema.prisma
  - scripts/bootstrap-admin.ts
  - scripts/generate-admin-password-hash.ts
  - src/app/admin/layout.tsx
  - src/app/admin/login/actions.ts
  - src/app/admin/login/page.tsx
  - src/app/admin/logout/route.ts
  - src/app/admin/page.tsx
  - src/app/api/admin/posts/[operation]/route.ts
  - src/app/api/skeleton-probe/route.ts
  - src/components/admin/AdminLoginForm.tsx
  - src/components/admin/AdminShell.tsx
  - src/lib/admin/post-mutations.ts
  - src/lib/auth/admin.ts
  - src/lib/auth/csrf.ts
  - src/lib/auth/env.ts
  - src/lib/auth/login-attempts.ts
  - src/lib/auth/password.ts
  - src/lib/auth/session.ts
  - src/lib/db/prisma.ts
  - src/tests/e2e/admin-auth.spec.ts
  - src/tests/e2e/admin-mutations.spec.ts
  - src/tests/e2e/data-model-foundation.spec.ts
findings:
  critical: 0
  warning: 1
  info: 0
  total: 1
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-07-03T04:04:36Z
**Depth:** standard
**Files Reviewed:** 30
**Status:** issues_found

## Summary

Reviewed the listed Phase 02 data model, admin auth, admin routes, scripts, and Playwright tests at standard depth after the canonical admin-bucket fix. `npm run lint` passes.

The named prior findings are closed by direct inspection: login reservation now uses the canonical `ADMIN_EMAIL`, reservation occurs before `verifyAdminPassword`, syntactically valid wrong-email attempts still run Argon2 before the generic failure, CSRF checks do not read `x-forwarded-host` or `x-forwarded-proto`, and test cleanup failures propagate through `finally` cleanup instead of being swallowed.

One remaining robustness issue is actionable.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: Session Read Can 500 If Logout Deletes The Row Before lastSeenAt Update

**Severity:** WARNING
**File:** `src/lib/auth/session.ts:135`

**Issue:** `getAdminSession()` reads a session with `findUnique()` and later updates the same row with `adminSession.update({ where: { tokenHash } })`. If a concurrent logout or cleanup deletes that session between the read at line 112 and the `lastSeenAt` update at line 135, Prisma throws a not-found error. That turns a normal stale-session race into a 500 for `/admin` or protected admin APIs instead of treating the request as unauthenticated.

**Fix:**

```ts
const updatedSession = await prisma.adminSession.updateMany({
  where: {
    tokenHash,
    expiresAt: {
      gt: now,
    },
  },
  data: { lastSeenAt: now },
});

if (updatedSession.count === 0) {
  return null;
}
```

---

_Reviewed: 2026-07-03T04:04:36Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
