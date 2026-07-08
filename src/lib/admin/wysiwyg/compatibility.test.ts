import { describe, expect, it } from "vitest";

import { scanMarkdownCompatibility } from "@/lib/admin/wysiwyg/compatibility";

describe("markdown compatibility scan", () => {
  it("accepts supported markdown", () => {
    const result = scanMarkdownCompatibility(
      [
        "# 标题",
        "",
        "段落里有 `inline`。",
        "",
        "> 引用块",
        "",
        "- 列表项一",
        "- 列表项二",
        "",
        "```ts",
        "const answer = 42;",
        "```",
      ].join("\n"),
    );

    expect(result).toEqual({ compatible: true, issues: [] });
  });

  it("rejects raw html", () => {
    const result = scanMarkdownCompatibility("# 标题\n\n<div>bad</div>");

    expect(result.compatible).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain("raw-html");
  });

  it("rejects task list syntax", () => {
    const result = scanMarkdownCompatibility("- [ ] 待办");

    expect(result.compatible).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain("task-list");
  });
});
