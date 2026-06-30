import { expect, test } from "@playwright/test";

const routeLabels = ["Notes", "Series", "Archive", "Search"] as const;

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
});
