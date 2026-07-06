import Link from "next/link";
import {
  FilePlus,
  Folder,
  ListOrdered,
  SquarePen,
  Tag,
} from "lucide-react";

import { DeletePostDialog } from "@/components/admin/DeletePostDialog";
import type { AdminPostSummary } from "@/lib/admin/post-queries";

type AdminPostListProps = {
  posts: AdminPostSummary[];
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDate(value: string) {
  return dateFormatter.format(new Date(value));
}

function seriesLabel(post: AdminPostSummary) {
  if (!post.series) {
    return "No series";
  }

  return post.seriesOrder
    ? `${post.series.title} #${post.seriesOrder}`
    : post.series.title;
}

function metadataLabel(post: AdminPostSummary) {
  const parts = [
    post.category ? post.category.name : "No category",
    `${post.tags.length} tags`,
    seriesLabel(post),
  ];

  return parts.join(" · ");
}

export function AdminPostList({ posts }: AdminPostListProps) {
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[14px] leading-[1.4] text-lab-accent">
            Admin / articles
          </p>
          <h1 className="mt-3 text-[28px] font-semibold leading-[1.2] text-lab-text max-[360px]:text-[20px]">
            Draft Library
          </h1>
          <p className="mt-3 text-[16px] leading-[1.5] text-lab-text-muted">
            Manage all technical notes sorted by most recent edits.
          </p>
        </div>
        <Link
          href="/admin/posts/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lab border border-[var(--lab-border-active)] bg-lab-accent px-4 text-[14px] font-semibold leading-[1.4] text-lab-base hover:bg-lab-text"
        >
          <FilePlus aria-hidden="true" className="h-4 w-4" />
          New article
        </Link>
      </header>

      <section className="overflow-hidden rounded-lab border border-[var(--lab-border-hairline)] bg-lab-surface shadow-[inset_0_1px_0_rgba(232,240,248,0.04)]">
        {posts.length > 0 ? (
          <ul>
            {posts.map((post) => (
              <li
                key={post.id}
                data-testid={`post-row-${post.id}`}
                className="grid gap-4 border-b border-[var(--lab-border-hairline)] p-4 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_260px_auto]"
              >
                <div className="min-w-0">
                  <Link
                    href={`/admin/posts/${post.id}`}
                    data-testid="admin-post-title"
                    className="block truncate text-[16px] font-semibold leading-[1.3] text-lab-text hover:text-lab-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-accent"
                  >
                    {post.title}
                  </Link>
                  <p className="mt-1 truncate font-mono text-[13px] leading-[1.4] text-lab-muted">
                    /{post.slug}
                  </p>
                  <p className="mt-2 line-clamp-2 text-[14px] leading-[1.4] text-lab-text-muted">
                    {post.excerpt || "No excerpt yet."}
                  </p>
                </div>

                <div className="min-w-0 text-[14px] leading-[1.4] text-lab-text-muted">
                  <p className="font-mono text-[13px] text-lab-muted">
                    Updated {formatDate(post.updatedAt)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="inline-flex min-h-8 items-center gap-1 rounded-lab border border-[var(--lab-border-hairline)] px-2">
                      <Folder aria-hidden="true" className="h-3.5 w-3.5" />
                      {post.category?.name ?? "No category"}
                    </span>
                    <span className="inline-flex min-h-8 items-center gap-1 rounded-lab border border-[var(--lab-border-hairline)] px-2">
                      <Tag aria-hidden="true" className="h-3.5 w-3.5" />
                      {post.tags.length} tags
                    </span>
                    <span className="inline-flex min-h-8 items-center gap-1 rounded-lab border border-[var(--lab-border-hairline)] px-2">
                      <ListOrdered
                        aria-hidden="true"
                        className="h-3.5 w-3.5"
                      />
                      {seriesLabel(post)}
                    </span>
                  </div>
                  <p className="sr-only">{metadataLabel(post)}</p>
                </div>

                <div className="flex items-center gap-2 lg:justify-end">
                  <Link
                    href={`/admin/posts/${post.id}`}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lab border border-[var(--lab-border-hairline)] px-3 text-[14px] leading-[1.4] text-lab-text-muted hover:border-[var(--lab-border-active)] hover:bg-lab-surface-strong hover:text-lab-text"
                  >
                    <SquarePen aria-hidden="true" className="h-4 w-4" />
                    Edit
                  </Link>
                  <DeletePostDialog postId={post.id} title={post.title} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5 sm:p-6">
            <h2
              className="text-[20px] font-semibold leading-[1.2] text-lab-text"
              lang="zh-Hans"
            >
              还没有草稿
            </h2>
            <p
              className="mt-3 text-[16px] leading-[1.5] text-lab-text-muted"
              lang="zh-Hans"
            >
              创建第一篇技术笔记，先保存为草稿。
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
