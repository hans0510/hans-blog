import { renderToStaticMarkup } from "react-dom/server";

import nextEnv from "@next/env";
import { expect, test, type Page } from "@playwright/test";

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

  const fallbackPost = await prisma.post.create({
    data: {
      title: "第四阶段无封面笔记",
      slug: `${phase4Prefix}fallback-note`,
      excerpt: "没有封面时应该显示技术实验室视觉块。",
      bodyMarkdown: baseBody,
      coverImage: null,
      status: PublicationStatus.PUBLISHED,
      publishedAt: new Date("2026-07-05T08:00:00.000Z"),
      categoryId: category.id,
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

  const draftPost = await prisma.post.create({
    data: {
      title: "第四阶段草稿不应公开",
      slug: `${phase4Prefix}draft-note`,
      excerpt: "草稿不应该出现在公开查询里。",
      bodyMarkdown: baseBody,
      status: PublicationStatus.DRAFT,
      categoryId: category.id,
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
      title: "第四阶段缺少发布时间不应公开",
      slug: `${phase4Prefix}missing-published-at`,
      excerpt: "缺少 publishedAt 的 PUBLISHED 记录也不应该公开。",
      bodyMarkdown: baseBody,
      status: PublicationStatus.PUBLISHED,
      publishedAt: null,
      categoryId: category.id,
    },
  });

  return { category, draftPost, fallbackPost, publishedPost, series, tag };
}

async function expectNoHorizontalOverflow(page: Page) {
  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

  expect(hasHorizontalOverflow).toBe(false);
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

  test("renders /notes as a dense published-only list with metadata and visual treatments", async ({
    page,
  }) => {
    const { category, draftPost, fallbackPost, publishedPost, tag } =
      await seedPhase4PublishedBoundaryFixtures();

    await page.goto("/notes");

    await expect(
      page.getByRole("heading", { level: 1, name: "笔记" }),
    ).toBeVisible();

    const list = page.getByTestId("public-note-list");
    await expect(list).toBeVisible();

    const coveredRow = page.getByTestId(`public-note-${publishedPost.slug}`);
    await expect(
      coveredRow.getByRole("link", { name: publishedPost.title }),
    ).toHaveAttribute("href", `/notes/${publishedPost.slug}`);
    await expect(coveredRow).toContainText(publishedPost.excerpt);
    await expect(coveredRow).toContainText(category.name);
    await expect(coveredRow).toContainText(tag.name);
    await expect(coveredRow).toContainText("2026");
    await expect(coveredRow).toContainText(/预计阅读\s+1\s+分钟/);
    await expect(coveredRow.getByTestId("post-visual-cover")).toBeVisible();

    const fallbackRow = page.getByTestId(`public-note-${fallbackPost.slug}`);
    await expect(
      fallbackRow.getByRole("link", { name: fallbackPost.title }),
    ).toHaveAttribute("href", `/notes/${fallbackPost.slug}`);
    await expect(fallbackRow).toContainText(fallbackPost.excerpt);
    await expect(fallbackRow.getByTestId("post-visual-fallback")).toBeVisible();

    await expect(page.getByText(draftPost.title)).toHaveCount(0);
    await expect(page.getByText(draftPost.excerpt)).toHaveCount(0);

    for (const row of [coveredRow, fallbackRow]) {
      const linkBox = await row.getByRole("link").first().boundingBox();
      expect(linkBox?.height ?? 0).toBeGreaterThanOrEqual(44);

      const visualBox = await row.getByTestId("post-visual-block").boundingBox();
      expect(visualBox?.height ?? 0).toBeGreaterThanOrEqual(120);
      expect(visualBox?.width ?? 0).toBeLessThanOrEqual(360);
    }

    await expectNoHorizontalOverflow(page);
  });

  test("shows a Chinese /notes empty state without admin links or publishing instructions", async ({
    page,
  }) => {
    await page.goto("/notes");

    await expect(
      page.getByRole("heading", { level: 1, name: "笔记" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "还没有已发布的笔记",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("暂时没有公开笔记。可以先回到实验室首页查看其他入口。"),
    ).toBeVisible();
    await expect(
      page.locator('main a[href^="/admin"], main a[href*="/admin"]'),
    ).toHaveCount(0);
    await expect(
      page.getByText(/写作工作流|内容系统接入|后台|管理|草稿|新建|发布流程/),
    ).toHaveCount(0);
    await expect(page.locator("main").getByRole("button")).toHaveCount(0);

    await expectNoHorizontalOverflow(page);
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
