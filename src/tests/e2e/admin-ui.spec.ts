import { expect, test, type Locator, type Page } from "@playwright/test";
import nextEnv from "@next/env";

import { PublicationStatus } from "../../generated/prisma/enums";

const fixtureSlugPrefix = "quick-260711-fwf-admin-ui";
const requiredAdminEnv = [
  "ADMIN_EMAIL",
  "PLAYWRIGHT_ADMIN_PASSWORD",
  "DATABASE_URL",
] as const;

type RequiredAdminEnv = (typeof requiredAdminEnv)[number];

const colors = {
  paper: "rgb(247, 249, 252)",
  white: "rgb(255, 255, 255)",
  ink: "rgb(16, 18, 23)",
  cobalt: "rgb(7, 95, 206)",
  oldBase: "rgb(7, 10, 15)",
  oldAccent: "rgb(46, 242, 181)",
};

function getRequiredAdminEnv() {
  nextEnv.loadEnvConfig(process.cwd());

  return Object.fromEntries(
    requiredAdminEnv.map((key) => {
      const value = process.env[key];
      expect(
        value,
        `${key} must be set in ignored .env.local before admin UI tests run`,
      ).toBeTruthy();

      return [key, value as string];
    }),
  ) as Record<RequiredAdminEnv, string>;
}

async function signInAdmin(page: Page) {
  const env = getRequiredAdminEnv();

  await page.goto("/admin/login");
  await page.getByLabel("邮箱").fill(env.ADMIN_EMAIL);
  await page.getByLabel("密码").fill(env.PLAYWRIGHT_ADMIN_PASSWORD);
  await page.getByLabel("密码").press("Enter");
  await page.waitForURL("**/admin");
}

