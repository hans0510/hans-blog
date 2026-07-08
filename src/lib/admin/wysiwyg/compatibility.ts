import type { JSONContent } from "@tiptap/core";

import {
  documentToMarkdown,
  markdownToDocument,
  normalizeMarkdownRoundTrip,
} from "@/lib/admin/wysiwyg/markdown-adapter";

export type WysiwygCompatibilityCode =
  | "raw-html"
  | "task-list"
  | "footnote"
  | "definition-list"
  | "mdx-like"
  | "unsupported-node"
  | "unsupported-mark"
  | "lossy-roundtrip";

export type WysiwygCompatibilityIssue = {
  code: WysiwygCompatibilityCode;
  message: string;
};

type LexicalRule = {
  code: WysiwygCompatibilityCode;
  message: string;
  pattern: RegExp;
};

const lexicalRules: LexicalRule[] = [
  {
    code: "mdx-like",
    message: "MDX component syntax is not supported by the WYSIWYG editor.",
    pattern: /(^|[^`\\])<\/?[A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)*(?:\s[^>]*)?\/?>/,
  },
  {
    code: "mdx-like",
    message: "MDX module syntax is not supported by the WYSIWYG editor.",
    pattern:
      /^\s*(?:import\s+(?:(?:["'][^"'\n]+["'])|(?:[\w*$,\s{}]+)\s+from\s+["'][^"'\n]+["'])|export\s+(?:(?:\{[^}\n]*\})(?:\s+from\s+["'][^"'\n]+["'])?|default\s+[^\n]+|(?:async\s+)?(?:function|class)\s+\w+[^\n]*|(?:const|let|var)\s+\w+[^\n]*|\*\s+from\s+["'][^"'\n]+[""]))\s*;?\s*$/m,
  },
  {
    code: "mdx-like",
    message: "MDX expression syntax is not supported by the WYSIWYG editor.",
    pattern:
      /^\s*\{(?=[^}\n]*(?:[+\-*/%=&|?:<>]|\b(?:import|await|new|return|typeof|void)\b|\w\s*\(|=>))[^}\n]+\}\s*$/m,
  },
  {
    code: "mdx-like",
    message: "MDX expression syntax is not supported by the WYSIWYG editor.",
    pattern: /(?:^|\n)\s*\{\s*\n(?:[^\n]*\n)+?\s*\}\s*(?=\n|$)/,
  },
  {
    code: "raw-html",
    message: "Raw HTML is not supported by the WYSIWYG editor.",
    pattern: /<!--[\s\S]*?-->|<\/?[a-z][A-Za-z0-9-]*(?:\s[^>]*)?\/?>/,
  },
  {
    code: "task-list",
    message: "Task list syntax is not supported by the WYSIWYG editor.",
    pattern: /^\s*[-*+]\s+\[[ xX]\]\s+/m,
  },
  {
    code: "footnote",
    message: "Footnote syntax is not supported by the WYSIWYG editor.",
    pattern: /\[\^[^\]\s]+\](?::|\b)/,
  },
  {
    code: "definition-list",
    message: "Definition list syntax is not supported by the WYSIWYG editor.",
    pattern: /(?:^|\n)[^\n]+\n\s*:\s+\S/,
  },
  {
    code: "unsupported-mark",
    message: "Strikethrough syntax is not supported by the WYSIWYG editor.",
    pattern: /(^|[^\\])~~(?=\S)(.|\n)*?\S~~/,
  },
  {
    code: "unsupported-node",
    message:
      "Heading levels deeper than 4 are not supported by the WYSIWYG editor.",
    pattern: /^\s{0,3}#{5,6}(?:\s+|$)/m,
  },
  {
    code: "unsupported-node",
    message: "Horizontal rules are not supported by the WYSIWYG editor.",
    pattern: /^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/m,
  },
];

const allowedNodeTypes = new Set([
  "doc",
  "paragraph",
  "text",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "listItem",
  "codeBlock",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "image",
]);

const allowedMarkTypes = new Set(["bold", "italic", "code", "link"]);

function isEscapedAt(text: string, index: number): boolean {
  let slashCount = 0;

  for (
    let cursor = index - 1;
    cursor >= 0 && text[cursor] === "\\";
    cursor -= 1
  ) {
    slashCount += 1;
  }

  return slashCount % 2 === 1;
}

function splitTableRow(line: string): string[] | null {
  const trimmedLine = line.trim();

  if (trimmedLine.length < 3) {
    return null;
  }

  const hasOuterStart = trimmedLine[0] === "|";
  const hasOuterEnd =
    trimmedLine[trimmedLine.length - 1] === "|" &&
    !isEscapedAt(trimmedLine, trimmedLine.length - 1);
  const startIndex = hasOuterStart ? 1 : 0;
  const endIndex = hasOuterEnd ? trimmedLine.length - 1 : trimmedLine.length;
  const cells: string[] = [];
  let cell = "";

  for (let index = startIndex; index < endIndex; index += 1) {
    const character = trimmedLine[index];

    if (character === "|" && !isEscapedAt(trimmedLine, index)) {
      cells.push(cell);
      cell = "";
      continue;
    }

    cell += character;
  }

  cells.push(cell);

  return cells.length > 1 || (hasOuterStart && hasOuterEnd) ? cells : null;
}

function isTableSeparatorRow(cells: string[]): boolean {
  return (
    cells.length > 0 &&
    cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
  );
}

function getConfirmedTableBlockLength(
  lines: string[],
  startIndex: number,
): number {
  const headerCells = splitTableRow(lines[startIndex]);
  const separatorCells = splitTableRow(lines[startIndex + 1] ?? "");

  if (
    !headerCells ||
    !separatorCells ||
    headerCells.length !== separatorCells.length ||
    !isTableSeparatorRow(separatorCells)
  ) {
    return 0;
  }

  let length = 2;

  for (
    let index = startIndex + 2;
    index < lines.length;
    index += 1, length += 1
  ) {
    const rowCells = splitTableRow(lines[index]);

    if (!rowCells || rowCells.length !== headerCells.length) {
      break;
    }
  }

  return length;
}

function getTableLineIndexes(markdown: string): Set<number> {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const tableLineIndexes = new Set<number>();

  for (let index = 0; index < lines.length; index += 1) {
    const tableBlockLength = getConfirmedTableBlockLength(lines, index);

    if (tableBlockLength === 0) {
      continue;
    }

    for (let offset = 0; offset < tableBlockLength; offset += 1) {
      tableLineIndexes.add(index + offset);
    }

    index += tableBlockLength - 1;
  }

  return tableLineIndexes;
}

function maskLine(line: string): string {
  return "x".repeat(line.length);
}

function maskInlineCode(line: string): string {
  let maskedLine = "";
  let index = 0;

  while (index < line.length) {
    if (line[index] !== "`" || isEscapedAt(line, index)) {
      maskedLine += line[index];
      index += 1;
      continue;
    }

    let markerLength = 1;

    while (line[index + markerLength] === "`") {
      markerLength += 1;
    }

    const marker = "`".repeat(markerLength);
    const closingIndex = line.indexOf(marker, index + markerLength);

    if (closingIndex === -1) {
      maskedLine += line[index];
      index += 1;
      continue;
    }

    const codeSpanLength = closingIndex + markerLength - index;
    maskedLine += "x".repeat(codeSpanLength);
    index += codeSpanLength;
  }

  return maskedLine;
}

function stripBlockquoteMarkers(line: string): string {
  let remainingLine = line.trimStart();

  while (remainingLine.startsWith(">")) {
    remainingLine = remainingLine.slice(1);

    if (remainingLine.startsWith(" ")) {
      remainingLine = remainingLine.slice(1);
    }

    remainingLine = remainingLine.trimStart();
  }

  return remainingLine;
}

function stripBlockquoteMarkersFromMarkdown(markdown: string): string {
  return markdown
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(stripBlockquoteMarkers)
    .join("\n");
}

function findFenceStart(line: string): { character: string; length: number } | null {
  const match = stripBlockquoteMarkers(line).match(/^(`{3,}|~{3,})/);

  if (!match) {
    return null;
  }

  return {
    character: match[1][0],
    length: match[1].length,
  };
}

function isFenceClose(
  line: string,
  fence: { character: string; length: number },
): boolean {
  const match = stripBlockquoteMarkers(line).match(
    /^(`{3,}|~{3,})(?:[ \t]*)$/,
  );

  return (
    !!match &&
    match[1][0] === fence.character &&
    match[1].length >= fence.length
  );
}

function maskMarkdownCode(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  let fence: { character: string; length: number } | null = null;

  return lines
    .map((line) => {
      const fenceStart = findFenceStart(line);

      if (fence) {
        const maskedLine = maskLine(line);

        if (isFenceClose(line, fence)) {
          fence = null;
        }

        return maskedLine;
      }

      if (fenceStart) {
        fence = fenceStart;

        return maskLine(line);
      }

      return maskInlineCode(line);
    })
    .join("\n");
}

function scanLexicalIssues(markdown: string): WysiwygCompatibilityIssue[] {
  const blockquoteStrippedMarkdown =
    stripBlockquoteMarkersFromMarkdown(markdown);
  const issues = lexicalRules
    .filter((rule) => rule.pattern.test(blockquoteStrippedMarkdown))
    .map(({ code, message }) => ({ code, message }));
  const tableLineIndexes = getTableLineIndexes(blockquoteStrippedMarkdown);
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");

  if (
    lines.some(
      (line, index) =>
        index < lines.length - 1 &&
        !tableLineIndexes.has(index) &&
        / {2,}$/.test(line),
    )
  ) {
    issues.push({
      code: "unsupported-node",
      message: "Markdown hard breaks are not supported by the WYSIWYG editor.",
    });
  }

  return issues;
}

function addIssue(
  issues: WysiwygCompatibilityIssue[],
  issue: WysiwygCompatibilityIssue,
) {
  if (
    !issues.some(
      (existingIssue) =>
        existingIssue.code === issue.code &&
        existingIssue.message === issue.message,
    )
  ) {
    issues.push(issue);
  }
}

function scanDocumentNode(
  node: JSONContent,
  issues: WysiwygCompatibilityIssue[],
) {
  if (node.type && !allowedNodeTypes.has(node.type)) {
    addIssue(issues, {
      code: "unsupported-node",
      message: `Unsupported WYSIWYG node: ${node.type}.`,
    });
  }

  if (
    node.type === "heading" &&
    (typeof node.attrs?.level !== "number" ||
      node.attrs.level < 1 ||
      node.attrs.level > 4)
  ) {
    addIssue(issues, {
      code: "unsupported-node",
      message:
        "Heading levels deeper than 4 are not supported by the WYSIWYG editor.",
    });
  }

  for (const mark of node.marks ?? []) {
    if (!mark.type || !allowedMarkTypes.has(mark.type)) {
      addIssue(issues, {
        code: "unsupported-mark",
        message: `Unsupported WYSIWYG mark: ${mark.type ?? "unknown"}.`,
      });
    }
  }

  for (const child of node.content ?? []) {
    scanDocumentNode(child, issues);
  }
}

function scanDocumentIssues(document: JSONContent): WysiwygCompatibilityIssue[] {
  const issues: WysiwygCompatibilityIssue[] = [];

  scanDocumentNode(document, issues);

  return issues;
}

export function scanMarkdownCompatibility(markdown: string): {
  compatible: boolean;
  issues: WysiwygCompatibilityIssue[];
} {
  const lexicalIssues = scanLexicalIssues(maskMarkdownCode(markdown));

  if (lexicalIssues.length > 0) {
    return {
      compatible: false,
      issues: lexicalIssues,
    };
  }

  let serialized: string;

  try {
    const document = markdownToDocument(markdown);
    const documentIssues = scanDocumentIssues(document);

    if (documentIssues.length > 0) {
      return {
        compatible: false,
        issues: documentIssues,
      };
    }

    serialized = documentToMarkdown(document);
  } catch {
    return {
      compatible: false,
      issues: [
        {
          code: "lossy-roundtrip",
          message: "Markdown cannot be parsed by the WYSIWYG editor.",
        },
      ],
    };
  }

  if (
    normalizeMarkdownRoundTrip(serialized) !==
    normalizeMarkdownRoundTrip(markdown)
  ) {
    return {
      compatible: false,
      issues: [
        {
          code: "lossy-roundtrip",
          message:
            "Markdown changes when parsed and serialized by the WYSIWYG editor.",
        },
      ],
    };
  }

  return {
    compatible: true,
    issues: [],
  };
}
