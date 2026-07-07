import { renderToStaticMarkup } from "react-dom/server";
import { createElement, type ComponentType } from "react";

import nextEnv from "@next/env";
import { expect, test, type Locator, type Page } from "@playwright/test";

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

async function seedPhase4ArticleDetailFixtures() {
  const prisma = await getPrisma();
  const category = await prisma.category.create({
    data: {
      name: "第四阶段详情分类",
      slug: `${phase4Prefix}article-category`,
    },
  });
  const tag = await prisma.tag.create({
    data: {
      name: "第四阶段详情标签",
      slug: `${phase4Prefix}article-tag`,
    },
  });
  const bodyMarkdown = [
    "## 编译管线",
    "",
    "这段正文用于验证公开文章详情页的 Markdown 版式。",
    "",
    "[外部文档](https://example.com/docs)",
    "",
    "- 步骤一：收集输入",
    "- 步骤二：输出结果",
    "",
    "![架构图](https://example.com/phase-4-diagram.png)",
    "",
    "| 阶段 | 说明 |",
    "| --- | --- |",
    "| render | phase-four-table-cell-with-a-deliberately-long-unbroken-value-for-overflow-checks-phase-four-table-cell-with-a-deliberately-long-unbroken-value-for-overflow-checks |",
    "",
    "### 渲染边界",
    "",
    "```ts",
    "const stablePipelineIdentifier = 'phase-four-article-detail-code-line-that-is-long-enough-to-scroll-inside-the-code-block-phase-four-article-detail-code-line-that-is-long-enough-to-scroll-inside-the-code-block';",
    "```",
    "",
    "<strong>raw-html-fixture</strong><script>window.__phase4_article_xss = true</script>",
  ].join("\n");

  const publishedPost = await prisma.post.create({
    data: {
      title: "第四阶段文章详情",
      slug: `${phase4Prefix}article-detail`,
      excerpt: "公开文章详情应该展示安全 Markdown、目录和元数据。",
      bodyMarkdown,
      coverImage: "https://example.com/phase-4-article-cover.png",
      status: PublicationStatus.PUBLISHED,
      publishedAt: new Date("2026-07-04T10:30:00.000Z"),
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
      title: "第四阶段详情草稿",
      slug: `${phase4Prefix}article-draft`,
      excerpt: "草稿详情不能公开。",
      bodyMarkdown,
      status: PublicationStatus.DRAFT,
      categoryId: category.id,
    },
  });

  const archivedPost = await prisma.post.create({
    data: {
      title: "第四阶段详情归档",
      slug: `${phase4Prefix}article-archived`,
      excerpt: "归档详情不能公开。",
      bodyMarkdown,
      status: PublicationStatus.ARCHIVED,
      publishedAt: new Date("2026-07-03T10:30:00.000Z"),
      categoryId: category.id,
    },
  });

  const unpublishedPost = await prisma.post.create({
    data: {
      title: "第四阶段详情未发布",
      slug: `${phase4Prefix}article-unpublished`,
      excerpt: "没有发布时间的文章不能公开。",
      bodyMarkdown,
      status: PublicationStatus.PUBLISHED,
      publishedAt: null,
      categoryId: category.id,
    },
  });

  return { archivedPost, category, draftPost, publishedPost, tag, unpublishedPost };
}

