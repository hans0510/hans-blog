import "server-only";

import { prisma } from "@/lib/db/prisma";

const MAX_FAILED_ADMIN_LOGIN_ATTEMPTS = 5;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_LOGIN_ATTEMPT_IDENTIFIER = "admin-login";

type HeaderReader = {
  get(name: string): string | null;
};

function normalizeAttemptEmail(email: string) {
  return email.trim().toLowerCase();
}

function loginWindowStart(now: Date) {
  return new Date(now.getTime() - ADMIN_LOGIN_WINDOW_MS);
}

export function getAdminLoginAttemptIdentifier(_headers: HeaderReader) {
  return ADMIN_LOGIN_ATTEMPT_IDENTIFIER;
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
  const windowStart = loginWindowStart(now);
  const lockUntil = new Date(now.getTime() + ADMIN_LOGIN_WINDOW_MS);

  await prisma.$transaction(async (tx) => {
    await tx.adminLoginAttempt.updateMany({
      where: {
        identifier,
        email: normalizedEmail,
        lastAttemptAt: {
          lte: windowStart,
        },
      },
      data: {
        attempts: 0,
        lockedUntil: null,
        firstAttemptAt: now,
      },
    });

    await tx.adminLoginAttempt.upsert({
      where: {
        identifier_email: {
          identifier,
          email: normalizedEmail,
        },
      },
      create: {
        identifier,
        email: normalizedEmail,
        attempts: 1,
        firstAttemptAt: now,
      },
      update: {
        attempts: {
          increment: 1,
        },
      },
    });

    const attempt = await tx.adminLoginAttempt.findUnique({
      where: {
        identifier_email: {
          identifier,
          email: normalizedEmail,
        },
      },
      select: {
        attempts: true,
      },
    });

    if (attempt && attempt.attempts >= MAX_FAILED_ADMIN_LOGIN_ATTEMPTS) {
      await tx.adminLoginAttempt.update({
        where: {
          identifier_email: {
            identifier,
            email: normalizedEmail,
          },
        },
        data: {
          lockedUntil: lockUntil,
        },
      });
    }
  });
}

export async function clearAdminLoginFailures(email: string) {
  await prisma.adminLoginAttempt.deleteMany({
    where: {
      email: normalizeAttemptEmail(email),
    },
  });
}
