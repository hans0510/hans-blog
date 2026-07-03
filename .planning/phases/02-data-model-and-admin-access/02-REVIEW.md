---
phase: 02-data-model-and-admin-access
reviewed: 2026-07-03T03:46:16Z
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
  critical: 1
  warning: 1
  info: 0
  total: 2
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-07-03T03:46:16Z
**Depth:** standard
**Files Reviewed:** 30
**Status:** issues_found

## Summary

Reviewed the listed Phase 02 data model, admin auth, admin route, script, and Playwright test files at standard depth.

The prior cleanup-specific issues are closed: the login limiter now uses a fixed server-side bucket rather than forwarded request identity, failure increments use Prisma's atomic `increment`, CSRF origin checks do not read `x-forwarded-host` or `x-forwarded-proto`, the mutating rate-limit tests clean up from `finally`, and delete cleanup errors are not swallowed. One remaining limiter design gap and one adjacent login security issue are still actionable.

Verification run during review:

- `npm run lint` - passed.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Login Rate Limit Can Be Bypassed With Concurrent Bursts

**Severity:** BLOCKER
**File:** `src/app/admin/login/actions.ts:48`

**Issue:** The login action checks `isAdminLoginAttemptAllowed()` before doing Argon2 verification, but it only records a failed attempt after verification fails at line 63. An attacker can send many wrong-password requests concurrently while the bucket is still below the threshold; every request that passes the pre-check reaches `verifyAdminPassword()` before any of the later `recordAdminLoginFailure()` calls can lock the account. The atomic increment in `src/lib/auth/login-attempts.ts:77` prevents lost updates after the fact, but it does not cap the number of password guesses admitted in a single concurrent burst.

**Fix:**

```ts
const attemptReservation = await reserveAdminLoginAttempt(
  attemptIdentifier,
  parsed.data.email,
);

if (!attemptReservation.allowed) {
  return loginFailure();
}

const emailMatches = parsed.data.email === ADMIN_EMAIL;
const passwordMatches = await verifyAdminPassword(
  emailMatches ? ADMIN_PASSWORD_HASH : DUMMY_ADMIN_PASSWORD_HASH,
  parsed.data.password,
);

if (!emailMatches || !passwordMatches) {
  await finalizeFailedAdminLoginAttempt(attemptReservation);
  return loginFailure();
}

await clearAdminLoginFailures(parsed.data.email);
```

Make the reservation an atomic database operation, such as an `INSERT ... ON CONFLICT ... DO UPDATE SET attempts = attempts + 1` transaction that returns whether the incremented bucket is still allowed before password verification starts. Clear the reservation on successful login.

## Warnings

### WR-01: Login Timing Leaks Whether The Submitted Email Is The Admin Email

**Severity:** WARNING
**File:** `src/app/admin/login/actions.ts:57`

**Issue:** The password hash is verified only when `parsed.data.email === ADMIN_EMAIL`. Wrong-email attempts skip Argon2 entirely and return much faster than wrong-password attempts for the real admin email, creating a timing oracle despite the generic error message. That makes the single administrator email easier to enumerate before password guessing.

**Fix:**

```ts
const emailMatches = parsed.data.email === ADMIN_EMAIL;
const passwordHashToVerify = emailMatches
  ? ADMIN_PASSWORD_HASH
  : DUMMY_ADMIN_PASSWORD_HASH;
const passwordMatches = await verifyAdminPassword(
  passwordHashToVerify,
  parsed.data.password,
);

if (!emailMatches || !passwordMatches) {
  await recordAdminLoginFailure(attemptIdentifier, parsed.data.email);
  return loginFailure();
}
```

Generate `DUMMY_ADMIN_PASSWORD_HASH` once with the same Argon2 parameters used for real admin passwords, and keep the generic error path unchanged.

---

_Reviewed: 2026-07-03T03:46:16Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
