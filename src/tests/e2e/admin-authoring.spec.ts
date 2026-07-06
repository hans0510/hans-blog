import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";
import nextEnv from "@next/env";

const sameOriginHeaders = {
  Origin: "http://127.0.0.1:3000",
};

const requiredAuthoringEnv = [
  "ADMIN_EMAIL",
  "PLAYWRIGHT_ADMIN_PASSWORD",
  "DATABASE_URL",
] as const;

type RequiredAuthoringEnv = (typeof requiredAuthoringEnv)[number];

type SeedPostInput = {
  title: string;
  slug: string;
  excerpt?: string;
  bodyMarkdown?: string;
  seriesId?: string;
  seriesOrder?: number;
  updatedAt?: Date;
};

function loadLocalEnvFile() {
  nextEnv.loadEnvConfig(process.cwd());
}

function getRequiredAuthoringEnv() {
  loadLocalEnvFile();

  return Object.fromEntries(
    requiredAuthoringEnv.map((key) => {
      const value = process.env[key];
      expect(
        value,
        `${key} must be set in ignored .env.local before admin authoring tests run`,
      ).toBeTruthy();

      return [key, value as string];
    }),
  ) as Record<RequiredAuthoringEnv, string>;
}

async function signInAdmin(page: Page) {
  const env = getRequiredAuthoringEnv();

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(env.ADMIN_EMAIL);
  await page.getByLabel("Password").fill(env.PLAYWRIGHT_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in to Admin" }).click();
  await page.waitForURL("**/admin");

  return env;
}

async function cleanupPhase3Posts() {
  const { prisma } = await import("../../lib/db/prisma");

  try {
    await prisma.post.deleteMany({
      where: {
        slug: {
          startsWith: "phase-3-",
        },
      },
    });
    await prisma.category.deleteMany({
      where: {
        slug: {
          startsWith: "phase-3-",
        },
      },
    });
    await prisma.tag.deleteMany({
      where: {
        slug: {
          startsWith: "phase-3-",
        },
      },
    });
    await prisma.series.deleteMany({
      where: {
        slug: {
          startsWith: "phase-3-",
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function seedPhase3Post({
  title,
  slug,
  excerpt = "",
  bodyMarkdown = "# Seeded draft",
  seriesId,
  seriesOrder,
  updatedAt,
}: SeedPostInput) {
  const { prisma } = await import("../../lib/db/prisma");

  try {
    return await prisma.post.create({
      data: {
        title,
        slug,
        excerpt,
        bodyMarkdown,
        status: "DRAFT",
        seriesId,
        seriesOrder,
        updatedAt,
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function seedPhase3Category(name: string) {
  const { prisma } = await import("../../lib/db/prisma");
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  try {
    return await prisma.category.create({
      data: {
        name,
        slug,
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function seedPhase3Series(title: string) {
  const { prisma } = await import("../../lib/db/prisma");
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  try {
    return await prisma.series.create({
      data: {
        title,
        slug,
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function findPhase3PostBySlug(slug: string) {
  const { prisma } = await import("../../lib/db/prisma");

  try {
    return await prisma.post.findUnique({
      where: { slug },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function findPhase3PostWithTaxonomyBySlug(slug: string) {
  const { prisma } = await import("../../lib/db/prisma");

  try {
    return await prisma.post.findUnique({
      where: { slug },
      include: {
        category: true,
        series: true,
        tags: {
          include: {
            tag: true,
          },
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function findPhase3PostById(id: string) {
  const { prisma } = await import("../../lib/db/prisma");

  try {
    return await prisma.post.findUnique({
      where: { id },
    });
  } finally {
    await prisma.$disconnect();
  }
}

function extractFunctionBody(source: string, functionName: string) {
  const start = source.indexOf(functionName);
  expect(start, `${functionName} should be defined`).toBeGreaterThanOrEqual(0);

  const open = source.indexOf("{", start);
  expect(open, `${functionName} should have a function body`).toBeGreaterThan(
    -1,
  );

  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    const character = source[index];

    if (character === "{") {
      depth += 1;
    }

    if (character === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(open + 1, index);
      }
    }
  }

  throw new Error(`${functionName} should have a balanced function body`);
}

async function fillDraftEditor(
  page: Page,
  {
    title,
    slug,
    excerpt,
    coverImage,
    bodyMarkdown,
  }: {
    title: string;
    slug?: string;
    excerpt?: string;
    coverImage?: string;
    bodyMarkdown: string;
  },
) {
  await page.getByLabel("Title").fill(title);

  if (slug) {
    await page.getByLabel("Slug").fill(slug);
  }

  if (excerpt !== undefined) {
    await page.getByLabel("Excerpt").fill(excerpt);
  }

  if (coverImage !== undefined) {
    await page.getByLabel("Cover image URL").fill(coverImage);
  }

  await page.getByLabel("Markdown body").fill(bodyMarkdown);
}

async function showPreviewPane(page: Page) {
  const viewport = page.viewportSize();

  if (viewport && viewport.width < 1024) {
    await page.getByRole("button", { name: "Preview" }).click();
  }
}

async function assertNoHorizontalOverflow(page: Page) {
  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

  expect(hasHorizontalOverflow).toBe(false);
}

function collectSourceFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory).flatMap((entry) => {
    const pathname = join(directory, entry);
    const stats = statSync(pathname);

    if (stats.isDirectory()) {
      return collectSourceFiles(pathname);
    }

    return /\.(ts|tsx|css)$/.test(pathname) ? [pathname] : [];
  });
}

test.describe("admin authoring workflow", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    getRequiredAuthoringEnv();
    await cleanupPhase3Posts();
  });

  test.afterAll(async () => {
    await cleanupPhase3Posts();
  });

  test("keeps draft mutation input lazy and guard-first", () => {
    const dispatcher = readFileSync(
      "src/lib/admin/post-mutations.ts",
      "utf8",
    );
    const dispatcherBody = extractFunctionBody(
      dispatcher,
      "runGuardedPostMutation",
    )
      .replace(/\/\/.*$/gm, "")
      .trim();
    const firstExecutableStatement =
      dispatcherBody
        .split("\n")
        .map((line) => line.trim())
        .find(Boolean) ?? "";

    expect(firstExecutableStatement).toMatch(
      /^(await\s+requireAdmin\(\)|(?:const|let)\s+\w+\s*=\s*await\s+requireAdmin\(\))/,
    );

    const guardOffset = dispatcherBody.indexOf("requireAdmin");
    expect(guardOffset).toBeGreaterThanOrEqual(0);
    const beforeGuard = dispatcherBody.slice(0, guardOffset);
    expect(beforeGuard).not.toMatch(
      /request\.|\.json\(|formData\(|z\.|prisma\.post/,
    );

    const route = readFileSync(
      "src/app/api/admin/posts/[operation]/route.ts",
      "utf8",
    );
    const postStart = route.indexOf("POST");
    expect(postStart, "POST route handler should be defined").toBeGreaterThan(
      -1,
    );
    const postBody = route.slice(postStart).replace(/\s+/g, " ");
    const lazyReadCall = "runGuardedPostMutation(operation, () => request.json())";

    expect(postBody).toContain(lazyReadCall);
    expect(postBody.replace(lazyReadCall, "")).not.toMatch(
      /request\.json|formData|prisma\.post/,
    );
  });

  test("renders the writing dashboard for an authenticated admin", async ({
    page,
  }) => {
    await signInAdmin(page);

    await expect(
      page.getByRole("heading", { name: "Writing Console" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "New article" })).toBeVisible();
    await expect(page.getByText("最近编辑的草稿和技术笔记都在这里。")).toBeVisible();
    await expect(page.getByText("Recent edits")).toBeVisible();
    await expect(page.getByText("Draft queue")).toBeVisible();
    await expect(page.getByText("Drafts")).toBeVisible();
    await expect(page.getByText("Categories")).toBeVisible();
    await expect(page.getByText("Tags")).toBeVisible();
    await expect(page.getByText("Series")).toBeVisible();
    await expect(page.getByRole("button", { name: /publish/i })).toHaveCount(0);
  });

  test("creates, edits, lists, and hard-deletes a draft", async ({ page }) => {
    await seedPhase3Post({
      title: "Phase 3 Older Draft",
      slug: "phase-3-older-draft",
      excerpt: "Older draft for sort proof.",
      updatedAt: new Date(Date.now() - 86_400_000),
    });
    await signInAdmin(page);

    await page.getByRole("link", { name: "New article" }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/new$/);
    await fillDraftEditor(page, {
      title: "Phase 3 Draft Smoke",
      excerpt: "A small draft created by the Phase 3 authoring test.",
      coverImage: "https://example.com/phase-3-cover.png",
      bodyMarkdown: "# Draft Smoke\n\nAuthoring body.",
    });
    await expect(page.getByLabel("Slug")).toHaveValue("phase-3-draft-smoke");
    await expect(page.getByRole("button", { name: /publish/i })).toHaveCount(0);

    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved")).toBeVisible();

    const createdPost = await findPhase3PostBySlug("phase-3-draft-smoke");
    expect(createdPost).toMatchObject({
      title: "Phase 3 Draft Smoke",
      status: "DRAFT",
    });
    expect(createdPost?.coverImage).toBe(
      "https://example.com/phase-3-cover.png",
    );

    await page.goto("/admin/posts");
    const listedTitles = await page
      .getByTestId("admin-post-title")
      .allTextContents();
    expect(listedTitles.indexOf("Phase 3 Draft Smoke")).toBeGreaterThanOrEqual(
      0,
    );
    expect(listedTitles.indexOf("Phase 3 Older Draft")).toBeGreaterThanOrEqual(
      0,
    );
    expect(listedTitles.indexOf("Phase 3 Draft Smoke")).toBeLessThan(
      listedTitles.indexOf("Phase 3 Older Draft"),
    );

    await page
      .getByTestId(`post-row-${createdPost?.id}`)
      .getByRole("link", { name: "Edit" })
      .click();
    await fillDraftEditor(page, {
      title: "Phase 3 Draft Smoke Edited",
      slug: "phase-3-draft-smoke-edited",
      excerpt: "Edited draft excerpt.",
      bodyMarkdown: "# Draft Smoke Edited\n\nEdited authoring body.",
    });
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved")).toBeVisible();

    const editedPost = await findPhase3PostBySlug(
      "phase-3-draft-smoke-edited",
    );
    expect(editedPost).toMatchObject({
      title: "Phase 3 Draft Smoke Edited",
      bodyMarkdown: "# Draft Smoke Edited\n\nEdited authoring body.",
      status: "DRAFT",
    });

    await page.goto("/admin/posts");
    await page
      .getByTestId(`post-row-${editedPost?.id}`)
      .getByRole("button", { name: "Delete" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Delete article?" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      'This permanently deletes "Phase 3 Draft Smoke Edited". This cannot be undone.',
    );
    await dialog.getByRole("button", { name: "Delete article" }).click();
    await expect(page.getByText("Phase 3 Draft Smoke Edited")).toHaveCount(0);
    await expect(
      page.request.post("/api/admin/posts/publish", {
        headers: sameOriginHeaders,
        data: { id: "phase-3-noop" },
      }),
    ).resolves.toBeOK();

    expect(await findPhase3PostById(editedPost?.id ?? "")).toBeNull();
  });

  test("shows validation and duplicate slug errors", async ({ page }) => {
    await seedPhase3Post({
      title: "Phase 3 Duplicate Existing",
      slug: "phase-3-duplicate",
    });
    await signInAdmin(page);
    await page.goto("/admin/posts/new");

    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Title is required.")).toBeVisible();
    await expect(page.getByText("Markdown body is required.")).toBeVisible();

    await fillDraftEditor(page, {
      title: "Phase 3 Invalid Slug",
      slug: "Invalid Slug!",
      bodyMarkdown: "# Invalid slug body",
    });
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(
      page.getByText("Use lowercase letters, numbers, and hyphens only."),
    ).toBeVisible();

    await page.getByLabel("Slug").fill("phase-3-duplicate");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(
      page.getByText("This slug is already used by another note."),
    ).toBeVisible();
  });

  test("renders safe Markdown preview without raw HTML execution or page overflow", async ({
    page,
  }) => {
    await signInAdmin(page);
    await page.goto("/admin/posts/new");
    await fillDraftEditor(page, {
      title: "Phase 3 Preview Fixture",
      bodyMarkdown: [
        "# Phase 3 Preview Fixture",
        "",
        "[safe link](https://example.com/docs)",
        "",
        "- unordered item",
        "- another unordered item",
        "",
        "1. ordered item",
        "2. another ordered item",
        "",
        "| Key | Value |",
        "| --- | --- |",
        "| phase | 03-02-preview-overflow-proof-with-a-long-table-cell |",
        "",
        "`inlineCode`",
        "",
        "```ts",
        'const veryLongPhase3Identifier = "abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz";',
        "```",
        "",
        '<script>window.__phase3_xss = true</script><strong>raw-html-fixture</strong>',
      ].join("\n"),
    });
    await showPreviewPane(page);

    const preview = page.getByLabel("Markdown preview");
    await expect(
      preview.getByRole("heading", { name: "Phase 3 Preview Fixture" }),
    ).toBeVisible();
    await expect(
      preview.getByRole("link", { name: "safe link" }),
    ).toHaveAttribute("href", "https://example.com/docs");
    await expect(preview.getByText("unordered item", { exact: true })).toBeVisible();
    await expect(preview.getByText("ordered item", { exact: true })).toBeVisible();
    await expect(preview.locator("table")).toBeVisible();
    await expect(preview.locator("code").filter({ hasText: "inlineCode" })).toBeVisible();
    await expect(
      preview.locator("pre code").filter({
        hasText: "veryLongPhase3Identifier",
      }),
    ).toBeVisible();
    await expect(preview.locator("script")).toHaveCount(0);
    await expect(preview.locator("strong").filter({ hasText: "raw-html-fixture" })).toHaveCount(0);
    await expect(
      page.evaluate(() => Reflect.get(window, "__phase3_xss")),
    ).resolves.toBeUndefined();
    await assertNoHorizontalOverflow(page);
  });

  test("keeps the UIW Markdown editor import isolated to the admin editor client", () => {
    const sourceFiles = collectSourceFiles("src").filter(
      (file) => !file.replaceAll("\\", "/").startsWith("src/tests/"),
    );
    const editorImportFiles = sourceFiles
      .filter((file) =>
        readFileSync(file, "utf8").includes("@uiw/react-md-editor"),
      )
      .map((file) => file.replaceAll("\\", "/"));

    expect(editorImportFiles).toEqual([
      "src/components/admin/MarkdownEditorClient.tsx",
    ]);

    const publicReachableFiles = [
      ...collectSourceFiles("src/app/(public)"),
      ...collectSourceFiles("src/components/public"),
      ...collectSourceFiles("src/components/markdown"),
    ];

    for (const file of publicReachableFiles) {
      const source = readFileSync(file, "utf8");
      expect(source, `${file} must not import admin editor code`).not.toMatch(
        /@uiw\/react-md-editor|@uiw\/react-md-editor\/.*\.css/,
      );
    }
  });

  test("uses the admin Markdown editor and updates preview before saving", async ({
    page,
  }) => {
    await signInAdmin(page);
    await page.goto("/admin/posts/new");

    await expect(page.getByTestId("markdown-editor-client")).toBeVisible();
    await page.getByLabel("Title").fill("Phase 3 Live Editor");
    await page
      .getByLabel("Markdown body")
      .fill("# Live Preview Check\n\nUpdated before save.");
    await showPreviewPane(page);

    const preview = page.getByLabel("Markdown preview");
    await expect(
      preview.getByRole("heading", { name: "Live Preview Check" }),
    ).toBeVisible();
    await expect(preview.getByText("Updated before save.")).toBeVisible();
    await expect(page.getByText("Draft saved")).toHaveCount(0);
  });

  test("creates and persists inline taxonomy and series metadata", async ({
    page,
  }) => {
    await signInAdmin(page);
    await page.goto("/admin/posts/new");

    await fillDraftEditor(page, {
      title: "Phase 3 Taxonomy Draft",
      excerpt: "Draft with inline organization metadata.",
      bodyMarkdown: "# Taxonomy Draft\n\nOrganized before publishing.",
    });
    await expect(page.getByLabel("Series order")).toHaveCount(0);
    await page.getByLabel("New category").fill("Phase 3 Architecture");
    await page.getByLabel("New tags").fill("Phase 3 Next.js, Phase 3 Prisma");
    await page.getByLabel("New series").fill("Phase 3 Build Log");
    await expect(page.getByLabel("Series order")).toBeVisible();
    await page.getByLabel("Series order").fill("1");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved")).toBeVisible();

    const createdPost = await findPhase3PostWithTaxonomyBySlug(
      "phase-3-taxonomy-draft",
    );
    expect(createdPost?.category?.name).toBe("Phase 3 Architecture");
    expect(createdPost?.series?.title).toBe("Phase 3 Build Log");
    expect(createdPost?.seriesOrder).toBe(1);
    expect(createdPost?.tags.map(({ tag }) => tag.name).sort()).toEqual([
      "Phase 3 Next.js",
      "Phase 3 Prisma",
    ]);

    await page.goto(`/admin/posts/${createdPost?.id}`);
    await expect(page.getByLabel("Category", { exact: true })).toHaveValue(
      createdPost?.categoryId ?? "",
    );
    await expect(page.getByText("Phase 3 Next.js")).toBeVisible();
    await expect(page.getByText("Phase 3 Prisma")).toBeVisible();
    await expect(page.getByLabel("Series", { exact: true })).toHaveValue(
      createdPost?.seriesId ?? "",
    );
    await expect(page.getByLabel("Series order")).toHaveValue("1");

    await page.goto("/admin");
    await expect(
      page.getByRole("link", { name: "Phase 3 Taxonomy Draft" }).first(),
    ).toBeVisible();
    await expect(page.getByText("Phase 3 Architecture").first()).toBeVisible();
    await expect(page.getByText("2 tags").first()).toBeVisible();
    await expect(page.getByText("Phase 3 Build Log #1").first()).toBeVisible();

    await page.goto("/admin/posts");
    const row = page.getByTestId(`post-row-${createdPost?.id}`);
    await expect(row.getByText("Phase 3 Architecture").first()).toBeVisible();
    await expect(row.getByText("2 tags").first()).toBeVisible();
    await expect(row.getByText("Phase 3 Build Log #1").first()).toBeVisible();
  });

  test("shows duplicate taxonomy and series order errors without erasing the body", async ({
    page,
  }) => {
    await seedPhase3Category("Phase 3 Duplicate Category");
    const orderedSeries = await seedPhase3Series("Phase 3 Ordered Series");
    await seedPhase3Post({
      title: "Phase 3 Ordered Slot",
      slug: "phase-3-ordered-slot",
      bodyMarkdown: "# Existing ordered draft",
      seriesId: orderedSeries.id,
      seriesOrder: 1,
    });
    await signInAdmin(page);
    await page.goto("/admin/posts/new");

    await fillDraftEditor(page, {
      title: "Phase 3 Conflict Draft",
      bodyMarkdown: "# Conflict Body\n\nThis body must stay in the editor.",
    });
    await page.getByLabel("New category").fill("Phase 3 Duplicate Category");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(
      page.getByText("Category already exists. Select it instead."),
    ).toBeVisible();
    await expect(page.getByLabel("Markdown body")).toHaveValue(
      "# Conflict Body\n\nThis body must stay in the editor.",
    );

    await page.getByLabel("New category").fill("");
    await page
      .getByLabel("Series", { exact: true })
      .selectOption(orderedSeries.id);
    await expect(page.getByLabel("Series order")).toBeVisible();
    await page.getByLabel("Series order").fill("1");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(
      page.getByText("Series order is already used in this series."),
    ).toBeVisible();
    await expect(page.getByLabel("Markdown body")).toHaveValue(
      "# Conflict Body\n\nThis body must stay in the editor.",
    );
  });

  test("does not add standalone taxonomy management routes", async ({
    page,
  }) => {
    await signInAdmin(page);

    for (const route of ["/admin/categories", "/admin/tags", "/admin/series"]) {
      const response = await page.goto(route);
      expect(response?.status(), `${route} should stay out of Phase 3`).toBe(
        404,
      );
    }

    const sourceFiles = [
      ...collectSourceFiles("src/app"),
      ...collectSourceFiles("src/components"),
    ];
    const standaloneTaxonomyFiles = sourceFiles
      .filter((file) =>
        /\/admin\/(categories|tags|series)|admin\/categories|admin\/tags|admin\/series/.test(
          readFileSync(file, "utf8"),
        ),
      )
      .map((file) => file.replaceAll("\\", "/"));

    expect(standaloneTaxonomyFiles).toEqual([]);
  });
});
