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
      "> 引用块",
      "",
      "- 列表项一",
      "- 列表项二",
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
      "> 引用块",
      "",
      "- 列表项一",
      "- 列表项二",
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
});
