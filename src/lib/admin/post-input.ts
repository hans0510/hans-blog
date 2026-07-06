import "server-only";

import { z } from "zod";

export const invalidSlugMessage =
  "Use lowercase letters, numbers, and hyphens only.";
export const duplicateSlugMessage =
  "This slug is already used by another note.";
export const duplicateCategoryMessage =
  "Category already exists. Select it instead.";
export const duplicateTagMessage = "Tag already exists. Select it instead.";
export const duplicateSeriesMessage =
  "Series already exists. Select it instead.";
export const duplicateSeriesOrderMessage =
  "Series order is already used in this series.";
export const missingCategoryMessage = "Selected category was not found.";
export const missingTagMessage = "Selected tag was not found.";
export const missingSeriesMessage = "Selected series was not found.";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const invalidSeriesOrderMessage = "Series order must be a positive number.";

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
  .min(1, { message: "Enter a name." })
  .max(80, { message: "Use 80 characters or fewer." });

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
  .union([
    z.string().trim().url({ message: "Enter a valid cover image URL." }),
    z.literal(""),
    z.null(),
    z.undefined(),
  ])
  .transform((value) => {
    if (typeof value !== "string") {
      return null;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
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
  title: trimmedRequiredString("Title is required."),
  slug: slugSchema,
  excerpt: optionalTrimmedString,
  bodyMarkdown: trimmedRequiredString("Markdown body is required."),
  coverImage: coverImageSchema,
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
      message: "Select a series before setting order.",
    });
  }
});

export const createPostInputSchema = baseDraftInputSchema;

export const editPostInputSchema = baseDraftInputSchema.extend({
  id: trimmedRequiredString("Post id is required."),
});

export const deletePostInputSchema = z.object({
  id: trimmedRequiredString("Post id is required."),
});

export type CreatePostInput = z.infer<typeof createPostInputSchema>;
export type EditPostInput = z.infer<typeof editPostInputSchema>;
export type DeletePostInput = z.infer<typeof deletePostInputSchema>;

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
  return title
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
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
