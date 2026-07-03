import { expect, test, type Page } from "@playwright/test";

const genericLoginError = "登录失败。请确认管理员邮箱和密码后重试。";
const protectedShellCopy = "内容工作流尚未连接";
const forbiddenAccountEntryCopy =
  /sign up|signup|register|registration|invite|invitation|reset|forgot|oauth|provider|github|google|magic link|rss|projects/i;

const requiredSuccessfulLoginEnv = [
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD_HASH",
  "ADMIN_SESSION_SECRET",
  "PLAYWRIGHT_ADMIN_PASSWORD",
  "DATABASE_URL",
] as const;

type RequiredSuccessfulLoginEnv = (typeof requiredSuccessfulLoginEnv)[number];

function loadLocalEnvFile() {
  try {
    process.loadEnvFile?.(".env.local");
  } catch {
    // Playwright should surface missing values through the explicit env assertion.
  }
}

function getRequiredSuccessfulLoginEnv() {
  loadLocalEnvFile();

  return Object.fromEntries(
    requiredSuccessfulLoginEnv.map((key) => {
      const value = process.env[key];
      expect(
        value,
        `${key} must be set in ignored .env.local before the successful admin login test runs`,
      ).toBeTruthy();

      return [key, value as string];
    }),
  ) as Record<RequiredSuccessfulLoginEnv, string>;
}

async function assertNoHorizontalOverflow(page: Page) {
  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

  expect(hasHorizontalOverflow).toBe(false);
}

test.describe("custom single-admin auth boundary", () => {
  test.beforeAll(async () => {
    const env = getRequiredSuccessfulLoginEnv();
    const { prisma } = await import("../../lib/db/prisma");

    const [byEmail, total] = await Promise.all([
      prisma.adminUser.count({ where: { email: env.ADMIN_EMAIL } }),
      prisma.adminUser.count(),
    ]);
    await prisma.$disconnect();

    expect(
      byEmail,
      "successful login must not run until admin bootstrap proves one ADMIN_EMAIL row exists",
    ).toBe(1);
    expect(
      total,
      "successful login must not run until bootstrap proves no extra AdminUser rows exist",
    ).toBe(1);
  });

  test("redirects unauthenticated /admin requests before protected shell renders", async ({
    page,
  }) => {
    await page.goto("/admin");
    await page.waitForURL("**/admin/login");

    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByText(protectedShellCopy)).toHaveCount(0);
    await expect(page.getByText("Data model")).toHaveCount(0);
    await expect(page.getByText("Admin session")).toHaveCount(0);
    await expect(page.getByText("Mutation guards")).toHaveCount(0);
  });

  test("renders the admin login form without alternate account entry links", async ({
    page,
  }) => {
    await page.goto("/admin/login");

    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("heading", { level: 1, name: "Admin Access" }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in to Admin" }),
    ).toBeVisible();
    await expect(page.getByText(forbiddenAccountEntryCopy)).toHaveCount(0);
    await expect(page.getByRole("link", { name: /back|lab/i })).toHaveCount(
      1,
    );
  });

  test("shows one generic Chinese-first error for invalid credentials", async ({
    page,
  }) => {
    await page.goto("/admin/login");

    await page.getByLabel("Email").fill("not-the-admin@example.com");
    await page.getByLabel("Password").fill("definitely-wrong");
    await page.getByRole("button", { name: "Sign in to Admin" }).click();

    await expect(page.getByRole("alert")).toContainText(genericLoginError);
    await expect(
      page.getByText(/email.*not found|password.*incorrect|wrong password|unknown email|not allowlisted/i),
    ).toHaveCount(0);
  });

  test("logs in the seeded admin, renders protected status, and signs out", async ({
    page,
  }) => {
    const env = getRequiredSuccessfulLoginEnv();

    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(env.ADMIN_EMAIL);
    await page.getByLabel("Password").fill(env.PLAYWRIGHT_ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Sign in to Admin" }).click();

    await page.waitForURL("**/admin");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText(env.ADMIN_EMAIL)).toBeVisible();
    await expect(page.getByText(protectedShellCopy)).toBeVisible();
    await expect(page.getByText("Data model")).toBeVisible();
    await expect(page.getByText("Admin session")).toBeVisible();
    await expect(page.getByText("Mutation guards")).toBeVisible();

    const adminCookie = (await page.context().cookies()).find(
      (cookie) => cookie.name === "admin_session",
    );
    expect(adminCookie?.httpOnly).toBe(true);
    expect(adminCookie?.sameSite).toBe("Lax");

    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/admin/login");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByText(protectedShellCopy)).toHaveCount(0);
  });

  test("keeps the login page inside the viewport for responsive projects", async ({
    page,
  }) => {
    await page.goto("/admin/login");

    await assertNoHorizontalOverflow(page);
  });

  test("keeps reduced-motion login rendering static and inside the viewport", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "reduced-motion");

    await page.goto("/admin/login");

    await expect
      .poll(() =>
        page.evaluate(() =>
          window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        ),
      )
      .toBe(true);
    await assertNoHorizontalOverflow(page);
  });
});
