import ReactMarkdown, { type Components } from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

import {
  markdownPreviewAllowedElements,
  markdownPreviewDisallowedRawHtmlPolicy,
} from "@/lib/markdown/markdown-policy";

type MarkdownPreviewProps = {
  markdown: string;
};

const previewComponents = {
  a({ children, href, ...props }) {
    return (
      <a
        href={href}
        rel="noreferrer"
        target={href?.startsWith("http") ? "_blank" : undefined}
        {...props}
      >
        {children}
      </a>
    );
  },
  table({ children, ...props }) {
    return (
      <div className="lab-markdown-table-scroll">
        <table {...props}>{children}</table>
      </div>
    );
  },
} satisfies Components;

export function MarkdownPreview({ markdown }: MarkdownPreviewProps) {
  if (!markdown.trim()) {
    return (
      <div className="lab-markdown-preview">
        <p className="text-lab-muted">Preview appears as you write.</p>
      </div>
    );
  }

  return (
    <div className="lab-markdown-preview">
      <ReactMarkdown
        allowedElements={[...markdownPreviewAllowedElements]}
        components={previewComponents}
        rehypePlugins={[rehypeSlug, rehypeSanitize]}
        remarkPlugins={[remarkGfm]}
        skipHtml={markdownPreviewDisallowedRawHtmlPolicy.skipHtml}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
