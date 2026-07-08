"use client";

import type { Editor } from "@tiptap/react";
import {
  Code2,
  Heading2,
  ImageIcon,
  List,
  Quote,
  Table2,
} from "lucide-react";

type WysiwygToolbarProps = {
  editor: Editor | null;
};

type ToolbarButtonProps = {
  label: string;
  active?: boolean;
  disabled?: boolean;
  icon: React.ReactNode;
  onClick: () => void;
};

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  icon,
  onClick,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      className="lab-wysiwyg-toolbar-button"
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
      <span className="sr-only">{label}</span>
    </button>
  );
}

export function WysiwygToolbar({ editor }: WysiwygToolbarProps) {
  const disabled = !editor;

  function insertImage() {
    if (!editor) {
      return;
    }

    const src = window.prompt("图片 URL")?.trim();

    if (!src) {
      return;
    }

    editor.chain().focus().setImage({ src }).run();
  }

  return (
    <div className="lab-wysiwyg-toolbar" aria-label="正文工具栏">
      <ToolbarButton
        label="插入标题"
        active={editor?.isActive("heading", { level: 2 }) ?? false}
        disabled={disabled}
        icon={<Heading2 aria-hidden="true" className="h-4 w-4" />}
        onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
      />
      <ToolbarButton
        label="插入引用"
        active={editor?.isActive("blockquote") ?? false}
        disabled={disabled}
        icon={<Quote aria-hidden="true" className="h-4 w-4" />}
        onClick={() => editor?.chain().focus().toggleBlockquote().run()}
      />
      <ToolbarButton
        label="插入列表"
        active={editor?.isActive("bulletList") ?? false}
        disabled={disabled}
        icon={<List aria-hidden="true" className="h-4 w-4" />}
        onClick={() => editor?.chain().focus().toggleBulletList().run()}
      />
      <ToolbarButton
        label="插入代码块"
        active={editor?.isActive("codeBlock") ?? false}
        disabled={disabled}
        icon={<Code2 aria-hidden="true" className="h-4 w-4" />}
        onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
      />
      <ToolbarButton
        label="插入表格"
        disabled={disabled}
        icon={<Table2 aria-hidden="true" className="h-4 w-4" />}
        onClick={() =>
          editor
            ?.chain()
            .focus()
            .insertTable({ rows: 2, cols: 2, withHeaderRow: true })
            .run()
        }
      />
      <ToolbarButton
        label="插入图片"
        disabled={disabled}
        icon={<ImageIcon aria-hidden="true" className="h-4 w-4" />}
        onClick={insertImage}
      />
    </div>
  );
}
