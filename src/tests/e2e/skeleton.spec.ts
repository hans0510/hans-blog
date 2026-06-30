import { expect, test } from "@playwright/test";

test.describe("walking skeleton probe", () => {
  test("exposes a local skeleton API read and write contract", async ({
    request,
  }) => {
    const initialRead = await request.get("/api/skeleton-probe");
    expect(
      initialRead.status(),
      "GET /api/skeleton-probe should return the current probe state",
    ).toBe(200);
    const initialState = await initialRead.json();

    const write = await request.post("/api/skeleton-probe", {
      data: { source: "playwright" },
    });
    expect(
      write.status(),
      "POST /api/skeleton-probe should persist a new probe value",
    ).toBe(200);

    const nextRead = await request.get("/api/skeleton-probe");
    expect(
      nextRead.status(),
      "GET /api/skeleton-probe should reflect the persisted write",
    ).toBe(200);
    const nextState = await nextRead.json();

    expect(nextState).not.toEqual(initialState);
  });

  test("round-trips a browser write through the skeleton page", async ({
    page,
  }) => {
    await page.goto("/__skeleton");

    await expect(
      page.getByRole("heading", { name: /Skeleton Probe/i }),
    ).toBeVisible();

    const writeButton = page.getByRole("button", { name: /Write probe/i });
    await expect(writeButton).toBeVisible();

    const result = page.getByTestId("skeleton-probe-result");
    await expect(result).toBeVisible();
    const before = (await result.textContent()) ?? "";

    await writeButton.click();

    await expect(result).not.toHaveText(before);
  });
});
