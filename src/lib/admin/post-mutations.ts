import "server-only";

import { PublicationStatus } from "@/generated/prisma/enums";
import {
  AdminPostValidationError,
  duplicateCategoryMessage,
  duplicateSeriesMessage,
  duplicateSeriesOrderMessage,
  duplicateSlugMessage,
  duplicateTagMessage,
  missingCategoryMessage,
  missingSeriesMessage,
  missingTagMessage,
  normalizeTaxonomySlug,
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
    categoryId: string | null;
    seriesId: string | null;
    seriesOrder: number | null;
    tagIds: string[];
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
    categoryId: string | null;
    seriesId: string | null;
    seriesOrder: number | null;
    tagIds: string[];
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
      categoryId: post.categoryId,
      seriesId: post.seriesId,
      seriesOrder: post.seriesOrder,
      tagIds: post.tagIds,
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

type TaxonomyWriteClient = Pick<
  typeof prisma,
  "category" | "tag" | "series" | "post" | "postTag"
>;

async function resolveCategoryInput(
  tx: TaxonomyWriteClient,
  input: CreatePostInput | EditPostInput,
) {
  if (input.newCategoryName.trim()) {
    const slug = normalizeTaxonomySlug(input.newCategoryName);
    const existingCategory = await tx.category.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (existingCategory) {
      throw new AdminPostValidationError({
        newCategoryName: duplicateCategoryMessage,
      });
    }

    const category = await tx.category.create({
      data: {
        name: input.newCategoryName,
        slug,
      },
      select: { id: true },
    });

    return category.id;
  }

  if (!input.categoryId) {
    return null;
  }

  const category = await tx.category.findUnique({
    where: { id: input.categoryId },
    select: { id: true },
  });

  if (!category) {
    throw new AdminPostValidationError({
      categoryId: missingCategoryMessage,
    });
  }

  return category.id;
}

async function resolveTagInputs(
  tx: TaxonomyWriteClient,
  input: CreatePostInput | EditPostInput,
) {
  const tagIds = [...input.tagIds];

  if (tagIds.length > 0) {
    const existingTags = await tx.tag.findMany({
      where: {
        id: {
          in: tagIds,
        },
      },
      select: { id: true },
    });

    if (existingTags.length !== tagIds.length) {
      throw new AdminPostValidationError({
        tagIds: missingTagMessage,
      });
    }
  }

  for (const tagName of input.newTagNames) {
    const slug = normalizeTaxonomySlug(tagName);
    const existingTag = await tx.tag.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (existingTag) {
      throw new AdminPostValidationError({
        newTagNames: duplicateTagMessage,
      });
    }

    const tag = await tx.tag.create({
      data: {
        name: tagName,
        slug,
      },
      select: { id: true },
    });
    tagIds.push(tag.id);
  }

  return Array.from(new Set(tagIds));
}

async function resolveSeriesInput(
  tx: TaxonomyWriteClient,
  input: CreatePostInput | EditPostInput,
) {
  if (input.newSeriesName.trim()) {
    const slug = normalizeTaxonomySlug(input.newSeriesName);
    const existingSeries = await tx.series.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (existingSeries) {
      throw new AdminPostValidationError({
        newSeriesName: duplicateSeriesMessage,
      });
    }

    const series = await tx.series.create({
      data: {
        title: input.newSeriesName,
        slug,
      },
      select: { id: true },
    });

    return series.id;
  }

  if (!input.seriesId) {
    return null;
  }

  const series = await tx.series.findUnique({
    where: { id: input.seriesId },
    select: { id: true },
  });

  if (!series) {
    throw new AdminPostValidationError({
      seriesId: missingSeriesMessage,
    });
  }

  return series.id;
}

async function validateSeriesOrderAvailable(
  tx: TaxonomyWriteClient,
  seriesId: string | null,
  seriesOrder: number | null,
  currentPostId?: string,
) {
  if (!seriesId || seriesOrder === null) {
    return;
  }

  const existingPost = await tx.post.findFirst({
    where: {
      seriesId,
      seriesOrder,
      id: currentPostId
        ? {
            not: currentPostId,
          }
        : undefined,
    },
    select: { id: true },
  });

  if (existingPost) {
    throw new AdminPostValidationError({
      seriesOrder: duplicateSeriesOrderMessage,
    });
  }
}

async function replacePostTags(
  tx: TaxonomyWriteClient,
  postId: string,
  tagIds: string[],
) {
  await tx.postTag.deleteMany({
    where: { postId },
  });

  await Promise.all(
    tagIds.map((tagId) =>
      tx.postTag.create({
        data: {
          postId,
          tagId,
        },
      }),
    ),
  );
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
    const post = await prisma.$transaction(async (tx) => {
      const categoryId = await resolveCategoryInput(tx, parsedInput);
      const tagIds = await resolveTagInputs(tx, parsedInput);
      const seriesId = await resolveSeriesInput(tx, parsedInput);
      const seriesOrder = seriesId ? parsedInput.seriesOrder : null;

      await validateSeriesOrderAvailable(tx, seriesId, seriesOrder);

      const createdPost = await tx.post.create({
        data: {
          ...draftWriteData(parsedInput),
          categoryId,
          seriesId,
          seriesOrder,
        },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          updatedAt: true,
          categoryId: true,
          seriesId: true,
          seriesOrder: true,
        },
      });

      await replacePostTags(tx, createdPost.id, tagIds);

      return {
        ...createdPost,
        tagIds,
      };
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
    const post = await prisma.$transaction(async (tx) => {
      const categoryId = await resolveCategoryInput(tx, parsedInput);
      const tagIds = await resolveTagInputs(tx, parsedInput);
      const seriesId = await resolveSeriesInput(tx, parsedInput);
      const seriesOrder = seriesId ? parsedInput.seriesOrder : null;

      await validateSeriesOrderAvailable(
        tx,
        seriesId,
        seriesOrder,
        parsedInput.id,
      );

      const updatedPost = await tx.post.update({
        where: {
          id: parsedInput.id,
        },
        data: {
          ...draftWriteData(parsedInput),
          categoryId,
          seriesId,
          seriesOrder,
        },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          updatedAt: true,
          categoryId: true,
          seriesId: true,
          seriesOrder: true,
        },
      });

      await replacePostTags(tx, updatedPost.id, tagIds);

      return {
        ...updatedPost,
        tagIds,
      };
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
