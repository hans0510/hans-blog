import "server-only";

import { z } from "zod";

export const invalidSlugMessage =
  "Use lowercase letters, numbers, and hyphens only.";
export const duplicateSlugMessage =
  "This slug is already used by another note.";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const trimmedRequiredString = (message: string) =>
  z.string().trim().min(1, { message });

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .default("");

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
