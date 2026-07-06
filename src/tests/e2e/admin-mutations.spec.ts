import { expect, test, type Page } from "@playwright/test";
import nextEnv from "@next/env";
import { readFileSync } from "node:fs";

const unauthorizedMutationError =
  "Unauthorized admin request. Sign in and try again.";
const sameOriginHeaders = {
  Origin: "http://127.0.0.1:3000",
};

const adminPostOperations = [
  "create",
  "edit",
  "delete",
  "publish",
  "unpublish",
] as const;

const requiredMutationEnv = [
  "ADMIN_EMAIL",
  "PLAYWRIGHT_ADMIN_PASSWORD",
] as const;

type RequiredMutationEnv = (typeof requiredMutationEnv)[number];

function loadLocalEnvFile() {
  nextEnv.loadEnvConfig(process.cwd());
}

function getRequiredMutationEnv() {
  loadLocalEnvFile();

  return Object.fromEntries(
    requiredMutationEnv.map((key) => {
      const value = process.env[key];
      expect(
        value,
        `${key} must be set in ignored .env.local before authenticated mutation boundary tests run`,
      ).toBeTruthy();

      return [key, value as string];
    }),
  ) as Record<RequiredMutationEnv, string>;
}

async function signInAdmin(page: Page) {
  const env = getRequiredMutationEnv();

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(env.ADMIN_EMAIL);
  await page.getByLabel("Password").fill(env.PLAYWRIGHT_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in to Admin" }).click();
  await page.waitForURL("**/admin");

  return env;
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

test.describe("admin post mutation boundary", () => {
  for (const operation of adminPostOperations) {
    test(`rejects unauthenticated ${operation} requests before trusting submitted data`, async ({
      request,
    }) => {
      const response = await request.post(`/api/admin/posts/${operation}`, {
        headers: sameOriginHeaders,
        data: {
          id: "post-direct-call",
          title: "Submitted before auth",
          body: "# This body must not be trusted before requireAdmin()",
          published: operation === "publish",
        },
      });

      expect(
        response.status(),
        `POST /api/admin/posts/${operation} should reject direct unauthenticated mutation calls`,
      ).toBe(401);
      await expect(response.text()).resolves.toBe(unauthorizedMutationError);
    });
  }

  test("returns 404 for unknown admin post operations", async ({
    request,
  }) => {
    const response = await request.post("/api/admin/posts/reindex", {
      headers: sameOriginHeaders,
      data: {
        id: "unknown-operation",
        body: "This body must not make an invalid operation valid.",
      },
    });

    expect(response.status()).toBe(404);
    await expect(response.text()).resolves.toBe("");
  });

  test("returns an operation boundary response for authenticated admin calls", async ({
    page,
  }) => {
    const env = await signInAdmin(page);
    const operation = "publish";

    const response = await page.request.post(`/api/admin/posts/${operation}`, {
      headers: sameOriginHeaders,
      data: {
        id: "authenticated-boundary-call",
        published: true,
      },
    });

    expect(response.status()).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      operation,
      status: "authorized",
      adminEmail: env.ADMIN_EMAIL,
      message: `${operation} mutation boundary authorized.`,
    });
  });

  test("rejects cross-origin admin post mutation requests before cookie authorization", async ({
    page,
  }) => {
    await signInAdmin(page);

    const response = await page.request.post("/api/admin/posts/publish", {
      headers: {
        Origin: "https://attacker.example",
      },
      data: {
        id: "cross-origin-post",
      },
    });

    expect(response.status()).toBe(403);
  });

  test("rejects cross-origin admin mutations even when forwarded host headers are spoofed", async ({
    page,
  }) => {
    await signInAdmin(page);

    const response = await page.request.post("/api/admin/posts/publish", {
      headers: {
        Origin: "https://attacker.example",
        "x-forwarded-host": "attacker.example",
        "x-forwarded-proto": "https",
      },
      data: {
        id: "spoofed-forwarded-host-post",
      },
    });

    expect(response.status()).toBe(403);
  });

  test("keeps the mutation dispatcher guard-first and the route body-free", () => {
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
    const postBody = route.slice(postStart);
    const normalizedPostBody = postBody.replace(/\s+/g, " ");
    const lazyReadCall = "runGuardedPostMutation(operation, () => request.json())";

    expect(normalizedPostBody).toContain(lazyReadCall);
    expect(normalizedPostBody.replace(lazyReadCall, "")).not.toMatch(
      /request\.json|formData|prisma\.post/,
    );
  });
});