async function seedPhase4OrganizationFixtures() {
  const prisma = await getPrisma();
  const category = await prisma.category.create({
    data: {
      name: "第四阶段组织分类",
      slug: `${phase4Prefix}org-category`,
      description: "按分类浏览公开技术笔记。",
    },
  });
  const privateCategory = await prisma.category.create({
    data: {
      name: "第四阶段私有分类",
      slug: `${phase4Prefix}private-category`,
      description: "只有草稿内容的分类不应公开。",
    },
  });
  const tag = await prisma.tag.create({
    data: {
      name: "第四阶段组织标签",
      slug: `${phase4Prefix}org-tag`,
      description: "按标签浏览公开技术笔记。",
    },
  });
  const privateTag = await prisma.tag.create({
    data: {
      name: "第四阶段私有标签",
      slug: `${phase4Prefix}private-tag`,
      description: "只有草稿内容的标签不应公开。",
    },
  });
  const series = await prisma.series.create({
    data: {
      title: "第四阶段组织系列",
      slug: `${phase4Prefix}org-series`,
      description: "按照实现顺序阅读同一主题的公开笔记。",
    },
  });
  const privateSeries = await prisma.series.create({
    data: {
      title: "第四阶段私有系列",
      slug: `${phase4Prefix}private-series`,
      description: "只有草稿内容的系列不应公开。",
    },
  });
  const bodyMarkdown = [
    "# 第四阶段组织浏览",
    "",
    "这篇笔记用于验证公开组织页面不会泄漏草稿。",
  ].join("\n");
  const createPost = (data: {
    title: string;
    slug: string;
    excerpt: string;
    status: PublicationStatus;
    publishedAt?: Date | null;
    categoryId?: string;
    seriesId?: string;
    seriesOrder?: number;
    tagId?: string;
  }) =>
    prisma.post.create({
      data: {
        title: data.title,
        slug: data.slug,
        excerpt: data.excerpt,
        bodyMarkdown,
        status: data.status,
        publishedAt: data.publishedAt,
        categoryId: data.categoryId,
        seriesId: data.seriesId,
        seriesOrder: data.seriesOrder,
        tags: data.tagId
          ? {
              create: [
                {
                  tag: {
                    connect: {
                      id: data.tagId,
                    },
                  },
                },
              ],
            }
          : undefined,
      },
    });

  const seriesFirstPost = await createPost({
    title: "第四阶段系列第一篇",
    slug: `${phase4Prefix}org-series-01`,
    excerpt: "系列详情应该先显示第一篇。",
    status: PublicationStatus.PUBLISHED,
    publishedAt: new Date("2026-07-03T07:00:00.000Z"),
    categoryId: category.id,
    seriesId: series.id,
    seriesOrder: 1,
    tagId: tag.id,
  });
  const seriesSecondPost = await createPost({
    title: "第四阶段系列第二篇",
    slug: `${phase4Prefix}org-series-02`,
    excerpt: "系列详情应该后显示第二篇。",
    status: PublicationStatus.PUBLISHED,
    publishedAt: new Date("2026-07-02T07:00:00.000Z"),
    categoryId: category.id,
    seriesId: series.id,
    seriesOrder: 2,
    tagId: tag.id,
  });
  const categoryPost = await createPost({
    title: "第四阶段分类六月笔记",
    slug: `${phase4Prefix}org-category-june`,
    excerpt: "归档应该把这篇笔记放入六月。",
    status: PublicationStatus.PUBLISHED,
    publishedAt: new Date("2026-06-18T07:00:00.000Z"),
    categoryId: category.id,
    tagId: tag.id,
  });
  const draftSharedPost = await createPost({
    title: "第四阶段组织草稿不应公开",
    slug: `${phase4Prefix}org-draft`,
    excerpt: "草稿不应该出现在标签、分类、归档或系列页面。",
    status: PublicationStatus.DRAFT,
    publishedAt: null,
    categoryId: category.id,
    seriesId: series.id,
    seriesOrder: 3,
    tagId: tag.id,
  });
  const missingPublishedAtPost = await createPost({
    title: "第四阶段组织缺少发布时间不应公开",
    slug: `${phase4Prefix}org-missing-published-at`,
    excerpt: "缺少发布时间的 PUBLISHED 记录不应该公开。",
    status: PublicationStatus.PUBLISHED,
    publishedAt: null,
    categoryId: category.id,
    tagId: tag.id,
  });
  const privateDraftPost = await createPost({
    title: "第四阶段私有组织草稿",
    slug: `${phase4Prefix}private-draft`,
    excerpt: "只有草稿的组织 slug 应该返回 404。",
    status: PublicationStatus.DRAFT,
    publishedAt: null,
    categoryId: privateCategory.id,
    seriesId: privateSeries.id,
    seriesOrder: 1,
    tagId: privateTag.id,
  });

  return {
    category,
    categoryPost,
    draftSharedPost,
    missingPublishedAtPost,
    privateCategory,
    privateDraftPost,
    privateSeries,
    privateTag,
    series,
    seriesFirstPost,
    seriesSecondPost,
    tag,
  };
}

