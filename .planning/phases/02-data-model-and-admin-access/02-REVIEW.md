---
phase: 02-data-model-and-admin-access
reviewed: 2026-07-03T03:12:56Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - .env.example
  - package.json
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

**Reviewed:** 2026-07-03T03:12:56Z
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

Reviewed the listed Phase 02 data model, custom admin auth, admin route, script, and Playwright test files at standard depth.

Follow-up checks from the earlier review: render-phase cookie mutation in `getAdminSession` is closed; admin mutation and logout routes now perform origin checks; GET `/admin/logout` no longer destroys the session; the password hash helper reads from stdin only; and Prisma config fails closed when `DATABASE_URL` is absent. Online admin login rate limiting is present, but the remaining critical finding below means it is still bypassable under realistic automated login traffic.

`npm run lint` passed. `npx tsc --noEmit` currently fails in out-of-scope `src/tests/e2e/skeleton.spec.ts` because the test assigns to readonly `process.env.NODE_ENV`; that file was not part of this review scope.

## Narrative Findings (AI reviewer)

### Critical Issues

#### CR-01: Admin Login Rate Limiter Can Be Bypassed

**File:** `src/lib/auth/login-attempts.ts:20-82`

**Issue:** The limiter is not an atomic online brute-force boundary. `getAdminLoginAttemptIdentifier` trusts request forwarding headers as the rate-limit key, so an automated client can send a different `X-Forwarded-For` value per attempt and create a fresh `(identifier, email)` row. The email-wide lock does not count failures across those rows; it only blocks after one row has already reached `lockedUntil`. In addition, `recordAdminLoginFailure` reads the current row, computes an absolute `attempts` value, then writes it in a separate upsert. Concurrent failures that read the same state write the same counter value, collapsing many guesses into one counted failure.

This leaves the public admin login endpoint without reliable online rate limiting even though sequential same-identifier attempts are covered by the current test.

**Fix:** Use only a trusted request identity from the deployment boundary, or do not rely on client-supplied forwarding headers for the limiter key. Also make the failure counter atomic and add an email-level rolling counter/lock that cannot be avoided by rotating identifiers. For example, perform the read/update inside a serializable transaction with retry, or use a single PostgreSQL `INSERT ... ON CONFLICT ... DO UPDATE` statement that increments the counter and computes `lockedUntil` in the database:

```ts
await prisma.$transaction(
  async (tx) => {
    const existing = await tx.adminLoginAttempt.findUnique({
      where: { identifier_email: { identifier, email: normalizedEmail } },
    });
    const shouldReset =
      !existing || existing.lastAttemptAt <= loginWindowStart(now);
    const attempts = shouldReset ? 1 : existing.attempts + 1;

    await tx.adminLoginAttempt.upsert({
      where: { identifier_email: { identifier, email: normalizedEmail } },
      create: {
        identifier,
        email: normalizedEmail,
        attempts,
        lockedUntil:
          attempts >= MAX_FAILED_ADMIN_LOGIN_ATTEMPTS
            ? new Date(now.getTime() + ADMIN_LOGIN_WINDOW_MS)
            : null,
        firstAttemptAt: now,
      },
      update: {
        attempts,
        lockedUntil:
          attempts >= MAX_FAILED_ADMIN_LOGIN_ATTEMPTS
            ? new Date(now.getTime() + ADMIN_LOGIN_WINDOW_MS)
            : null,
        firstAttemptAt: shouldReset ? now : existing.firstAttemptAt,
      },
    });
  },
  { isolationLevel: "Serializable" },
);
```

Add regression coverage that fires concurrent failed logins for the same admin email and verifies the account locks after the configured threshold, plus coverage for rotated forwarding headers or remove those headers from the trusted identity path.

---

_Reviewed: 2026-07-03T03:12:56Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
