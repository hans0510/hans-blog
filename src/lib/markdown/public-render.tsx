import {
  Children,
  Fragment,
  createElement,
  isValidElement,
  type ComponentPropsWithoutRef,
  type JSX,
  type ReactNode,
} from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { MarkdownAsync, type Components } from "react-markdown";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { bundledLanguages, codeToHast, type BundledLanguage } from "shiki";

import {
  markdownPreviewAllowedElements,
  markdownPreviewDisallowedRawHtmlPolicy,
} from "@/lib/markdown/markdown-policy";

export type PublicMarkdownHeading = {
  depth: number;
  id: string;
  text: string;
};

export type PublicMarkdownResult = {
  content: ReactNode;
  headings: PublicMarkdownHeading[];
};

const publicMarkdownAllowedElements = [
  ...markdownPreviewAllowedElements,
  "del",
  "img",
] as const;

const markdownSanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    h1: [...(defaultSchema.attributes?.h1 ?? []), ["id"]],
    h2: [...(defaultSchema.attributes?.h2 ?? []), ["id"]],
    h3: [...(defaultSchema.attributes?.h3 ?? []), ["id"]],
    h4: [...(defaultSchema.attributes?.h4 ?? []), ["id"]],
    h5: [...(defaultSchema.attributes?.h5 ?? []), ["id"]],
    h6: [...(defaultSchema.attributes?.h6 ?? []), ["id"]],
    img: [
      ...(defaultSchema.attributes?.img ?? []),
      ["src"],
      ["alt"],
      ["title"],
    ],
  },
};

const languageAliases: Record<string, BundledLanguage> = {
  js: "javascript",
  shell: "bash",
  sh: "bash",
  ts: "typescript",
};

function extractText(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") {
        return String(child);
      }

      if (isValidElement<{ children?: ReactNode }>(child)) {
        return extractText(child.props.children);
      }

      return "";
    })
    .join("");
}

function normalizeHeadingText(value: string) {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .trim();
}

function createHeadingId(text: string, counts: Map<string, number>) {
  const base =
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{Letter}\p{Number}\s-]/gu, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "") || "section";
  const count = counts.get(base) ?? 0;
  counts.set(base, count + 1);

  return count === 0 ? base : `${base}-${count}`;
}

function collectMarkdownHeadings(markdown: string): PublicMarkdownHeading[] {
  const counts = new Map<string, number>();
  const headings: PublicMarkdownHeading[] = [];
  let insideFence = false;

  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      insideFence = !insideFence;
      continue;
    }

    if (insideFence) {
      continue;
    }

    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);

    if (!match) {
      continue;
    }

    const text = normalizeHeadingText(match[2] ?? "");

    if (!text) {
      continue;
    }

    headings.push({
      depth: match[1]?.length ?? 1,
      id: createHeadingId(text, counts),
      text,
    });
  }

  return headings;
}

function stripRawHtml(markdown: string) {
  let insideFence = false;

  return markdown
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        insideFence = !insideFence;
        return line;
      }

      if (insideFence) {
        return line;
      }

      return line
        .replace(/<([A-Za-z][\w:-]*)(?:\s[^>]*)?>[\s\S]*?<\/\1>/g, "")
        .replace(/<[^>\n]+>/g, "");
    })
    .join("\n");
}

function normalizeLanguage(className?: string): BundledLanguage | null {
  const rawLanguage = className?.match(/language-([^\s]+)/)?.[1];

  if (!rawLanguage) {
    return null;
  }

  const language = rawLanguage.toLowerCase();
  const normalized = languageAliases[language] ?? language;

  return normalized in bundledLanguages
    ? (normalized as BundledLanguage)
    : null;
}

function createCodeKey(language: BundledLanguage, code: string) {
  return `${language}\0${code}`;
}

async function renderHighlightedCode(code: string, language: BundledLanguage) {
  const tree = await codeToHast(code, {
    lang: language,
    theme: "github-dark",
  });

  return toJsxRuntime(tree, {
    Fragment,
    jsx,
    jsxs,
    components: {
      pre({ children, className, ...props }) {
        return createElement(
          "pre",
          {
            ...props,
            className: [className, "lab-code-block"]
              .filter(Boolean)
              .join(" "),
          },
          children,
        );
      },
    },
  }) as JSX.Element;
}

