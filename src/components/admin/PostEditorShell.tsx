"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, Save, SquarePen } from "lucide-react";

import { MarkdownEditorClient } from "@/components/admin/MarkdownEditorClient";
import { SeriesOrderInput } from "@/components/admin/SeriesOrderInput";
import {
  TaxonomyPicker,
  type TaxonomyPickerOption,
} from "@/components/admin/TaxonomyPicker";
import { MarkdownPreview } from "@/components/markdown/MarkdownPreview";
import type {
  AdminPostEditorPost,
  AdminSeriesOption,
  AdminTaxonomyOption,
} from "@/lib/admin/post-queries";

type PostEditorShellProps = {
  mode: "create" | "edit";
  post?: AdminPostEditorPost | null;
  categories: AdminTaxonomyOption[];
  tags: AdminTaxonomyOption[];
  series: AdminSeriesOption[];
};

type DraftFormState = {
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  bodyMarkdown: string;
  categoryId: string;
  newCategoryName: string;
  tagIds: string[];
  newTagNames: string;
  seriesId: string;
  newSeriesName: string;
  seriesOrder: string;
};

type DraftFieldErrors = Partial<Record<keyof DraftFormState | "form", string>>;

const invalidSlugMessage = "Use lowercase letters, numbers, and hyphens only.";
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function slugifyTitle(title: string) {
  return title
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function createInitialState(post?: AdminPostEditorPost | null): DraftFormState {
  return {
    title: post?.title ?? "",
    slug: post?.slug ?? "",
    excerpt: post?.excerpt ?? "",
    coverImage: post?.coverImage ?? "",
    bodyMarkdown: post?.bodyMarkdown ?? "",
    categoryId: post?.category?.id ?? "",
    newCategoryName: "",
    tagIds: post?.tags.map((tag) => tag.id) ?? [],
    newTagNames: "",
    seriesId: post?.series?.id ?? "",
    newSeriesName: "",
    seriesOrder: post?.seriesOrder ? String(post.seriesOrder) : "",
  };
}

function validateDraft(form: DraftFormState): DraftFieldErrors {
  const errors: DraftFieldErrors = {};
  const slug = form.slug.trim().toLowerCase();
  const hasSeries = Boolean(form.seriesId || form.newSeriesName.trim());

  if (!form.title.trim()) {
    errors.title = "Title is required.";
  }

  if (!form.bodyMarkdown.trim()) {
    errors.bodyMarkdown = "Markdown body is required.";
  }

  if (!slugPattern.test(slug)) {
    errors.slug = invalidSlugMessage;
  }

  if (form.seriesOrder.trim()) {
    const numericSeriesOrder = Number(form.seriesOrder);

    if (!hasSeries) {
      errors.seriesOrder = "Select a series before setting order.";
    } else if (!Number.isInteger(numericSeriesOrder) || numericSeriesOrder < 1) {
      errors.seriesOrder = "Series order must be a positive number.";
    }
  }

  return errors;
}

function splitTaxonomyNames(value: string) {
  return Array.from(
    new Set(
      value
        .split(/[,\n]/)
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  );
}

function taxonomyOptions(
  options: AdminTaxonomyOption[],
): TaxonomyPickerOption[] {
  return options.map((option) => ({
    id: option.id,
    label: option.name,
    slug: option.slug,
  }));
}

function seriesOptions(options: AdminSeriesOption[]): TaxonomyPickerOption[] {
  return options.map((option) => ({
    id: option.id,
    label: option.title,
    slug: option.slug,
  }));
}

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p role="alert" className="mt-2 text-[14px] leading-[1.4] text-[#ff8a8a]">
      {message}
    </p>
  );
}

function TextInput({
  label,
  value,
  error,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "url";
}) {
  const inputId = useId();

  return (
    <div>
      <label
        htmlFor={inputId}
        className="text-[14px] leading-[1.4] text-lab-text-muted"
      >
        {label}
      </label>
      <input
        id={inputId}
        type={type}
        value={value}
        placeholder={placeholder}
        className="mt-2 block min-h-11 w-full rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-3 text-[16px] leading-[1.5] text-lab-text outline-none transition-colors duration-150 placeholder:text-lab-muted focus:border-[var(--lab-border-active)]"
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError message={error} />
    </div>
  );
}

