import "server-only";

import { prisma } from "@/lib/db/prisma";

const MAX_FAILED_ADMIN_LOGIN_ATTEMPTS = 5;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;

type HeaderReader = {
  get(name: string): string | null;
};

function normalizeAttemptEmail(email: string) {
  return email.trim().toLowerCase();
}

function loginWindowStart(now: Date) {
  return new Date(now.getTime() - ADMIN_LOGIN_WINDOW_MS);
}

export function getAdminLoginAttemptIdentifier(headers: HeaderReader) {
  const forwardedFor = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const directIp =
    headers.get("x-real-ip")?.trim() ||
    headers.get("cf-connecting-ip")?.trim();

  return forwardedFor || directIp || "local";
}

export async function isAdminLoginAttemptAllowed(
  identifier: string,
  email: string,
  now = new Date(),
) {
  const normalizedEmail = normalizeAttemptEmail(email);
  const lockedAttempt = await prisma.adminLoginAttempt.findFirst({
    where: {
      email: normalizedEmail,
      lockedUntil: {
        gt: now,
      },
    },
  });

  if (lockedAttempt) {
    return false;
  }

  const attempt = await prisma.adminLoginAttempt.findUnique({
    where: {
      identifier_email: {
        identifier,
        email: normalizedEmail,
      },
    },
  });

  return !attempt?.lockedUntil || attempt.lockedUntil <= now;
}

export async function recordAdminLoginFailure(
  identifier: string,
  email: string,
  now = new Date(),
) {
  const normalizedEmail = normalizeAttemptEmail(email);
  const existing = await prisma.adminLoginAttempt.findUnique({
    where: {
      identifier_email: {
        identifier,
        email: normalizedEmail,
      },
    },
  });
  const shouldReset =
    !existing || existing.lastAttemptAt <= loginWindowStart(now);
  const attempts = shouldReset ? 1 : existing.attempts + 1;
  const lockedUntil =
    attempts >= MAX_FAILED_ADMIN_LOGIN_ATTEMPTS
      ? new Date(now.getTime() + ADMIN_LOGIN_WINDOW_MS)
      : null;

  await prisma.adminLoginAttempt.upsert({
    where: {
      identifier_email: {
        identifier,
        email: normalizedEmail,
      },
    },
    create: {
      identifier,
      email: normalizedEmail,
      attempts,
      lockedUntil,
      firstAttemptAt: now,
    },
    update: {
      attempts,
      lockedUntil,
      firstAttemptAt: shouldReset ? now : existing.firstAttemptAt,
    },
  });
}

export async function clearAdminLoginFailures(email: string) {
  await prisma.adminLoginAttempt.deleteMany({
    where: {
      email: normalizeAttemptEmail(email),
    },
  });
}
