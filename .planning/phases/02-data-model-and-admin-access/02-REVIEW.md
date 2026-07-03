---
phase: 02-data-model-and-admin-access
reviewed: 2026-07-03T03:40:37Z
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

**Reviewed:** 2026-07-03T03:40:37Z
**Depth:** standard
**Files Reviewed:** 30
**Status:** issues_found

## Summary

Reviewed the listed Phase 02 data model, admin auth, admin route, script, and Playwright test files at standard depth.

The previous CSRF warning is closed: `src/lib/auth/csrf.ts` no longer trusts `x-forwarded-host` or `x-forwarded-proto`, and the regression test for spoofed forwarded-host headers passes. The previous rate-limit cleanup warning is mostly closed because the mutating rate-limit tests now call `clearAdminLoginAttempts()` from `finally` blocks. The previous critical rate-limit issue remains closed: login attempts use one server-side admin-login bucket rather than forwarded request identity, failures are incremented inside a Prisma transaction, and the targeted desktop regression tests for repeated failures, rotated forwarding headers, and concurrent failures all passed.

Verification run during review:

- `npx playwright test src/tests/e2e/admin-auth.spec.ts --project=desktop --grep "does not destroy the admin session on GET logout navigation"` - passed, 1/1.
- `npx playwright test src/tests/e2e/admin-auth.spec.ts src/tests/e2e/admin-mutations.spec.ts --project=desktop --grep "rate limits|forwarding headers rotate|counts concurrent|forwarded host headers are spoofed"` - passed, 4/4.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: Login-Attempt Cleanup Silently Swallows Failed Deletes

**Severity:** WARNING
**File:** `src/tests/e2e/admin-auth.spec.ts:54`

**Issue:** `clearAdminLoginAttempts()` catches every error from `DELETE FROM "AdminLoginAttempt"` and treats it as a missing pre-implementation table. That means the new `finally` blocks can still fail to clean shared login-attempt state without failing the test, leaving later serial auth tests to inherit a locked admin email or dirty attempt counts. This is a test reliability defect now that `AdminLoginAttempt` is part of the implemented schema.

**Fix:**

```ts
async function clearAdminLoginAttempts() {
  const { prisma } = await import("../../lib/db/prisma");

  try {
    await prisma.$executeRawUnsafe('DELETE FROM "AdminLoginAttempt"');
  } finally {
    await prisma.$disconnect();
  }
}
```

If the RED pre-implementation phase still needs missing-table tolerance, catch and ignore only the specific PostgreSQL `42P01` undefined-table error, and rethrow every other cleanup failure.

---

_Reviewed: 2026-07-03T03:40:37Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
