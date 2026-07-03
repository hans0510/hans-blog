---
phase: 02-data-model-and-admin-access
reviewed: 2026-07-03T03:55:47Z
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
  warning: 0
  info: 0
  total: 1
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-07-03T03:55:47Z
**Depth:** standard
**Files Reviewed:** 30
**Status:** issues_found

## Summary

Reviewed the listed Phase 02 data model, admin auth, admin routes, scripts, and Playwright tests at standard depth.

The named prior issues are closed for their direct cases: same-email login bursts are reserved before Argon2 verification, wrong-email failures still verify the configured admin Argon2 hash before returning the generic error, CSRF checks do not trust `x-forwarded-host` or `x-forwarded-proto`, and test cleanup failures propagate rather than being caught and ignored.

One remaining security issue is still actionable: the pre-verification limiter is scoped to the submitted email, so rotating non-admin email addresses bypasses the expensive-verification admission cap.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Submitted-Email Rate Buckets Bypass The Argon2 Admission Cap

**Severity:** BLOCKER
**File:** `src/app/admin/login/actions.ts:46`

**Issue:** The login action reserves rate-limit capacity using `parsed.data.email`, and `reserveAdminLoginAttempt()` keys the bucket by that normalized submitted email in `src/lib/auth/login-attempts.ts:30-68`. Because line 56 now intentionally verifies every syntactically valid wrong-email attempt against `ADMIN_PASSWORD_HASH`, an unauthenticated attacker can submit unlimited distinct emails and get a fresh bucket for each one. That bypasses the pre-verification cap and can drive unbounded Argon2 work against the admin login endpoint.

**Fix:**

```ts
const { ADMIN_EMAIL, ADMIN_PASSWORD_HASH } = getAuthEnv();
const attemptIdentifier = getAdminLoginAttemptIdentifier();
const rateLimitEmail = ADMIN_EMAIL;
const attemptReservation = await reserveAdminLoginAttempt(
  attemptIdentifier,
  rateLimitEmail,
);

if (!attemptReservation.allowed) {
  return loginFailure();
}

const emailMatches = parsed.data.email === ADMIN_EMAIL;
const passwordMatches = await verifyAdminPassword(
  ADMIN_PASSWORD_HASH,
  parsed.data.password,
);

if (!emailMatches || !passwordMatches) {
  return loginFailure();
}

await clearAdminLoginFailures(rateLimitEmail);
```

For this single-admin system, use the canonical admin email or another constant bucket key for pre-verification admission. If per-submitted-email telemetry is still useful later, record it only after the global admission reservation has succeeded. Add a regression test that makes five wrong-email attempts with five different addresses and then proves the real admin email is still locked out until the window clears.

---

_Reviewed: 2026-07-03T03:55:47Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
