import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";

export function createWysiwygExtensions() {
  return [
    StarterKit.configure({
      heading: {
        levels: [1, 2, 3, 4],
      },
      hardBreak: false,
      horizontalRule: false,
      link: false,
      strike: false,
    }),
    Link.configure({
      openOnClick: false,
    }),
    Image,
    TableKit,
    Placeholder.configure({
      placeholder: "开始写技术笔记",
    }),
    Markdown,
  ];
}
