import type { ReactNode } from "react";

import { ArticleHeader } from "@/components/public/content/ArticleHeader";
import { ArticleMarkdown } from "@/components/public/content/ArticleMarkdown";
import { SeriesNavigation } from "@/components/public/content/SeriesNavigation";
import { TableOfContents } from "@/components/public/content/TableOfContents";
import type { PublicMarkdownHeading } from "@/lib/markdown/public-render";
import type {
  PublicPostDetail,
  PublicSeriesNavigation,
} from "@/lib/public/content-queries";

type ArticlePageProps = {
  headings: PublicMarkdownHeading[];
  markdown: ReactNode;
  post: PublicPostDetail;
  seriesNavigation: PublicSeriesNavigation;
};

export function ArticlePage({
  headings,
  markdown,
  post,
  seriesNavigation,
}: ArticlePageProps) {
  return (
    <article
      data-testid="article-detail"
      className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8"
    >
      <ArticleHeader post={post} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,720px)_280px]">
        <div className="min-w-0 space-y-8">
          <TableOfContents headings={headings} variant="mobile" />
          <ArticleMarkdown content={markdown} />
          <SeriesNavigation navigation={seriesNavigation} />
        </div>

        <aside className="min-w-0">
          <TableOfContents headings={headings} variant="desktop" />
        </aside>
      </div>
    </article>
  );
}
