import { describe, expect, it } from "vitest";

import {
  markdownToDocument,
  normalizeMarkdownRoundTrip,
  documentToMarkdown,
} from "@/lib/admin/wysiwyg/markdown-adapter";

type WysiwygDocumentNode = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: WysiwygDocumentNode[];
};

describe("markdown adapter", () => {
  it("round-trips the supported grammar without dropping structure", () => {
    const markdown = [
      "# 标题",
      "",
      "段落里有 `inline`。",
      "",
      "**加粗** 和 *斜体*，还有 [链接](https://example.com)。",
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
      "| 列 | 值 |",
      "| --- | --- |",
      "| a | 1 |",
    ].join("\n");
    const canonicalMarkdown = [
      "# 标题",
      "",
      "段落里有 `inline`。",
      "",
      "**加粗** 和 *斜体*，还有 [链接](https://example.com)。",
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
      "| 列 | 值 |",
      "| --- | --- |",
      "| a | 1 |",
    ].join("\n");

    const document = markdownToDocument(markdown) as WysiwygDocumentNode;
    const serialized = documentToMarkdown(document);
    const topLevelNodes = document.content ?? [];

    expect(document).toMatchObject({ type: "doc" });
    expect(topLevelNodes.map((node) => node.type)).toEqual(
      expect.arrayContaining([
        "heading",
        "blockquote",
        "bulletList",
        "orderedList",
        "codeBlock",
        "table",
      ]),
    );
    expect(topLevelNodes.find((node) => node.type === "heading")).toMatchObject(
      {
        type: "heading",
        attrs: expect.objectContaining({ level: 1 }),
      },
    );
    expect(
      topLevelNodes.find((node) => node.type === "codeBlock"),
    ).toMatchObject({
      type: "codeBlock",
      attrs: expect.objectContaining({ language: "ts" }),
    });
    expect(normalizeMarkdownRoundTrip(serialized)).toBe(canonicalMarkdown);
  });

  it("normalizes confirmed table padding and separator widths", () => {
    const markdown = [
      "| 左   | 右   | 中   | 普通   |",
      "| :----- | ----: | :-----: | ----- |",
      "| a  b   | c   | d   | e   |",
    ].join("\n");

    expect(normalizeMarkdownRoundTrip(markdown)).toBe(
      [
        "| 左 | 右 | 中 | 普通 |",
        "| :--- | ---: | :---: | --- |",
        "| a  b | c | d | e |",
      ].join("\n"),
    );
  });

  it("normalizes confirmed one-column tables", () => {
    const markdown = ["| a   |", "| ----- |", "| b   |"].join("\n");

    expect(normalizeMarkdownRoundTrip(markdown)).toBe(
      ["| a |", "| --- |", "| b |"].join("\n"),
    );
  });

  it("preserves escaped pipes inside confirmed table cells", () => {
    const markdown = ["| 列 | 值 |", "| ----- | --- |", "| a \\| b | c |"].join(
      "\n",
    );

    expect(normalizeMarkdownRoundTrip(markdown)).toBe(
      ["| 列 | 值 |", "| --- | --- |", "| a \\| b | c |"].join("\n"),
    );
  });

  it("does not normalize standalone pipe-delimited paragraphs", () => {
    expect(normalizeMarkdownRoundTrip("|x|")).toBe("|x|");
  });

  it("normalizes confirmed tables without outer pipes", () => {
    expect(normalizeMarkdownRoundTrip("a | b\n--- | ---\n1 | 2")).toBe(
      ["| a | b |", "| --- | --- |", "| 1 | 2 |"].join("\n"),
    );
  });

  it("does not normalize table-looking lines inside fenced code blocks", () => {
    const markdown = [
      "```",
      "```js",
      "| a   | b   |",
      "| ----- | --- |",
      "| 1   | 2   |",
      "```",
    ].join("\n");

    expect(normalizeMarkdownRoundTrip(markdown)).toBe(markdown);
  });

  it("normalizes repeated blank lines to the editor canonical form", () => {
    expect(normalizeMarkdownRoundTrip("a\n\n\nb")).toBe("a\n\nb");
  });

  it("preserves fenced code blocks and gfm tables during round-trip", () => {
    const markdown = [
      "```ts",
      "const value = 1;",
      "```",
      "",
      "| 名称 | 数值 |",
      "| --- | --- |",
      "| alpha | 1 |",
    ].join("\n");

    const serialized = documentToMarkdown(markdownToDocument(markdown));

    expect(normalizeMarkdownRoundTrip(serialized)).toBe(
      normalizeMarkdownRoundTrip(markdown),
    );
  });
});
