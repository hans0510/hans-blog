import { describe, expect, it } from "vitest";

import { scanMarkdownCompatibility } from "@/lib/admin/wysiwyg/compatibility";

describe("markdown compatibility scan", () => {
  it("accepts supported markdown", () => {
    const result = scanMarkdownCompatibility(
      [
        "# 标题",
        "",
        "段落里有 `inline`、**加粗**、*斜体* 和 [链接](https://example.com)。",
        "",
        "We import data and export results in prose.",
        "",
        "Use `<div>` safely.",
        "",
        "> 引用块",
        "",
        "- 列表项一",
        "- 列表项二",
        "",
        "1. 第一步",
        "2. 第二步",
        "",
        "![架构图](/images/arch.png)",
        "",
        "```ts",
        "const answer = 42;",
        "```",
        "",
        "```html",
        "<div></div>",
        "```",
        "",
        "> ```html",
        "> <div></div>",
        "> ```",
        "",
        "```",
        "```js",
        "<br/>",
        "<!-- note -->",
        "```",
        "",
        "| 列 | 值 |",
        "| --- | --- |",
        "| a | 1 |",
      ].join("\n"),
    );

    expect(result).toEqual({ compatible: true, issues: [] });
  });

  it("accepts supported table rows with trailing spaces", () => {
    const result = scanMarkdownCompatibility(
      ["| 列 | 值 |  ", "| --- | --- |  ", "| a | 1 |  "].join("\n"),
    );

    expect(result).toEqual({ compatible: true, issues: [] });
  });

  it("accepts supported one-column table rows with trailing spaces", () => {
    const result = scanMarkdownCompatibility(
      ["| a |  ", "| --- |  ", "| b |  "].join("\n"),
    );

    expect(result).toEqual({ compatible: true, issues: [] });
  });

  it.each([
    "import data before parsing.",
    "export data after parsing.",
    "{todo}",
  ])("accepts normal prose from %s", (markdown) => {
    const result = scanMarkdownCompatibility(markdown);

    expect(result).toEqual({ compatible: true, issues: [] });
  });

  it("rejects raw html", () => {
    const result = scanMarkdownCompatibility("# 标题\n\n<div>bad</div>");

    expect(result.compatible).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain("raw-html");
  });

  it.each(["<br/>", "<hr/>", "<!-- note -->"])(
    "rejects raw html syntax from %s",
    (markdown) => {
      const result = scanMarkdownCompatibility(markdown);

      expect(result.compatible).toBe(false);
      expect(result.issues.map((issue) => issue.code)).toContain("raw-html");
    },
  );

  it("rejects task list syntax", () => {
    const result = scanMarkdownCompatibility("- [ ] 待办");

    expect(result.compatible).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain("task-list");
  });

  it.each([
    ["footnote", "段落引用[^note]\n\n[^note]: 注释"],
    ["definition-list", "术语\n: 定义"],
    ["mdx-like", "<Demo.Widget value=\"1\" />"],
    ["mdx-like", "import Demo from './Demo'"],
    ["mdx-like", 'import { Demo } from "./Demo"'],
    ["mdx-like", 'import "./style.css"'],
    ["mdx-like", "export const x = 1"],
    ["mdx-like", "export async function loader() {}"],
    ["mdx-like", "export default Demo"],
    ["mdx-like", "export default function Demo() {}"],
    ["mdx-like", "export default { name: 'Demo' }"],
    ["mdx-like", 'export { Demo } from "./Demo"'],
    ["mdx-like", "{1 + 1}"],
    ["mdx-like", "{\n  1 + 1\n}"],
    ["mdx-like", "> {1 + 1}"],
    ["mdx-like", "> {\n>   1 + 1\n> }"],
    ["definition-list", "> term\n> : def"],
    ["definition-list", "> > term\n> > : def"],
  ] as const)("rejects %s syntax", (code, markdown) => {
    const result = scanMarkdownCompatibility(markdown);

    expect(result.compatible).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain(code);
  });

  it("rejects markdown that changes during round trip", () => {
    const result = scanMarkdownCompatibility("标题\n===");

    expect(result.compatible).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain(
      "lossy-roundtrip",
    );
  });

  it.each([
    ["unsupported-mark", "~~gone~~"],
    ["unsupported-node", "---"],
    ["unsupported-node", "##### h5"],
    ["unsupported-node", "###### h6"],
  ] as const)("rejects %s syntax from %s", (code, markdown) => {
    const result = scanMarkdownCompatibility(markdown);

    expect(result.compatible).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain(code);
  });

  it("rejects markdown hard break syntax", () => {
    const result = scanMarkdownCompatibility("a  \nb");

    expect(result.compatible).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code === "unsupported-node" ||
          issue.code === "lossy-roundtrip",
      ),
    ).toBe(true);
  });
});
