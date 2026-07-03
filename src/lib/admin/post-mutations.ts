import "server-only";

import { requireAdmin } from "@/lib/auth/admin";

export const adminPostOperations = [
  "create",
  "edit",
  "delete",
  "publish",
  "unpublish",
] as const;

export type AdminPostOperation = (typeof adminPostOperations)[number];

export type AdminPostMutationResult = {
  operation: AdminPostOperation;
  status: "authorized";
  adminEmail: string;
  message: string;
};

export async function runGuardedPostMutation(
  operation: AdminPostOperation,
): Promise<AdminPostMutationResult> {
  const adminSession = await requireAdmin();

  return {
    operation,
    status: "authorized",
    adminEmail: adminSession.email,
    message: `${operation} mutation boundary authorized.`,
  };
}
