---
phase: 02-data-model-and-admin-access
reviewed: 2026-07-03T02:49:37Z
depth: standard
files_reviewed: 25
files_reviewed_list:
  - package.json
  - .env.example
  - prisma.config.ts
  - prisma/schema.prisma
  - prisma/migrations/migration_lock.toml
  - prisma/migrations/20260703020348_init_content_admin/migration.sql
  - scripts/bootstrap-admin.ts
  - scripts/generate-admin-password-hash.ts
  - src/lib/db/prisma.ts
  - src/lib/auth/env.ts
  - src/lib/auth/password.ts
  - src/lib/auth/session.ts
  - src/lib/auth/admin.ts
  - src/lib/admin/post-mutations.ts
  - src/app/admin/login/actions.ts
  - src/app/admin/logout/route.ts
  - src/app/admin/login/page.tsx
  - src/app/admin/layout.tsx
  - src/app/admin/page.tsx
  - src/app/api/admin/posts/[operation]/route.ts
  - src/components/admin/AdminLoginForm.tsx
  - src/components/admin/AdminShell.tsx
  - src/tests/e2e/data-model-foundation.spec.ts
  - src/tests/e2e/admin-auth.spec.ts
  - src/tests/e2e/admin-mutations.spec.ts
findings:
  critical: 2
  warning: 4
  info: 0
  total: 6
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-07-03T02:49:37Z
**Depth:** standard
**Files Reviewed:** 25
**Status:** issues_found

## Summary

Reviewed the Phase 2 Prisma data model, custom admin login/session helpers, protected admin pages, guarded mutation route, and Playwright coverage. The implementation has the core shape, but two security/runtime blockers remain: expired or mismatched sessions can crash server-rendered admin pages because a read helper mutates cookies during render, and the public admin login has no attempt throttling. Additional warnings cover CSRF hardening, logout side effects over GET, password handling in the hash helper, and fail-open Prisma CLI configuration.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: [BLOCKER] Expired session cleanup mutates cookies during Server Component render

**File:** `src/lib/auth/session.ts:126`

**Issue:** `getAdminSession()` is used by Server Components/pages (`src/app/admin/login/page.tsx:17`, `src/app/admin/page.tsx:9` via `requireAdminPage()`), but its expired-session and wrong-admin branches call `clearAdminSessionCookie()`, which performs `cookieStore.set(...)`. In the installed Next runtime, cookies are only mutable in the `action` phase; render-phase cookies are read-only and throw `Cookies can only be modified in a Server Action or Route Handler`. A stale, expired, or mismatched `admin_session` cookie can therefore turn `/admin` or `/admin/login` into a 500 instead of redirecting cleanly.

**Fix:**

Keep `getAdminSession()` read-only and only clear cookies from a Server Action or Route Handler. For page reads, delete the DB row if needed and return `null`; optionally redirect through a route handler dedicated to clearing stale cookies.

```ts
export async function getAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const tokenHash = hashSessionToken(token);
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash },
    include: { adminUser: true },
  });

  if (!session) {
    return null;
  }

  const now = new Date();
  const { ADMIN_EMAIL } = getAuthEnv();

  if (session.expiresAt <= now || session.adminUser.email !== ADMIN_EMAIL) {
    await prisma.adminSession.deleteMany({ where: { tokenHash } });
    return null;
  }

  await prisma.adminSession.update({
    where: { tokenHash },
    data: { lastSeenAt: now },
  });

  return toAdminSession(session);
}
```

### CR-02: [BLOCKER] Admin login allows unlimited online password attempts

**File:** `src/app/admin/login/actions.ts:26`

**Issue:** `loginAdmin()` validates credentials and runs Argon2 verification on every submitted form with no rate limit, lockout window, IP/email throttle, or failed-attempt tracking. The generic error avoids account enumeration, but the public single-admin password endpoint is still open to unbounded online guessing and Argon2-based request flooding.

**Fix:**

Add server-side throttling before password verification and record failures with the same generic response. A Prisma-backed table or deployment edge rate limiter is acceptable; keep the user-facing error unchanged.

