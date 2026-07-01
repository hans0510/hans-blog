import { expect, test } from "@playwright/test";

const routeLabels = ["Notes", "Series", "Archive", "Search"] as const;
const contentRoutes = [
  { path: "/notes", label: "Notes", heading: /笔记尚未发布/ },
  { path: "/series", label: "Series", heading: /系列尚未整理/ },
  { path: "/archive", label: "Archive", heading: /归档暂时为空/ },
  { path: "/search", label: "Search", heading: /搜索索引尚未连接/ },
] as const;

test.describe("public shell and navigation @shell-nav", () => {
  test("renders PublicShell semantic landmarks and configured brand copy @shell-nav", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.locator("header")).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: /Primary navigation/i }),
    ).toBeVisible();
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();

    await expect(
      page.getByRole("heading", { level: 1, name: /Hans' Tech Lab/i }),
    ).toBeVisible();
    await expect(page.getByText("Hans 的技术实验室").first()).toBeVisible();
  });

  test("keeps desktop route order Notes / Series / Archive / Search @shell-nav", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const primaryLinks = page
      .getByRole("navigation", { name: /Primary navigation/i })
      .getByRole("link");
    await expect(primaryLinks).toHaveText(routeLabels);

    const footerLinks = page
      .getByRole("navigation", { name: /Footer navigation/i })
      .getByRole("link");
    await expect(footerLinks).toHaveText(routeLabels);
  });

  test("uses the email-only public contact boundary @shell-nav", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("link", { name: /email/i })).toHaveAttribute(
      "href",
      "mailto:zhdydkdh@163.com",
    );
    await expect(page.getByText(/GitHub|RSS|Projects/i)).toHaveCount(0);
  });

  test("opens Mobile navigation in locked order, traps focus, and returns focus after Escape @shell-nav", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const trigger = page.getByRole("button", { name: /Open navigation/i });
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await trigger.press("Enter");

    const dialog = page.getByRole("dialog", { name: /Mobile navigation/i });
    await expect(dialog).toBeVisible();

    const close = page.getByRole("button", { name: /Close navigation/i });
    await expect(close).toBeFocused();

    const mobileLinks = dialog
      .getByRole("navigation", { name: /Mobile navigation/i })
      .getByRole("link");
    await expect(mobileLinks).toHaveText(routeLabels);

    for (let index = 0; index < routeLabels.length; index += 1) {
      const box = await mobileLinks.nth(index).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    await page.keyboard.press("Shift+Tab");
    await expect(mobileLinks.nth(routeLabels.length - 1)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(close).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("restores background access and scroll when mobile navigation closes or crosses desktop breakpoint @shell-nav", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const trigger = page.getByRole("button", { name: /Open navigation/i });
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: /Mobile navigation/i });
    const header = page.locator("header");
    await expect(dialog).toBeVisible();
    await expect(header).toHaveAttribute("inert", "");
    await expect(header).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("#main-content")).toHaveAttribute("inert", "");
    await expect(page.locator("#main-content")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(page.locator("footer")).toHaveAttribute("inert", "");
    await expect(page.locator("footer")).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

    await page.setViewportSize({ width: 900, height: 844 });
    await expect(dialog).toBeHidden();
    await expect(header).not.toHaveAttribute("inert", "");
    await expect(header).not.toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("#main-content")).not.toHaveAttribute("inert", "");
    await expect(page.locator("#main-content")).not.toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(page.locator("footer")).not.toHaveAttribute("inert", "");
    await expect(page.locator("footer")).not.toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  });
});

test.describe("homepage identity and public routes @homepage-routes", () => {
  test("renders configured mixed-language hero identity and approved first-viewport actions @homepage-routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const homepageH1 = page.getByRole("heading", {
      level: 1,
      name: "Hans' Tech Lab",
    });
    await expect(homepageH1).toHaveCount(1);
    await expect(page.getByText("Hans 的技术实验室").first()).toBeVisible();
    await expect(page.getByText("Hans 的技术实验室").first()).toHaveAttribute(
      "lang",
      "zh-Hans",
    );
    await expect(
      page.getByText(/digital lab for code notes, system sketches/i),
    ).toBeVisible();
    await expect(page.getByText(/技术笔记|系统草图|软件构建/)).toHaveAttribute(
      "lang",
      "zh-Hans",
    );
    await expect(
      page.getByText(/首页先呈现内容系统的真实入口/),
    ).toHaveAttribute("lang", "zh-Hans");

    const mainContent = page.locator("main");
    await expect(
      mainContent.getByRole("link", { name: /^Explore Notes$/ }),
    ).toHaveAttribute("href", "/notes");
    await expect(
      mainContent.getByRole("link", { name: /^Open Lab Index$/ }),
    ).toHaveAttribute("href", "#lab-index");

    const emailContact = page.locator('a[href="mailto:zhdydkdh@163.com"]');
    await expect(emailContact).toHaveCount(1);
    await expect(emailContact.first()).toBeVisible();
    await expect(page.getByText(/GitHub|RSS|Projects/i)).toHaveCount(0);
  });

  test("renders lab-index route strip and editorial system-module cards @homepage-routes", async ({
    page,
  }) => {
    await page.goto("/");

    const labIndex = page.locator("#lab-index");
    await expect(labIndex).toBeVisible();
    await expect(
      labIndex.getByRole("heading", { name: /Lab Index/i }),
    ).toBeVisible();
    await expect(labIndex.getByRole("link")).toHaveText(routeLabels);

    const modules = page
      .getByRole("region", { name: /Editorial content modules/i })
      .getByRole("article");
    await expect(modules).toHaveCount(3);
    await expect(modules.nth(0)).toContainText(/Notes/);
    await expect(modules.nth(1)).toContainText(/Series/);
    await expect(modules.nth(2)).toContainText(/Archive/);
    await expect(page.getByText(/fake article|published on|by hans/i)).toHaveCount(
      0,
    );
  });

  test("renders Chinese-first empty states for public content routes @homepage-routes", async ({
    page,
  }) => {
    for (const route of contentRoutes) {
      await page.goto(route.path);

      await expect(page.locator("header")).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 1, name: route.heading }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 1, name: route.heading }),
      ).toHaveAttribute("lang", "zh-Hans");
      await expect(page.locator("main")).toContainText(route.label);
      await expect(page.getByText(/写作工作流|内容系统|发布后/)).toBeVisible();
      await expect(page.getByText(/Loading|加载中/)).toHaveCount(0);
      await expect(page.locator("main").getByRole("button")).toHaveCount(0);
    }
  });

  test("renders a generic reading preview with prose and code typography @homepage-routes", async ({
    page,
  }) => {
    await page.goto("/");

    const preview = page.getByRole("region", {
      name: /Generic reading preview/i,
    });
    await expect(preview).toBeVisible();
    await expect(
      preview.getByRole("heading", { name: /Reading Surface Preview/i }),
    ).toBeVisible();
    await expect(preview).toContainText("inline code");
    await expect(preview.locator("pre code")).toContainText("draft.status");
    await expect(preview).toContainText(/generic technical-note typography/i);
    await expect(preview).not.toContainText(/published|author|by hans/i);
  });

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 720 },
  ]) {
    test(`keeps homepage inside the ${viewport.width}px mobile viewport @homepage-routes`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");

      await expect(
        page.getByRole("heading", { level: 1, name: "Hans' Tech Lab" }),
      ).toBeVisible();

      const hasHorizontalOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(hasHorizontalOverflow).toBe(false);
    });
  }
});
