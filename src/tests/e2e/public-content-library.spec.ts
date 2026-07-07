import { renderToStaticMarkup } from "react-dom/server";

import nextEnv from "@next/env";
import { expect, test } from "@playwright/test";

import { PublicationStatus } from "../../generated/prisma/enums";

const phase4Prefix = "phase-4-";

async function getPrisma() {
  nextEnv.loadEnvConfig(process.cwd());
  const { prisma } = await import("../../lib/db/prisma");

  return prisma;
}

async function cleanupPhase4Fixtures() {
  const prisma = await getPrisma();

  await prisma.post.deleteMany({
    where: {
      slug: {
        startsWith: phase4Prefix,
      },
    },
  });
  await prisma.category.deleteMany({
    where: {
      OR: [
        { slug: { startsWith: phase4Prefix } },
        { name: { startsWith: "第四阶段" } },
      ],
    },
  });
  await prisma.tag.deleteMany({
    where: {
      OR: [
        { slug: { startsWith: phase4Prefix } },
        { name: { startsWith: "第四阶段" } },
      ],
    },
  });
  await prisma.series.deleteMany({
    where: {
      OR: [
        { slug: { startsWith: phase4Prefix } },
        { title: { startsWith: "第四阶段" } },
      ],
    },
  });
}

async function seedPhase4PublishedBoundaryFixtures() {
  const prisma = await getPrisma();
  const category = await prisma.category.create({
    data: {
      name: "第四阶段分类",
      slug: `${phase4Prefix}category`,
    },
  });
  const tag = await prisma.tag.create({
    data: {
      name: "第四阶段标签",
      slug: `${phase4Prefix}tag`,
    },
  });
  const series = await prisma.series.create({
    data: {
      title: "第四阶段系列",
      slug: `${phase4Prefix}series`,
    },
  });
  const baseBody = [
    "# 第四阶段发布边界",
    "",
    "这是一篇用于验证公开查询边界的技术笔记。",
    "",
    "```ts",
    "const visibility = 'published-only';",
    "```",
  ].join("\n");

  const publishedPost = await prisma.post.create({
    data: {
      title: "第四阶段已发布笔记",
      slug: `${phase4Prefix}published-note`,
      excerpt: "公开查询应该返回这篇笔记。",
      bodyMarkdown: baseBody,
      coverImage: "https://example.com/phase-4-cover.png",
      status: PublicationStatus.PUBLISHED,
      publishedAt: new Date("2026-07-06T09:00:00.000Z"),
      categoryId: category.id,
      seriesId: series.id,
      seriesOrder: 1,
      tags: {
        create: [
          {
            tag: {
              connect: {
                id: tag.id,
              },
            },
          },
        ],
      },
    },
  });

  await prisma.post.create({
    data: {
      title: "第四阶段草稿不应公开",
      slug: `${phase4Prefix}draft-note`,
      excerpt: "草稿不应该出现在公开查询里。",
      bodyMarkdown: baseBody,
      status: PublicationStatus.DRAFT,
      categoryId: category.id,
    },
  });

  await prisma.post.create({
    data: {
      title: "第四阶段缺少发布时间不应公开",
      slug: `${phase4Prefix}missing-published-at`,
      excerpt: "缺少 publishedAt 的 PUBLISHED 记录也不应该公开。",
      bodyMarkdown: baseBody,
      status: PublicationStatus.PUBLISHED,
      publishedAt: null,
      categoryId: category.id,
    },
  });

  return { category, publishedPost, series, tag };
}

