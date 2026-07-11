import "server-only";

import { z } from "zod";

import {
  hasOnlyAllowedMarkdownImageDestinations,
  isAllowedCoverImageUrl,
} from "@/lib/security/url-policy";

export const invalidSlugMessage =
  "URL 路径只能使用小写字母、数字和连字符。";
export const duplicateSlugMessage = "这个 URL 路径已被其他笔记使用。";
export const duplicateCategoryMessage =
  "这个分类已存在，请直接选择。";
export const duplicateTagMessage = "这个标签已存在，请直接选择。";
export const duplicateSeriesMessage = "这个系列已存在，请直接选择。";
export const duplicateSeriesOrderMessage = "这个系列排序已被使用。";
export const missingCategoryMessage = "选择的分类不存在。";
export const missingTagMessage = "选择的标签不存在。";
export const missingSeriesMessage = "选择的系列不存在。";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const invalidSeriesOrderMessage = "系列排序必须是正整数。";
const invalidBodyImageMessage = "正文包含不受支持的图片地址。";

const trimmedRequiredString = (message: string) =>
  z.string().trim().min(1, { message });

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .default("");

const optionalTaxonomyIdSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => (typeof value === "string" ? value.trim() : ""));

export const taxonomyNameInputSchema = z
  .string()
  .trim()
  .min(1, { message: "请输入名称。" })
  .max(80, { message: "名称不能超过 80 个字符。" });

const taxonomyNamesSchema = z
  .array(taxonomyNameInputSchema)
  .optional()
  .default([])
  .transform((names) => Array.from(new Set(names)));

const taxonomyIdsSchema = z
  .array(z.string().trim().min(1))
  .optional()
  .default([])
  .transform((ids) => Array.from(new Set(ids)));

const seriesOrderSchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((value, context) => {
    if (value === null || value === undefined) {
      return null;
    }

    if (typeof value === "string" && value.trim() === "") {
      return null;
    }

    const numericValue = typeof value === "number" ? value : Number(value);

    if (!Number.isInteger(numericValue) || numericValue < 1) {
      context.addIssue({
        code: "custom",
        message: invalidSeriesOrderMessage,
      });
      return z.NEVER;
    }

    return numericValue;
  });

const coverImageSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (typeof value !== "string") {
      return null;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(isAllowedCoverImageUrl, {
    message: "请输入有效的封面图 URL。",
  });

const slugSchema = z
  .string()
  .trim()
  .transform(normalizeEditableSlug)
  .pipe(
    z
      .string()
      .min(1, { message: invalidSlugMessage })
      .regex(slugPattern, { message: invalidSlugMessage }),
  );

const baseDraftInputSchema = z.object({
  title: trimmedRequiredString("标题不能为空。"),
  slug: slugSchema,
  excerpt: optionalTrimmedString,
  bodyMarkdown: trimmedRequiredString("正文不能为空。").refine(
    hasOnlyAllowedMarkdownImageDestinations,
    { message: invalidBodyImageMessage },
  ),
  coverImage: coverImageSchema,
  featured: z.boolean().optional().default(false),
  categoryId: optionalTaxonomyIdSchema,
  newCategoryName: optionalTrimmedString,
  tagIds: taxonomyIdsSchema,
  newTagNames: taxonomyNamesSchema,
  seriesId: optionalTaxonomyIdSchema,
  newSeriesName: optionalTrimmedString,
  seriesOrder: seriesOrderSchema,
}).superRefine((input, context) => {
  if (
    input.seriesOrder !== null &&
    !input.seriesId &&
    !input.newSeriesName.trim()
  ) {
    context.addIssue({
      code: "custom",
      path: ["seriesOrder"],
      message: "设置排序前请先选择系列。",
    });
  }
});

export const createPostInputSchema = baseDraftInputSchema;

export const editPostInputSchema = baseDraftInputSchema.extend({
  id: trimmedRequiredString("缺少文章 ID。"),
});

export const deletePostInputSchema = z.object({
  id: trimmedRequiredString("缺少文章 ID。"),
});

export const publishPostInputSchema = deletePostInputSchema;
export const unpublishPostInputSchema = deletePostInputSchema;
export const featurePostInputSchema = deletePostInputSchema;
export const unfeaturePostInputSchema = deletePostInputSchema;

export type CreatePostInput = z.infer<typeof createPostInputSchema>;
export type EditPostInput = z.infer<typeof editPostInputSchema>;
export type DeletePostInput = z.infer<typeof deletePostInputSchema>;
export type PublishPostInput = z.infer<typeof publishPostInputSchema>;
export type UnpublishPostInput = z.infer<typeof unpublishPostInputSchema>;
export type FeaturePostInput = z.infer<typeof featurePostInputSchema>;
export type UnfeaturePostInput = z.infer<typeof unfeaturePostInputSchema>;

export type AdminPostFieldErrors = Partial<
  Record<keyof EditPostInput | "form", string>
>;

export class AdminPostValidationError extends Error {
  fieldErrors: AdminPostFieldErrors;

  constructor(fieldErrors: AdminPostFieldErrors) {
    super("Admin post validation failed.");
    this.name = "AdminPostValidationError";
    this.fieldErrors = fieldErrors;
  }
}

export function slugifyPostTitle(title: string) {
  const normalized = title
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  if (normalized) {
    return normalized;
  }

  const fallback = Array.from(title.trim())
    .map((character) => character.codePointAt(0)?.toString(36))
    .filter(Boolean)
    .join("-");

  return fallback ? `u-${fallback}` : "";
}

export function normalizeEditableSlug(slug: string) {
  return slug.trim().toLowerCase();
}

export function normalizeTaxonomySlug(name: string) {
  return slugifyPostTitle(name);
}

export function validationErrorFromZod(error: z.ZodError) {
  const flattened = error.flatten().fieldErrors;
  const fieldErrors = Object.fromEntries(
    Object.entries(flattened)
      .map(([field, messages]) => [
        field,
        Array.isArray(messages) ? messages[0] : undefined,
      ])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  ) as AdminPostFieldErrors;

  return new AdminPostValidationError(fieldErrors);
}

export function parseCreatePostInput(input: unknown) {
  const result = createPostInputSchema.safeParse(input);

  if (!result.success) {
    throw validationErrorFromZod(result.error);
  }

  return result.data;
}

export function parseEditPostInput(input: unknown) {
  const result = editPostInputSchema.safeParse(input);

  if (!result.success) {
    throw validationErrorFromZod(result.error);
  }

  return result.data;
}

export function parseDeletePostInput(input: unknown) {
  const result = deletePostInputSchema.safeParse(input);

  if (!result.success) {
    throw validationErrorFromZod(result.error);
  }

  return result.data;
}

export function parsePublishPostInput(input: unknown) {
  const result = publishPostInputSchema.safeParse(input);

  if (!result.success) {
    throw validationErrorFromZod(result.error);
  }

  return result.data;
}

export function parseUnpublishPostInput(input: unknown) {
  const result = unpublishPostInputSchema.safeParse(input);

  if (!result.success) {
    throw validationErrorFromZod(result.error);
  }

  return result.data;
}

export function parseFeaturePostInput(input: unknown) {
  const result = featurePostInputSchema.safeParse(input);

  if (!result.success) {
    throw validationErrorFromZod(result.error);
  }

  return result.data;
}

export function parseUnfeaturePostInput(input: unknown) {
  const result = unfeaturePostInputSchema.safeParse(input);

  if (!result.success) {
    throw validationErrorFromZod(result.error);
  }

  return result.data;
}
