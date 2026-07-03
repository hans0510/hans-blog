"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";

import { getAuthEnv } from "@/lib/auth/env";
import {
  clearAdminLoginFailures,
  getAdminLoginAttemptIdentifier,
  isAdminLoginAttemptAllowed,
  recordAdminLoginFailure,
} from "@/lib/auth/login-attempts";
import { verifyAdminPassword } from "@/lib/auth/password";
import { createAdminSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const ADMIN_LOGIN_ERROR = "登录失败。请确认管理员邮箱和密码后重试。";

type AdminLoginState = {
  error: string | null;
};

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(512),
});

function loginFailure(): AdminLoginState {
  return { error: ADMIN_LOGIN_ERROR };
}

export async function loginAdmin(
  _previousState: AdminLoginState,
  formData: FormData,
): Promise<AdminLoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return loginFailure();
  }

  const { ADMIN_EMAIL, ADMIN_PASSWORD_HASH } = getAuthEnv();
  const requestHeaders = await headers();
  const attemptIdentifier = getAdminLoginAttemptIdentifier(requestHeaders);

  if (
    !(await isAdminLoginAttemptAllowed(
      attemptIdentifier,
      parsed.data.email,
    ))
  ) {
    return loginFailure();
  }

  const emailMatches = parsed.data.email === ADMIN_EMAIL;
  const passwordMatches = emailMatches
    ? await verifyAdminPassword(ADMIN_PASSWORD_HASH, parsed.data.password)
    : false;

  if (!emailMatches || !passwordMatches) {
    await recordAdminLoginFailure(attemptIdentifier, parsed.data.email);
    return loginFailure();
  }

  const adminUser = await prisma.adminUser.findUnique({
    where: { email: ADMIN_EMAIL },
  });

  if (!adminUser) {
    await recordAdminLoginFailure(attemptIdentifier, parsed.data.email);
    return loginFailure();
  }

  await clearAdminLoginFailures(parsed.data.email);
  await createAdminSession(adminUser.id);
  redirect("/admin");
}