async function expectNoHorizontalOverflow(page: Page) {
  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

  expect(hasHorizontalOverflow).toBe(false);
}

async function expectInternalHorizontalScroll(locator: Locator) {
  await expect(locator).toBeVisible();

  const metrics = await locator.evaluate((element) => {
    const style = window.getComputedStyle(element);

    return {
      clientWidth: element.clientWidth,
      overflowX: style.overflowX,
      scrollWidth: element.scrollWidth,
    };
  });

  expect(metrics.scrollWidth).toBeGreaterThan(metrics.clientWidth);
  expect(["auto", "scroll"]).toContain(metrics.overflowX);
}

function normalizePageText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

async function importPublicContentComponent(
  fileName: string,
  exportName: string,
) {
  const modulePath = `../../components/public/content/${fileName}`;
  const module = await import(modulePath);
  const Component = Reflect.get(module, exportName);

  expect(Component).toBeTruthy();

  return Component as ComponentType<Record<string, unknown>>;
}

function renderPublicContentComponent(
  Component: ComponentType<Record<string, unknown>>,
  props: Record<string, unknown>,
) {
  return renderToStaticMarkup(createElement(Component, props));
}

function expectTextOrder(source: string, first: string, second: string) {
  expect(source.indexOf(first)).toBeGreaterThanOrEqual(0);
  expect(source.indexOf(second)).toBeGreaterThan(source.indexOf(first));
}