test.describe("public content library foundation", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    await cleanupPhase4Fixtures();
  });

  test.beforeEach(async () => {
    await cleanupPhase4Fixtures();
  });

  test.afterAll(async () => {
    await cleanupPhase4Fixtures();
    const prisma = await getPrisma();
    await prisma.$disconnect();
  });

  test("returns only published posts with reading metadata from the public query boundary", async () => {
    const { category, publishedPost, series, tag } =
      await seedPhase4PublishedBoundaryFixtures();
    const { getPublishedPostBySlug, getPublishedPostList } = await import(
      "../../lib/public/content-queries"
    );

    const list = await getPublishedPostList();
    const slugs = list.map((post) => post.slug);

    expect(slugs).toContain(publishedPost.slug);
    expect(slugs).not.toContain(`${phase4Prefix}draft-note`);
    expect(slugs).not.toContain(`${phase4Prefix}missing-published-at`);

    const detail = await getPublishedPostBySlug(publishedPost.slug);
    expect(detail).toMatchObject({
      id: publishedPost.id,
      title: "第四阶段已发布笔记",
      slug: `${phase4Prefix}published-note`,
      status: PublicationStatus.PUBLISHED,
      publishedAt: "2026-07-06T09:00:00.000Z",
      coverImage: "https://example.com/phase-4-cover.png",
      category: {
        id: category.id,
        name: category.name,
        slug: category.slug,
      },
      series: {
        id: series.id,
        title: series.title,
        slug: series.slug,
      },
      tags: [
        {
          id: tag.id,
          name: tag.name,
          slug: tag.slug,
        },
      ],
    });
    expect(detail?.bodyMarkdown).toContain("visibility");
    expect(detail?.readingTime.minutes).toBeGreaterThan(0);
    expect(detail?.readingTime.text).toContain("min read");

    await expect(
      getPublishedPostBySlug(`${phase4Prefix}draft-note`),
    ).resolves.toBeNull();
    await expect(
      getPublishedPostBySlug(`${phase4Prefix}missing-published-at`),
    ).resolves.toBeNull();
  });

  test("renders public Markdown with Shiki, table wrappers, generated TOC, and no raw HTML", async () => {
    const { renderPublicMarkdown } = await import(
      "../../lib/markdown/public-render"
    );

    const rendered = await renderPublicMarkdown(
      [
        "## Phase 4 Heading",
        "",
        "[safe link](https://example.com/docs)",
        "",
        "| Key | Value |",
        "| --- | --- |",
        "| phase | 04 |",
        "",
        "```ts",
        "const highlighted: string = 'server-side';",
        "```",
        "",
        "<strong>raw-html-fixture</strong><script>window.__xss = true</script>",
      ].join("\n"),
    );
    const html = renderToStaticMarkup(rendered.content);

    expect(rendered.headings).toEqual([
      {
        depth: 2,
        id: "phase-4-heading",
        text: "Phase 4 Heading",
      },
    ]);
    expect(html).toContain('id="phase-4-heading"');
    expect(html).toContain('class="lab-markdown-table-scroll"');
    expect(html).toContain('class="shiki');
    expect(html).toContain("highlighted");
    expect(html).not.toContain("raw-html-fixture");
    expect(html).not.toContain("<script");
  });

  test("derives article metadata from the public post DTO", async () => {
    const { category, publishedPost, tag } =
      await seedPhase4PublishedBoundaryFixtures();
    const { getPublishedPostBySlug } = await import(
      "../../lib/public/content-queries"
    );
    const { createArticleMetadata } = await import(
      "../../lib/seo/article-metadata"
    );

    const post = await getPublishedPostBySlug(publishedPost.slug);
    expect(post).not.toBeNull();

    const metadata = createArticleMetadata(post!);

    expect(metadata.title).toContain("第四阶段已发布笔记");
    expect(metadata.description).toBe("公开查询应该返回这篇笔记。");
    expect(metadata.keywords).toEqual(
      expect.arrayContaining([tag.name, category.name]),
    );
    expect(metadata.openGraph).toMatchObject({
      title: "第四阶段已发布笔记",
      description: "公开查询应该返回这篇笔记。",
      type: "article",
      images: [
        {
          url: "https://example.com/phase-4-cover.png",
        },
      ],
    });
  });
});
