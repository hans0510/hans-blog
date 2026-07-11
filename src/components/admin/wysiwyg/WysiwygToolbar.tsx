"use client";

import {
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Editor } from "@tiptap/react";
import {
  Code2,
  Heading2,
  ImageIcon,
  List,
  Quote,
  Table2,
} from "lucide-react";

import { isAllowedMarkdownImageDestination } from "@/lib/security/url-policy";

type WysiwygToolbarProps = {
  editor: Editor | null;
};

type ToolbarButtonProps = {
  label: string;
  active?: boolean;
  disabled?: boolean;
  icon: ReactNode;
  onClick: () => void;
};

function ToolbarButton({
  label,
  active,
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
  const imageInputId = useId();
  const imageErrorId = `${imageInputId}-error`;
  const [isImageFormOpen, setIsImageFormOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageUrlError, setImageUrlError] = useState("");
  const disabled = !editor;

  function openImageForm() {
    if (!editor) {
      return;
    }

    setImageUrlError("");
    setIsImageFormOpen(true);
  }

  function cancelImageForm() {
    setImageUrl("");
    setImageUrlError("");
    setIsImageFormOpen(false);
  }

  function insertImage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editor) {
      return;
    }

    const src = imageUrl.trim();

    if (!src) {
      setImageUrlError("请输入图片 URL。");
      return;
    }

    if (!isAllowedMarkdownImageDestination(src)) {
      setImageUrlError("仅支持站内、相对路径或 HTTPS 图片 URL。");
      return;
    }

    editor.chain().focus().setImage({ src }).run();
    cancelImageForm();
  }

  return (
    <div
      role="toolbar"
      aria-label="正文工具栏"
      aria-orientation="horizontal"
      className="lab-wysiwyg-toolbar"
    >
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
        active={isImageFormOpen}
        disabled={disabled}
        icon={<ImageIcon aria-hidden="true" className="h-4 w-4" />}
        onClick={openImageForm}
      />
      {isImageFormOpen ? (
        <form className="lab-wysiwyg-image-form" onSubmit={insertImage}>
          <label htmlFor={imageInputId}>图片 URL</label>
          <input
            id={imageInputId}
            type="text"
            inputMode="url"
            value={imageUrl}
            autoFocus
            aria-invalid={Boolean(imageUrlError)}
            aria-describedby={imageUrlError ? imageErrorId : undefined}
            placeholder="https://example.com/image.png"
            onChange={(event) => {
              setImageUrl(event.target.value);
              setImageUrlError("");
            }}
          />
          <button type="submit">确认插入图片</button>
          <button type="button" onClick={cancelImageForm}>
            取消
          </button>
          {imageUrlError ? (
            <p
              id={imageErrorId}
              role="alert"
              className="lab-wysiwyg-image-error"
            >
              {imageUrlError}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