function makeOrganizationPostSummary(overrides: Record<string, unknown>) {
  return {
    id: "phase-4-summary",
    title: "第四阶段公开笔记",
    slug: `${phase4Prefix}summary`,
    excerpt: "用于组件渲染的公开笔记摘要。",
    status: PublicationStatus.PUBLISHED,
    coverImage: null,
    publishedAt: "2026-07-03T07:00:00.000Z",
    category: {
      id: "phase-4-category",
      name: "第四阶段组织分类",
      slug: `${phase4Prefix}org-category`,
    },
    series: {
      id: "phase-4-series",
      title: "第四阶段组织系列",
      slug: `${phase4Prefix}org-series`,
    },
    tags: [
      {
        id: "phase-4-tag",
        name: "第四阶段组织标签",
        slug: `${phase4Prefix}org-tag`,
      },
    ],
    readingTime: {
      minutes: 1,
      text: "1 min read",
      time: 60000,
      words: 120,
    },
    ...overrides,
  };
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

  test("renders published article detail with safe Markdown, metadata, reading time, and generated TOC", async ({
    page,
  }) => {
    const { category, publishedPost, tag } =
      await seedPhase4ArticleDetailFixtures();

    await page.goto(`/notes/${publishedPost.slug}`);

    await expect(
      page.getByRole("heading", { level: 1, name: publishedPost.title }),
    ).toBeVisible();
    await expect(page.getByText(publishedPost.excerpt)).toBeVisible();
    await expect(page.getByText(category.name)).toBeVisible();
    await expect(page.getByText(tag.name)).toBeVisible();
    await expect(page.getByText("2026/07/04")).toBeVisible();
    await expect(page.getByText(/预计阅读\s+1\s+分钟/)).toBeVisible();

    const article = page.getByTestId("article-detail");
    const body = page.getByTestId("article-body");
    await expect(article).toBeVisible();
    await expect(
      body.getByRole("heading", { name: "编译管线" }),
    ).toBeVisible();
    await expect(
      body.getByRole("heading", { name: "渲染边界" }),
    ).toBeVisible();
    await expect(body.getByRole("link", { name: "外部文档" })).toHaveAttribute(
      "target",
      "_blank",
    );
    await expect(body.getByText("步骤一：收集输入")).toBeVisible();
    await expect(body.getByRole("img", { name: "架构图" })).toBeVisible();
    await expect(body.locator(".lab-markdown-table-scroll table")).toBeVisible();
    await expect(body.locator("pre.shiki.lab-code-block")).toContainText(
      "stablePipelineIdentifier",
    );
    await expect(body.locator("script")).toHaveCount(0);
    await expect(page.getByText("raw-html-fixture")).toHaveCount(0);
    await expect(
      page.evaluate(() => Reflect.get(window, "__phase4_article_xss")),
    ).resolves.toBeUndefined();

    const toc = page.getByRole("navigation", { name: "目录" });
    await expect(toc.getByRole("link", { name: "编译管线" })).toHaveAttribute(
      "href",
      "#编译管线",
    );
    await expect(toc.getByRole("link", { name: "渲染边界" })).toHaveAttribute(
      "href",
      "#渲染边界",
    );

    expect(await page.title()).toContain(publishedPost.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      publishedPost.excerpt,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      publishedPost.title,
    );
  });

  test("uses the same 404 behavior for draft, archived, unpublished, and nonexistent article slugs", async ({
    page,
  }) => {
    const { archivedPost, draftPost, unpublishedPost } =
      await seedPhase4ArticleDetailFixtures();
    const slugs = [
      draftPost.slug,
      archivedPost.slug,
      unpublishedPost.slug,
      `${phase4Prefix}article-missing`,
    ];
    const pageTexts: string[] = [];

    for (const slug of slugs) {
      const response = await page.goto(`/notes/${slug}`);

      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
      await expect(
        page.getByText(/第四阶段详情草稿|第四阶段详情归档|第四阶段详情未发布/),
      ).toHaveCount(0);
      pageTexts.push(normalizePageText(await page.locator("body").innerText()));
    }

    expect(new Set(pageTexts).size).toBe(1);
  });

  test("places the article TOC in the desktop rail and mobile document flow", async ({
    page,
  }) => {
    const { publishedPost } = await seedPhase4ArticleDetailFixtures();

    await page.goto(`/notes/${publishedPost.slug}`);

    const viewportWidth = page.viewportSize()?.width ?? 1440;
    const body = page.getByTestId("article-body");
    const desktopToc = page.getByTestId("article-toc-desktop");
    const mobileToc = page.getByTestId("article-toc-mobile");

    if (viewportWidth >= 1024) {
      await expect(desktopToc).toBeVisible();
      await expect(mobileToc).toBeHidden();

      const bodyBox = await body.boundingBox();
      const tocBox = await desktopToc.boundingBox();
      expect(tocBox?.x ?? 0).toBeGreaterThan(
        (bodyBox?.x ?? 0) + (bodyBox?.width ?? 0),
      );
    } else {
      await expect(mobileToc).toBeVisible();
      await expect(desktopToc).toBeHidden();

      const bodyBox = await body.boundingBox();
      const tocBox = await mobileToc.boundingBox();
      expect(tocBox?.y ?? 0).toBeLessThan(bodyBox?.y ?? 0);
    }

    await expectNoHorizontalOverflow(page);
  });

  test("keeps article code and tables scrolling inside their own blocks", async ({
    page,
  }) => {
    const { publishedPost } = await seedPhase4ArticleDetailFixtures();

    await page.goto(`/notes/${publishedPost.slug}`);

    await expectInternalHorizontalScroll(page.locator("pre.lab-code-block").first());
    await expectInternalHorizontalScroll(
      page.locator(".lab-markdown-table-scroll").first(),
    );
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

  test("lists tag and category routes with published posts only", async ({
    page,
  }) => {
    const {
      category,
      categoryPost,
      draftSharedPost,
      missingPublishedAtPost,
      seriesFirstPost,
      seriesSecondPost,
      tag,
    } = await seedPhase4OrganizationFixtures();
    const routes = [
      { href: `/tags/${tag.slug}`, label: tag.name },
      { href: `/categories/${category.slug}`, label: category.name },
    ];

    for (const route of routes) {
      await page.goto(route.href);

      await expect(
        page.getByRole("heading", { level: 1, name: route.label }),
      ).toBeVisible();
      await expect(page.getByTestId("taxonomy-page-header")).toBeVisible();
      await expect(page.getByTestId("public-note-list")).toBeVisible();
      await expect(page.getByText(seriesFirstPost.title)).toBeVisible();
      await expect(page.getByText(seriesSecondPost.title)).toBeVisible();
      await expect(page.getByText(categoryPost.title)).toBeVisible();
      await expect(page.getByText(draftSharedPost.title)).toHaveCount(0);
      await expect(page.getByText(draftSharedPost.excerpt)).toHaveCount(0);
      await expect(page.getByText(missingPublishedAtPost.title)).toHaveCount(0);
      await expect(page.locator('main a[href^="/admin"]')).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
    }
  });

  test("groups archive by year and month without draft leakage", async ({
    page,
  }) => {
    const {
      categoryPost,
      draftSharedPost,
      missingPublishedAtPost,
      seriesFirstPost,
      seriesSecondPost,
    } = await seedPhase4OrganizationFixtures();

    await page.goto("/archive");

    await expect(
      page.getByRole("heading", { level: 1, name: "归档" }),
    ).toBeVisible();
    const archive = page.getByTestId("archive-timeline");
    await expect(archive).toBeVisible();
    await expect(archive.getByRole("heading", { name: "2026" })).toBeVisible();
    await expect(archive.getByText("7月")).toBeVisible();
    await expect(archive.getByText("6月")).toBeVisible();
    await expect(archive.getByText(seriesFirstPost.title)).toBeVisible();
    await expect(archive.getByText(seriesSecondPost.title)).toBeVisible();
    await expect(archive.getByText(categoryPost.title)).toBeVisible();
    await expect(page.getByText(draftSharedPost.title)).toHaveCount(0);
    await expect(page.getByText(missingPublishedAtPost.title)).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });

  test("renders series index entries without counts or latest-update metadata", async ({
    page,
  }) => {
    const { draftSharedPost, series } = await seedPhase4OrganizationFixtures();

    await page.goto("/series");

    await expect(
      page.getByRole("heading", { level: 1, name: "系列" }),
    ).toBeVisible();
    const index = page.getByTestId("series-index");
    await expect(index).toBeVisible();
    await expect(index.getByRole("link", { name: series.title })).toHaveAttribute(
      "href",
      `/series/${series.slug}`,
    );
    await expect(index.getByText(series.description ?? "")).toBeVisible();
    await expect(index.getByText(/篇|最新|更新于|最近/)).toHaveCount(0);
    await expect(page.getByText(draftSharedPost.title)).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });

  test("orders series detail posts by seriesOrder and hides drafts", async ({
    page,
  }) => {
    const { draftSharedPost, series, seriesFirstPost, seriesSecondPost } =
      await seedPhase4OrganizationFixtures();

    await page.goto(`/series/${series.slug}`);

    await expect(
      page.getByRole("heading", { level: 1, name: series.title }),
    ).toBeVisible();
    const list = page.getByTestId("series-detail-list");
    await expect(list).toBeVisible();

    const items = list.locator('[data-testid^="series-post-"]');
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("01");
    await expect(items.nth(0)).toContainText(seriesFirstPost.title);
    await expect(items.nth(1)).toContainText("02");
    await expect(items.nth(1)).toContainText(seriesSecondPost.title);
    await expect(page.getByText(draftSharedPost.title)).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });

  test("returns 404 for private-only taxonomy and series slugs", async ({
    page,
  }) => {
    const { privateCategory, privateDraftPost, privateSeries, privateTag } =
      await seedPhase4OrganizationFixtures();
    const routes = [
      `/tags/${privateTag.slug}`,
      `/categories/${privateCategory.slug}`,
      `/series/${privateSeries.slug}`,
    ];

    for (const route of routes) {
      const response = await page.goto(route);

      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
      await expect(page.getByText(privateDraftPost.title)).toHaveCount(0);
      await expect(page.getByText(privateDraftPost.excerpt)).toHaveCount(0);
    }
  });

  test("renders organization display components with Chinese public copy", async () => {
    const TaxonomyPageHeader = await importPublicContentComponent(
      "TaxonomyPageHeader",
      "TaxonomyPageHeader",
    );
    const ArchiveTimeline = await importPublicContentComponent(
      "ArchiveTimeline",
      "ArchiveTimeline",
    );
    const SeriesIndex = await importPublicContentComponent(
      "SeriesIndex",
      "SeriesIndex",
    );
    const SeriesDetailList = await importPublicContentComponent(
      "SeriesDetailList",
      "SeriesDetailList",
    );
    const firstPost = makeOrganizationPostSummary({
      id: "phase-4-series-first",
      title: "第四阶段系列第一篇",
      slug: `${phase4Prefix}org-series-01`,
      publishedAt: "2026-07-03T07:00:00.000Z",
      seriesOrder: 1,
    });
    const secondPost = makeOrganizationPostSummary({
      id: "phase-4-series-second",
      title: "第四阶段系列第二篇",
      slug: `${phase4Prefix}org-series-02`,
      publishedAt: "2026-06-18T07:00:00.000Z",
      seriesOrder: 2,
    });

    const taxonomyHtml = renderPublicContentComponent(TaxonomyPageHeader, {
      description: "按标签浏览公开技术笔记。",
      title: "第四阶段组织标签",
      type: "tag",
    });
    expect(taxonomyHtml).toContain("第四阶段组织标签");
    expect(taxonomyHtml).toContain("标签");
    expect(taxonomyHtml).not.toMatch(/后台|草稿|发布流程|admin/);

    const archiveHtml = renderPublicContentComponent(ArchiveTimeline, {
      posts: [firstPost, secondPost],
    });
    expect(archiveHtml).toContain("2026");
    expect(archiveHtml).toContain("7月");
    expect(archiveHtml).toContain("6月");
    expectTextOrder(archiveHtml, "7月", "6月");
    expectTextOrder(
      archiveHtml,
      "第四阶段系列第一篇",
      "第四阶段系列第二篇",
    );

    const seriesIndexHtml = renderPublicContentComponent(SeriesIndex, {
      series: [
        {
          id: "phase-4-series",
          title: "第四阶段组织系列",
          slug: `${phase4Prefix}org-series`,
          description: "按照实现顺序阅读同一主题的公开笔记。",
          postCount: 12,
          latestUpdatedAt: "2026-07-06T00:00:00.000Z",
        },
      ],
    });
    expect(seriesIndexHtml).toContain("第四阶段组织系列");
    expect(seriesIndexHtml).toContain("按照实现顺序阅读同一主题的公开笔记。");
    expect(seriesIndexHtml).not.toMatch(/12|篇|最新|更新/);

    const detailHtml = renderPublicContentComponent(SeriesDetailList, {
      posts: [secondPost, firstPost],
    });
    expectTextOrder(detailHtml, "01", "02");
    expectTextOrder(
      detailHtml,
      "第四阶段系列第一篇",
      "第四阶段系列第二篇",
    );
    expect(detailHtml).not.toMatch(/后台|草稿|发布流程|admin/);
  });
});
