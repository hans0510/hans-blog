import CodeBlock from "@tiptap/extension-code-block";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import { ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

import { CodeBlockNodeView } from "@/components/admin/wysiwyg/nodes/CodeBlockNodeView";
import { TableNodeView } from "@/components/admin/wysiwyg/nodes/TableNodeView";

const WysiwygCodeBlock = CodeBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockNodeView);
  },
});

const WysiwygTable = Table.extend({
  addNodeView() {
    return ReactNodeViewRenderer(TableNodeView);
  },
});

export function createWysiwygExtensions() {
  return [
    StarterKit.configure({
      codeBlock: false,
      heading: {
        levels: [1, 2, 3, 4],
      },
      hardBreak: false,
      horizontalRule: false,
      link: false,
      strike: false,
    }),
    WysiwygCodeBlock,
    Link.configure({
      openOnClick: false,
    }),
    Image,
    WysiwygTable,
    TableKit.configure({
      table: false,
    }),
    Placeholder.configure({
      placeholder: "开始写技术笔记",
    }),
    Markdown,
  ];
}
