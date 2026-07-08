"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, Save, SquarePen } from "lucide-react";

import { AdminPublishControls } from "@/components/admin/AdminPublishControls";
import { MarkdownEditorClient } from "@/components/admin/MarkdownEditorClient";
import { SeriesOrderInput } from "@/components/admin/SeriesOrderInput";
import {
  TaxonomyPicker,
  type TaxonomyPickerOption,
} from "@/components/admin/TaxonomyPicker";
import { AdminWysiwygEditorClient } from "@/components/admin/wysiwyg/AdminWysiwygEditorClient";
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
  featured: boolean;
};

type EditorPublicationState = {
  id: string;
  title: string;
  slug: string;
  status: string;
  publishedAt: string | null;
  featured: boolean;
};

type DraftFieldErrors = Partial<Record<keyof DraftFormState | "form", string>>;

const invalidSlugMessage = "URL 路径只能使用小写字母、数字和连字符。";
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function slugifyTitle(title: string) {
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
    featured: post?.featured ?? false,
  };
}

function validateDraft(form: DraftFormState): DraftFieldErrors {
  const errors: DraftFieldErrors = {};
  const slug = form.slug.trim().toLowerCase();
  const hasSeries = Boolean(form.seriesId || form.newSeriesName.trim());

  if (!form.title.trim()) {
    errors.title = "标题不能为空。";
  }

  if (!form.bodyMarkdown.trim()) {
    errors.bodyMarkdown = "正文不能为空。";
  }

  if (!slugPattern.test(slug)) {
    errors.slug = invalidSlugMessage;
  }

  if (form.seriesOrder.trim()) {
    const numericSeriesOrder = Number(form.seriesOrder);

    if (!hasSeries) {
      errors.seriesOrder = "设置排序前请先选择系列。";
    } else if (!Number.isInteger(numericSeriesOrder) || numericSeriesOrder < 1) {
      errors.seriesOrder = "系列排序必须是正整数。";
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
  const [publicationState, setPublicationState] =
    useState<EditorPublicationState>({
      id: post?.id ?? "",
      title: post?.title ?? "",
      slug: post?.slug ?? "",
      status: post?.status ?? "DRAFT",
      publishedAt: post?.publishedAt ?? null,
      featured: post?.featured ?? false,
    });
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
        featured: nextForm.featured,
      }),
    });

    const payload = (await response.json().catch(() => null)) as
      | {
          message?: string;
          fieldErrors?: DraftFieldErrors;
          post?: {
            id: string;
            title: string;
            slug: string;
            status: string;
            publishedAt: string | null;
            featured: boolean;
            categoryId: string | null;
            seriesId: string | null;
            seriesOrder: number | null;
            tagIds: string[];
          };
        }
      | null;

    if (!response.ok) {
      setErrors(payload?.fieldErrors ?? { form: "草稿保存失败。" });
      return;
    }

    if (payload?.post?.id) {
      setSavedPostId(payload.post.id);
      setPublicationState({
        id: payload.post.id,
        title: payload.post.title,
        slug: payload.post.slug,
        status: payload.post.status,
        publishedAt: payload.post.publishedAt,
        featured: payload.post.featured,
      });
    }

    setForm({
      ...nextForm,
      featured: payload?.post?.featured ?? nextForm.featured,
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
    setStatus(payload?.message ?? "草稿已保存");
    startTransition(() => {
      router.refresh();
    });
  }

  function handlePublicationMutation(nextPost: {
    id: string;
    title: string;
    slug: string;
    status: string;
    publishedAt: string | null;
    featured: boolean;
  }) {
    setPublicationState(nextPost);
    setForm((current) => ({
      ...current,
      featured: nextPost.featured,
    }));
    setStatus(nextPost.status === "PUBLISHED" ? "文章已发布" : "文章状态已更新");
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
            返回仪表盘
          </Link>
          <h1 className="mt-5 text-[28px] font-semibold leading-[1.2] text-lab-text max-[360px]:text-[20px]">
            {mode === "create" ? "新建草稿" : "编辑草稿"}
          </h1>
          <p className="mt-3 text-[16px] leading-[1.5] text-lab-text-muted">
            将技术笔记先保存为聚焦的 Markdown 草稿。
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
          {savedPostId ? (
            <AdminPublishControls
              postId={savedPostId}
              title={publicationState.title}
              status={publicationState.status}
              featured={publicationState.featured}
              onMutated={handlePublicationMutation}
            />
          ) : null}
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lab border border-[var(--lab-border-active)] bg-lab-accent px-4 text-[14px] font-semibold leading-[1.4] text-lab-base hover:bg-lab-text disabled:cursor-not-allowed disabled:opacity-70"
            disabled={isPending}
            onClick={saveDraft}
          >
            <Save aria-hidden="true" className="h-4 w-4" />
            保存草稿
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

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 space-y-5 rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface p-4 sm:p-6">
          <TextInput
            label="标题"
            value={form.title}
            error={errors.title}
            placeholder="React Server Components 笔记"
            onChange={updateTitle}
          />
          <TextInput
            label="URL 路径"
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
              摘要
            </label>
            <textarea
              id="post-excerpt"
              value={form.excerpt}
              rows={3}
              className="mt-2 block w-full resize-y rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-3 py-2 text-[16px] leading-[1.5] text-lab-text outline-none transition-colors duration-150 placeholder:text-lab-muted focus:border-[var(--lab-border-active)]"
              placeholder="用于列表和公开卡片的简短摘要。"
              onChange={(event) => updateForm({ excerpt: event.target.value })}
            />
          </div>

          {mode === "create" ? (
            <AdminWysiwygEditorClient
              value={form.bodyMarkdown}
              error={errors.bodyMarkdown}
              onMarkdownChange={(bodyMarkdown) => updateForm({ bodyMarkdown })}
            />
          ) : (
            <>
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
                  编辑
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
                  预览
                </button>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div
                  className={`min-w-0 ${activeTab === "edit" ? "block" : "hidden lg:block"}`}
                >
                  <MarkdownEditorClient
                    id="post-body-markdown"
                    label="正文"
                    value={form.bodyMarkdown}
                    error={errors.bodyMarkdown}
                    onChange={(bodyMarkdown) => updateForm({ bodyMarkdown })}
                  />
                </div>

                <section
                  aria-label="正文预览"
                  className={`min-h-[520px] min-w-0 overflow-hidden rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base p-4 ${
                    activeTab === "preview" ? "block" : "hidden lg:block"
                  }`}
                >
                  <p className="font-mono text-[13px] leading-[1.4] text-lab-accent">
                    预览
                  </p>
                  <MarkdownPreview markdown={form.bodyMarkdown} />
                </section>
              </div>
            </>
          )}
        </section>

        <aside className="grid gap-5 rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface p-4 sm:p-6 xl:grid-cols-2 2xl:block 2xl:space-y-5">
          <div>
            <p className="font-mono text-[13px] leading-[1.4] text-lab-accent">
              状态
            </p>
            <p className="mt-2 inline-flex min-h-9 items-center rounded-lab border border-[var(--lab-border-active)] px-3 font-mono text-[13px] leading-[1.4] text-lab-accent">
              {publicationState.status === "PUBLISHED" ? "已发布" : "草稿"}
            </p>
            {publicationState.featured ? (
              <p className="mt-2 inline-flex min-h-9 items-center rounded-lab border border-[var(--lab-border-active)] px-3 font-mono text-[13px] leading-[1.4] text-lab-accent">
                精选
              </p>
            ) : null}
          </div>
          <TextInput
            label="封面图 URL"
            type="url"
            value={form.coverImage}
            error={errors.coverImage}
            placeholder="https://example.com/cover.png"
            onChange={(value) => updateForm({ coverImage: value })}
          />
          <TaxonomyPicker
            kind="category"
            label="分类"
            newLabel="新建分类"
            emptyLabel="未分类"
            options={categoryOptions}
            value={form.categoryId}
            newValue={form.newCategoryName}
            error={errors.newCategoryName ?? errors.categoryId}
            placeholder="架构"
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
            label="标签"
            newLabel="新建标签"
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
            label="系列"
            newLabel="新建系列"
            emptyLabel="无系列"
            options={seriesPickerOptions}
            value={form.seriesId}
            newValue={form.newSeriesName}
            error={errors.newSeriesName ?? errors.seriesId}
            placeholder="构建日志"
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
