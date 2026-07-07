import readingTime, { type ReadTimeResults } from "reading-time";

import { PublicationStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db/prisma";

export type PublicTaxonomy = {
  id: string;
  name: string;
  slug: string;
};

export type PublicSeries = {
  id: string;
  title: string;
  slug: string;
};

export type PublicPostSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  status: typeof PublicationStatus.PUBLISHED;
  coverImage: string | null;
  publishedAt: string;
  category: PublicTaxonomy | null;
  series: PublicSeries | null;
  tags: PublicTaxonomy[];
  readingTime: ReadTimeResults;
};

export type PublicPostDetail = PublicPostSummary & {
  bodyMarkdown: string;
};

const publishedPostWhere = {
  status: PublicationStatus.PUBLISHED,
  publishedAt: {
    not: null,
  },
} as const;

const publicPostInclude = {
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  series: {
    select: {
      id: true,
      title: true,
      slug: true,
    },
  },
  tags: {
    select: {
      tag: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  },
};

type PublicPostRecord = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  bodyMarkdown: string;
  status: string;
  coverImage: string | null;
  publishedAt: Date | null;
  category: PublicTaxonomy | null;
  series: PublicSeries | null;
  tags: { tag: PublicTaxonomy }[];
};

function mapPublicPostSummary(post: PublicPostRecord): PublicPostSummary {
  if (!post.publishedAt || post.status !== PublicationStatus.PUBLISHED) {
    throw new Error("Public post mapper received an unpublished post");
  }

  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    status: PublicationStatus.PUBLISHED,
    coverImage: post.coverImage,
    publishedAt: post.publishedAt.toISOString(),
    category: post.category,
    series: post.series,
    tags: post.tags
      .map(({ tag }) => tag)
      .sort((left, right) => left.name.localeCompare(right.name)),
    readingTime: readingTime(post.bodyMarkdown),
  };
}

function mapPublicPostDetail(post: PublicPostRecord): PublicPostDetail {
  return {
    ...mapPublicPostSummary(post),
    bodyMarkdown: post.bodyMarkdown,
  };
}

export async function getPublishedPostList(): Promise<PublicPostSummary[]> {
  const posts = await prisma.post.findMany({
    where: publishedPostWhere,
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    include: publicPostInclude,
  });

  return posts.map(mapPublicPostSummary);
}

export async function getPublishedPostBySlug(
  slug: string,
): Promise<PublicPostDetail | null> {
  const post = await prisma.post.findFirst({
    where: {
      ...publishedPostWhere,
      slug,
    },
    include: publicPostInclude,
  });

  return post ? mapPublicPostDetail(post) : null;
}
