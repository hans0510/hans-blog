import "server-only";

import { PublicationStatus } from "@/generated/prisma/enums";
import {
  AdminPostValidationError,
  duplicateSlugMessage,
  parseCreatePostInput,
  parseDeletePostInput,
  parseEditPostInput,
  type CreatePostInput,
  type EditPostInput,
} from "@/lib/admin/post-input";
import { requireAdmin } from "@/lib/auth/admin";
import { prisma } from "@/lib/db/prisma";

export const adminPostOperations = [
  "create",
  "edit",
  "delete",
  "publish",
  "unpublish",
] as const;

export type AdminPostOperation = (typeof adminPostOperations)[number];

type AdminPostBoundaryResult = {
  operation: AdminPostOperation;
  status: "authorized";
  adminEmail: string;
  message: string;
};

type AdminPostSavedResult = {
  operation: "create" | "edit";
  status: "saved";
  adminEmail: string;
  message: "Draft saved";
  post: {
    id: string;
    title: string;
    slug: string;
    status: string;
    updatedAt: string;
  };
};

type AdminPostDeletedResult = {
  operation: "delete";
  status: "deleted";
  adminEmail: string;
  message: "Draft deleted";
  id: string;
};

export type AdminPostMutationResult =
  | AdminPostBoundaryResult
  | AdminPostSavedResult
  | AdminPostDeletedResult;

type LazyInputReader = () => Promise<unknown>;

async function readEmptyAdminPostInput() {
  return {};
}

function boundaryResponse(
  operation: AdminPostOperation,
  adminEmail: string,
): AdminPostBoundaryResult {
  return {
    operation,
    status: "authorized",
    adminEmail,
    message: `${operation} mutation boundary authorized.`,
  };
}

function savedResponse(
  operation: "create" | "edit",
  adminEmail: string,
  post: {
    id: string;
    title: string;
    slug: string;
    status: string;
    updatedAt: Date;
  },
): AdminPostSavedResult {
  return {
    operation,
    status: "saved",
    adminEmail,
    message: "Draft saved",
    post: {
      id: post.id,
      title: post.title,
      slug: post.slug,
      status: post.status,
      updatedAt: post.updatedAt.toISOString(),
    },
  };
}

async function readAdminPostInput(readInput: LazyInputReader) {
  try {
    return await readInput();
  } catch {
    throw new AdminPostValidationError({
      form: "Invalid request body.",
    });
  }
}

async function assertSlugAvailable(slug: string, currentPostId?: string) {
  const existingPost = await prisma.post.findUnique({
    where: {
      slug,
    },
    select: {
      id: true,
    },
  });

  if (existingPost && existingPost.id !== currentPostId) {
    throw new AdminPostValidationError({
      slug: duplicateSlugMessage,
    });
  }
}

function draftWriteData(input: CreatePostInput | EditPostInput) {
  return {
    title: input.title,
    slug: input.slug,
    excerpt: input.excerpt,
    bodyMarkdown: input.bodyMarkdown,
    coverImage: input.coverImage,
    status: PublicationStatus.DRAFT,
    publishedAt: null,
  };
}

function isRecordWithCode(error: unknown): error is { code: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

function mapPrismaWriteError(error: unknown): never {
  if (isRecordWithCode(error) && error.code === "P2002") {
    throw new AdminPostValidationError({
      slug: duplicateSlugMessage,
    });
  }

  throw error;
}

async function createDraftPost(input: unknown, adminEmail: string) {
  const parsedInput = parseCreatePostInput(input);
  await assertSlugAvailable(parsedInput.slug);

  try {
    const post = await prisma.post.create({
      data: draftWriteData(parsedInput),
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
      },
    });

    return savedResponse("create", adminEmail, post);
  } catch (error) {
    mapPrismaWriteError(error);
  }
}

async function editDraftPost(input: unknown, adminEmail: string) {
  const parsedInput = parseEditPostInput(input);
  await assertSlugAvailable(parsedInput.slug, parsedInput.id);

  try {
    const post = await prisma.post.update({
      where: {
        id: parsedInput.id,
      },
      data: draftWriteData(parsedInput),
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
      },
    });

    return savedResponse("edit", adminEmail, post);
  } catch (error) {
    if (isRecordWithCode(error) && error.code === "P2025") {
      throw new AdminPostValidationError({
        id: "Post not found.",
      });
    }

    mapPrismaWriteError(error);
  }
}

async function deleteDraftPost(input: unknown, adminEmail: string) {
  const parsedInput = parseDeletePostInput(input);

  try {
    await prisma.post.delete({
      where: {
        id: parsedInput.id,
      },
    });
  } catch (error) {
    if (isRecordWithCode(error) && error.code === "P2025") {
      throw new AdminPostValidationError({
        id: "Post not found.",
      });
    }

    throw error;
  }

  return {
    operation: "delete",
    status: "deleted",
    adminEmail,
    message: "Draft deleted",
    id: parsedInput.id,
  } satisfies AdminPostDeletedResult;
}

export async function runGuardedPostMutation(
  operation: AdminPostOperation,
  readInput: LazyInputReader = readEmptyAdminPostInput,
): Promise<AdminPostMutationResult> {
  const adminSession = await requireAdmin();

  if (operation === "publish" || operation === "unpublish") {
    return boundaryResponse(operation, adminSession.email);
  }

  const input = await readAdminPostInput(readInput);

  if (operation === "create") {
    return createDraftPost(input, adminSession.email);
  }

  if (operation === "edit") {
    return editDraftPost(input, adminSession.email);
  }

  return deleteDraftPost(input, adminSession.email);
}