async function collectHighlightedCode(markdown: string) {
  const highlightedCode = new Map<string, JSX.Element>();
  let fenceLanguage: BundledLanguage | null = null;
  let fenceLines: string[] = [];

  for (const line of markdown.split("\n")) {
    const fenceMatch = /^\s*(```|~~~)\s*([^\s`]*)?/.exec(line);

    if (fenceMatch) {
      if (fenceLanguage) {
        const code = fenceLines.join("\n");
        highlightedCode.set(
          createCodeKey(fenceLanguage, code),
          await renderHighlightedCode(code, fenceLanguage),
        );
        fenceLanguage = null;
        fenceLines = [];
        continue;
      }

      fenceLanguage = normalizeLanguage(
        fenceMatch[2] ? `language-${fenceMatch[2]}` : undefined,
      );
      fenceLines = [];
      continue;
    }

    if (fenceLanguage) {
      fenceLines.push(line);
    }
  }

  return highlightedCode;
}

type MarkdownCodeProps = ComponentPropsWithoutRef<"code"> & {
  children?: ReactNode;
  node?: unknown;
};

function createPublicMarkdownComponents(
  headingCounts: Map<string, number>,
  highlightedCode: Map<string, JSX.Element>,
): Components {
  function createHeadingComponent(
    tag: keyof Pick<
      JSX.IntrinsicElements,
      "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
    >,
  ) {
    const Heading = tag;

    return function PublicHeading({
      children,
      className,
      node,
      ...props
    }: ComponentPropsWithoutRef<typeof tag> & {
      children?: ReactNode;
      node?: unknown;
    }) {
      void node;
      const id = createHeadingId(extractText(children), headingCounts);

      return createElement(
        Heading,
        {
          ...props,
          id,
          className: ["scroll-mt-24", className].filter(Boolean).join(" "),
        },
        children,
      );
    };
  }

  return {
    a({ children, href, node, ...props }) {
      void node;

      return createElement(
        "a",
        {
          ...props,
          href,
          rel: "noreferrer",
          target: href?.startsWith("http") ? "_blank" : undefined,
        },
        children,
      );
    },
    code: (function PublicCode({
      children,
      className,
      node,
      ...props
    }: MarkdownCodeProps) {
      void node;
      const code = extractText(children).replace(/\n$/, "");
      const language = normalizeLanguage(className);
      const highlighted = language
        ? highlightedCode.get(createCodeKey(language, code))
        : null;

      if (highlighted) {
        return highlighted;
      }

      return createElement("code", { ...props, className }, children);
    }) as Components["code"],
    h1: createHeadingComponent("h1"),
    h2: createHeadingComponent("h2"),
    h3: createHeadingComponent("h3"),
    h4: createHeadingComponent("h4"),
    h5: createHeadingComponent("h5"),
    h6: createHeadingComponent("h6"),
    img({ alt, node, ...props }) {
      void node;

      return createElement("img", { ...props, alt: alt ?? "", loading: "lazy" });
    },
    pre({ children }) {
      return createElement(Fragment, null, children);
    },
    table({ children, node, ...props }) {
      void node;

      return createElement(
        "div",
        { className: "lab-markdown-table-scroll" },
        createElement("table", props, children),
      );
    },
  };
}

export async function renderPublicMarkdown(
  markdown: string,
): Promise<PublicMarkdownResult> {
  const safeMarkdown = stripRawHtml(markdown);
  const headings = collectMarkdownHeadings(safeMarkdown);
  const headingCounts = new Map<string, number>();
  const highlightedCode = await collectHighlightedCode(safeMarkdown);
  const content = await MarkdownAsync({
    allowedElements: [...publicMarkdownAllowedElements],
    components: createPublicMarkdownComponents(headingCounts, highlightedCode),
    rehypePlugins: [[rehypeSlug], [rehypeSanitize, markdownSanitizeSchema]],
    remarkPlugins: [remarkGfm],
    skipHtml: markdownPreviewDisallowedRawHtmlPolicy.skipHtml,
    children: safeMarkdown,
  });

  return {
    content,
    headings,
  };
}
