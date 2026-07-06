"use client";

import dynamic from "next/dynamic";

type MarkdownEditorClientProps = {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
};

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), {
  ssr: false,
  loading: () => (
    <div className="min-h-[360px] rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base p-3 text-[14px] leading-[1.4] text-lab-text-muted">
      Loading editor...
    </div>
  ),
});

export function MarkdownEditorClient({
  id,
  label,
  value,
  error,
  onChange,
}: MarkdownEditorClientProps) {
  return (
    <div data-testid="markdown-editor-client" data-color-mode="dark">
      <label
        htmlFor={id}
        className="text-[14px] leading-[1.4] text-lab-text-muted"
      >
        {label}
      </label>
      <div className="mt-2 overflow-hidden rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base">
        <MDEditor
          commands={[]}
          extraCommands={[]}
          height={360}
          preview="edit"
          textareaProps={{
            id,
            "aria-label": label,
          }}
          value={value}
          visibleDragbar={false}
          onChange={(nextValue) => onChange(nextValue ?? "")}
        />
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-[14px] leading-[1.4] text-[#ff8a8a]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