async function cleanupAdminUiFixtures() {
  getRequiredAdminEnv();
  const { prisma } = await import("../../lib/db/prisma");

  try {
    await prisma.post.deleteMany({
      where: {
        slug: {
          startsWith: fixtureSlugPrefix,
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function seedAdminUiFixtures(projectName: string) {
  getRequiredAdminEnv();
  const { prisma } = await import("../../lib/db/prisma");
  const suffix = projectName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

  try {
    const draft = await prisma.post.create({
      data: {
        title: "后台视觉契约草稿",
        slug: `${fixtureSlugPrefix}-${suffix}-draft`,
        excerpt: "用于验证文章库草稿状态。",
        bodyMarkdown: "# 后台视觉契约草稿",
        status: PublicationStatus.DRAFT,
      },
    });
    const published = await prisma.post.create({
      data: {
        title: "后台视觉契约发布稿",
        slug: `${fixtureSlugPrefix}-${suffix}-published`,
        excerpt: "用于验证文章库发布与精选状态。",
        bodyMarkdown: "# 后台视觉契约发布稿",
        status: PublicationStatus.PUBLISHED,
        publishedAt: new Date(),
        featured: true,
      },
    });

    return { draft, published };
  } finally {
    await prisma.$disconnect();
  }
}

async function computedStyle(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);

    return {
      backgroundColor: style.backgroundColor,
      borderColor: style.borderColor,
      color: style.color,
      colorScheme: style.colorScheme,
    };
  });
}

async function expectNoHorizontalOverflow(page: Page) {
  const widths = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.clientWidth);
}

async function expectNoLegacyAdminColors(page: Page) {
  const matches = await page
    .locator(
      ".manga-admin-shell input, .manga-admin-shell textarea, .manga-admin-shell select, .manga-admin-shell button, .manga-admin-shell a, .manga-admin-shell header, .manga-admin-shell section",
    )
    .evaluateAll((elements, forbiddenColors) =>
      elements.flatMap((element) => {
        const style = getComputedStyle(element);
        const properties = {
          backgroundColor: style.backgroundColor,
          borderColor: style.borderColor,
          color: style.color,
        };

        return Object.entries(properties)
          .filter(([, value]) => forbiddenColors.includes(value))
          .map(([property, value]) => ({
            element: element.tagName.toLowerCase(),
            property,
            value,
          }));
      }),
    [colors.oldBase, colors.oldAccent]);

  expect(matches).toEqual([]);
}

test.describe("admin visual contract", () => {
  test.beforeEach(async () => {
    await cleanupAdminUiFixtures();
  });

  test.afterEach(async () => {
    await cleanupAdminUiFixtures();
  });

  test("admin shell exposes navigation, truthful status cues, and responsive boundaries", async ({
    page,
  }, testInfo) => {
    const fixtures = await seedAdminUiFixtures(testInfo.project.name);
    await signInAdmin(page);

    const shell = page.locator(".manga-admin-shell");
    await expect(shell).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "管理员导航" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "控制台" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("link", { name: "查看站点" })).toHaveAttribute(
      "href",
      "/",
    );
    await expectNoHorizontalOverflow(page);

    await page.getByRole("link", { name: "文章库" }).press("Enter");
    await expect(page).toHaveURL(/\/admin\/posts$/);
    await expect(page.getByRole("heading", { name: "文章库" })).toBeVisible();
    await expect(page.getByRole("link", { name: "文章库" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const draftRow = page.getByTestId(`post-row-${fixtures.draft.id}`);
    const publishedRow = page.getByTestId(`post-row-${fixtures.published.id}`);
    await expect(draftRow.getByText("草稿", { exact: true })).toBeVisible();
    await expect(
      publishedRow.getByText("已发布", { exact: true }),
    ).toBeVisible();
    await expect(
      publishedRow.getByText("精选", { exact: true }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto("/admin/posts/new");
    await expect(page.getByRole("link", { name: "文章库" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expectNoHorizontalOverflow(page);

    const runningAnimations = await shell.evaluate((element) =>
      element
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === "running").length,
    );
    expect(runningAnimations).toBe(0);
  });

  test("computed admin colors stay light across login, dashboard, library, and editor", async ({
    page,
  }, testInfo) => {
    await seedAdminUiFixtures(testInfo.project.name);
    await page.goto("/admin/login");

    const loginShell = page.locator(".manga-admin-shell");
    const loginCard = page.getByTestId("admin-login-card");
    const loginButton = page.getByRole("button", {
      name: "登录管理后台",
    });

    await expect(loginShell).toBeVisible();
    expect(await computedStyle(loginShell)).toMatchObject({
      backgroundColor: colors.paper,
      color: colors.ink,
      colorScheme: "light",
    });
    expect(await computedStyle(loginCard)).toMatchObject({
      backgroundColor: colors.white,
      color: colors.ink,
    });
    expect(await computedStyle(page.getByLabel("邮箱"))).toMatchObject({
      color: colors.ink,
    });
    expect(await computedStyle(loginButton)).toMatchObject({
      backgroundColor: colors.cobalt,
    });
    await expectNoLegacyAdminColors(page);
    await expectNoHorizontalOverflow(page);

    await signInAdmin(page);
    const dashboardPanel = page
      .getByRole("region", { name: "管理内容指标" })
      .locator("div")
      .first();
    expect(await computedStyle(page.locator(".manga-admin-shell"))).toMatchObject(
      {
        backgroundColor: colors.paper,
        color: colors.ink,
        colorScheme: "light",
      },
    );
    expect(await computedStyle(dashboardPanel)).toMatchObject({
      backgroundColor: colors.white,
    });
    expect(
      await computedStyle(page.getByRole("link", { name: "控制台" })),
    ).toMatchObject({
      backgroundColor: colors.cobalt,
    });
    await expectNoLegacyAdminColors(page);

    await page.goto("/admin/posts");
    expect(
      await computedStyle(page.getByTestId("admin-post-library-panel")),
    ).toMatchObject({
      backgroundColor: colors.white,
      color: colors.ink,
    });
    await expectNoLegacyAdminColors(page);

    await page.goto("/admin/posts/new");
    const editorShell = page.locator(".lab-wysiwyg-shell");
    const editorCanvas = page.locator(".lab-wysiwyg-canvas .ProseMirror");
    expect(await computedStyle(editorShell)).toMatchObject({
      backgroundColor: colors.white,
    });
    expect(await computedStyle(editorCanvas)).toMatchObject({
      backgroundColor: colors.white,
      color: colors.ink,
    });

    await editorCanvas.evaluate((element) => {
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      code.textContent = "const status = 'ready';";
      pre.append(code);
      element.replaceChildren(pre);
    });
    expect(await computedStyle(editorCanvas.locator("pre"))).toMatchObject({
      backgroundColor: colors.ink,
    });
    expect(await computedStyle(editorCanvas.locator("pre code"))).toMatchObject({
      color: colors.white,
    });
    await expectNoLegacyAdminColors(page);
    await expectNoHorizontalOverflow(page);
  });
});
