import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const unauthorizedMutationError =
  "Unauthorized admin request. Sign in and try again.";

const adminPostOperations = [
  "create",
  "edit",
  "delete",
  "publish",
  "unpublish",
] as const;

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

    expect(postBody).toContain("runGuardedPostMutation");
    expect(postBody).not.toMatch(/request\.json|formData|prisma\.post/);
  });
});
