import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function verifyMarkdownFiles() {
  return { checked: 0, broken: [] };
}

async function runSelfTest() {
  const root = await mkdtemp(join(tmpdir(), "markdown-link-verifier-"));

  try {
    await mkdir(join(root, "docs", "images"), { recursive: true });
    await writeFile(join(root, "docs", "target.md"), "# Target\n");
    await writeFile(join(root, "docs", "images", "sample.png"), "fixture\n");
    await writeFile(
      join(root, "docs", "valid.md"),
      [
        "[target](target.md?mode=read#section)",
        "![sample](<images/sample.png>)",
        "[external](https://example.com)",
        "[mail](mailto:test@example.com)",
        "[anchor](#section)",
      ].join("\n"),
    );
    await writeFile(
      join(root, "docs", "broken.md"),
      "[missing](missing%20target.md#section)\n",
    );

    const valid = await verifyMarkdownFiles([join(root, "docs", "valid.md")]);
    assert.equal(valid.broken.length, 0);
    assert.equal(valid.checked, 2);

    const broken = await verifyMarkdownFiles([join(root, "docs", "broken.md")]);
    assert.equal(broken.broken.length, 1);
    assert.equal(broken.checked, 1);
    console.log("Local Markdown link verifier self-test passed.");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

if (process.argv.includes("--self-test")) {
  try {
    await runSelfTest();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Local Markdown link verifier self-test failed: ${message}`);
    process.exitCode = 1;
  }
}