```ts
const clientKey = await getLoginAttemptKey();

if (!(await isAdminLoginAttemptAllowed(clientKey, parsed.data.email))) {
  return loginFailure();
}

const passwordMatches = await verifyAdminPassword(
  ADMIN_PASSWORD_HASH,
  parsed.data.password,
);

if (parsed.data.email !== ADMIN_EMAIL || !passwordMatches) {
  await recordAdminLoginFailure(clientKey, parsed.data.email);
  return loginFailure();
}

await clearAdminLoginFailures(clientKey, parsed.data.email);
```

## Warnings

### WR-01: [WARNING] Cookie-authenticated mutation routes do not validate request origin

**File:** `src/app/api/admin/posts/[operation]/route.ts:32`

**Issue:** The guarded admin mutation endpoint relies only on the `admin_session` cookie for POST authorization. `sameSite: "lax"` helps for ordinary cross-site POSTs, but it is not a full CSRF boundary for a state-changing admin API, especially once this stub starts creating, publishing, or deleting posts. The logout POST route has the same cookie-only unsafe-method shape at `src/app/admin/logout/route.ts:19`.

**Fix:**

Reject unsafe-method requests whose `Origin` does not match the request origin, or require a CSRF token issued to the admin session.

```ts
function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(request.url).origin;

  if (!origin || new URL(origin).origin !== expectedOrigin) {
    return new NextResponse(null, { status: 403 });
  }

  return null;
}

export async function POST(request: Request, context: AdminPostMutationRouteContext) {
  const csrfFailure = assertSameOrigin(request);
  if (csrfFailure) {
    return csrfFailure;
  }

  const { operation } = await context.params;
  // existing operation validation and guarded mutation call
}
```

### WR-02: [WARNING] Logout mutates session state on GET

**File:** `src/app/admin/logout/route.ts:13`

**Issue:** `GET /admin/logout` destroys the admin session. GET requests should be safe and idempotent from a state perspective; exposing logout as GET allows any link, image, prefetch, or cross-site navigation to force an admin logout.

**Fix:**

Remove the GET handler or make it render/redirect without calling `destroyAdminSession()`. Keep logout as POST only, with CSRF/origin validation.

```ts
export async function GET(request: NextRequest) {
  return redirectToLogin(request);
}

export async function POST(request: NextRequest) {
  const csrfFailure = assertSameOrigin(request);
  if (csrfFailure) {
    return csrfFailure;
  }

  await destroyAdminSession();
  return redirectToLogin(request);
}
```

### WR-03: [WARNING] Password hash helper asks for the plaintext password in argv

**File:** `scripts/generate-admin-password-hash.ts:3`

**Issue:** The documented usage passes the admin password as a command-line argument (`scripts/generate-admin-password-hash.ts:6`). Command-line arguments are commonly persisted in shell history and can be visible to local process inspection while the command runs. That makes the bootstrap path more likely to leak the single admin password.

**Fix:**

Read the password from stdin or an interactive prompt instead of `process.argv[2]`.

```ts
const chunks: Buffer[] = [];

for await (const chunk of process.stdin) {
  chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
}

const password = Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");

if (!password) {
  console.error("Usage: printf '%s' '<password>' | npm run admin:hash-password");
  process.exit(1);
}
```

### WR-04: [WARNING] Prisma config silently falls back to a hardcoded database URL

**File:** `prisma.config.ts:3`

**Issue:** When `DATABASE_URL` is missing, Prisma commands use `postgresql://user:password@localhost:5432/personal_tech_lab_blog` instead of failing. This masks environment mistakes and can cause validation or migrations to run against an unintended local database, while the runtime env helper correctly treats missing `DATABASE_URL` as invalid.

**Fix:**

Make Prisma CLI configuration fail closed on missing `DATABASE_URL`, matching the runtime validation behavior.

```ts
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for Prisma commands.");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: databaseUrl },
});
```

---

_Reviewed: 2026-07-03T02:49:37Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
