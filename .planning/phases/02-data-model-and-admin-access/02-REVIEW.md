---
phase: 02-data-model-and-admin-access
reviewed: 2026-07-03T03:27:55Z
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
  warning: 2
  info: 0
  total: 2
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-07-03T03:27:55Z
**Depth:** standard
**Files Reviewed:** 30
**Status:** issues_found

## Summary

Reviewed the listed Phase 02 data model, admin auth, admin route, script, and Playwright test files at standard depth.

The previous critical admin login rate-limit issue is closed. `getAdminLoginAttemptIdentifier()` now returns a fixed server-side bucket instead of deriving identity from forwarding headers, and `recordAdminLoginFailure()` uses an atomic Prisma `increment` inside a transaction so concurrent failed attempts do not collapse into one counted failure. The Playwright shared-database mitigation is also reasonable: `playwright.config.ts` pins `workers: 1`, and the auth suite adds serial ordering around tests that mutate login-attempt/session state.

No verification commands were run for this review; findings are from source inspection and targeted pattern scans.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: CSRF Origin Check Still Trusts Forwarded Host Headers

**Severity:** WARNING
**File:** `src/lib/auth/csrf.ts:8`

**Issue:** `getExpectedOrigin()` builds the trusted origin from `x-forwarded-host` and `x-forwarded-proto` before falling back to `host` and `request.url`. Those forwarding headers are only trustworthy if every deployment proxy strips client-supplied values and overwrites them. Otherwise the admin logout and mutation CSRF gate remains deployment-dependent and repeats the same trusted-header class of bug that was removed from login rate limiting.

**Fix:** Compare `Origin` against a configured canonical admin/site origin, or only consume forwarded headers through a deployment-controlled allowlist. For example, add and validate an `ADMIN_SITE_ORIGIN` env var and make the CSRF helper independent of request forwarding headers:

```ts
const expectedOrigin = new URL(getAuthEnv().ADMIN_SITE_ORIGIN).origin;

if (new URL(origin).origin === expectedOrigin) {
  return null;
}
```

### WR-02: Rate-Limit Tests Can Leak Shared Database State After Failures

**Severity:** WARNING
**File:** `src/tests/e2e/admin-auth.spec.ts:195`

**Issue:** The rate-limit tests clear `AdminLoginAttempt` rows before and after mutating shared local database state, but the cleanup at lines 224, 261, and 316 only runs when all preceding assertions succeed. If a failure occurs after the lock is created, later tests in the serialized worker can inherit the locked admin email and fail for the wrong reason. `workers: 1` is a reasonable concurrency mitigation, but it does not protect against failed-test cleanup leaks.

**Fix:** Wrap each login-attempt mutating test in `try/finally`, and close the manually created browser context in the same `finally` path:

```ts
await clearAdminLoginAttempts();
let context: BrowserContext | undefined;

try {
  // perform failed login attempts and assertions
} finally {
  await context?.close();
  await clearAdminLoginAttempts();
}
```

---

_Reviewed: 2026-07-03T03:27:55Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