export function PostEditorShell({
  mode,
  post,
  categories,
  tags,
  series,
}: PostEditorShellProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState(() => createInitialState(post));
  const [savedPostId, setSavedPostId] = useState(post?.id ?? "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(mode === "edit");
  const [errors, setErrors] = useState<DraftFieldErrors>({});
  const [status, setStatus] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");
  const hasSeries = Boolean(form.seriesId || form.newSeriesName.trim());
  const categoryOptions = taxonomyOptions(categories);
  const tagOptions = taxonomyOptions(tags);
  const seriesPickerOptions = seriesOptions(series);

  function updateForm(patch: Partial<DraftFormState>) {
    setForm((current) => ({
      ...current,
      ...patch,
    }));
  }

  function updateTitle(title: string) {
    setForm((current) => ({
      ...current,
      title,
      slug: slugManuallyEdited ? current.slug : slugifyTitle(title),
    }));
  }

  async function saveDraft() {
    const nextForm = {
      ...form,
      slug: form.slug.trim().toLowerCase(),
    };
    const nextErrors = validateDraft(nextForm);

    setStatus(null);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const operation = savedPostId ? "edit" : "create";
    const response = await fetch(`/api/admin/posts/${operation}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "same-origin",
      body: JSON.stringify({
        ...nextForm,
        id: savedPostId || undefined,
        categoryId: nextForm.categoryId || null,
        newCategoryName: nextForm.newCategoryName.trim(),
        tagIds: nextForm.tagIds,
        newTagNames: splitTaxonomyNames(nextForm.newTagNames),
        seriesId: nextForm.seriesId || null,
        newSeriesName: nextForm.newSeriesName.trim(),
      }),
    });

    const payload = (await response.json().catch(() => null)) as
      | {
          fieldErrors?: DraftFieldErrors;
          post?: {
            id: string;
            categoryId: string | null;
            seriesId: string | null;
            seriesOrder: number | null;
            tagIds: string[];
          };
        }
      | null;

    if (!response.ok) {
      setErrors(payload?.fieldErrors ?? { form: "Draft save failed." });
      return;
    }

    if (payload?.post?.id) {
      setSavedPostId(payload.post.id);
    }

    setForm({
      ...nextForm,
      categoryId: payload?.post?.categoryId ?? nextForm.categoryId,
      newCategoryName: "",
      tagIds: payload?.post?.tagIds ?? nextForm.tagIds,
      newTagNames: "",
      seriesId: payload?.post?.seriesId ?? nextForm.seriesId,
      newSeriesName: "",
      seriesOrder:
        payload?.post?.seriesOrder === null
          ? ""
          : String(payload?.post?.seriesOrder ?? nextForm.seriesOrder),
    });
    setErrors({});
    setStatus("Draft saved");
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center gap-2 rounded-lab border border-[var(--lab-border-hairline)] px-3 text-[14px] leading-[1.4] text-lab-text-muted hover:border-[var(--lab-border-active)] hover:bg-lab-surface-strong hover:text-lab-text"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to dashboard
          </Link>
          <h1 className="mt-5 text-[28px] font-semibold leading-[1.2] text-lab-text max-[360px]:text-[20px]">
            {mode === "create" ? "New draft" : "Edit draft"}
          </h1>
          <p className="mt-3 text-[16px] leading-[1.5] text-lab-text-muted">
            Capture technical notes as focused Markdown drafts.
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          {status ? (
            <p
              role="status"
              className="rounded-lab border border-[var(--lab-border-active)] px-3 py-2 text-[14px] leading-[1.4] text-lab-accent"
            >
              {status}
            </p>
          ) : null}
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lab border border-[var(--lab-border-active)] bg-lab-accent px-4 text-[14px] font-semibold leading-[1.4] text-lab-base hover:bg-lab-text disabled:cursor-not-allowed disabled:opacity-70"
            disabled={isPending}
            onClick={saveDraft}
          >
            <Save aria-hidden="true" className="h-4 w-4" />
            Save draft
          </button>
        </div>
      </header>

      {errors.form ? (
        <p
          role="alert"
          className="rounded-lab border border-[rgba(255,107,107,0.32)] bg-[rgba(255,107,107,0.08)] px-4 py-3 text-[14px] leading-[1.4] text-[#ff8a8a]"
        >
          {errors.form}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 space-y-5 rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface p-4 sm:p-6">
          <TextInput
            label="Title"
            value={form.title}
            error={errors.title}
            placeholder="React Server Components notes"
            onChange={updateTitle}
          />
          <TextInput
            label="Slug"
            value={form.slug}
            error={errors.slug}
            placeholder="react-server-components-notes"
            onChange={(value) => {
              setSlugManuallyEdited(true);
              updateForm({ slug: value });
            }}
          />
          <div>
            <label
              htmlFor="post-excerpt"
              className="text-[14px] leading-[1.4] text-lab-text-muted"
            >
              Excerpt
            </label>
            <textarea
              id="post-excerpt"
              value={form.excerpt}
              rows={3}
              className="mt-2 block w-full resize-y rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-3 py-2 text-[16px] leading-[1.5] text-lab-text outline-none transition-colors duration-150 placeholder:text-lab-muted focus:border-[var(--lab-border-active)]"
              placeholder="Short summary for list and future public cards."
              onChange={(event) => updateForm({ excerpt: event.target.value })}
            />
          </div>

          <div className="flex rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base p-1 lg:hidden">
            <button
              type="button"
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lab px-3 text-[14px] leading-[1.4] ${
                activeTab === "edit"
                  ? "bg-lab-surface-strong text-lab-accent"
                  : "text-lab-text-muted"
              }`}
              onClick={() => setActiveTab("edit")}
            >
              <SquarePen aria-hidden="true" className="h-4 w-4" />
              Edit
            </button>
            <button
              type="button"
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lab px-3 text-[14px] leading-[1.4] ${
                activeTab === "preview"
                  ? "bg-lab-surface-strong text-lab-accent"
                  : "text-lab-text-muted"
              }`}
              onClick={() => setActiveTab("preview")}
            >
              <Eye aria-hidden="true" className="h-4 w-4" />
              Preview
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div
              className={`min-w-0 ${activeTab === "edit" ? "block" : "hidden lg:block"}`}
            >
              <MarkdownEditorClient
                id="post-body-markdown"
                label="Markdown body"
                value={form.bodyMarkdown}
                error={errors.bodyMarkdown}
                onChange={(bodyMarkdown) => updateForm({ bodyMarkdown })}
              />
            </div>

            <section
              aria-label="Markdown preview"
              className={`min-h-[360px] min-w-0 overflow-hidden rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base p-4 ${
                activeTab === "preview" ? "block" : "hidden lg:block"
              }`}
            >
              <p className="font-mono text-[13px] leading-[1.4] text-lab-accent">
                preview
              </p>
              <MarkdownPreview markdown={form.bodyMarkdown} />
            </section>
          </div>
        </section>

        <aside className="space-y-5 rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface p-4 sm:p-6">
          <div>
            <p className="font-mono text-[13px] leading-[1.4] text-lab-accent">
              status
            </p>
            <p className="mt-2 inline-flex min-h-9 items-center rounded-lab border border-[var(--lab-border-active)] px-3 font-mono text-[13px] leading-[1.4] text-lab-accent">
              DRAFT
            </p>
          </div>
          <TextInput
            label="Cover image URL"
            type="url"
            value={form.coverImage}
            error={errors.coverImage}
            placeholder="https://example.com/cover.png"
            onChange={(value) => updateForm({ coverImage: value })}
          />
          <TaxonomyPicker
            kind="category"
            label="Category"
            newLabel="New category"
            emptyLabel="No category"
            options={categoryOptions}
            value={form.categoryId}
            newValue={form.newCategoryName}
            error={errors.newCategoryName ?? errors.categoryId}
            placeholder="Architecture"
            onValueChange={(categoryId) =>
              updateForm({
                categoryId,
                newCategoryName: "",
              })
            }
            onNewValueChange={(newCategoryName) =>
              updateForm({
                categoryId: newCategoryName.trim() ? "" : form.categoryId,
                newCategoryName,
              })
            }
          />
          <TaxonomyPicker
            kind="tags"
            label="Tags"
            newLabel="New tags"
            options={tagOptions}
            values={form.tagIds}
            newValue={form.newTagNames}
            error={errors.newTagNames ?? errors.tagIds}
            placeholder="Next.js, Prisma"
            onValuesChange={(tagIds) => updateForm({ tagIds })}
            onNewValueChange={(newTagNames) => updateForm({ newTagNames })}
          />
          <TaxonomyPicker
            kind="series"
            label="Series"
            newLabel="New series"
            emptyLabel="No series"
            options={seriesPickerOptions}
            value={form.seriesId}
            newValue={form.newSeriesName}
            error={errors.newSeriesName ?? errors.seriesId}
            placeholder="Build Log"
            onValueChange={(seriesId) =>
              updateForm({
                seriesId,
                newSeriesName: "",
                seriesOrder: seriesId ? form.seriesOrder : "",
              })
            }
            onNewValueChange={(newSeriesName) =>
              updateForm({
                seriesId: newSeriesName.trim() ? "" : form.seriesId,
                newSeriesName,
                seriesOrder:
                  newSeriesName.trim() || form.seriesId
                    ? form.seriesOrder
                    : "",
              })
            }
          />
          {hasSeries ? (
            <SeriesOrderInput
              value={form.seriesOrder}
              error={errors.seriesOrder}
              onChange={(seriesOrder) => updateForm({ seriesOrder })}
            />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
