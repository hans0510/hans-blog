"use client";

import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";

import { createWysiwygExtensions } from "@/lib/admin/wysiwyg/extensions";

import { WysiwygToolbar } from "./WysiwygToolbar";

type AdminWysiwygEditorClientProps = {
  value: string;
  error?: string;
  onMarkdownChange: (value: string) => void;
};

export function AdminWysiwygEditorClient({
  value,
  error,
  onMarkdownChange,
}: AdminWysiwygEditorClientProps) {
  const editor = useEditor({
    extensions: createWysiwygExtensions(),
    content: value,
    contentType: "markdown",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        "aria-label": "正文",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onMarkdownChange(currentEditor.getMarkdown());
    },
  });

  useEffect(() => {
    if (!editor || editor.getMarkdown() === value) {
      return;
    }

    editor.commands.setContent(value, {
      contentType: "markdown",
      emitUpdate: false,
    });
  }, [editor, value]);

  return (
    <section aria-label="正文画布" className="lab-wysiwyg-shell">
      <WysiwygToolbar editor={editor} />
      <EditorContent editor={editor} className="lab-wysiwyg-canvas" />
      {error ? (
        <p role="alert" className="lab-field-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
